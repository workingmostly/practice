import SwiftUI

/// Days in the practice's own time zone, wherever the phone is: "2026-12-26" in and out.
struct Days {
    let calendar: Calendar
    init(_ zone: TimeZone) {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = zone
        c.locale = Locale(identifier: "en_GB")
        c.firstWeekday = 2
        calendar = c
    }
    func key(_ d: Date) -> String {
        let p = calendar.dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", p.year!, p.month!, p.day!)
    }
    func date(_ key: String) -> Date {
        let p = key.split(separator: "-").compactMap { Int($0) }
        return calendar.date(from: DateComponents(year: p[0], month: p[1], day: p[2]))!
    }
    func add(_ n: Int, _ d: Date) -> Date { calendar.date(byAdding: .day, value: n, to: d)! }
    func monday(_ d: Date) -> Date { calendar.dateInterval(of: .weekOfYear, for: d)!.start }
    func between(_ a: Date, _ b: Date) -> Int { calendar.dateComponents([.day], from: a, to: b).day ?? 0 }
    /// The month to ask for to see a day. The server sends the six weeks around a month, which covers any week that touches it.
    func month(_ d: Date) -> Date { add(3, monday(d)) }
    func text(_ d: Date, _ format: String) -> String {
        let key = calendar.timeZone.identifier + format
        if let f = Self.formats[key] { return f.string(from: d) }
        let f = DateFormatter()
        f.calendar = calendar; f.locale = calendar.locale; f.timeZone = calendar.timeZone; f.dateFormat = format
        Self.formats[key] = f
        return f.string(from: d)
    }
    /// Slow to make and quick to use, so each is made once.
    private static var formats: [String: DateFormatter] = [:]
}

/// Weeks to swipe through, and the days under them: one at a time, or all seven side by side.
struct CalendarScreen: View {
    @Environment(AppModel.self) private var app
    @State private var chosen: Date?
    @AppStorage("googleNotNow") private var notNow = false
    @AppStorage("calendarWeek") private var week = Device.isPad
    @State private var place = Place()

    var body: some View {
        let days = Days(app.me?.zone ?? .current)
        let today = days.calendar.startOfDay(for: .now)
        let day = chosen ?? today
        let monday = days.monday(day)
        let month = days.month(day)
        let start = days.monday(today)
        let title = days.text(month, days.calendar.isDate(month, equalTo: today, toGranularity: .year) ? "MMMM" : "MMM yyyy")
        let google = place.google
        let nth = days.between(start, day)
        // Another week, same day of it.
        let weeks = Binding { days.between(start, monday) / 7 } set: { chosen = days.add(days.between(monday, day) + $0 * 7, start) }
        return VStack(spacing: 0) {
            WeekStrip(days: days, today: today, chosen: day, whole: week, week: weeks, events: place.events) { d in
                withAnimation(.snappy) { chosen = d; week = false }
            }
            if let google { GoogleStrip(google: google) }
            // The same three years as the weeks, a day or a week to a page.
            if week {
                Pager(pages: WeekStrip.weeks, reach: 26, page: weeks) { n in CalendarPage(days: days, today: today, first: n * 7, count: 7, showing: n == weeks.wrappedValue, place: place) }
                    .ignoresSafeArea(edges: .bottom).transition(.opacity)
            } else {
                Pager(pages: WeekStrip.weeks.lowerBound * 7...WeekStrip.weeks.upperBound * 7 + 6, reach: 60, page: .init(get: { nth }, set: { chosen = days.add($0, start) })) { n in
                    CalendarPage(days: days, today: today, first: n, count: 1, showing: n == nth, place: place)
                }
                .ignoresSafeArea(edges: .bottom).transition(.opacity)
            }
        }
        .background(Color.card)
        .onChange(of: day, initial: true) { app.day = day }
        .navigationTitle(title).toolbarTitleDisplayMode(.inline).toolbar(removing: .title)
        .toolbar {
            // The month goes back to today. It sits where Inbox's title does, which can't be tapped.
            ToolbarItem(placement: .topBarLeading) {
                Button { withAnimation { chosen = today } } label: { Text(title).font(.greeting).kerning(-0.8).foregroundStyle(Color.ink).lineLimit(1).fixedSize().contentShape(.rect) }
                    .buttonStyle(.plain).padding(.leading, 6).accessibilityAddTraits(.isHeader).accessibilityHint(day == today ? "" : "Goes back to today")
            }
            .sharedBackgroundVisibility(.hidden)
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    // A week opens on the first thing in it, wherever the day was.
                    if !week { place.y = nil }
                    withAnimation(.snappy) { week.toggle() }
                } label: { Label(week ? "Day view" : "Week view", systemImage: week ? "calendar.day.timeline.left" : "rectangle.split.3x1") }
            }
            // Once the strip under the week has gone.
            if let google, google.state != .off || (notNow && google.owner && google.available) { ToolbarItem(placement: .topBarTrailing) { GoogleButton(google: google) } }
            ToolbarItem(placement: .topBarTrailing) { AddButton(what: .event, label: "New event") }
        }
    }
}

