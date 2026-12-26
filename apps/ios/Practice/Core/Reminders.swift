import Foundation
import UserNotifications

/// Reminders the phone sets for itself from what's kept on it, so they arrive with no signal. What happens
/// elsewhere, like a new enquiry, is sent by the server instead: see Alerts.swift.
enum Reminders {
    /// Chosen in Settings, for this phone.
    enum Key { static let lead = "remindMinutes", overdue = "remindOverdue", rest = "remindRest" }
    static var lead: Int { UserDefaults.standard.object(forKey: Key.lead) as? Int ?? 30 }
    static var overdue: Bool { UserDefaults.standard.object(forKey: Key.overdue) as? Bool ?? true }
    static var rest: Bool { UserDefaults.standard.object(forKey: Key.rest) as? Bool ?? true }

    struct Planned: Equatable {
        var id: String, at: Date, title: String, body: String
        /// What it opens, as in /api/phone.
        var open: String
        var join: URL?
        var train: Train?
        struct Train: Codable, Equatable { var plan: String; var client: Person }
    }

    /// Before each session, check-in and consult, and the morning after a payment was due. iOS keeps 64 at most.
    static func plan(_ events: [Event], _ payments: [Payment], lead: Int, overdue: Bool, zone: TimeZone, now: Date = .now) -> [Planned] {
        var all: [Planned] = []
        if lead > 0 {
            var seen = Set<String>()
            for e in events where e.isPractice && !e.allDay && seen.insert(e.id).inserted {
                let at = e.startsAt.addingTimeInterval(Double(-lead) * 60)
                guard at > now else { continue }
                var time = Date.FormatStyle(date: .omitted, time: .shortened, locale: Locale(identifier: "en_GB")); time.timeZone = zone
                all.append(Planned(id: "event-\(e.id)", at: at, title: e.title, body: ["Starts at \(e.startsAt.formatted(time))", e.location].compactMap(\.self).joined(separator: " · "),
                                   open: "events/\(e.id)", join: e.meetUrl, train: e.program.flatMap { p in e.client.map { .init(plan: p.id, client: $0) } }))
            }
        }
        if overdue {
            let days = Days(zone)
            // One each morning, however many there are. Someone who says they've sent it isn't late.
            let late = Dictionary(grouping: payments.filter { $0.status == "open" && !$0.transferSent && $0.dueOn != nil }, by: { $0.dueOn! })
            for (day, them) in late {
                let at = days.calendar.date(bySettingHour: 9, minute: 0, second: 0, of: days.add(1, days.date(day)))!
                guard at > now else { continue }
                let names = them.map { $0.client?.name ?? "A client" }
                all.append(them.count == 1
                    ? Planned(id: "due-\(day)", at: at, title: "\(names[0])’s payment is overdue", body: "\(money(them[0].amount, them[0].currency)) for \(them[0].description)", open: "payments/\(them[0].id)")
                    : Planned(id: "due-\(day)", at: at, title: "\(them.count) payments are overdue", body: names.formatted(.list(type: .and).locale(Locale(identifier: "en_GB"))), open: "payments"))
            }
        }
        return Array(all.sorted { $0.at < $1.at }.prefix(50))
    }

    // MARK: Setting them

    private static let mark = "reminder."
    private static var center: UNUserNotificationCenter { .current() }
    /// One at a time, so two can't each clear what the other has set.
    private static var setting: Task<Void, Never>?

    static func set(_ planned: [Planned]) {
        let before = setting
        setting = Task {
            await before?.value
            let old = await center.pendingNotificationRequests().map(\.identifier).filter { $0.hasPrefix(mark) }
            center.removePendingNotificationRequests(withIdentifiers: old)
            for p in planned {
                let c = UNMutableNotificationContent()
                c.title = p.title; c.body = p.body; c.sound = .default
                c.threadIdentifier = "reminders"
                c.categoryIdentifier = p.join != nil && p.train != nil ? "both" : p.join != nil ? "join" : p.train != nil ? "train" : ""
                c.userInfo["open"] = p.open
                if let j = p.join { c.userInfo["join"] = j.absoluteString }
                if let t = p.train, let data = try? JSONEncoder().encode(t) { c.userInfo["train"] = data }
                try? await center.add(.init(identifier: mark + p.id, content: c, trigger: UNTimeIntervalNotificationTrigger(timeInterval: max(1, p.at.timeIntervalSinceNow), repeats: false)))
            }
        }
    }

    /// The end of a rest, for a phone that's locked or on something else. The workout has its own buzz while it's open.
    static func rest(_ w: Workout?) {
        center.removeDeliveredNotifications(withIdentifiers: ["rest"])
        guard Self.rest, let w, let until = w.rest?.until, until > .now, w.endedAt == nil else { center.removePendingNotificationRequests(withIdentifiers: ["rest"]); return }
        let c = UNMutableNotificationContent()
        c.title = "Rest over"; c.sound = .default
        c.body = [w.exercise.name, w.sets[w.current].firstIndex { !$0.done }.map(w.name)].compactMap(\.self).joined(separator: " · ")
        c.userInfo["open"] = "workout"
        center.add(.init(identifier: "rest", content: c, trigger: UNTimeIntervalNotificationTrigger(timeInterval: max(1, until.timeIntervalSinceNow), repeats: false)))
    }
}

extension Event {
    /// Part of the practice, rather than something else on their Google Calendar, which has its own reminders.
    var isPractice: Bool { source == "practice" || client != nil || ["session", "check_in", "consult"].contains(kind) }
}
