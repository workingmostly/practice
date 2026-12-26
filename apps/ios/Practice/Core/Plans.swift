import Foundation

// Training and nutrition plans, as /api/phone/training and /api/phone/nutrition send them.

struct PlanList: Decodable {
    struct Row: Decodable, Identifiable { var id: String; var name: String; var detail: String?; var clients: [Person] }
    struct Split: Decodable, Hashable { var protein: Double; var carbs: Double; var fat: Double }
    struct Template: Decodable, Identifiable, Hashable {
        var key: String; var name: String; var detail: String?; var summary: String?; var own: Bool
        /// Nutrition only: the coach's own numbers, or how to split a day's calories.
        var calories: Int?; var protein: Int?; var carbs: Int?; var fat: Int?; var split: Split?
        var id: String { key }
    }
    var plans: [Row]
    var templates: [Template]
}

/// Someone following a plan, with their private link to it.
struct Follower: Decodable, Identifiable, Hashable {
    var id: String; var name: String; var avatarUrl: URL?; var link: URL; var send: Send?
    /// On a training plan: what they did last time on each day, and the day after the one they did most recently.
    var next: Int?; var last: [LastTime]?
    var person: Person { .init(id: id, name: name, avatarUrl: avatarUrl) }
}

struct TrainingPlan: Decodable {
    var id: String
    var name: String
    var detail: String
    var description: String?
    var webUrl: URL
    var days: [Day]
    var clients: [Follower]
    var people: [Person]
}

/// One day of a plan. Kept on the phone while it's being played, so it works without signal.
struct Day: Codable, Identifiable, Hashable {
    struct PlannedSet: Codable, Hashable { var kind: String; var reps: String; var weight: String; var time: String; var rpe: String }
    struct Exercise: Codable, Identifiable, Hashable {
        var key: String; var exerciseId: String?; var name: String; var measure: String
        var weight: Bool; var reps: Bool; var time: Bool
        var sets: [PlannedSet]; var summary: String; var restSeconds: Int?; var notes: String?; var superset: String?
        /// Its superset's letter.
        var group: String?
        var figure: Figure?
        var id: String { key }
    }
    var position: Int
    var name: String
    var detail: String
    var session: Session?
    var exercises: [Exercise]
    var id: Int { position }
    var isEmpty: Bool { session.map(\.steps.isEmpty) ?? exercises.isEmpty }
    var icon: String { session?.sport ?? "session" }
}

/// A run, ride or swim, in place of exercises.
struct Session: Codable, Hashable {
    struct Line: Codable, Hashable { var amount: String; var effort: String; var detail: String }
    struct Block: Codable, Hashable { var times: Int; var steps: [Line] }
    struct Step: Codable, Hashable {
        var amount: String
        /// 0 when it's done by distance.
        var seconds: Double
        var minutes: Double
        var effort: String; var label: String; var feels: String; var target: String?; var round: Int; var rounds: Int
    }
    var sport: String
    var name: String
    var note: String?
    var detail: String
    var blocks: [Block]
    var steps: [Step]
    var distance: Double?
    var unit: String
}

/// What a client did on a day the last time they did it.
struct LastTime: Codable, Hashable {
    struct Did: Codable, Hashable { var reps: String; var weight: String; var time: String; var done: Bool }
    struct Exercise: Codable, Hashable { var name: String; var sets: [Did] }
    var day: Int
    var session: String?
    var exercises: [Exercise]
}

/// How to do an exercise.
struct Guide: Decodable { var muscles: String; var steps: [String]; var tip: String?; var frames: [Figure]; var secs: Double; var loops: Bool }

struct NutritionPlan: Decodable {
    struct Target: Decodable, Hashable { var name: String; var amount: String }
    struct Foods: Decodable, Hashable { var label: String; var items: [String] }
    var id: String
    var name: String
    var notes: String?
    var webUrl: URL
    var calories: Int?; var protein: Int?; var carbs: Int?; var fat: Int?
    var targets: [Target]
    var foods: [Foods]
    var supplements: [String]
    var clients: [Follower]
    var people: [Person]
}
