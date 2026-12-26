import BackgroundTasks

/// Asks iOS to wake the app now and then to sync. When it does is up to iOS, which goes by when the app gets used.
enum Background {
    static let id = "co.ourpractice.app.sync"
    static func schedule(soon: Bool) {
        let r = BGAppRefreshTaskRequest(identifier: id)
        r.earliestBeginDate = .now.addingTimeInterval(soon ? 60 : 2 * 3600)
        try? BGTaskScheduler.shared.submit(r)
    }
}
