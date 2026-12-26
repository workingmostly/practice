import Foundation

// What /api/phone sends back: see apps/app/src/app/api/phone.

struct Me: Decodable {
    var name: String?
    var email: String?
    var avatarUrl: URL?
    var practice: String
    var logoUrl: URL?
    var timezone: String
    var currency: String
    var training: Bool
    var nutrition: Bool
    /// Whether they set what clients eat, and not only supplements.
    var food: Bool
    var profileUrl: URL?
    var webUrl: URL
    var unread: Int
    /// They pay for Practice, or were given it.
    var pro: Bool?
    /// They were here early.
    var founder: Bool?
    /// When Practice checked they're who they say they are.
    var verifiedAt: Date?

    var zone: TimeZone { TimeZone(identifier: timezone) ?? .current }
}

/// The coach's public page, and the enquiry form on it.
struct Profile: Decodable {
    var published: Bool
    var url: URL
    var name: String
    var check: Check
    var logoUrl: URL?
    var headline: String?
    var bio: String?
    var location: String?
    var online: Bool
    var accepting: Bool
    var tags: [String]
    var tagGroups: [TagGroup]
    var mostTags: Int
    var services: [Service]
    var bookingUrl: String?
    var socials: [String: String]
    var links: [Link]
    var form: Form

    /// We've checked the practice is real and theirs.
    var verified: Bool { check.status == "verified" }

    /// `status` is unverified, pending, verified or rejected.
    struct Check: Decodable { var status: String; var evidence: String?; var askedAt: Date?; var checkedAt: Date?; var note: String? }
    struct TagGroup: Decodable { var name: String; var tags: [String] }
    struct Service: Decodable, Identifiable { var id: String; var name: String; var price: String; var on: Bool }
    struct Link: Codable, Hashable { var label: String; var url: String }
    struct Form: Codable, Equatable {
        var on: Bool
        var title: String
        var intro: String?
        var thanks: String
        var questions: [Question]
    }
    struct Question: Codable, Hashable, Identifiable {
        var id: String
        var label: String
        var type: String
        var required: Bool
        var options: [String]
        static let types = [("short", "Short answer"), ("long", "Paragraph"), ("email", "Email"), ("phone", "Phone"), ("select", "Choice")]
        /// Asked on every form, or there'd be nobody to reply to.
        var always: Bool { id == "name" || id == "email" }
    }
}

struct Person: Codable, Hashable, Identifiable {
    var id: String
    var name: String
    var avatarUrl: URL?
    var firstName: String { name.split(separator: " ").first.map(String.init) ?? name }
}

/// A way to reach someone, with the link that does it.
struct Way: Decodable, Hashable, Identifiable {
    var method: String
    var href: URL
    var id: String { method }
}

struct Seat: Decodable { var open: Bool; var note: String? }

/// The plan to train someone from.
struct Following: Decodable, Hashable { var id: String; var name: String }

struct Upcoming: Decodable, Identifiable {
    var id: String
    var title: String
    var kind: String
    var source: String
    var when: String
    var location: String?
    var meetUrl: URL?
    var client: Person?
    /// On today's sessions, when they're on a training plan.
    var program: Following?
}

/// How a number has moved: a point for each week or month, and which way the last one went.
struct Trend: Decodable {
    enum Direction: String, Decodable { case up, down, flat }
    var points: [Double]
    var direction: Direction
}

struct Home: Decodable {
    struct Stats: Decodable { var activeClients: Int; var sessionsThisWeek: Int; var sessionsDone: Int; var paidThisMonth: Int; var outstanding: Int; var outstandingCount: Int; var newEnquiries: Int }
    struct Trends: Decodable { var activeClients: Trend; var paid: Trend; var enquiries: Trend }
    struct Plans: Decodable { struct Count: Decodable { var plans: Int; var clients: Int }; var training: Count; var nutrition: Count }
    struct Enquiry: Decodable, Identifiable { var id: String; var name: String; var preview: String?; var when: String }
    struct Unwritten: Decodable, Identifiable { var id: String; var when: String; var client: Person }
    var currency: String
    var stats: Stats
    var trends: Trends
    var plans: Plans
    var upcoming: [Upcoming]
    var enquiries: [Enquiry]
    var toWriteUp: [Unwritten]
    var setupLeft: Int
}

struct Inbox: Decodable {
    struct Item: Decodable, Identifiable { var id: String; var name: String; var subject: String?; var preview: String?; var when: String; var unread: Bool; var archived: Bool }
    var items: [Item]
}

struct Message: Decodable {
    struct Answer: Decodable, Hashable { var label: String; var value: String }
    var id: String
    var kind: String
    var name: String
    var email: String?
    var subject: String?
    var body: String?
    var when: String
    var unread: Bool
    var archived: Bool
    var answers: [Answer]
    var client: Person?
    /// Already a client, so this only links the two.
    var known: Bool?
    var seat: Seat
    var reach: [Way]
}

