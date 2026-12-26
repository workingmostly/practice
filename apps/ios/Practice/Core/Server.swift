import Foundation

/// Which Practice the app talks to. A copy run in the simulator uses the one running on this Mac;
/// start it with `-server http://localhost:3100` to use another.
enum Server {
    static let url: URL = {
        #if DEBUG
        if let other = UserDefaults.standard.string(forKey: "server").flatMap(URL.init) { return other }
        #endif
        #if DEBUG && targetEnvironment(simulator)
        return URL(string: "http://localhost:3000")!
        #else
        return URL(string: "https://app.ourpractice.co")!
        #endif
    }()
}

/// What went wrong, in words for the coach. `code` is the server's reason: sign_in, waiting, setup, plan or gone.
struct Problem: LocalizedError {
    var message: String
    var code: String?
    var errorDescription: String? { message }

    static let offline = Problem(message: "You’re offline. Check your connection and try again.", code: "offline")
    static let unreachable = Problem(message: "Couldn’t reach Practice. Please try again.", code: "unreachable")
    static let unknown = Problem(message: "Something went wrong. Please try again.")

    /// It didn't get there, rather than being turned down.
    var isConnection: Bool { code == "offline" || code == "unreachable" || code == "busy" }

    init(message: String, code: String? = nil) { self.message = message; self.code = code }

    init(_ error: Error) {
        switch error {
        case let p as Problem: self = p
        case let e as URLError where [.notConnectedToInternet, .networkConnectionLost, .dataNotAllowed].contains(e.code): self = .offline
        case is URLError: self = .unreachable
        default: self = .unknown
        }
    }
}

extension Error {
    /// The screen went away or asked again, which isn't a problem to show anyone.
    var wasCancelled: Bool { self is CancellationError || (self as? URLError)?.code == .cancelled }
}

enum HTTP {
    static func send(_ request: URLRequest) async throws -> (Data, Int) {
        let (data, response) = try await URLSession.shared.data(for: request)
        return (data, (response as? HTTPURLResponse)?.statusCode ?? 0)
    }

    static func json(_ fields: [String: Any?]) throws -> Data {
        try JSONSerialization.data(withJSONObject: fields.mapValues { $0 ?? NSNull() })
    }

    static let decoder: JSONDecoder = {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .custom { decoder in
            let text = try decoder.singleValueContainer().decode(String.self)
            // Postgres can send more decimal places than Foundation reads, and nothing here needs them.
            let whole = text.replacing(/\.\d+/, with: "")
            guard let date = try? Date(whole, strategy: .iso8601) else {
                throw DecodingError.dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: "Not a date: \(text)"))
            }
            return date
        }
        return d
    }()
}
