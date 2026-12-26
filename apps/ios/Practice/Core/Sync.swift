import Foundation
import Network

// Working without a connection: sending what's waiting, and keeping what a coach might need next on the phone.

extension AppModel {
    // MARK: Sending what's waiting

    /// Waiting to be sent, leaving out anything the server has refused.
    var waiting: [Change] { outbox.filter { $0.problem == nil } }

    func queue(_ method: String, _ path: String, _ body: [String: Any?]) throws {
        // Typing notes saves them again and again, and only the last matters. What they started from is still the first.
        if method == "PATCH", let i = outbox.lastIndex(where: { $0.path == path }), outbox[i].method == "PATCH", outbox[i].problem == nil, outbox[i].id != sending,
           let old = try? JSONSerialization.jsonObject(with: outbox[i].body) as? [String: Any] {
            var both = old.merging(body.mapValues { $0 ?? NSNull() }) { $1 }
            if let was = old["was"] { both["was"] = was }
            outbox[i].body = try JSONSerialization.data(withJSONObject: both)
            return
        }
        outbox.append(Change(method: method, path: path, body: try HTTP.json(body), what: describe(method, path, body)))
    }

    /// Sends everything waiting, oldest first, stopping if the connection goes. Several callers can ask at once.
    func flush() async {
        if let flushing { return await flushing.value }
        guard !waiting.isEmpty, !noNetwork else { return }
        let task = Task { await sendAll() }
        flushing = task
        await task.value
        flushing = nil
    }

    private func sendAll() async {
        var sent = 0
        while let next = outbox.first(where: { $0.problem == nil }) {
            sending = next.id
            defer { sending = nil }
            func done() { outbox.removeAll { $0.id == next.id }; expire(next.path, (try? JSONSerialization.jsonObject(with: next.body)) as? [String: Any] ?? [:]); sent += 1 }
            do {
                _ = try await request(next.method, next.path, next.body, timeout: 20)
                done()
            } catch {
                let p = Problem(error)
                if p.code == "gone" && next.method == "DELETE" { done(); continue }
                if p.isConnection || p.code == "sign_in" || error.wasCancelled { break }
                guard let i = outbox.firstIndex(where: { $0.id == next.id }) else { continue }
                outbox[i].stumbles += 1
                // A fault of the server's might pass. Anything else won't.
                if p.code == "fault" && outbox[i].stumbles < 5 { break }
                outbox[i].problem = p.message
                notice = "Couldn’t sync: \(next.what)"
            }
        }
        if sent > 0 {
            revision += 1
            if outbox.isEmpty { notice = "Synced" }
        }
    }

    func retry(_ c: Change) {
        guard let i = outbox.firstIndex(where: { $0.id == c.id }) else { return }
        outbox[i].problem = nil; outbox[i].stumbles = 0
        Task { await refresh() }
    }
    func drop(_ c: Change) { outbox.removeAll { $0.id == c.id }; changed() }

    private func describe(_ method: String, _ path: String, _ body: [String: Any?]) -> String {
        let p = path.split(separator: "/").map(String.init), id = p.count > 1 ? p[1] : ""
        let clients: ClientList? = cached("clients")
        func client(_ id: String?) -> String { clients?.clients.first { $0.id == id }?.name ?? "a client" }
        switch p[0] {
        case "training": return "Workout with \(client(body["clientId"] as? String))"
        case "check-ins":
            let who = (Vault.json(path)?["client"] as? [String: Any])?["name"] as? String ?? client(body["clientId"] as? String)
            return method == "POST" ? "Check-in with \(who)" : "Check-in notes for \(who)"
        case "clients": return body.keys.contains("notes") ? "Notes about \(client(id))" : "\(client(id))’s details"
        case "payments":
            let all: Payments? = cached("payments")
            let whose = all?.payments.first { $0.id == id }?.client.map { "\($0.name)’s payment" } ?? "A payment"
            return switch body["status"] as? String { case "paid": "\(whose) marked as paid"; case "open": "\(whose) marked as unpaid"; default: whose }
        case "inbox": return "Message from \(Vault.json(path)?["name"] as? String ?? "someone")"
        case "events":
            if let t = body["title"] as? String, !t.isEmpty { return t }
            if let c = body["clientId"] as? String { return "\(Look.of(body["kind"] as? String ?? "").label) with \(client(c))" }
            let e: Event? = cached("events/\(body["id"] as? String ?? id)")
            return e?.title ?? "An event"
        case "notifications": return "Notification settings"
        case "profile": return id == "form" ? "Your enquiry form" : "Your profile"
        case "feedback": return body["kind"] as? String == "support" ? "Message to support" : "Your feedback"
        default: return "A change"
        }
    }

    // MARK: Keeping up

    /// Watches the connection for as long as the app is open.
    func watch() async {
        for await path in NWPathMonitor() {
            noNetwork = path.status != .satisfied
            if noNetwork { offline = true } else if offline || !waiting.isEmpty { await refresh() }
        }
    }

    /// A phone can think it's online when nothing gets through, so while something's wrong it tries now and then too.
    func nudge() async {
        while (try? await Task.sleep(for: .seconds(20))) != nil {
            if isOpen, !noNetwork, offline || !waiting.isEmpty { await refresh() }
        }
    }

