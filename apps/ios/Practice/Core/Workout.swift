import Foundation

/// A workout under way: what's planned, what's been done, and where they've got to. It's saved on the phone after
/// every change, so closing the app or losing signal in a basement gym doesn't lose it.
struct Workout: Codable {
    struct Done: Codable, Hashable { var kind: String; var reps = ""; var weight = ""; var time = ""; var done = false }
    struct Rest: Codable, Hashable { var until: Date; var total: Double }

    /// The server saves each of these once, however often it's sent.
    var id = UUID().uuidString.lowercased()
    let planId: String
    let planName: String
    let day: Day
    let last: LastTime?
    var client: Person?
    let startedAt: Date
    var current = 0
    var sets: [[Done]]
    var rest: Rest?
    var going: Going?
    /// When they said they'd finished. Going back to it clears this.
    var endedAt: Date?

    init(plan: TrainingPlan, day: Day, client: Person?, now: Date = .now) {
        planId = plan.id; planName = plan.name; self.day = day; self.client = client; startedAt = now
        let before = plan.clients.first { $0.id == client?.id }?.last?.first { $0.day == day.position }
        last = before
        // Weights from the plan, or what was lifted last time.
        sets = day.exercises.map { x in
            let was = before?.exercises.first { $0.name == x.name }
            return x.sets.enumerated().map { i, s in
                let weight = !s.weight.isEmpty ? s.weight : was.flatMap { $0.sets.indices.contains(i) ? $0.sets[i].weight : nil } ?? ""
                return Done(kind: s.kind, weight: weight, time: s.time)
            }
        }
        if day.session != nil { going = Going(since: now, startedAt: now) }
    }

    var exercise: Day.Exercise { day.exercises[current] }
    var doneCount: Int { sets.joined().count { $0.done } }
    var total: Int { sets.joined().count }
    var isStale: Bool { Date.now.timeIntervalSince(startedAt) > 12 * 3600 }
    /// Weight times reps, for everything ticked.
    var volume: Double {
        zip(day.exercises, sets).reduce(0) { sum, pair in
            pair.0.weight && pair.0.reps ? sum + pair.1.filter(\.done).reduce(0) { $0 + (Double($1.weight) ?? 0) * (Double($1.reps) ?? 0) } : sum
        }
    }
    /// What a set's called, as on the workout's page: "Warm-up", or "Set 2" without counting any before it.
    func name(_ i: Int) -> String {
        ["warmup": "Warm-up", "drop": "Drop set", "failure": "Set to failure"][sets[current][i].kind] ?? "Set \(number(i))"
    }
    func number(_ i: Int) -> Int { i + 1 - sets[current][..<i].count { $0.kind != "working" } }
    func lastSet(_ i: Int) -> LastTime.Did? {
        guard let was = last?.exercises.first(where: { $0.name == exercise.name })?.sets, was.indices.contains(i), was[i].done else { return nil }
        return was[i]
    }

    /// The exercises in the same superset as this one, in order.
    func group(_ i: Int) -> [Int] {
        guard let id = day.exercises[i].superset else { return [i] }
        var a = i, b = i
        while a > 0, day.exercises[a - 1].superset == id { a -= 1 }
        while b < day.exercises.count - 1, day.exercises[b + 1].superset == id { b += 1 }
        return Array(a...b)
    }
    private func isOpen(_ i: Int) -> Bool { sets[i].contains { !$0.done } }

