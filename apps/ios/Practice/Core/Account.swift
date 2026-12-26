import AuthenticationServices
import CryptoKit
import Foundation
import Security
import SwiftUI

/// Signing in, and staying signed in. The same accounts as the website: Supabase emails a code, and gives back a
/// token that lasts an hour and another to renew it with. Both are kept in the phone's Keychain.
final class Account {
    private struct Session: Codable {
        var access_token: String
        var refresh_token: String
        var expires_at: Double
        var isFresh: Bool { expires_at - Date.now.timeIntervalSince1970 > 60 }
    }
    private struct Place: Codable { var authUrl: URL; var key: String }
    private struct Refusal: Decodable { var error_code: String?; var msg: String? }

    private var session: Session?
    private var place: Place?
    private var renewing: Task<Session, Error>?

    init() { session = Keychain.read().flatMap { try? JSONDecoder().decode(Session.self, from: $0) } }

    var isSignedIn: Bool { session != nil }
    /// Whose sign-in it is, from inside the token.
    var who: String? {
        guard let part = session?.access_token.split(separator: ".").dropFirst().first else { return nil }
        let base = part.replacing("-", with: "+").replacing("_", with: "/")
        guard let data = Data(base64Encoded: base + String(repeating: "=", count: (4 - base.count % 4) % 4)) else { return nil }
        return (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["sub"] as? String
    }

    func sendCode(to email: String) async throws {
        do {
            // Where the email's button goes. Here it opens the app: see `signIn(link:)`.
            let back = "\(Server.url.absoluteString)/auth/app?from=email".addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""
            _ = try await ask("otp?redirect_to=\(back)", ["email": email, "create_user": false])
        } catch let p as Problem where p.code == "otp_disabled" || p.code == "signup_disabled" || p.code == "user_not_found" {
            throw Problem(message: "There’s no Practice account with that email. Check it’s the one you use on the web.")
        } catch let p as Problem where p.code?.contains("rate_limit") == true {
            throw Problem(message: "Too many emails just now. Please wait a minute and try again.")
        }
    }

    func signIn(email: String, code: String) async throws {
        do { try await verify(["email": email, "token": code]) } catch let p as Problem where p.code == "otp_expired" {
            throw Problem(message: "That code didn’t work. Check the latest email, or send a new one.")
        }
    }

    /// The button in the same email, tapped on this phone.
    func signIn(link: URL) async throws {
        guard link.path() == "/auth/app", let items = URLComponents(url: link, resolvingAgainstBaseURL: false)?.queryItems,
              let hash = items.first(where: { $0.name == "token_hash" })?.value else { return }
        do { try await verify(["token_hash": hash]) } catch let p as Problem where p.code == "otp_expired" {
            throw Problem(message: "That link has been used or has run out. Send a new code.")
        }
    }

    /// Google's own page, in the window iOS keeps for signing in. What comes back is half a key: the other half never leaves the phone.
    func signIn(google window: WebAuthenticationSession) async throws {
        let half = Trip.secret(), back = "\(Server.url.absoluteString)/auth/callback?app=1"
        let place = try await whereToAsk()
        guard var page = URLComponents(string: "\(place.authUrl.absoluteString)/authorize") else { throw Problem.unknown }
        page.queryItems = [.init(name: "provider", value: "google"), .init(name: "redirect_to", value: back), .init(name: "code_challenge", value: Trip.lock(half)), .init(name: "code_challenge_method", value: "s256")]
        guard let url = page.url else { throw Problem.unknown }
        let answer = try await Trip.go(to: url, in: window)
        guard let code = answer["code"] else {
            if answer["error"] == "access_denied" { throw CancellationError() }
            throw Problem(message: "That sign-in didn’t go through. Please try again.")
        }
        do { keep(try JSONDecoder().decode(Session.self, from: try await ask("token?grant_type=pkce", ["auth_code": code, "code_verifier": half]))) } catch let p as Problem where !p.isConnection {
            throw Problem(message: "That sign-in didn’t go through. Please try again.")
        }
    }

    private func verify(_ proof: [String: Any?]) async throws {
        keep(try JSONDecoder().decode(Session.self, from: try await ask("verify", proof.merging(["type": "email"]) { $1 })))
    }

    /// Apple's reviewers can't get at an inbox, so their account, and only theirs, has a password.
    static let reviewer = "apple-review@ourpractice.co"
    func signIn(password: String) async throws {
        do {
            keep(try JSONDecoder().decode(Session.self, from: try await ask("token?grant_type=password", ["email": Self.reviewer, "password": password])))
        } catch let p as Problem where p.code == "invalid_credentials" {
            throw Problem(message: "That password didn’t work.")
        }
    }

    /// A token that's good for the next request, renewed first if it's about to run out.
    func token(renewed: Bool = false) async throws -> String {
        guard let session else { throw Problem(message: "Please sign in again.", code: "sign_in") }
        if session.isFresh && !renewed { return session.access_token }
        // Several screens can ask at once, but each renewal token only works once.
        if let renewing { return try await renewing.value.access_token }
        let task = Task { () throws -> Session in
            defer { renewing = nil }
            do {
                let new = try JSONDecoder().decode(Session.self, from: try await ask("token?grant_type=refresh_token", ["refresh_token": session.refresh_token]))
                keep(new)
                return new
            } catch let p as Problem where p.isConnection || ["busy", "over_rate_limit"].contains(p.code) {
                throw p
            } catch let p as Problem where p.code != nil {
                throw Problem(message: "Please sign in again.", code: "sign_in")
            }
        }
        renewing = task
        return try await task.value.access_token
    }

    func signOut() async {
        if let token = session?.access_token, let place {
            var r = URLRequest(url: place.authUrl.appending(path: "logout").appending(queryItems: [.init(name: "scope", value: "local")]))
            r.httpMethod = "POST"
            r.setValue(place.key, forHTTPHeaderField: "apikey")
            r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            _ = try? await HTTP.send(r)
        }
        session = nil
        Keychain.clear()
    }

    private func keep(_ new: Session) {
        session = new
        if let data = try? JSONEncoder().encode(new) { Keychain.write(data) }
    }

    private func ask(_ path: String, _ body: [String: Any?]) async throws -> Data {
        do {
            let place = try await whereToAsk()
            guard let url = URL(string: "\(place.authUrl.absoluteString)/\(path)") else { throw Problem.unknown }
            var r = URLRequest(url: url, timeoutInterval: 15)
            r.httpMethod = "POST"
            r.setValue(place.key, forHTTPHeaderField: "apikey")
            r.setValue("application/json", forHTTPHeaderField: "Content-Type")
            r.httpBody = try HTTP.json(body)
            let (data, status) = try await HTTP.send(r)
            guard (200..<300).contains(status) else {
                if status >= 500 { throw Problem(message: Problem.unknown.message, code: "busy") }
                let why = try? JSONDecoder().decode(Refusal.self, from: data)
                throw Problem(message: why?.msg ?? Problem.unknown.message, code: status == 429 ? "over_rate_limit" : why?.error_code ?? "refused")
            }
            return data
        } catch let e as URLError {
            throw e.code == .cancelled ? e : Problem(message: Problem(e).message, code: "offline")
        }
    }

    /// The server says where accounts live, so the app only needs to know the server.
    private func whereToAsk() async throws -> Place {
        if let place { return place }
        let (data, status) = try await HTTP.send(URLRequest(url: Server.url.appending(path: "api/phone/config"), timeoutInterval: 15))
        guard status == 200 else { throw Problem(message: "Couldn’t reach Practice. Please try again.", code: "busy") }
        let found = try JSONDecoder().decode(Place.self, from: data)
        place = found
        return found
    }
}

/// Out to someone else's page to sign in or agree to something, and back with their answer.
enum Trip {
    static func go(to url: URL, in window: WebAuthenticationSession) async throws -> [String: String] {
        do {
            let back = try await window.authenticate(using: url, callback: .customScheme("co.ourpractice.app"), additionalHeaderFields: [:])
            let items = URLComponents(url: back, resolvingAgainstBaseURL: false)?.queryItems ?? []
            return Dictionary(items.map { ($0.name, $0.value ?? "") }) { $1 }
        } catch let e as ASWebAuthenticationSessionError where e.code == .canceledLogin { throw CancellationError() }
    }
    /// Impossible to guess.
    static func secret() -> String { text(Data((0..<48).map { _ in UInt8.random(in: .min ... .max) })) }
    static func lock(_ secret: String) -> String { text(Data(SHA256.hash(data: Data(secret.utf8)))) }
    private static func text(_ d: Data) -> String { d.base64EncodedString().replacing("+", with: "-").replacing("/", with: "_").replacing("=", with: "") }
}

/// One item, readable only by this app on this phone, once it's been unlocked.
private enum Keychain {
    private static var item: [CFString: Any] {
        [kSecClass: kSecClassGenericPassword, kSecAttrService: "co.ourpractice.app", kSecAttrAccount: Server.url.host() ?? "practice"]
    }

    static func read() -> Data? {
        var found: CFTypeRef?
        SecItemCopyMatching(item.merging([kSecReturnData: true]) { $1 } as CFDictionary, &found)
        return found as? Data
    }

    static func write(_ data: Data) {
        clear()
        SecItemAdd(item.merging([kSecValueData: data, kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]) { $1 } as CFDictionary, nil)
    }

    static func clear() { SecItemDelete(item as CFDictionary) }
}