    /// Sends what's waiting, checks nothing's changed about the account, then tops up what's kept.
    func refresh() async {
        guard isSignedIn else { return }
        let was = offline
        await flush()
        do {
            let new: Me = try await get("me")
            me = new
            setBadge()
            if !isOpen { stage = .ready }
            if was { revision += 1 }
        } catch {
            let p = Problem(error)
            if p.code == "waiting" || p.code == "setup" { stage = .blocked(p) }
            if error.wasCancelled || p.code != nil { return }
        }
        await sync()
    }

    /// Woken by iOS while the app is closed.
    func background() async {
        guard isSignedIn, me != nil else { return }
        await refresh()
    }

    /// The server says something's changed, so what could have is asked for again, however recently it was.
    func heard() async {
        expire("me", [:])
        if me == nil { await open() } else { await background(); revision += 1 }
    }

    /// Fetches what isn't on the phone yet, or is getting old, in the order it's most likely to be needed.
    func sync() async {
        guard isOpen, !offline, !syncing, let me else { return }
        syncing = true
        defer { syncing = false }
        let minute = 60.0, hour = 3600.0

        let days = Days(me.zone), month = days.calendar.dateInterval(of: .month, for: .now)!.start
        let months = [0, 1].map { "calendar?date=\(days.text(days.calendar.date(byAdding: .month, value: $0, to: month)!, "yyyy-MM"))-01" }
        guard await keep(["home", "clients", "training", "nutrition", "payments", "inbox?filter=all"] + months, olderThan: minute) else { return }
        setReminders()

        // A client's plan first: it's what a gym with no signal needs.
        let clients: ClientList? = cached("clients"), training: PlanList? = me.training ? cached("training") : nil, nutrition: PlanList? = me.nutrition ? cached("nutrition") : nil
        let plans = (training?.plans ?? []).sorted { !$0.clients.isEmpty && $1.clients.isEmpty }.map { "training/\($0.id)" }
        guard await keep(plans, olderThan: 5 * minute) else { return }
        let unguided = plans.filter { path in
            guard let plan: TrainingPlan = cached(path) else { return false }
            let has = Vault.json("\(path)/guides")
            return plan.days.joined().contains { has?[$0.name] == nil }
        }
        guard await keep(unguided.map { "\($0)/guides" }, olderThan: 0, each: 3) else { return }

        let home: Home? = cached("home"), inbox: Inbox? = cached("inbox?filter=all")
        let soon = months.compactMap { cached($0) as CalendarMonth? }.flatMap(\.events).filter { abs($0.startsAt.timeIntervalSinceNow) < 7 * 24 * hour }.compactMap(\.checkInId)
        let checkIns = Array(Set((home?.toWriteUp.map(\.id) ?? []) + soon)).sorted()
        let current = (clients?.clients ?? []).filter { $0.status != "archived" }.map { "clients/\($0.id)" }
        guard await keep(current + checkIns.map { "check-ins/\($0)" }, olderThan: 2 * hour),
              await keep((nutrition?.plans ?? []).map { "nutrition/\($0.id)" } + (inbox?.items.prefix(25) ?? []).map { "inbox/\($0.id)" } + ["notifications", "profile"], olderThan: 12 * hour) else { return }
        // The last few check-ins with each, to look back at.
        let earlier = current.compactMap { cached($0) as ClientDetail? }.flatMap { $0.checkIns.filter { $0.preview != nil }.prefix(3) }.map { "check-ins/\($0.id)" }
        guard await keep(earlier, olderThan: 24 * hour) else { return }

        for url in Set((clients?.clients ?? []).compactMap(\.avatarUrl) + [me.logoUrl, me.avatarUrl].compactMap(\.self)) where !Pictures.has(url) { await Pictures.fetch(url) }
        Vault.prune()
    }

    /// Asks for these together and puts them away. False when the connection's gone, so there's no point going on.
    private func keep(_ paths: [String], olderThan age: TimeInterval, each: Int = 12) async -> Bool {
        let due = paths.filter { p in Vault.date(p).map { age == 0 || -$0.timeIntervalSinceNow > age } ?? true }
        for start in stride(from: 0, to: due.count, by: each) {
            let some = Array(due[start..<min(start + each, due.count)])
            guard let body = try? HTTP.json(["paths": some]), let data = try? await request("POST", "many", body, timeout: 60),
                  let answers = (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["answers"] as? [String: Any] else { return false }
            // Something was changed on this phone while that was on its way, so it's already out of date.
            guard waiting.isEmpty else { return false }
            for (path, answer) in answers {
                if let answer = answer as? [String: Any], let json = try? JSONSerialization.data(withJSONObject: answer) { Vault.write(path, json); seen[path] = nil } else { forget(path) }
            }
        }
        return true
    }

    /// After a change: what it could have altered gets asked for again.
    func expire(_ path: String, _ body: [String: Any?]) {
        for p in ["home", "clients", "training", "nutrition", "payments", path] + Vault.paths("calendar") + Vault.paths("inbox?") { Vault.expire(p) }
        if let c = body["clientId"] as? String { Vault.expire("clients/\(c)") }
        if path.hasPrefix("profile/") { Vault.expire("profile") }
        for kind in ["training", "nutrition"] where path.hasPrefix("\(kind)/") { Vault.expire(path.split(separator: "/").prefix(2).joined(separator: "/")) }
    }
}

private extension Array where Element == Day {
    func joined() -> [Day.Exercise] { flatMap(\.exercises) }
}