    /// Ticks a set, filling in the target if nothing was typed, then moves on the way a coach would. In a superset that's
    /// straight to the next exercise in it, with the rest after the last one. Otherwise it's a rest, and once every set
    /// is done, the next exercise shows while they get their breath back.
    mutating func tick(_ i: Int, now: Date = .now) {
        if sets[current][i].done { sets[current][i].done = false; return }
        let x = exercise, plan = x.sets.indices.contains(i) ? x.sets[i] : nil
        sets[current][i].done = true
        if x.reps, sets[current][i].reps.isEmpty { sets[current][i].reps = Self.firstNumber(plan?.reps) }
        if x.weight, sets[current][i].weight.isEmpty { sets[current][i].weight = Self.firstNumber(plan?.weight) }
        if x.time, sets[current][i].time.isEmpty { sets[current][i].time = plan?.time ?? "" }

        let g = group(current)
        if g.count > 1 {
            if let after = g.first(where: { $0 > current && isOpen($0) }) { current = after; return }
            startRest(day.exercises[g.last!].restSeconds, now)
            if let again = g.first(where: isOpen) { current = again } else { moveOn(from: g.last!) }
            return
        }
        startRest(x.restSeconds, now)
        if !isOpen(current) { moveOn(from: current) }
    }
    private mutating func moveOn(from: Int) {
        if let next = sets.indices.first(where: { $0 > from && isOpen($0) }) ?? sets.indices.first(where: isOpen) { current = next }
    }
    private mutating func startRest(_ seconds: Int?, _ now: Date) {
        rest = seconds.flatMap { $0 > 0 && doneCount < total ? Rest(until: now.addingTimeInterval(Double($0)), total: Double($0)) : nil }
    }
    /// Back to it after saying it was over. The time spent deciding doesn't count towards a run's step.
    mutating func carryOn(_ now: Date = .now) {
        if let over = endedAt, going != nil, going?.paused == nil { going?.since += now.timeIntervalSince(over); going?.stopped += now.timeIntervalSince(over) }
        endedAt = nil
    }
    mutating func addSet() { var s = sets[current].last ?? Done(kind: "working"); s.done = false; sets[current].append(s) }

    static func firstNumber(_ s: String?) -> String { s?.firstMatch(of: /\d+(?:\.\d+)?/).map { String($0.0) } ?? "" }

    /// What's saved to their record: the same as the website sends.
    func log(_ session: [String: Any]? = nil, startedAt from: Date? = nil) -> [String: Any?] {
        let entries: [[String: Any]] = session.map { [["exercise_id": NSNull(), "name": day.session?.name ?? day.name, "measure": "distance_duration", "sets": [Any](), "session": $0]] } ?? zip(day.exercises, sets).map { x, s in
            ["exercise_id": x.exerciseId ?? NSNull() as Any, "name": x.name, "measure": x.measure, "sets": s.map { ["kind": $0.kind, "reps": $0.reps, "weight": $0.weight, "time": $0.time, "done": $0.done] as [String: Any] }]
        }
        return ["id": id, "finishedAt": (endedAt ?? .now).ISO8601Format(), "clientId": client?.id, "dayPosition": day.position, "dayName": day.name, "startedAt": (from ?? startedAt).ISO8601Format(), "entries": entries]
    }
}

/// Where someone is in a run, ride or swim. The same rules as the website's session-clock.ts.
struct Going: Codable, Hashable {
    var step = 0
    /// When this step began.
    var since: Date
    /// When they stopped, if they have.
    var paused: Date?
    let startedAt: Date
    /// How long they've been stopped for in all.
    var stopped: TimeInterval = 0

    /// Time in this step, and overall, leaving out any pauses.
    func inStep(_ now: Date) -> TimeInterval { (paused ?? now).timeIntervalSince(since) }
    func overall(_ now: Date) -> TimeInterval { (paused ?? now).timeIntervalSince(startedAt) - stopped }

    mutating func go(to n: Int, _ now: Date) {
        if let p = paused { stopped += now.timeIntervalSince(p); paused = now }
        step = n; since = now
    }
    mutating func pauseOrResume(_ now: Date) {
        guard let p = paused else { paused = now; return }
        since += now.timeIntervalSince(p); stopped += now.timeIntervalSince(p); paused = nil
    }
    /// Moves past timed steps whose time is up, as many as have gone by: a phone that slept in a pocket catches up. Steps
    /// done by distance wait to be tapped. A step past the last means it's finished.
    mutating func catchUp(_ steps: [Session.Step], _ now: Date) {
        guard paused == nil else { return }
        while step < steps.count, steps[step].seconds > 0, now.timeIntervalSince(since) >= steps[step].seconds { since += steps[step].seconds; step += 1 }
    }
}

/// A length of time as a clock shows it: 4:05, or 1:04:05.
func clock(_ t: TimeInterval) -> String {
    let s = max(0, Int(t.rounded()))
    let end = String(format: "%02d", s % 60)
    return s >= 3600 ? "\(s / 3600):\(String(format: "%02d", s % 3600 / 60)):\(end)" : "\(s / 60):\(end)"
}