/// Pages to swipe between. Every one it holds is gone through on each swipe, so it holds only those nearby. It moves
/// on to the next lot when it's out of sight, or left alone near the end of them, as doing so would cut a swipe short.
private struct Pager<Content: View>: View {
    let pages: ClosedRange<Int>
    /// How many either way.
    let reach: Int
    @Binding var page: Int
    @ViewBuilder let content: (Int) -> Content
    @State private var home: Int?
    var body: some View {
        // Further than it reaches, such as back to today from months away, is a fresh start from there.
        let middle = home.flatMap { abs($0 - page) < reach ? $0 : nil } ?? page
        TabView(selection: $page) {
            ForEach(max(pages.lowerBound, middle - reach)...min(pages.upperBound, middle + reach), id: \.self) { content($0) }
        }
        .tabViewStyle(.page(indexDisplayMode: .never)).id(middle)
        .onChange(of: page, initial: true) { if home != middle { home = middle } }
        .task(id: page) {
            guard abs(middle - page) > reach - 5 else { return }
            try? await Task.sleep(for: .seconds(1.5))
            if !Task.isCancelled { home = page }
        }
        .onDisappear { home = page }
    }
}

/// Stops the hours gliding from a scroll as soon as they're touched. Otherwise the touch can only be more scrolling, and a
/// swipe to the next day does nothing.
private struct StopsGliding: UIGestureRecognizerRepresentable {
    let place: Place
    func makeUIGestureRecognizer(context: Context) -> Recognizer {
        let g = Recognizer()
        g.place = place
        g.cancelsTouchesInView = false; g.delaysTouchesEnded = false; g.delegate = g
        return g
    }

    /// Only here to be told of a touch before anything else is. It never takes one.
    final class Recognizer: UIGestureRecognizer, UIGestureRecognizerDelegate {
        fileprivate weak var place: Place?
        func gestureRecognizer(_ g: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
            let hours = sequence(first: touch.view) { $0?.superview }.lazy.compactMap { $0 as? UIScrollView }.first
            if let hours, hours.isDecelerating { hours.setContentOffset(hours.contentOffset, animated: false); place?.stopped = .now }
            return false
        }
    }
}

/// A day or a week to swipe to, counted in days from this Monday.
private struct CalendarPage: View {
    let days: Days
    let today: Date
    let first: Int, count: Int
    /// The page on screen, not waiting to either side.
    let showing: Bool
    let place: Place
    var body: some View {
        let start = days.monday(today)
        let dates = (first..<first + count).map { days.add($0, start) }
        Load(path: "calendar?date=\(days.text(days.month(dates[0]), "yyyy-MM"))-01", shape: .day, shared: true) { (cal: CalendarMonth) in
            HoursView(days: days, dates: dates, today: dates.firstIndex(of: today), showing: showing, place: place, events: cal.events.filter { $0.startsAt < days.add(1, dates.last!) && $0.endsAt > dates[0] })
                // The dots go by the page that's showing, not the ones waiting either side.
                .onChange(of: showing ? cal.events : nil, initial: true) { _, new in if let new, new != place.events { place.events = new } }
                .onChange(of: showing ? cal.google : nil, initial: true) { _, new in if let new { place.google = new } }
        }
    }
}

/// What the pages share. How far down the hours they've scrolled is one: every day keeps to it, so 10:00 is level from one to the next as they're swiped.
@Observable private final class Place {
    var y: CGFloat?
    /// The same, while a finger's still moving it. The pages to either side needn't follow until it stops.
    @ObservationIgnored var moving: CGFloat?
    /// When a touch last stopped it gliding. That's all a tap then was for.
    @ObservationIgnored var stopped = Date.distantPast
    /// How much of the day fits above the tab bar.
    @ObservationIgnored var tall: CGFloat = 0
    /// What the dots under each day come from. Kept while the next month loads, so the week never blinks.
    var events: [Event] = []
    var google: GoogleStanding?
}

