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
    func text(_ d: Date, _ format: String) -> String {
        let f = DateFormatter()
        f.calendar = calendar; f.locale = calendar.locale; f.timeZone = calendar.timeZone; f.dateFormat = format
        return f.string(from: d)
    }
}

/// A week to swipe through, and what's on the chosen day.
struct CalendarScreen: View {
    @Environment(AppModel.self) private var app
    @State private var chosen: Date?
    /// What the dots under each day come from. Kept while the next month loads, so the week never blinks.
    @State private var events: [Event] = []
    @State private var google: GoogleStanding?
    @AppStorage("googleNotNow") private var notNow = false

    var body: some View {
        let days = Days(app.me?.zone ?? .current)
        let today = days.calendar.startOfDay(for: .now)
        let day = chosen ?? today
        let monday = days.monday(day)
        // The server sends the six weeks around a month, which covers any week that touches it.
        let month = days.add(3, monday)
        VStack(spacing: 0) {
            WeekStrip(days: days, today: today, chosen: .init(get: { day }, set: { chosen = $0 }), week: .init(get: { monday }, set: { new in
                // Another week, same day of it.
                chosen = days.add(days.calendar.dateComponents([.day], from: monday, to: day).day ?? 0, new)
            }), events: events)
            if let google { GoogleStrip(google: google) }
            Load(path: "calendar?date=\(days.text(month, "yyyy-MM"))-01", shape: .day) { (cal: CalendarMonth) in
                DayView(days: days, day: day, today: day == today, events: cal.events.filter { $0.startsAt < days.add(1, day) && $0.endsAt > day })
                    .id(day)
                    .onChange(of: cal.events, initial: true) { _, new in events = new }
                    .onChange(of: cal.google, initial: true) { _, new in if let new { google = new } }
            }
        }
        .background(Color.card)
        .onChange(of: day, initial: true) { app.day = day }
        .navigationTitle(days.text(month, days.calendar.isDate(month, equalTo: today, toGranularity: .year) ? "MMMM" : "MMMM yyyy")).toolbarTitleDisplayMode(.inlineLarge)
        .toolbar {
            if day != today {
                ToolbarItem(placement: .topBarTrailing) { Button("Today") { withAnimation { chosen = today } }.font(.text) }
                ToolbarSpacer(.fixed, placement: .topBarTrailing)
            }
            // Once the strip under the week has gone.
            if let google, google.state != .off || (notNow && google.owner && google.available) { ToolbarItem(placement: .topBarTrailing) { GoogleButton(google: google) } }
            ToolbarItem(placement: .topBarTrailing) { AddButton(what: .event, label: "New event") }
        }
    }
}

/// A day, hour by hour.
private struct DayView: View {
    let days: Days
    let day: Date
    let today: Bool
    let events: [Event]
    @Environment(AppModel.self) private var app
    @ScaledMetric(relativeTo: .subheadline) private var hour: CGFloat = 56
    /// How far in the events start, past the times.
    @ScaledMetric(relativeTo: .caption) private var gutter: CGFloat = 62

    private struct Block: Identifiable { let event: Event; let from: CGFloat, to: CGFloat; var column = 0, columns = 1; var id: String { event.id } }

    var body: some View {
        let whole = events.filter { $0.allDay || ($0.startsAt <= day && $0.endsAt >= days.add(1, day)) }
        let blocks = blocks(events.filter { e in !whole.contains { $0.id == e.id } })
        VStack(spacing: 0) {
            if !whole.isEmpty {
                VStack(spacing: 4) {
                    ForEach(whole) { e in NavigationLink(value: Route.event(e.id)) { EventBlock(event: e, detail: nil).frame(height: 32) }.buttonStyle(.plain) }
                }
                .padding(.horizontal, 16).padding(.vertical, 8).dynamicTypeSize(...DynamicTypeSize.xxLarge)
                .overlay(alignment: .bottom) { Color.line.frame(height: 1) }
            }
            ScrollViewReader { scroll in
                ScrollView {
                    ZStack(alignment: .topLeading) {
                        VStack(spacing: 0) {
                            ForEach(0..<24, id: \.self) { h in
                                let start = days.calendar.date(bySettingHour: h, minute: 0, second: 0, of: day) ?? day
                                Button { app.add(.event, at: start) } label: {
                                    Text(String(format: "%02d:00", h)).font(.tiny).foregroundStyle(Color.faint).monospacedDigit().padding(.top, 6)
                                        .frame(maxWidth: .infinity, minHeight: hour, maxHeight: hour, alignment: .topLeading).padding(.leading, 16)
                                }
                                .buttonStyle(HourStyle(gutter: gutter, chosen: app.adding?.at == start))
                                // Just above the hour, so it slides under the week rather than doubling the line there.
                                .overlay(alignment: .top) { if h > 0 { Color.line.frame(height: 1).offset(y: -1) } }
                                .id(h).accessibilityLabel(String(format: "New event at %02d:00", h))
                            }
                        }
                        GeometryReader { g in
                            let room = g.size.width - gutter - 12
                            ForEach(blocks) { b in
                                let wide = room / CGFloat(b.columns)
                                NavigationLink(value: Route.event(b.event.id)) {
                                    EventBlock(event: b.event, detail: b.to - b.from >= 0.7 ? detail(b.event) : nil, long: b.to - b.from > 1.2)
                                        .frame(width: max(wide - 4, 0), height: max((b.to - b.from) * hour - 5, 26))
                                }
                                .buttonStyle(.plain)
                                .offset(x: gutter + wide * CGFloat(b.column), y: b.from * hour + 3)
                            }
                        }
                        if today {
                            TimelineView(.everyMinute) { t in
                                HStack(spacing: 0) { Circle().frame(width: 9, height: 9); Rectangle().frame(height: 2) }
                                    .foregroundStyle(Color.now).padding(.leading, gutter - 9).padding(.trailing, 8)
                                    .offset(y: at(t.date) * hour - 4.5)
                            }
                            .allowsHitTesting(false).accessibilityHidden(true)
                        }
                    }
                }
                .onAppear {
                    // Opens on the first thing happening, or the working day.
                    let first = blocks.map(\.from).min() ?? 9 // an hour before, for room
                    scroll.scrollTo(max(Int(min(first, today ? at(.now) : 24)) - 1, 0), anchor: .top)
                }
            }
        }
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
    }

