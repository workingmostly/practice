import AuthenticationServices
import Observation
import OSLog
import SwiftUI

/// The signed-in coach, and the one way screens read and change things.
@Observable
final class AppModel {
    enum Stage { case opening, signedOut, blocked(Problem), ready }

    static let shared = AppModel()

    var stage: Stage = .opening { didSet { if isOpen, let whenOpen { self.whenOpen = nil; whenOpen() } } }
    var me: Me?
    /// Goes up after every change, so whatever's on screen loads again.
    var revision = 0
    var notice: String?
    var tab = Tabs.home { didSet { if tab == .search, oldValue != .search { before = oldValue } } }
    /// The tab they were on before search, to go back to when it's pulled down.
    @ObservationIgnored private(set) var before = Tabs.home
    /// How far down search has been pulled.
    var pull: CGFloat = 0
    /// Whether that's by its header, so what's under it has to be brought along. A list pulled down moves by itself.
    var byHeader = false
    /// On an iPad, with the tabs down the side, and whether there's room for a list and what's open from it. See Desk.swift.
    var desk = false
    var roomy = false
    /// Which part of the practice they've gone into on a tab, if they have.
    func area(in tab: Tabs) -> Area? { paths[tab]?.compactMap(Area.init).last }
    /// How often search has been closed, so it starts afresh.
    private(set) var closed = 0
    func closeSearch() { pull = 0; byHeader = false; closed += 1; tab = before }
    /// Where each tab has got to.
    var paths: [Tabs: [Route]] = [:] { didSet { for (tab, now) in paths where now.count > oldValue[tab]?.count ?? 0 { remember(now.last) } } }
    /// The people and plans opened last, for search to start with.
    var recent: [String] = UserDefaults.standard.stringArray(forKey: "recent") ?? [] { didSet { UserDefaults.standard.set(recent, forKey: "recent") } }
    var adding: AddRequest?
    /// Where the practice's picture is, while the menu under it is open.
    var menu: CGRect?
    /// A message to support, or feedback.
    var writing: Letter?
    /// The day they're looking at on the calendar, so an event added from there starts on it.
    var day: Date?
    /// The workout under way, kept on the phone after every change.
    var workout: Workout? = Kept.read() { didSet { Kept.write(workout); if workout?.rest != oldValue?.rest || workout?.endedAt != oldValue?.endedAt || workout == nil { Reminders.rest(workout) } } }
    var playing = false
    /// The last one, still showing while its page goes away.
    private(set) var ended: Workout?

    /// Whether iOS lets the app show notifications. See Alerts.swift.
    var alerts = Alerts.unknown
    @ObservationIgnored var address: String?
    /// A notification that was tapped before the app was ready to show what it's about.
    @ObservationIgnored var whenOpen: (() -> Void)?

    @ObservationIgnored let account = Account()
    /// The last answer for each screen, so going back to one shows it at once while it checks for anything new.
    @ObservationIgnored var seen: [String: Any] = [:]
    @ObservationIgnored private var lastOpened = Date.now

    // MARK: Without a connection

    /// Changes made on this phone that the server doesn't have yet. See Sync.swift.
    var outbox: [Change] = Outbox.read() { didSet { Outbox.write(outbox) } }
    /// Nothing's getting through: no signal, or a signal that isn't doing anything.
    var offline = false
    @ObservationIgnored var noNetwork = false
    @ObservationIgnored var sending: UUID?
    @ObservationIgnored var flushing: Task<Void, Never>?
    @ObservationIgnored var syncing = false

    // MARK: Coming and going

    var isSignedIn: Bool { account.isSignedIn }
    var isOpen: Bool { if case .ready = stage { true } else { false } }

    /// Straight in with what's on the phone, then checks for anything new.
    func open() async {
        guard account.isSignedIn else { stage = .signedOut; return }
        claim()
        if let kept: Me = cached("me") {
            me = kept
            stage = .ready
            await checkAlerts()
            await refresh()
            return
        }
        do {
            me = try await get("me")
            setBadge()
            stage = .ready
            Task { await sync(); await checkAlerts() }
        } catch where error.wasCancelled {
        } catch {
            let p = Problem(error)
            if p.code != "sign_in" { stage = .blocked(p) }
        }
    }

    /// What's on the phone belongs to one person. Someone else signing in starts with nothing.
    private func claim() {
        let key = "owner", who = account.who
        if let was = UserDefaults.standard.string(forKey: key), was != who { empty(); outbox = []; workout = nil; Lock.shared.forget() }
        UserDefaults.standard.set(who, forKey: key)
    }

    func keepMe() { if let now: Me = cached("me") { me = now; setBadge() } }

    func sendCode(to email: String) async throws { try await account.sendCode(to: email) }

    func signIn(email: String, code: String) async throws {
        if email.lowercased() == Account.reviewer { try await account.signIn(password: code) } else { try await account.signIn(email: email, code: code) }
        await open()
    }

    func signIn(google window: WebAuthenticationSession) async throws {
        try await account.signIn(google: window)
        await open()
    }