/// A day, hour by hour, or the seven of a week side by side.
private struct HoursView: View {
    let days: Days
    let dates: [Date]
    /// Which of them is today.
    let today: Int?
    /// The page on screen, not waiting to either side.
    let showing: Bool
    let place: Place
    let events: [Event]
    @Environment(AppModel.self) private var app
    @ScaledMetric(relativeTo: .subheadline) private var roomy: CGFloat = 56
    @ScaledMetric(relativeTo: .caption) private var margin: CGFloat = 62
    @State private var position = ScrollPosition()
    @State private var allDay: CGFloat = 0
    @State private var wide: CGFloat = 0

    /// A week's days line up with the ones at the top, and need the room.
    static func weekGutter(_ desk: Bool) -> CGFloat { desk ? 62 : 46 }
    static func weekEdge(_ desk: Bool) -> CGFloat { desk ? 12 : 6 }
    @Environment(\.onDesk) private var desk
    private var week: Bool { dates.count > 1 }
    /// Seven on a phone, with only room for a name in each.
    private var narrow: Bool { week && (wide - gutter - edge) / 7 < 92 }
    /// How far in the events start, past the times.
    private var gutter: CGFloat { week ? Self.weekGutter(desk) : margin }
    /// A week's words can't grow much, so nor do its hours.
    private var hour: CGFloat { week ? min(roomy, 64) : roomy }
    private var edge: CGFloat { week ? Self.weekEdge(desk) : 12 }

    private struct Block: Identifiable { let event: Event; let day: Int, from: CGFloat, to: CGFloat; var column = 0, columns = 1; var id: String { "\(event.id) \(day)" } }
    /// Something for the whole of a day, or several.
    private struct Bar: Identifiable { let event: Event; let from: Int, to: Int, lane: Int; var id: String { event.id } }

