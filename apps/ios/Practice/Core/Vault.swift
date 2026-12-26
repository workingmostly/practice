import Foundation

/// What the server last said about each screen, kept on the phone so the app opens and works without a connection.
/// A file for each path under /api/phone, readable only once the phone's been unlocked, and never in a backup.
enum Vault {
    private static let folder: URL = {
        var f = URL.applicationSupportDirectory.appending(path: "saved", directoryHint: .isDirectory)
        try? FileManager.default.createDirectory(at: f, withIntermediateDirectories: true)
        var values = URLResourceValues(); values.isExcludedFromBackup = true
        try? f.setResourceValues(values)
        return f
    }()
    private static func file(_ path: String) -> URL { folder.appending(path: path.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "none") }

    static func read(_ path: String) -> Data? { try? Data(contentsOf: file(path)) }
    static func write(_ path: String, _ data: Data) {
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try? data.write(to: file(path), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
    static func remove(_ path: String) { try? FileManager.default.removeItem(at: file(path)) }
    static func clear() { try? FileManager.default.removeItem(at: folder) }

    /// When the server last sent it.
    static func date(_ path: String) -> Date? { (try? FileManager.default.attributesOfItem(atPath: file(path).path(percentEncoded: false)))?[.modificationDate] as? Date }
    private static func date(_ path: String, _ d: Date) { try? FileManager.default.setAttributes([.modificationDate: d], ofItemAtPath: file(path).path(percentEncoded: false)) }

    /// Everything kept whose path starts like this.
    static func paths(_ start: String) -> [String] {
        ((try? FileManager.default.contentsOfDirectory(atPath: folder.path(percentEncoded: false))) ?? []).compactMap(\.removingPercentEncoding).filter { $0.hasPrefix(start) }
    }

    /// Still shown, but worth asking for again. Not so old that it's thrown away.
    static func expire(_ path: String) { if date(path) != nil { date(path, .now.addingTimeInterval(-24 * 3600)) } }
    /// Drops what hasn't been sent for a month: a client who's gone, a plan nobody uses.
    static func prune() { for p in paths("") where (date(p) ?? .now).timeIntervalSinceNow < -30 * 24 * 3600 { remove(p) } }

    static func json(_ path: String) -> [String: Any]? { read(path).flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] } }
    /// Changes what's kept to match something done on this phone. It's still as old as it was.
    static func edit(_ path: String, _ change: (inout [String: Any]) -> Void) {
        guard var all = json(path), let was = date(path) else { return }
        change(&all)
        guard let data = try? JSONSerialization.data(withJSONObject: all) else { return }
        write(path, data)
        date(path, was)
    }
}

/// Pictures of people and the practice. Each has an address of its own that never shows anything else, so one kept is good for good.
enum Pictures {
    private static let folder = URL.applicationSupportDirectory.appending(path: "saved-pictures", directoryHint: .isDirectory)
    private static func file(_ url: URL) -> URL { folder.appending(path: String(url.absoluteString.addingPercentEncoding(withAllowedCharacters: .alphanumerics)?.suffix(200) ?? "none")) }

    static func has(_ url: URL) -> Bool { FileManager.default.fileExists(atPath: file(url).path(percentEncoded: false)) }
    static func read(_ url: URL) -> Data? { try? Data(contentsOf: file(url)) }
    @discardableResult static func fetch(_ url: URL) async -> Data? {
        guard let (data, status) = try? await HTTP.send(URLRequest(url: url, timeoutInterval: 20)), status == 200 else { return nil }
        var f = folder
        try? FileManager.default.createDirectory(at: f, withIntermediateDirectories: true)
        var values = URLResourceValues(); values.isExcludedFromBackup = true
        try? f.setResourceValues(values)
        try? data.write(to: file(url), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        return data
    }
    static func clear() { try? FileManager.default.removeItem(at: folder) }
}
