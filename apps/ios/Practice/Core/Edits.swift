import Foundation

// Making what's kept on the phone match a change that hasn't reached the server yet, so it shows everywhere at once.

private typealias JSON = [String: Any]

private extension [String: Any] {
    func rows(_ key: String) -> [[String: Any]] { self[key] as? [[String: Any]] ?? [] }
    mutating func each(_ key: String, id: String, _ change: (inout [String: Any]) -> Void) {
        self[key] = rows(key).map { r in var r = r; if r["id"] as? String == id { change(&r) }; return r }
    }
    mutating func remove(_ key: String, id: String) { self[key] = rows(key).filter { $0["id"] as? String != id } }
    mutating func add(_ n: Int, to key: String) { self[key] = ((self[key] as? NSNumber)?.intValue ?? 0) + n }
}

extension AppModel {
    private func edit(_ path: String, _ change: (inout JSON) -> Void) { Vault.edit(path, change); seen[path] = nil }

    func applyHere(_ method: String, _ path: String, _ fields: [String: Any?]) {
        let p = path.split(separator: "/").map(String.init), id = p.count > 1 ? p[1] : fields["id"] as? String ?? ""
        // Nothing typed is nothing there, as the server has it. Notes are always text.
        let body: JSON = Dictionary(uniqueKeysWithValues: fields.map { k, v in (k, v as? String == "" && k != "notes" ? NSNull() : v ?? NSNull()) })
        switch p[0] {
        case "clients":
            edit(path) { c in for k in ["name", "email", "phone", "preferredContact", "handle", "notes"] where body[k] != nil { c[k] = body[k] } }
            if let name = body["name"] { edit("clients") { $0.each("clients", id: id) { $0["name"] = name } } }
        case "check-ins": method == "POST" ? newCheckIn(id, body) : editCheckIn(id, body)
        case "inbox": inbox(method, id, body)
        case "payments": if let status = body["status"] as? String { payment(id, status) }
        case "events": event(method, id, body)
        case "notifications": edit(path) { $0["on"] = body["on"] }
        case "training": workout(id, body)
        case "profile": profile(id, body)
        default: break
        }
        if ["events", "payments"].contains(p[0]) { setReminders() }
    }

    // MARK: Check-ins

    private func newCheckIn(_ id: String, _ body: JSON) {
        guard let cid = body["clientId"] as? String, let c = person(cid) else { return }
        let when = inWords(.now)
        let new: JSON = ["id": id, "status": "to_review", "notes": "", "when": when, "meetUrl": NSNull(), "client": c, "previous": Vault.json("clients/\(cid)")?.rows("checkIns").filter { $0["preview"] is String }.prefix(3).map { ["id": $0["id"]!, "when": $0["when"]!, "notes": $0["preview"]!] } ?? []]
        if let data = try? JSONSerialization.data(withJSONObject: new) { Vault.write("check-ins/\(id)", data); seen["check-ins/\(id)"] = nil }
        edit("clients/\(cid)") { $0["checkIns"] = [["id": id, "status": "to_review", "when": when, "preview": NSNull()]] + $0.rows("checkIns") }
        edit("home") { $0["toWriteUp"] = [["id": id, "when": when, "client": c]] + $0.rows("toWriteUp") }
    }

    private func editCheckIn(_ id: String, _ body: JSON) {
        let client = (Vault.json("check-ins/\(id)")?["client"] as? JSON)?["id"] as? String
        edit("check-ins/\(id)") { c in for k in ["notes", "status"] where body[k] != nil { c[k] = body[k] } }
        if let client {
            edit("clients/\(client)") { $0.each("checkIns", id: id) { r in
                if let s = body["status"] { r["status"] = s }
                if let n = body["notes"] as? String { r["preview"] = n.isEmpty ? NSNull() : String(n.replacing(/\s+/, with: " ").prefix(120)) as Any }
            } }
        }
        if let s = body["status"] as? String, s == "done" || s == "missed" { edit("home") { $0.remove("toWriteUp", id: id) } }
    }

    // MARK: Inbox

    private func inbox(_ method: String, _ id: String, _ body: JSON) {
        let lists = ["all", "unread", "archived"].map { "inbox?filter=\($0)" }
        let item = lists.lazy.compactMap { Vault.json($0)?.rows("items").first { $0["id"] as? String == id } }.first
        let unread = item?["unread"] as? Bool == true
        var less = 0
        if method == "DELETE" {
            for l in lists { edit(l) { $0.remove("items", id: id) } }
            edit("home") { $0.remove("enquiries", id: id) }
            if unread { less = 1 }
        } else if let read = body["read"] as? Bool {
            edit("inbox/\(id)") { $0["unread"] = !read }
            for l in lists { edit(l) { $0.each("items", id: id) { $0["unread"] = !read } } }
            if read { edit(lists[1]) { $0.remove("items", id: id) }; edit("home") { $0.remove("enquiries", id: id) } }
            if read == unread { less = read ? 1 : -1 }
        } else if let archived = body["archived"] as? Bool {
            edit("inbox/\(id)") { $0["archived"] = archived }
            for l in lists { edit(l) { $0.remove("items", id: id) } }
            if var item {
                item["archived"] = archived
                edit(archived ? lists[2] : lists[0]) { $0["items"] = [item] + $0.rows("items") }
            }
            if unread { less = archived ? 1 : -1 }
        }
        if less != 0 { edit("me") { $0["unread"] = max(0, ($0["unread"] as? Int ?? 0) - less) }; keepMe() }
    }