    var body: some View {
        let bars = bars
        let blocks = dates.indices.flatMap { n in blocks(events.filter { on($0, dates[n]) && !whole($0, dates[n]) }, n) }
        // How far all-day events push the hours down.
        let above = bars.isEmpty ? 0 : allDay
        VStack(spacing: 0) {
            if !bars.isEmpty {
                let tall: CGFloat = week ? 24 : 32, gap: CGFloat = week ? 3 : 4, left = week ? gutter : 16, right = week ? edge : 16
                GeometryReader { g in
                    let wide = (g.size.width - left - right) / CGFloat(dates.count)
                    ForEach(bars) { b in
                        NavigationLink(value: Route.event(b.event.id)) {
                            EventBlock(event: b.event, detail: nil, small: narrow, who: week).frame(width: max(wide * CGFloat(b.to - b.from + 1) - (week ? 3 : 0), 0), height: tall)
                        }
                        .buttonStyle(.plain).offset(x: left + wide * CGFloat(b.from), y: (tall + gap) * CGFloat(b.lane))
                    }
                }
                .frame(height: (tall + gap) * CGFloat((bars.map(\.lane).max() ?? 0) + 1) - gap)
                .padding(.vertical, week ? 6 : 8).dynamicTypeSize(...DynamicTypeSize.xxLarge)
                .overlay(alignment: .bottom) { Color.line.frame(height: 1) }
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { allDay = $0 }
            }
            ScrollView {
                ZStack(alignment: .topLeading) {
                    HourLines(hour: hour, inset: week && !desk ? 8 : 16)
                        // Tapping an hour adds an event there. One place to tap, as a button for each would be 168 for a week.
                        .contentShape(.rect)
                        .onTapGesture { at in
                            guard place.stopped.timeIntervalSinceNow < -0.5 else { return }
                            let column = (at.x - gutter) / max((wide - gutter - edge) / CGFloat(dates.count), 1)
                            app.add(.event, at: start(min(max(Int(at.y / hour), 0), 23), min(max(Int(column), 0), dates.count - 1)))
                        }
                        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { wide = $0 }
                        // VoiceOver has the plus for a week.
                        .accessibilityHidden(week)
                        .accessibilityChildren {
                            if !week { VStack(spacing: 0) { ForEach(0..<24, id: \.self) { h in Button(String(format: "New event at %02d:00", h)) { app.add(.event, at: start(h, 0)) }.frame(maxWidth: .infinity).frame(height: hour) } } }
                        }
                    GeometryReader { g in
                        let wide = (g.size.width - gutter - edge) / CGFloat(dates.count)
                        if week {
                            ForEach(dates.indices, id: \.self) { n in Color.line.frame(width: 1).offset(x: gutter + wide * CGFloat(n) - 2) }.allowsHitTesting(false)
                        }
                        // Fills in where the new one will go.
                        if let new = app.adding?.at, let n = dates.firstIndex(where: { new >= $0 && new < days.add(1, $0) }) {
                            RoundedRectangle(cornerRadius: week ? 7 : 11, style: .continuous).fill(Color.soft).frame(width: max(wide - (week ? 3 : 4), 0), height: hour - 5)
                                .offset(x: gutter + wide * CGFloat(n), y: at(new, n).rounded(.down) * hour + 3).allowsHitTesting(false)
                        }
                        ForEach(blocks) { b in
                            let each = wide / CGFloat(b.columns)
                            NavigationLink(value: Route.event(b.event.id)) {
                                EventBlock(event: b.event, detail: b.to - b.from >= 0.7 ? detail(b.event) : nil, long: b.to - b.from > (week ? 0.9 : 1.2), small: narrow, who: week)
                                    .frame(width: max(each - (week ? 3 : 4), 0), height: max((b.to - b.from) * hour - 5, week ? 20 : 26))
                            }
                            .buttonStyle(.plain)
                            .offset(x: gutter + wide * CGFloat(b.day) + each * CGFloat(b.column), y: b.from * hour + 3)
                        }
                        if let today {
                            TimelineView(.everyMinute) { t in
                                HStack(spacing: 0) { Circle().frame(width: 9, height: 9); Rectangle().frame(height: 2) }
                                    .foregroundStyle(Color.now).frame(width: week ? wide + 5 : g.size.width - gutter + 1)
                                    .offset(x: gutter + wide * CGFloat(today) - (week ? 6 : 9), y: at(t.date, today) * hour - 4.5)
                            }
                            .allowsHitTesting(false).accessibilityHidden(true)
                        }
                    }
                }
            }
            .scrollPosition($position).gesture(StopsGliding(place: place))
            .onScrollPhaseChange { _, new in if showing, new == .idle, let y = place.moving { place.y = y; place.moving = nil } else if new == .interacting { place.moving = place.y } }
            .onScrollGeometryChange(for: CGFloat.self) { $0.contentOffset.y } action: { _, y in if showing, place.moving != nil { place.moving = y - above } }
            .onScrollGeometryChange(for: CGFloat.self) { $0.containerSize.height - $0.contentInsets.bottom } action: { _, tall in place.tall = tall }
            // Gets into place before it's swiped to, so nothing moves once it's here.
            .onChange(of: showing ? nil : place.y) { settle(blocks, above) }
            .onChange(of: above) { settle(blocks, above) }
            .onAppear { settle(blocks, above) }
        }
        .dynamicTypeSize(...(narrow ? DynamicTypeSize.large : week ? .xLarge : .accessibility1))
    }

    private func on(_ e: Event, _ day: Date) -> Bool { e.startsAt < days.add(1, day) && e.endsAt > day }
    private func whole(_ e: Event, _ day: Date) -> Bool { e.allDay || (e.startsAt <= day && e.endsAt >= days.add(1, day)) }
    /// Each on the first line with room for it.
    private var bars: [Bar] {
        var done: [Bar] = [], ends: [Int] = []
        for e in events.sorted(by: { ($0.startsAt, $1.endsAt) < ($1.startsAt, $0.endsAt) }) {
            let has = dates.indices.filter { on(e, dates[$0]) && whole(e, dates[$0]) }
            guard let from = has.first, let to = has.last else { continue }
            let lane = ends.firstIndex { $0 < from } ?? ends.count
            if lane == ends.count { ends.append(to) } else { ends[lane] = to }
            done.append(Bar(event: e, from: from, to: to, lane: lane))
        }
        return done
    }

    private func start(_ h: Int, _ n: Int) -> Date { days.calendar.date(bySettingHour: h, minute: 0, second: 0, of: dates[n]) ?? dates[n] }