    private func detail(_ e: Event) -> String {
        let place = e.location?.isEmpty == false ? e.location : e.meetUrl != nil ? "Video call" : nil
        return [days.text(e.startsAt, "HH:mm"), place].compactMap(\.self).joined(separator: " · ")
    }
    /// Hours into the day, by the clock.
    private func at(_ d: Date) -> CGFloat {
        if d <= day { return 0 }
        if d >= days.add(1, day) { return 24 }
        let c = days.calendar.dateComponents([.hour, .minute], from: d)
        return CGFloat(c.hour!) + CGFloat(c.minute!) / 60
    }
    /// Events at the same time go side by side.
    private func blocks(_ events: [Event]) -> [Block] {
        var done: [Block] = [], group: [Block] = [], ends: [CGFloat] = []
        func close() { done += group.map { var b = $0; b.columns = ends.count; return b }; group = []; ends = [] }
        for e in events.sorted(by: { ($0.startsAt, $1.endsAt) < ($1.startsAt, $0.endsAt) }) {
            let from = at(e.startsAt)
            // Short ones are drawn taller than they are, so they take up that room.
            var b = Block(event: e, from: from, to: max(at(e.endsAt), from + 0.45))
            if let last = ends.max(), last <= from { close() }
            if let free = ends.firstIndex(where: { $0 <= from }) { b.column = free; ends[free] = b.to } else { b.column = ends.count; ends.append(b.to) }
            group.append(b)
        }
        close()
        return done
    }
}

/// An hour to tap for a new event. It fills in where the event will go.
private struct HourStyle: ButtonStyle {
    let gutter: CGFloat
    let chosen: Bool
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.contentShape(.rect).background {
            if configuration.isPressed || chosen {
                RoundedRectangle(cornerRadius: 11, style: .continuous).fill(Color.soft).padding(.leading, gutter).padding(.trailing, 16).padding(.top, 3).padding(.bottom, 2)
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
    var body: some View {
        let look = Look.of(event.kind, source: event.source, client: event.client != nil)
        VStack(alignment: .leading, spacing: 1) {
            Text(event.title).font(.smallStrong).foregroundStyle(Color.words).lineLimit(1)
            if let detail { Text(detail).font(.tinyText).foregroundStyle(Color.muted).lineLimit(1) }
        }
        .padding(.leading, 14).padding(.trailing, 8).padding(.vertical, long ? 8 : 0)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: long ? .topLeading : .leading)
        .background { look.key.overlay { RoundedRectangle(cornerRadius: 9, style: .continuous).fill(look.ground).padding(.leading, 4) } }
        .clipShape(.rect(cornerRadius: 11, style: .continuous)).contentShape(.rect)
        .accessibilityElement(children: .ignore).accessibilityLabel([look.label, event.title, event.allDay ? "All day" : event.time, event.location].compactMap(\.self).joined(separator: ", "))
    }
}

private struct WeekStrip: View {
    let days: Days
    let today: Date
    @Binding var chosen: Date
    @Binding var week: Date
    let events: [Event]

    var body: some View {
        let start = days.monday(today)
        // A year back and two ahead, a week to a page.
        TabView(selection: $week) {
            ForEach(-52...104, id: \.self) { n in
                let monday = days.add(n * 7, start)
                HStack(spacing: 0) { ForEach(0..<7, id: \.self) { cell(days.add($0, monday)) } }
                    .padding(.horizontal, 12).tag(monday)
            }
        }
        .tabViewStyle(.page(indexDisplayMode: .never))
        .frame(height: 88).dynamicTypeSize(...DynamicTypeSize.xLarge)
        .overlay(alignment: .bottom) { Color.line.frame(height: 1) }
    }

    private func cell(_ d: Date) -> some View {
        let kinds = events.filter { !($0.source == "google" && $0.kind == "other" && $0.client == nil) && $0.startsAt < days.add(1, d) && $0.endsAt > d }
        let on = d == chosen
        return Button { chosen = d } label: {
            VStack(spacing: 4) {
                Text(days.text(d, "EEEEE")).font(.smallStrong).foregroundStyle(on ? Color.onInk.opacity(0.65) : .muted)
                Text(days.text(d, "d")).font(.heading).monospacedDigit().foregroundStyle(on ? Color.onInk : d == today ? .accent : .words)
                HStack(spacing: 3) {
                    ForEach(kinds.prefix(3)) { Circle().fill(Look.of($0.kind, source: $0.source, client: $0.client != nil).key).frame(width: 5, height: 5) }
                }.frame(height: 5)
            }
            .frame(width: 52, height: 72).background(on ? Color.ink : .clear, in: .rect(cornerRadius: 18, style: .continuous))
            .frame(maxWidth: .infinity).contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(days.text(d, "EEEE d MMMM")), \(kinds.count) \(kinds.count == 1 ? "event" : "events")")
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}

struct EventScreen: View {
    let id: String
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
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
        Task { do { try await app.send("DELETE", "events/\(id)", say: "Event cancelled", quietly: true); dismiss(); app.changed() } catch { problem = Problem(error) } }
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