    /// The link in a sign-in email. Someone already signed in just gets the app.
    func follow(_ link: URL) async {
        guard link.scheme == "https", !account.isSignedIn else { return }
        do {
            try await account.signIn(link: link)
            if account.isSignedIn { await open() }
        } catch { linkProblem = Problem(error).message }
    }
    var linkProblem: String?

    /// Their own choice, so nothing's left behind.
    func signOut() async {
        await unregister()
        await account.signOut()
        outbox = []
        workout = nil
        leave()
        Lock.shared.forget()
    }

    /// Nothing of the practice's stays on a phone that's signed out. What hasn't reached the server does, unless they
    /// chose to go: it's sent when the same person is back.
    private func leave() {
        silence()
        whenOpen = nil
        empty()
        drafts = [:]
        me = nil
        notice = nil
        tab = .home
        paths = [:]
        adding = nil
        writing = nil
        menu = nil
        day = nil
        playing = false
        ended = nil
        recent = []
        stage = .signedOut
    }
    private func empty() { seen = [:]; asked = [:]; Vault.clear(); Pictures.clear() }

    /// Back from the background: after a minute away, check for anything new.
    func returned() {
        guard case .ready = stage, Date.now.timeIntervalSince(lastOpened) > 60 else { return }
        changed()
    }
    func left() {
        lastOpened = .now
        guard isOpen else { return }
        Background.schedule(soon: !waiting.isEmpty)
        guard !waiting.isEmpty else { return }
        // A few more seconds to finish sending.
        let id = UIApplication.shared.beginBackgroundTask()
        Task { await flush(); UIApplication.shared.endBackgroundTask(id) }
    }

    // MARK: Getting around

    func push(_ route: Route) { paths[tab, default: []].append(route) }
    func add(_ what: AddRequest.What? = nil, at: Date? = nil) { adding = AddRequest(what: what, at: at) }

    func copy(_ link: URL) { UIPasteboard.general.string = link.absoluteString; notice = "Link copied" }

    func begin(_ new: Workout) { workout = new; playing = true }
    func endWorkout() { ended = workout; playing = false; workout = nil }

    private func remember(_ route: Route?) {
        let path: String? = switch route { case .client(let id): "clients/\(id)"; case .program(let id, let person): person.map { "clients/\($0.id)" } ?? "training/\(id)"; case .nutritionPlan(let id): "nutrition/\(id)"; default: nil }
        if let path { recent = [path] + recent.filter { $0 != path }.prefix(7) }
    }

    // MARK: Reading

    /// The last answer, if there's been one, from memory or from the phone.
    func cached<T: Decodable>(_ path: String) -> T? {
        if let value = seen[path] as? T { return value }
        if let data = Vault.read(path), let value = try? HTTP.decoder.decode(T.self, from: data) { seen[path] = value; return value }
        // An event is on the calendar, whether or not it's ever been opened.
        guard T.self == Event.self, let id = path.split(separator: "/").last else { return nil }
        for month in Vault.paths("calendar") {
            if let c: CalendarMonth = cached(month), let e = c.events.first(where: { $0.id == id }) { return e as? T }
        }
        return nil
    }
    func forget(_ path: String) { seen[path] = nil; Vault.remove(path) }

    @discardableResult
    func get<T: Decodable>(_ path: String) async throws -> T {
        // What was done here first, or the answer won't have it in.
        if !waiting.isEmpty { await flush() }
        let data = try await request("GET", path)
        let value: T
        do { value = try HTTP.decoder.decode(T.self, from: data) } catch {
            // The app and the server disagree about what this looks like.
            Logger(subsystem: "co.ourpractice.app", category: "api").error("\(path, privacy: .public): \(String(describing: error), privacy: .public)")
            throw error
        }
        // Still waiting, so what's here is ahead of what was sent.
        if !waiting.isEmpty, let ahead: T = cached(path) { return ahead }
        seen[path] = value
        Vault.write(path, data)
        return value
    }

    @ObservationIgnored private var asked: [String: (revision: Int, answer: Task<Void, any Error>)] = [:]
    /// The same, for pages that share an answer: it's asked for once, and again only when something's changed.
    func once<T: Decodable>(_ path: String) async throws -> T? {
        let now = revision
        let answer = asked[path].flatMap { $0.revision == now ? $0.answer : nil } ?? Task { let _: T = try await get(path) }
        asked[path] = (now, answer)
        do { try await answer.value } catch {
            // Didn't work, so the next page can try.
            if asked[path]?.answer == answer { asked[path] = nil }
            throw error
        }
        return cached(path)
    }

    // MARK: Changing