    /// Where the other pages are, unless that would hide everything on this one.
    private func settle(_ blocks: [Block], _ above: CGFloat) {
        let y = place.y.flatMap { inView(blocks, above) ? $0 : nil } ?? opening(blocks, above)
        if showing, place.y != y { place.y = y }
        position.scrollTo(y: max(y + above, 0))
    }
    /// Whether there's anything to see without scrolling, and more than a sliver of it. An empty day has nothing to miss.
    /// A week shows its earliest too, or a morning on one day could go unseen behind the rest.
    private func inView(_ blocks: [Block], _ above: CGFloat) -> Bool {
        guard let y = place.y else { return false }
        if week, let first = blocks.map(\.from).min(), first * hour < y + above { return false }
        let things = blocks.map { ($0.from, $0.to) } + (today.map { [(at(.now, $0), at(.now, $0))] } ?? [])
        return things.isEmpty || things.contains { $0.1 * hour > y + above + 20 && $0.0 * hour < y + place.tall - 20 }
    }
    /// The first thing happening, or the working day.
    private func opening(_ blocks: [Block], _ above: CGFloat) -> CGFloat {
        let first = blocks.map(\.from).min() ?? 9 // an hour before, for room
        let y = max(min(first, today.map { at(.now, $0) } ?? 24).rounded(.down) - 1, 0) * hour - above
        return place.tall > 0 ? min(y, max(24 * hour - place.tall, 0)) : y
    }
    private func detail(_ e: Event) -> String {
        let place = e.location?.isEmpty == false ? e.location : e.meetUrl != nil ? "Video call" : nil
        return [days.text(e.startsAt, "HH:mm"), place].compactMap(\.self).joined(separator: " · ")
    }
    /// Hours into the day, by the clock.
    private func at(_ d: Date, _ n: Int) -> CGFloat {
        let day = dates[n]
        if d <= day { return 0 }
        if d >= days.add(1, day) { return 24 }
        let c = days.calendar.dateComponents([.hour, .minute], from: d)
        return CGFloat(c.hour!) + CGFloat(c.minute!) / 60
    }
    /// Events at the same time go side by side.
    private func blocks(_ events: [Event], _ n: Int) -> [Block] {
        var done: [Block] = [], group: [Block] = [], ends: [CGFloat] = []
        func close() { done += group.map { var b = $0; b.columns = ends.count; return b }; group = []; ends = [] }
        for e in events.sorted(by: { ($0.startsAt, $1.endsAt) < ($1.startsAt, $0.endsAt) }) {
            let from = at(e.startsAt, n)
            // Short ones are drawn taller than they are, so they take up that room.
            var b = Block(event: e, day: n, from: from, to: max(at(e.endsAt, n), from + 0.45))
            if let last = ends.max(), last <= from { close() }
            if let free = ends.firstIndex(where: { $0 <= from }) { b.column = free; ends[free] = b.to } else { b.column = ends.count; ends.append(b.to) }
            group.append(b)
        }
        close()
        return done
    }
}

/// A line and a time for each hour.
private struct HourLines: View {
    let hour: CGFloat
    let inset: CGFloat
    var body: some View {
        VStack(spacing: 0) {
            ForEach(0..<24, id: \.self) { h in
                Text(String(format: "%02d:00", h)).font(.tiny).foregroundStyle(Color.faint).monospacedDigit().padding(.top, 6).padding(.leading, inset)
                    .frame(maxWidth: .infinity, minHeight: hour, maxHeight: hour, alignment: .topLeading)
                    // Just above the hour, so it slides under the week rather than doubling the line there.
                    .overlay(alignment: .top) { if h > 0 { Color.line.frame(height: 1).offset(y: -1) } }
            }
        }
    }
}

/// An event on the day: its colour down the side, as on the website.
private struct EventBlock: View {
    let event: Event
    let detail: String?
    /// Long enough that words in the middle would look lost.
    var long = false
    /// One of seven side by side. The colour says what it is, so who it's with is enough.
    var small = false
    /// In a week, who it's with, for the same reason.
    var who = false
    private static func font(_ size: CGFloat) -> Font { .custom("Geist-Medium", size: size, relativeTo: .caption2) }
    var body: some View {
        let look = Look.of(event.kind, source: event.source, client: event.client != nil)
        Group {
            if small {
                // Laid over, so words too wide are cut off at the edge rather than widening it.
                Color.clear.overlay(alignment: detail == nil ? .leading : .topLeading) {
                    Group {
                        if event.client != nil || detail == nil {
                            let name = event.client?.firstName ?? event.title
                            // Beside another there's only room for the start of it, and dots would take that.
                            ViewThatFits(in: .horizontal) { Text(name); Text(name).font(Self.font(9.5)).fixedSize() }.lineLimit(1)
                        } else { Text(event.title) }
                    }
                    .font(Self.font(11)).foregroundStyle(Color.words).padding(.leading, 5.5).padding(.vertical, detail == nil ? 0 : 4)
                }
            } else {
                VStack(alignment: .leading, spacing: 1) {
                    Text(who ? event.client?.firstName ?? event.title : event.title).font(.smallStrong).foregroundStyle(Color.words).lineLimit(1)
                    if let detail { Text(detail).font(.tinyText).foregroundStyle(Color.muted).lineLimit(1) }
                }
                .padding(.leading, 14).padding(.trailing, 8).padding(.vertical, long ? 8 : 0)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: long ? .topLeading : .leading)
            }
        }
        .background { look.key.overlay { RoundedRectangle(cornerRadius: small ? 5 : 9, style: .continuous).fill(look.ground).padding(.leading, small ? 3 : 4) } }
        .clipShape(.rect(cornerRadius: small ? 6 : 11, style: .continuous)).contentShape(.rect)
        .accessibilityElement(children: .ignore).accessibilityLabel([look.label, event.title, event.allDay ? "All day" : event.time, event.location].compactMap(\.self).joined(separator: ", "))
    }
}

