import Foundation

/// Something done on this phone that the server doesn't have yet.
struct Change: Codable, Identifiable {
    var id = UUID()
    let method: String
    let path: String
    var body: Data
    /// What it is, in words for the coach: "Workout with Tom".
    let what: String
    var at = Date.now
    /// How often the server has had trouble with it.
    var stumbles = 0
    /// Why the server won't take it. It's kept until the coach decides.
    var problem: String?

    /// Whether it can wait for a connection. Anything that costs money, or that only the server can work out, can't.
    static func canWait(_ method: String, _ path: String, _ body: [String: Any?]) -> Bool {
        let p = path.split(separator: "/")
        switch (method, p.first, p.count) {
        case ("POST", "training", 3): return p[2] == "workouts"
        case ("POST", "check-ins", 1), ("PATCH", "check-ins", 2), ("PATCH", "inbox", 2), ("DELETE", "inbox", 2): return true
        case ("POST", "events", 1), ("PUT", "events", 2), ("DELETE", "events", 2): return true
        case ("PATCH", "notifications", 1), ("POST", "feedback", 1): return true
        // Whether the page is up for everyone to see is only true once it is.
        case ("PATCH", "profile", 1): return body.keys.contains("published") == false
        case ("PATCH", "profile", 2): return true
        case ("PATCH", "clients", 2): return body.keys.contains("status") == false
        case ("PATCH", "payments", 2): return body["status"] as? String != "void"
        default: return false
        }
    }
}

/// The changes waiting to be sent, in a file, so they outlast the app being closed.
enum Outbox {
    private static let file = URL.applicationSupportDirectory.appending(path: "outbox.json")
    static func read() -> [Change] { (try? Data(contentsOf: file)).flatMap { try? JSONDecoder().decode([Change].self, from: $0) } ?? [] }
    static func write(_ all: [Change]) {
        guard !all.isEmpty, let data = try? JSONEncoder().encode(all) else { try? FileManager.default.removeItem(at: file); return }
        try? FileManager.default.createDirectory(at: .applicationSupportDirectory, withIntermediateDirectories: true)
        try? data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
}