    /// Sends a change. Everything on screen refreshes afterwards, with `say` shown to the coach. Without a connection,
    /// a change that can wait is kept and shown as done, and goes when it can.
    @discardableResult
    func send(_ method: String, _ path: String, _ fields: [String: Any?] = [:], say: String? = nil, quietly: Bool = false) async throws -> Data {
        guard Change.canWait(method, path, fields) else {
            let data = try await request(method, path, try HTTP.json(fields))
            expire(path, fields)
            if let say { notice = say }
            if !quietly { changed() }
            return data
        }
        var body = fields
        // What the notes were when they started, so changes made on the web in the meantime aren't lost.
        if body.keys.contains("notes"), method == "PATCH", let was = Vault.json(path)?["notes"] as? String { body["was"] = was }
        if !offline { await flush() }
        if !offline, waiting.isEmpty {
            do {
                let data = try await request(method, path, try HTTP.json(body), timeout: 6)
                applyHere(method, path, body)
                expire(path, body)
                if let say { notice = say }
                if !quietly { changed() }
                return data
            } catch let p as Problem where p.isConnection {} catch let e as URLError where e.code != .cancelled {}
        }
        try queue(method, path, body)
        applyHere(method, path, body)
        if let say { notice = "\(say). Will sync later" }
        if !quietly { revision += 1 }
        return Data("{}".utf8)
    }

    func changed() {
        revision += 1
        lastOpened = .now
        Task { await refresh() }
    }

    // MARK: Check-in notes

    /// What's been typed and isn't on the server yet, by check-in. Kept here rather than on the page,
    /// so leaving it or losing signal doesn't lose the notes.
    private(set) var drafts: [String: String] = [:]
    @ObservationIgnored private var saves: [String: Task<Void, Error>] = [:]

    func draft(_ id: String, _ text: String) { drafts[id] = text }

    /// Saves the latest draft. One at a time, so an earlier one can't land last.
    func saveNotes(_ id: String) async throws {
        let before = saves[id]
        let save = Task {
            _ = await before?.result
            guard let text = drafts[id] else { return }
            try await send("PATCH", "check-ins/\(id)", ["notes": text], quietly: true)
            forget("check-ins/\(id)")
            if drafts[id] == text { drafts[id] = nil }
        }
        saves[id] = save
        try await save.value
    }

    /// A check-in that wasn't on a call, for its notes. Its id is made up here, so it can be written up before the server knows.
    func checkIn(with client: String) async throws -> String {
        let id = UUID().uuidString.lowercased()
        try await send("POST", "check-ins", ["id": id, "clientId": client, "at": Date.now.ISO8601Format()])
        return id
    }

    private struct Refusal: Decodable { var error: String?; var code: String? }

    /// A page of the website's, asked for as the coach.
    func page(_ path: String) async throws -> URLRequest {
        if noNetwork { offline = true; throw Problem.offline }
        var r = URLRequest(url: Server.url.appending(path: path), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        r.setValue("Bearer \(try await account.token())", forHTTPHeaderField: "Authorization")
        return r
    }

    func request(_ method: String, _ path: String, _ body: Data? = nil, timeout: TimeInterval = 20, again: Bool = false) async throws -> Data {
        if noNetwork { offline = true; throw Problem.offline }
        do {
            guard let url = URL(string: "\(Server.url.absoluteString)/api/phone/\(path)") else { throw Problem.unknown }
            var r = URLRequest(url: url, timeoutInterval: timeout)
            r.httpMethod = method
            r.cachePolicy = .reloadIgnoringLocalCacheData
            r.setValue("Bearer \(try await account.token(renewed: again))", forHTTPHeaderField: "Authorization")
            if let body, method != "GET" {
                r.setValue("application/json", forHTTPHeaderField: "Content-Type")
                r.httpBody = body
            }
            let (data, status) = try await HTTP.send(r)
            if (200..<300).contains(status) { offline = false; return data }
            if status == 401 && !again { return try await request(method, path, body, timeout: timeout, again: true) }
            if (502...504).contains(status), (try? JSONDecoder().decode(Refusal.self, from: data))?.error == nil { throw Problem.unreachable }
            offline = false
            let why = try? JSONDecoder().decode(Refusal.self, from: data)
            throw Problem(message: why?.error ?? Problem.unknown.message, code: why?.code ?? (status >= 500 ? "fault" : nil))
        } catch let p as Problem where p.code == "sign_in" {
            // Signed out somewhere else, or away for too long.
            await account.signOut()
            leave()
            throw p
        } catch {
            if Problem(error).isConnection, !error.wasCancelled { offline = true }
            throw error
        }
    }
}

/// Settings is only a tab on an iPad. On a phone it opens from Home.
enum Tabs: Hashable { case home, inbox, calendar, search, settings }

/// The workout under way, in a file. One left more than 12 hours ago is over.
private enum Kept {
    private static let file = URL.applicationSupportDirectory.appending(path: "workout.json")
    static func read() -> Workout? {
        guard let data = try? Data(contentsOf: file), let w = try? JSONDecoder().decode(Workout.self, from: data), !w.isStale else { return nil }
        return w
    }
    static func write(_ w: Workout?) {
        guard let w, let data = try? JSONEncoder().encode(w) else { try? FileManager.default.removeItem(at: file); return }
        try? FileManager.default.createDirectory(at: .applicationSupportDirectory, withIntermediateDirectories: true)
        try? data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
}