/// The week along the top, the same whether a day or all of it is below. The dates line up with a week's columns.
private struct WeekStrip: View {
    let days: Days
    let today: Date
    let chosen: Date
    /// All seven are on show below.
    let whole: Bool
    /// Counted from this one.
    @Binding var week: Int
    let events: [Event]
    let pick: (Date) -> Void
    /// A year back and two ahead.
    static let weeks = -52...104

    var body: some View {
        Pager(pages: Self.weeks, reach: 26, page: $week) { n in
            // Only the ones either side of it are about to be seen.
            WeekDates(days: days, today: today, week: n, chosen: abs(n - week) < 2 ? chosen : nil, whole: whole, events: abs(n - week) < 2 ? events : [], pick: pick)
        }
        .animation(.snappy, value: chosen)
        .frame(height: 88).dynamicTypeSize(...DynamicTypeSize.xLarge)
        .overlay(alignment: .bottom) { Color.line.frame(height: 1) }
    }
}

private struct WeekDates: View {
    let days: Days
    let today: Date
    let week: Int
    let chosen: Date?
    let whole: Bool
    let events: [Event]
    let pick: (Date) -> Void
    @Environment(\.onDesk) private var desk

    var body: some View {
        let monday = days.add(week * 7, days.monday(today))
        HStack(spacing: 0) { ForEach(0..<7, id: \.self) { cell(days.add($0, monday)) } }
            .padding(.leading, HoursView.weekGutter(desk)).padding(.trailing, HoursView.weekEdge(desk))
    }

    private func cell(_ d: Date) -> some View {
        let next = days.add(1, d)
        let kinds = events.filter { !($0.source == "google" && $0.kind == "other" && $0.client == nil) && $0.startsAt < next && $0.endsAt > d }
        let on = d == chosen
        return Button { pick(d) } label: {
            VStack(spacing: 4) {
                Text(days.text(d, "EEEEE")).font(.smallStrong).foregroundStyle(on ? Color.onInk.opacity(0.65) : .muted)
                Text(days.text(d, "d")).font(.heading).monospacedDigit().foregroundStyle(on ? Color.onInk : d == today ? .accent : .words)
                HStack(spacing: 3) {
                    ForEach(kinds.prefix(3)) { Circle().fill(Look.of($0.kind, source: $0.source, client: $0.client != nil).key).frame(width: 5, height: 5) }
                }.frame(height: 5)
            }
            .frame(height: 72).frame(maxWidth: 48).background(on ? Color.ink : .clear, in: .rect(cornerRadius: 18, style: .continuous))
            .frame(maxWidth: .infinity).contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(days.text(d, "EEEE d MMMM")), \(kinds.count) \(kinds.count == 1 ? "event" : "events")")
        .accessibilityAddTraits(on ? .isSelected : []).accessibilityHint(whole ? "Opens the day" : "")
    }
}

struct EventScreen: View {
    let id: String
    @Environment(AppModel.self) private var app
    @Environment(\.openURL) private var openURL
    @State private var editing = false
    @State private var cancelling = false
    @State private var problem: Problem?