    // MARK: Profile

    /// The same names go both ways, except for which services are showing.
    private func profile(_ part: String, _ body: JSON) {
        edit("profile") { p in
            if part == "form" { p["form"] = body; return }
            for (k, v) in body where p.keys.contains(k) { p[k] = v }
            if let showing = body["showing"] as? [String] { p["services"] = p.rows("services").map { s in var s = s; s["on"] = showing.contains(s["id"] as? String ?? ""); return s } }
        }
        if let name = body["name"] as? String { edit("me") { $0["practice"] = name }; keepMe() }
    }

    // MARK: Payments

    private func payment(_ id: String, _ status: String) {
        let owed = ["open", "failed"]
        guard let old = Vault.json("payments")?.rows("payments").first(where: { $0["id"] as? String == id }), let was = old["status"] as? String, was != status, let amount = old["amount"] as? Int else { return }
        edit("payments") {
            $0.each("payments", id: id) { $0["status"] = status; $0["transferSent"] = false; if status == "paid" { $0["reminder"] = NSNull() } }
            if status == "paid", owed.contains(was) { $0.add(-amount, to: "outstanding"); $0.add(amount, to: "paidThisMonth") }
            if status == "open", was == "paid" { $0.add(amount, to: "outstanding"); $0.add(-amount, to: "paidThisMonth") }
        }
        edit("home") { h in
            var s = h["stats"] as? JSON ?? [:]
            let more = status == "paid" && owed.contains(was) ? 1 : status == "open" && was == "paid" ? -1 : 0
            s.add(amount * more, to: "paidThisMonth"); s.add(-amount * more, to: "outstanding"); s.add(-more, to: "outstandingCount")
            h["stats"] = s
        }
        if let c = (old["client"] as? JSON)?["id"] as? String { edit("clients/\(c)") { $0.each("payments", id: id) { $0["status"] = status; $0["transferSent"] = false } } }
    }

    // MARK: Calendar

    private func event(_ method: String, _ id: String, _ body: JSON) {
        let old = Vault.paths("calendar").lazy.compactMap { Vault.json($0)?.rows("events").first { $0["id"] as? String == id } }.first ?? Vault.json("events/\(id)")
        for m in Vault.paths("calendar") { edit(m) { $0.remove("events", id: id) } }
        edit("home") { $0.remove("upcoming", id: id) }
        guard method != "DELETE" else { forget("events/\(id)"); return }

        guard let me, let date = body["date"] as? String, let start = body["start"] as? String, let minutes = body["minutes"] as? Int else { return }
        let days = Days(me.zone), whole = body["allDay"] as? Bool == true
        let t = start.split(separator: ":").compactMap { Int($0) }, midnight = days.date(date)
        let from = whole ? midnight : days.calendar.date(bySettingHour: t[0], minute: t[1], second: 0, of: midnight)!
        let to = whole ? days.add(max(1, minutes / 1440), midnight) : from.addingTimeInterval(Double(minutes) * 60)
        let kind = body["kind"] as? String ?? "session", client = (body["clientId"] as? String).flatMap(person)
        let row = (body["clientId"] as? String).flatMap { id in Vault.json("clients")?.rows("clients").first { $0["id"] as? String == id } }
        var program: Any = NSNull()
        if kind == "session", let pid = row?["programId"] as? String, let name = row?["program"] as? String { program = ["id": pid, "name": name] }
        let typed = (body["title"] as? String ?? "").trimmingCharacters(in: .whitespaces)
        let title = !typed.isEmpty ? typed : "\(kind == "check_in" ? "Check-in" : kind == "consult" ? "Consult" : "Session"): \(client?["name"] as? String ?? "client")"
        let words = span(from, to, whole, days)
        var e: JSON = old ?? ["googleMeet": false, "source": "practice", "checkInId": NSNull()]
        e.merge(["id": id, "title": title, "kind": kind, "startsAt": from.ISO8601Format(), "endsAt": to.ISO8601Format(), "allDay": whole, "location": body["location"] ?? NSNull(), "meetUrl": body["meetUrl"] ?? NSNull(),
                 "notes": body["notes"] as? String == "" ? NSNull() : body["notes"] ?? NSNull(), "client": client ?? NSNull() as Any, "program": program, "day": words.0, "time": words.1]) { $1 }
        for m in Vault.paths("calendar") {
            // Each holds the six weeks around its month.
            let first = days.monday(days.date(String(m.suffix(10))))
            if from < days.add(42, first), to > first { edit(m) { $0["events"] = $0.rows("events") + [e] } }
        }
        if let data = try? JSONSerialization.data(withJSONObject: e) { Vault.write("events/\(id)", data); seen["events/\(id)"] = nil }

        guard to > .now, from < days.add(7, .now) else { return }
        var starts: [String: Date] = [:]
        for m in Vault.paths("calendar") { if let c: CalendarMonth = cached(m) { for x in c.events { starts[x.id] = x.startsAt } } }
        edit("home") { h in
            let new: JSON = ["id": id, "title": title, "kind": kind, "source": e["source"] ?? "practice", "when": inWords(from), "location": e["location"]!, "meetUrl": e["meetUrl"]!, "client": e["client"]!, "program": days.calendar.isDateInToday(from) ? program : NSNull()]
            h["upcoming"] = (h.rows("upcoming") + [new]).sorted { (starts[$0["id"] as? String ?? ""] ?? .distantFuture) < (starts[$1["id"] as? String ?? ""] ?? .distantFuture) }
        }
    }

