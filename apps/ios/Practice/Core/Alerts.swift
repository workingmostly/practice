import SwiftUI
import UserNotifications

/// Notifications: asking, this phone's address for the server to send to, and what happens when one's tapped.
extension AppModel {
    enum Alerts { case unknown, notAsked, off, on }

    /// Whether iOS lets us, which can change in its own settings at any time.
    func checkAlerts() async {
        let s = await UNUserNotificationCenter.current().notificationSettings()
        alerts = switch s.authorizationStatus { case .notDetermined: .notAsked; case .denied: .off; default: .on }
        guard alerts == .on, isOpen else { return }
        UIApplication.shared.registerForRemoteNotifications()
        setReminders()
    }

    /// iOS only ever asks once. After that it's a switch in its settings.
    func askForAlerts() async {
        _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])
        await checkAlerts()
    }

    /// From what's on the phone now. Called whenever that could have changed.
    func setReminders() {
        guard isOpen, alerts == .on, let me else { return }
        let months = Vault.paths("calendar").compactMap { cached($0) as CalendarMonth? }, payments: Payments? = cached("payments")
        Reminders.set(Reminders.plan(months.flatMap(\.events), payments?.payments ?? [], lead: Reminders.lead, overdue: Reminders.overdue, zone: me.zone))
    }

    func setBadge() { UNUserNotificationCenter.current().setBadgeCount(me?.unread ?? 0) }

    // MARK: This phone's address

    private static let sentKey = "alertsSent"
    /// Apple gives the app the same one until it's reinstalled or restored. The server's told once a day, in case it lost it.
    func register(_ token: String) async {
        address = token
        let mark = "\(token) \(account.who ?? "") \(Int(Date.now.timeIntervalSince1970 / 86_400))"
        guard isOpen, UserDefaults.standard.string(forKey: Self.sentKey) != mark, let body = try? HTTP.json(["token": token, "sandbox": Self.sandbox]) else { return }
        if (try? await request("POST", "devices", body)) != nil { UserDefaults.standard.set(mark, forKey: Self.sentKey) }
    }
    #if DEBUG
    private static let sandbox = true
    #else
    private static let sandbox = false
    #endif

    /// Before signing out, while the server still knows who's asking.
    func unregister() async {
        guard let address, let body = try? HTTP.json(["token": address, "sandbox": Self.sandbox]) else { return }
        _ = try? await request("DELETE", "devices", body, timeout: 5)
    }
    /// Nothing about the practice shows on a phone that's signed out, whether or not the server heard.
    func silence() {
        UIApplication.shared.unregisterForRemoteNotifications()
        UserDefaults.standard.removeObject(forKey: Self.sentKey)
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        center.removeAllDeliveredNotifications()
        center.setBadgeCount(0)
    }

    // MARK: Tapping one

    /// Opens what a notification is about, once the app's ready to.
    func go(to open: String) {
        guard isOpen else { whenOpen = { self.go(to: open) }; return }
        let p = open.split(separator: "/").map(String.init), id = p.count > 1 ? p[1] : nil
        if p.first == "workout" { if workout != nil { playing = true }; return }
        let (to, route): (Tabs, Route?) = switch p.first {
        case "inbox": (.inbox, id.map { .message($0) })
        case "events": (.calendar, id.map { .event($0) })
        case "payments": (.home, id.map { .payment($0) } ?? .billing)
        case "clients": (.home, id.map { .client($0) } ?? .clients)
        default: (.home, nil)
        }
        show(route.map { [$0] } ?? [], on: to)
    }
    func show(_ routes: [Route], on to: Tabs) {
        guard isOpen else { whenOpen = { self.show(routes, on: to) }; return }
        adding = nil
        writing = nil
        menu = nil
        playing = false
        tab = to
        paths[to] = routes
    }
}

/// The parts of notifications iOS only tells an app delegate about.
final class AppDelegate: NSObject, UIApplicationDelegate, @preconcurrency UNUserNotificationCenterDelegate {
    private var app: AppModel { .shared }

    func application(_ application: UIApplication, didFinishLaunchingWithOptions _: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        let center = UNUserNotificationCenter.current()
        center.delegate = self
        let join = UNNotificationAction(identifier: "join", title: "Join call", options: .foreground), train = UNNotificationAction(identifier: "train", title: "Open plan", options: .foreground)
        center.setNotificationCategories([("join", [join]), ("train", [train]), ("both", [train, join])].reduce(into: []) { $0.insert(.init(identifier: $1.0, actions: $1.1, intentIdentifiers: [])) })
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {
        let hex = token.map { String(format: "%02x", $0) }.joined()
        Task { await app.register(hex) }
    }

    /// Something changed elsewhere, whether or not there was anything to show.
    func application(_ application: UIApplication, didReceiveRemoteNotification _: [AnyHashable: Any], fetchCompletionHandler done: @escaping (UIBackgroundFetchResult) -> Void) {
        Task { await app.heard(); done(.newData) }
    }

    // iOS has to hear back from these on the main thread, or it stops the app. The async versions don't promise that.

    /// With the app open. The end of a rest already shows, with a buzz of its own.
    func userNotificationCenter(_: UNUserNotificationCenter, willPresent n: UNNotification, withCompletionHandler show: @escaping (UNNotificationPresentationOptions) -> Void) {
        show(n.request.identifier == "rest" ? [] : [.banner, .list, .sound])
    }

    func userNotificationCenter(_: UNUserNotificationCenter, didReceive r: UNNotificationResponse, withCompletionHandler done: @escaping () -> Void) {
        let info = r.notification.request.content.userInfo
        if r.actionIdentifier == "join", let join = (info["join"] as? String).flatMap(URL.init) {
            UIApplication.shared.open(join)
        } else if r.actionIdentifier == "train", let data = info["train"] as? Data, let t = try? JSONDecoder().decode(Reminders.Planned.Train.self, from: data) {
            app.show([.program(t.plan, t.client)], on: .home)
        } else {
            app.go(to: info["open"] as? String ?? "home")
        }
        done()
    }
}