    var body: some View {
        Load(path: "events/\(id)") { (e: Event) in
            let look = Look.of(e.kind, source: e.source, client: e.client != nil)
            List {
                VStack(alignment: .leading, spacing: 10) {
                    HStack(spacing: 8) {
                        EventIcon(look: look, size: 28)
                        Text(look.label + (e.source == "google" ? " · From Google Calendar" : "")).font(.small).foregroundStyle(Color.muted)
                    }
                    Text(e.title).font(.display).kerning(-0.5).foregroundStyle(Color.words)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(e.day).font(.text).foregroundStyle(Color.words)
                        Text(e.time).font(.text).foregroundStyle(Color.muted).monospacedDigit()
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading).plain(top: 8, bottom: 16)

                if let meet = e.meetUrl {
                    HStack(spacing: 10) {
                        Button { openURL(meet) } label: { JoinLabel(url: meet) }.buttonStyle(PrimaryButton())
                        Button("Copy call link", systemImage: "link") { app.copy(meet) }.buttonStyle(RoundButton())
                    }.listRowBackground(Color.clear).listRowInsets(.init())
                }

                if let p = e.program, let c = e.client {
                    Button { app.push(.program(p.id, c)) } label: { PlayLabel("Train \(c.firstName)") }
                        .buttonStyle(PrimaryButton()).listRowBackground(Color.clear).listRowInsets(.init())
                }

                if let c = e.client {
                    Section {
                        NavigationLink(value: Route.client(c.id)) { Row(title: c.name, detail: "Client") { Avatar(name: c.name) } }.onPanel()
                        if let k = e.checkInId {
                            NavigationLink(value: Route.checkIn(k)) {
                                Row(title: "Check-in notes") { Image(systemName: "square.and.pencil").font(.system(size: 17)).foregroundStyle(Color.muted).frame(width: 40, height: 40) }
                            }.onPanel()
                        }
                    }
                }

                if let place = e.location, !place.isEmpty {
                    Section {
                        Button { open(place) } label: {
                            HStack { Text(place).font(.text).foregroundStyle(Color.words).multilineTextAlignment(.leading); Spacer(); Arrow(icon: "arrow.up.right") }.contentShape(.rect)
                        }.onPanel()
                    } header: { SectionTitle("Where") }
                }
                if let notes = e.notes, !notes.isEmpty {
                    Section { Text(notes).font(.text).foregroundStyle(Color.words).textSelection(.enabled).onPanel() } header: { SectionTitle("Notes") }
                }
                Section {
                    Button("Cancel event") { cancelling = true }.font(.text).foregroundStyle(Color.stop).onPanel()
                }
            }
            .practiceList().listSectionSpacing(20).contentMargins(.top, 0, for: .scrollContent)
            .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Edit") { editing = true }.font(.text) } }
            .sheet(isPresented: $editing) { EventForm(event: e) }
        }
        .navigationTitle("Event").navigationBarTitleDisplayMode(.inline)
        .alert("Cancel this event?", isPresented: $cancelling) {
            Button("Cancel event", role: .destructive) { cancel() }
            Button("Keep it", role: .cancel) {}
        }
        .problem($problem)
    }

    private func open(_ place: String) {
        if place.hasPrefix("http"), let url = URL(string: place) { openURL(url); return }
        openURL(URL(string: "https://maps.apple.com/")!.appending(queryItems: [.init(name: "q", value: place)]))
    }
    private func cancel() {
        Task { do { try await app.send("DELETE", "events/\(id)", say: "Event cancelled", quietly: true); app.leave(.event(id)); app.changed() } catch { problem = Problem(error) } }
    }
}

/// Adds an event, or changes one.
struct EventForm: View {
    var event: Event?
    var client: Person?
    var day: Date?
    var at: Date?
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var kind = "session"
    @State private var clientId: String?
    @State private var title = ""
    @State private var starts = Date.now
    @State private var minutes = 60
    @State private var allDay = false
    @State private var location = ""
    @State private var meet = false
    @State private var link = ""
    @State private var notes = ""
    @State private var busy = false
    @State private var problem: Problem?
    @State private var ready = false
    @State private var newId = UUID().uuidString.lowercased()

    var body: some View {
        let days = Days(app.me?.zone ?? .current)
        NavigationStack {
            Load(path: "calendar?date=\(days.text(.now, "yyyy-MM"))-01") { (cal: CalendarMonth) in form(cal, days) }
                .navigationTitle(event == nil ? "New event" : "Edit event").navigationBarTitleDisplayMode(.inline)
                .sheetButtons(save: event == nil ? "Add" : "Save", busy: busy, disabled: clientId == nil && title.trimmingCharacters(in: .whitespaces).isEmpty) { save(days) }
                .problem($problem)
        }
        .onAppear { if !ready { fill(days); ready = true } }
    }