struct ClientList: Decodable {
    struct Row: Decodable, Identifiable {
        var id: String; var name: String; var avatarUrl: URL?; var status: String; var program: String?; var programId: String?; var nutrition: String?; var next: String?; var review: Bool
    }
    var clients: [Row]
    var seat: Seat
}

struct ClientDetail: Decodable {
    struct Plan: Decodable { var id: String; var name: String; var detail: String?; var link: URL; var send: Send? }
    struct Workout: Decodable, Identifiable {
        struct Exercise: Decodable, Hashable { var name: String; var did: String? }
        var id: String; var day: String; var when: String; var minutes: Int?; var sets: Int; var volume: Int; var exercises: [Exercise]; var note: String?
    }
    struct CheckInRow: Decodable, Identifiable { var id: String; var status: String; var when: String; var preview: String? }
    struct PaymentRow: Decodable, Identifiable { var id: String; var description: String; var amount: Int; var currency: String; var status: String; var transferSent: Bool; var when: String }
    struct Waiver: Decodable { var review: Bool; var emergencyName: String?; var emergencyPhone: String? }
    var id: String
    var name: String
    var avatarUrl: URL?
    var status: String
    var goals: [String]
    var notes: String
    var email: String?
    var phone: String?
    var preferredContact: String?
    var handle: String?
    var seat: Seat
    var reach: [Way]
    var upcoming: [Upcoming]
    var program: Plan?
    var nutrition: Plan?
    var workouts: [Workout]
    var checkIns: [CheckInRow]
    var payments: [PaymentRow]
    var waiver: Waiver?
}

struct Event: Decodable, Identifiable, Hashable {
    var id: String
    var title: String
    var kind: String
    var startsAt: Date
    var endsAt: Date
    var allDay: Bool
    var location: String?
    var meetUrl: URL?
    var googleMeet: Bool
    var notes: String?
    var source: String
    var client: Person?
    var checkInId: String?
    var program: Following?
    /// When it is, in words: "Wednesday 23 December" and "11:30 – 12:30 · 1h".
    var day: String
    var time: String
}

struct CalendarMonth: Decodable {
    var today: String
    var googleConnected: Bool
    var google: GoogleStanding?
    var clients: [Person]
    var events: [Event]
}

struct CheckIn: Decodable {
    struct Earlier: Decodable, Identifiable { var id: String; var when: String; var notes: String? }
    var id: String
    var status: String
    var notes: String
    var when: String
    var meetUrl: URL?
    var client: Person?
    var previous: [Earlier]
}

struct Send: Decodable, Hashable { var href: URL; var label: String; var method: String }

struct Payment: Decodable, Identifiable {
    struct Reminder: Decodable { var text: String; var last: String?; var send: Send? }
    var id: String
    var description: String
    var amount: Int
    var currency: String
    var status: String
    var transferSent: Bool
    var reference: String?
    var when: String
    var due: String?
    /// The same day, as a date.
    var dueOn: String?
    var repeats: Bool
    var link: URL?
    var client: Person?
    var reminder: Reminder?
    var isOwed: Bool { status == "open" || status == "failed" }
}

struct Payments: Decodable {
    struct Service: Decodable, Identifiable, Hashable { var id: String; var name: String; var amount: Int; var `repeat`: String }
    var currency: String
    var paidThisMonth: Int
    var outstanding: Int
    var card: Bool
    var bank: Bool
    var clients: [Person]
    var services: [Service]
    var payments: [Payment]
}

struct Requested: Decodable { var url: URL?; var message: String?; var send: Send? }

func money(_ pence: Int, _ currency: String) -> String {
    (Decimal(pence) / 100).formatted(.currency(code: currency.uppercased()).precision(.fractionLength(pence % 100 == 0 ? 0 : 2)).locale(Locale(identifier: "en_GB")))
}

/// What the practice pays Practice, and for how many seats. A practice that was given everything has no `seats`.
struct Subscription: Decodable {
    struct Seats: Decodable {
        var free: Int; var now: Int; var least: Int; var most: Int
        /// Pence, a month.
        var each: Int; var cap: Int; var cost: Int
        /// The next bill, after any money off for referring coaches.
        var due: Int?
        var about: String
        func cost(_ room: Int) -> Int { min(max(room - free, 0) * each, cap) }
    }
    struct Bill: Decodable, Identifiable { var id: String; var day: String; var amount: Int; var paid: Bool; var link: URL? }
    var live: Bool; var unlimited: Bool; var owner: Bool
    var active: Int
    var seats: Seats?
    var card: String?
    var stripeKey: String?
    var bills: [Bill]
    var problem: String?; var pastDue: Bool?
    var endsOn: String?; var renewsOn: String?
}

/// What a coach can be told about, and what they've chosen to be.
struct AlertChoices: Decodable {
    struct Kind: Decodable, Identifiable { var id: String; var label: String; var detail: String }
    var kinds: [Kind]
    var on: [String]
}
