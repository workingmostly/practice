import SwiftUI

/// Today: how the practice is doing, what's next, and what's waiting on the coach.
struct HomeScreen: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dynamicTypeSize) private var size

    var body: some View {
        Load(path: "home", shape: .home) { (home: Home) in
            List {
                VStack(alignment: .leading, spacing: 20) {
                    if let me = app.me { VStack(alignment: .leading, spacing: 6) { Greeting(me: me); SyncLine() }.padding(.horizontal, 4) }
                    stats(home)
                }
                .listRowBackground(Color.clear).listRowSeparator(.hidden).listRowInsets(.init(top: 14, leading: 0, bottom: 0, trailing: 0))

                AskForAlerts()

                Section {
                    if home.upcoming.isEmpty {
                        Text("Nothing booked this week.").font(.text).foregroundStyle(Color.muted).onRow()
                    }
                    ForEach(home.upcoming.prefix(4)) { e in
                        NavigationLink(value: Route.event(e.id)) { UpcomingRow(event: e, joins: true) }.onRow()
                    }
                } header: { heading("Coming up", .calendar) }

                if !home.toWriteUp.isEmpty {
                    Section {
                        ForEach(home.toWriteUp) { c in
                            NavigationLink(value: Route.checkIn(c.id)) {
                                Row(title: c.client.name, detail: c.when) { Avatar(name: c.client.name, url: c.client.avatarUrl) }
                            }.onRow()
                        }
                    } header: { heading("Check-ins to write up") }
                }

                if !home.enquiries.isEmpty {
                    Section {
                        ForEach(home.enquiries) { e in
                            NavigationLink(value: Route.message(e.id)) {
                                Row(title: e.name, detail: e.preview ?? e.when) { Avatar(name: e.name) } trail: { Circle().fill(Color.accent).frame(width: 8, height: 8).accessibilityLabel("Unread") }
                            }.onRow().modifier(ClearAway(id: e.id))
                        }
                    } header: { heading("New enquiries", .inbox) }
                }

                if home.setupLeft > 0, let me = app.me {
                    Section {
                        Link(destination: me.webUrl) {
                            Row(title: "Finish setting up", detail: "\(home.setupLeft) \(home.setupLeft == 1 ? "step" : "steps") left, on the web") {
                                Image(systemName: "checklist").foregroundStyle(Color.muted).frame(width: 40, height: 40)
                            } trail: { Arrow(icon: "arrow.up.right") }
                        }.onRow()
                    }
                }
            }
            .practiceList().contentMargins(.top, 0, for: .scrollContent).listSectionSpacing(14)
        }
        .navigationTitle("Home").toolbarTitleDisplayMode(.inline).toolbar(removing: .title)
        .toolbar {
            if let me = app.me {
                ToolbarItem(placement: .topBarLeading) { PracticeButton(me: me) }.sharedBackgroundVisibility(.hidden)
            }
            ToolbarItemGroup(placement: .topBarTrailing) {
                AddButton()
                NavigationLink(value: Route.settings) { Label("Settings", systemImage: "gearshape") }
            }
        }
    }

    /// The rest of the practice, a tile each: how it's doing, and the way in. What's on the calendar and in the inbox has tabs.
    private func stats(_ home: Home) -> some View {
        let s = home.stats, plans = home.plans
        var tiles = [
            Door(route: .clients, icon: "clients", label: "Clients", value: "\(s.activeClients)", detail: s.activeClients == 0 ? "None yet" : "Active", trend: home.trends.activeClients),
            Door(route: .billing, icon: "billing", label: "Billing", value: money(s.paidThisMonth, home.currency), detail: s.outstanding == 0 ? "Paid this month" : "\(money(s.outstanding, home.currency)) outstanding", trend: home.trends.paid, partial: true),
        ]
        if app.me?.training == true { tiles.append(Door(route: .plans(.training), icon: "training", label: "Training", value: "\(plans.training.plans)", detail: following(plans.training))) }
        if app.me?.nutrition == true { tiles.append(Door(route: .plans(.nutrition), icon: "nutrition", label: "Nutrition", value: "\(plans.nutrition.plans)", detail: following(plans.nutrition))) }
        // Not a lazy grid: inside a list it can lay a tile over another when the text size changes.
        let pair = size.isAccessibilitySize ? AnyLayout(VStackLayout(spacing: 10)) : AnyLayout(HStackLayout(spacing: 10))
        return VStack(spacing: 10) {
            ForEach(Array(stride(from: 0, to: tiles.count, by: 2)), id: \.self) { i in
                pair { ForEach(tiles[i..<min(i + 2, tiles.count)]) { t in
                    Button { app.push(t.route) } label: { Tile(label: t.label, value: t.value, detail: t.detail, icon: t.icon, trend: t.trend, partial: t.partial) }
                        .buttonStyle(.plain).accessibilityElement(children: .combine)
                } }
            }
        }
        .fixedSize(horizontal: false, vertical: true)
    }
    private struct Door: Identifiable { let route: Route; let icon, label, value, detail: String; var trend: Trend?; var partial = false; var id: String { label } }
    private func following(_ c: Home.Plans.Count) -> String { c.plans == 0 ? "No plans yet" : "\(c.plans == 1 ? "Plan" : "Plans") · \(c.clients) \(c.clients == 1 ? "client" : "clients")" }

    /// A section's name. With a tab, it opens it.
    @ViewBuilder private func heading(_ text: String, _ tab: Tabs? = nil) -> some View {
        let label = HStack(spacing: 5) {
            Text(text).font(.heading).kerning(-0.3).foregroundStyle(Color.words)
            if tab != nil { Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(Color.faint) }
        }
        .textCase(nil).padding(.leading, -16) // in line with the tiles, not the rows
        if let tab { Button { app.tab = tab } label: { label.contentShape(.rect) }.buttonStyle(.plain) } else { label }
    }
}

/// Worked out here rather than sent, so it's still right when the app's been open for hours.
struct Greeting: View {
    let me: Me
    var body: some View {
        TimelineView(.everyMinute) { t in
            Text(hello(t.date)).font(.greeting).kerning(-0.8).foregroundStyle(Color.words).accessibilityAddTraits(.isHeader)
        }
    }
    private func hello(_ now: Date) -> String {
        var c = Calendar.current; c.timeZone = me.zone
        let hour = c.component(.hour, from: now), part = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"
        guard let first = me.name?.split(separator: " ").first else { return part }
        return "\(part), \(first)"
    }
}

/// A number, and how it's been going.
struct Tile: View {
    let label: String
    let value: String
    var detail: String?
    var icon: String?
    var trend: Trend?
    var partial = false
    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(spacing: 6) {
                if let icon { Image(icon).resizable().frame(width: 15, height: 15) }
                Text(label).font(.small).lineLimit(1).minimumScaleFactor(0.85)
            }.foregroundStyle(Color.muted)
            HStack(alignment: .center, spacing: 10) {
                Text(value).font(.figure).kerning(-0.6).foregroundStyle(Color.words).monospacedDigit().lineLimit(1).minimumScaleFactor(0.6)
                Spacer(minLength: 0)
                if let trend, Sparkline.isWorthDrawing(trend) { Sparkline(trend: trend, partial: partial).frame(maxWidth: 58).frame(height: 24) }
            }
            if let detail { Text(detail).font(.tinyText).foregroundStyle(Color.muted).lineLimit(1).minimumScaleFactor(0.85) }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading).padding(.horizontal, 16).padding(.vertical, 14)
        .background(Color.panel, in: .rect(cornerRadius: 24)).contentShape(.rect)
    }
}