    private func form(_ cal: CalendarMonth, _ days: Days) -> some View {
        Form {
            Section {
                Choice("Type", $kind, ["session", "check_in", "consult", "other"].map { ($0, Look.of($0).label) }).onPanel()
                Picker("Client", selection: $clientId) {
                    Text("No one").tag(String?.none)
                    ForEach(people(cal)) { Text($0.name).tag(Optional($0.id)) }
                }.pickerStyle(.navigationLink).onPanel()
                TextField(suggested(cal), text: $title).onPanel()
            }
            Section {
                Toggle("All day", isOn: $allDay).tint(.go).onPanel()
                DatePicker("Starts", selection: $starts, displayedComponents: allDay ? .date : [.date, .hourAndMinute]).environment(\.timeZone, days.calendar.timeZone).environment(\.calendar, days.calendar).environment(\.locale, Locale(identifier: "en_GB")).onPanel()
                if !allDay {
                    Choice("Lasts", $minutes, lengths.map { ($0, length($0)) }).onPanel()
                }
            }
            Section {
                TextField("Where", text: $location).onPanel()
                if !allDay {
                    if link.isEmpty && cal.googleConnected { Toggle("Add a Google Meet link", isOn: $meet).tint(.go).onPanel() }
                    if !meet { TextField("Video link", text: $link).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled().onPanel() }
                }
            }
            Section { TextField("Notes", text: $notes, axis: .vertical).lineLimit(3...8).onPanel() }
        }
        .font(.text).foregroundStyle(Color.words).practiceList()
    }

    private var lengths: [Int] { Array(Set([15, 30, 45, 60, 75, 90, 120, 180, minutes])).sorted() }
    private func length(_ m: Int) -> String {
        if m < 60 { return "\(m) min" }
        return m % 60 == 0 ? "\(m / 60) \(m == 60 ? "hour" : "hours")" : "\(m / 60) h \(m % 60) min"
    }
    /// Anyone already on it stays on the list, even if they've been archived since.
    private func people(_ cal: CalendarMonth) -> [Person] {
        let has = event?.client ?? client
        return cal.clients + (has.map { h in cal.clients.contains { $0.id == h.id } ? [] : [h] } ?? [])
    }
    private func suggested(_ cal: CalendarMonth) -> String {
        guard let c = people(cal).first(where: { $0.id == clientId }) else { return "Title" }
        return "\(kind == "check_in" ? "Check-in" : kind == "consult" ? "Consult" : "Session"): \(c.name)"
    }

    private func fill(_ days: Days) {
        if let e = event {
            kind = e.kind; clientId = e.client?.id; title = e.title; starts = e.startsAt; allDay = e.allDay
            minutes = max(5, Int(e.endsAt.timeIntervalSince(e.startsAt) / 60)); location = e.location ?? ""; link = e.meetUrl?.absoluteString ?? ""; notes = e.notes ?? ""
            return
        }
        clientId = client?.id
        if let at { starts = at; return }
        // The next whole hour, on the day they were looking at.
        let next = days.calendar.dateInterval(of: .hour, for: .now)!.end
        let hour = days.calendar.component(.hour, from: next)
        if let day, !days.calendar.isDate(day, inSameDayAs: .now) { starts = days.calendar.date(bySettingHour: min(max(hour, 8), 18), minute: 0, second: 0, of: day)! } else {
            starts = hour > 0 && hour < 8 ? days.calendar.date(bySettingHour: 8, minute: 0, second: 0, of: next)! : next
        }
    }

    private func save(_ days: Days) {
        busy = true
        let spansDays = event?.allDay == true ? max(1440, minutes) : 1440
        var body: [String: Any?] = [
            "title": title, "kind": kind, "clientId": clientId, "date": days.key(starts), "start": days.text(starts, "HH:mm"),
            "minutes": allDay ? spansDays : (event?.allDay == true ? 60 : minutes), "allDay": allDay, "location": location, "notes": notes,
            "meetUrl": link.trimmingCharacters(in: .whitespaces).isEmpty ? nil : link.trimmingCharacters(in: .whitespaces), "meet": meet,
        ]
        // Its own id, so one sent twice over a bad connection is only added once.
        if event == nil { body["id"] = newId }
        Task {
            struct Saved: Decodable { var warning: String? }
            do {
                let data = try await app.send(event == nil ? "POST" : "PUT", event.map { "events/\($0.id)" } ?? "events", body, say: event == nil ? "Added to your calendar" : "Saved")
                if let warning = (try? HTTP.decoder.decode(Saved.self, from: data))?.warning { app.notice = warning }
                dismiss()
            } catch { problem = Problem(error) }
            busy = false
        }
    }
}