    // MARK: Workouts

    /// Next time they train, this is what they did last time.
    private func workout(_ plan: String, _ body: JSON) {
        guard let cid = body["clientId"] as? String, let day = body["dayPosition"] as? Int, let entries = body["entries"] as? [JSON] else { return }
        func done(_ e: JSON) -> [JSON] { e.rows("sets").filter { $0["done"] as? Bool == true } }
        func number(_ s: JSON, _ k: String) -> Double { Double(s[k] as? String ?? "") ?? 0 }
        edit("training/\(plan)") { t in
            let days = t.rows("days").count
            t.each("clients", id: cid) { c in
                let new: JSON = ["day": day, "session": NSNull(), "exercises": entries.filter { $0["session"] == nil }.map { ["name": $0["name"] ?? "", "sets": $0.rows("sets")] }]
                c["last"] = c.rows("last").filter { $0["day"] as? Int != day } + [new]
                c["next"] = days > 1 ? (day + 1) % days as Any : NSNull()
            }
        }
        let from = (body["startedAt"] as? String).flatMap { try? Date($0, strategy: .iso8601) } ?? .now
        let to = (body["finishedAt"] as? String).flatMap { try? Date($0, strategy: .iso8601) } ?? .now
        let minutes = Int((to.timeIntervalSince(from) / 60).rounded())
        let row: JSON = [
            "id": body["id"] ?? UUID().uuidString, "day": body["dayName"] ?? "Workout", "when": inWords(to), "minutes": minutes > 0 ? minutes as Any : NSNull(), "note": NSNull(),
            "sets": entries.reduce(0) { $0 + done($1).count }, "volume": Int(entries.reduce(0.0) { $0 + done($1).reduce(0) { $0 + number($1, "weight") * number($1, "reps") } }),
            "exercises": entries.map { e in
                let did = done(e).map { s in
                    let r = s["reps"] as? String ?? "", w = s["weight"] as? String ?? "", t = s["time"] as? String ?? ""
                    return !r.isEmpty ? (w.isEmpty ? r : "\(w)×\(r)") : [w.isEmpty ? "" : "\(w) kg", t].filter { !$0.isEmpty }.joined(separator: " ")
                }.joined(separator: ", ")
                return ["name": e["name"] ?? "", "did": did.isEmpty ? NSNull() : did as Any]
            },
        ]
        edit("clients/\(cid)") { $0["workouts"] = [row] + $0.rows("workouts") }
    }

    // MARK: Words

    private func person(_ id: String) -> JSON? {
        let c = Vault.json("clients")?.rows("clients").first { $0["id"] as? String == id }
        return c.map { ["id": id, "name": $0["name"] ?? "", "avatarUrl": $0["avatarUrl"] ?? NSNull()] }
    }

    /// "Today 18:00", "Tomorrow 09:30", "Wed 16 Dec 07:00": the same as the server's formatWhen.
    private func inWords(_ d: Date) -> String {
        let days = Days(me?.zone ?? .current), c = days.calendar
        return "\(c.isDateInToday(d) ? "Today" : c.isDateInTomorrow(d) ? "Tomorrow" : days.text(d, "EEE d MMM")) \(days.text(d, "HH:mm"))"
    }

    /// The same as the server's eventWhen.
    private func span(_ from: Date, _ to: Date, _ whole: Bool, _ days: Days) -> (String, String) {
        let last = max(from, to.addingTimeInterval(-1)), one = days.calendar.isDate(from, inSameDayAs: last)
        if whole { return (one ? days.text(from, "EEEE d MMMM") : "\(days.text(from, "EEE d MMM")) – \(days.text(last, "EEE d MMM"))", "All day") }
        if !one { return ("\(days.text(from, "EEE d MMM, HH:mm")) –", days.text(to, "EEE d MMM, HH:mm")) }
        let m = Int(to.timeIntervalSince(from) / 60), h = m / 60
        let long = [h > 0 ? "\(h)h" : "", m % 60 > 0 ? "\(m % 60)\(h > 0 ? "m" : " min")" : ""].filter { !$0.isEmpty }.joined(separator: " ")
        return (days.text(from, "EEEE d MMMM"), "\(days.text(from, "HH:mm")) – \(days.text(to, "HH:mm")) · \(long)")
    }
}
