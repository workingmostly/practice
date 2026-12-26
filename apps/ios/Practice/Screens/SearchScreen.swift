import SwiftUI

/// Finds anyone or anything in the practice. It looks through what's kept on the phone, so it's instant and works offline.
struct SearchScreen: View {
    @Environment(AppModel.self) private var app
    @State private var text = ""

    private struct Found: Identifiable {
        enum Look { case person(URL?), image(String), event(Event), symbol(String) }
        let id: String, title: String
        var detail: String?
        let look: Look
        var route: Route?
        /// The training plan to start with them.
        var train: Route?
        var add: AddRequest.What?
    }

    var body: some View {
        let words = text.split(whereSeparator: \.isWhitespace).map(String.init)
        let groups = words.isEmpty ? [opened.isEmpty ? ("Clients", first) : ("Recent", opened)] : results(words)
        Group {
            if groups.allSatisfy(\.1.isEmpty) {
                if words.isEmpty { Empty(title: "Search your practice", detail: "Clients, plans, events, messages and payments.", icon: "magnifyingglass") } else { Empty(title: "Nothing called “\(text)”", icon: "magnifyingglass") }
            } else {
                List {
                    ForEach(groups.filter { !$0.1.isEmpty }, id: \.0) { name, found in
                        Section { ForEach(found) { row($0) } } header: { SectionTitle(name, flush: true) }
                    }
                }
                .practiceList().contentMargins(.top, 6, for: .scrollContent).listSectionSpacing(6)
            }
        }
        .modifier(PullToClose { text = ""; app.tab = app.before })
        .navigationTitle("Search").toolbarTitleDisplayMode(.inlineLarge)
        .searchable(text: $text, prompt: "Search your practice")
        .task { await app.sync() }
    }

    @ViewBuilder private func row(_ f: Found) -> some View {
        HStack(spacing: 10) {
            Button { if let r = f.route { app.push(r) } else if let a = f.add { app.add(a) } } label: {
                Row(title: f.title, detail: f.detail) {
                    switch f.look {
                    case .person(let url): Avatar(name: f.title, url: url)
                    case .image(let name): tile(Image(name).resizable().frame(width: 19, height: 19))
                    case .symbol(let name): tile(Image(systemName: name).font(.system(size: 16, weight: .medium)))
                    case .event(let e): EventIcon(look: Look.of(e.kind, source: e.source, client: e.client != nil), size: 40)
                    }
                }
            }.buttonStyle(.plain)
            if let t = f.train {
                Button { app.push(t) } label: { Image(systemName: "play.fill").font(.system(size: 13)).foregroundStyle(Color.words).frame(width: 40, height: 40).background(Color.soft, in: .circle) }
                    .buttonStyle(.plain).accessibilityLabel("Train \(f.title)")
            }
        }.onRow()
    }
    private func tile(_ icon: some View) -> some View { icon.foregroundStyle(Color.words).frame(width: 40, height: 40).background(Color.soft, in: .rect(cornerRadius: 11)) }

    // MARK: What there is

    private var clients: [ClientList.Row] { (app.cached("clients") as ClientList?)?.clients ?? [] }
    private var training: [PlanList.Row] { app.me?.training == true ? (app.cached("training") as PlanList?)?.plans ?? [] : [] }
    private var nutrition: [PlanList.Row] { app.me?.nutrition == true ? (app.cached("nutrition") as PlanList?)?.plans ?? [] : [] }

    private func found(_ c: ClientList.Row) -> Found {
        let play = app.me?.training == true ? c.programId.map { Route.program($0, Person(id: c.id, name: c.name, avatarUrl: c.avatarUrl)) } : nil
        return Found(id: "clients/\(c.id)", title: c.name, detail: c.status == "active" ? c.program ?? c.nutrition : statusLabel(c.status), look: .person(c.avatarUrl), route: .client(c.id), train: play)
    }
    private func found(_ p: PlanList.Row, _ kind: PlansScreen.Kind) -> Found {
        let who = p.clients.isEmpty ? p.detail : p.clients.count > 2 ? "\(p.clients.count) clients" : p.clients.map(\.name).joined(separator: ", ")
        return Found(id: "\(kind.rawValue)/\(p.id)", title: p.name, detail: who, look: .image(kind.rawValue), route: kind == .training ? .program(p.id, nil) : .nutritionPlan(p.id))
    }

    /// The last few they opened.
    private var opened: [Found] {
        let all = clients.map(found) + training.map { found($0, .training) } + nutrition.map { found($0, .nutrition) }
        return app.recent.compactMap { id in all.first { $0.id == id } }
    }
    /// Their clients, until they've opened anything.
    private var first: [Found] { clients.filter { $0.status == "active" }.prefix(6).map(found) }

    /// Every word has to be somewhere in it. Names that start with what's typed come first.
    private func results(_ words: [String]) -> [(String, [Found])] {
        func has(_ parts: String?...) -> Bool { let all = parts.compactMap(\.self).joined(separator: " "); return words.allSatisfy(all.localizedStandardContains) }
        func best<T>(_ items: [T], _ name: (T) -> String, _ most: Int = 6) -> [T] {
            let first = items.filter { name($0).range(of: words[0], options: [.anchored, .caseInsensitive, .diacriticInsensitive]) != nil }
            let rest = items.filter { name($0).range(of: words[0], options: [.anchored, .caseInsensitive, .diacriticInsensitive]) == nil }
            return Array((first + rest).prefix(most))
        }
        let people = best(clients.filter { has($0.name) }, \.name).map(found)
        func plans(_ all: [PlanList.Row]) -> [PlanList.Row] { best(all.filter { has($0.name, $0.clients.map(\.name).joined(separator: " ")) }, \.name, 4) }

        var events: [String: Event] = [:]
        for m in Vault.paths("calendar") { for e in (app.cached(m) as CalendarMonth?)?.events ?? [] where has(e.title, e.client?.name, e.location) { events[e.id] = e } }
        // What's coming, then the most recent of what's been.
        let next = events.values.filter { $0.endsAt > .now }.sorted { $0.startsAt < $1.startsAt }, been = events.values.filter { $0.endsAt <= .now }.sorted { $0.startsAt > $1.startsAt }

        let messages = ((app.cached("inbox?filter=all") as Inbox?)?.items ?? []).filter { has($0.name, $0.subject, $0.preview) }.prefix(4)
        let payments = (app.cached("payments") as Payments?)?.payments.filter { has($0.client?.name, $0.description, $0.reference) }.prefix(8) ?? []

        return [
            ("Clients", people),
            ("Plans", plans(training).map { found($0, .training) } + plans(nutrition).map { found($0, .nutrition) }),
            ("Calendar", (next.prefix(4) + been.prefix(max(0, 4 - next.count))).map { Found(id: $0.id, title: $0.title, detail: "\($0.day), \($0.time.split(separator: " – ").first ?? "")", look: .event($0), route: .event($0.id)) }),
            ("Inbox", messages.map { Found(id: $0.id, title: $0.name, detail: $0.preview ?? $0.subject, look: .person(nil), route: .message($0.id)) }),
            ("Payments", payments.map { Found(id: $0.id, title: $0.client?.name ?? "No client", detail: "\(money($0.amount, $0.currency)) · \($0.description)", look: .image("billing"), route: .payment($0.id)) }),
            ("Go to", places.filter { has($0.title, $0.detail) }.prefix(4).map { var p = $0; p.detail = nil; return p }),
        ]
    }

    /// Pages, and things to add. `detail` is other words for them.
    private var places: [Found] {
        guard let me = app.me else { return [] }
        var all = [
            Found(id: "p1", title: "Clients", look: .image("clients"), route: .clients),
            Found(id: "p2", title: "Billing", detail: "payments money invoices", look: .image("billing"), route: .billing),
            Found(id: "p3", title: "Settings", detail: "theme dark sign out", look: .symbol("gearshape"), route: .settings),
            Found(id: "a1", title: "Add client", detail: "new", look: .image("addClient"), add: .client),
            Found(id: "a2", title: "New event", detail: "add session book", look: .image("addEvent"), add: .event),
            Found(id: "a3", title: "Log a check-in", detail: "add new", look: .image("checkIn"), add: .checkIn),
            Found(id: "a4", title: "Request a payment", detail: "add new invoice", look: .image("billing"), add: .payment),
        ]
        if me.training { all += [Found(id: "p4", title: "Training", detail: "plans workouts", look: .image("training"), route: .plans(.training)), Found(id: "a5", title: "New training plan", detail: "add", look: .image("training"), add: .training)] }
        if me.nutrition { all.append(Found(id: "p5", title: "Nutrition", detail: "plans food", look: .image("nutrition"), route: .plans(.nutrition))) }
        if me.food { all.append(Found(id: "a6", title: "New nutrition plan", detail: "add", look: .image("nutrition"), add: .nutrition)) }
        return all
    }
}

/// Pulled down from the top, the whole card comes with it, and letting go closes it. A flick does too. A short pull springs back.
private struct PullToClose: ViewModifier {
    let close: () -> Void
    @Environment(AppModel.self) private var app
    /// Whether this drag started at the top. One that began further down is only scrolling back up.
    @State private var fromTop = false
    @State private var held = false

    func body(content: Content) -> some View {
        content
            .scrollBounceBehavior(.always).scrollDismissesKeyboard(.immediately)
            .onScrollPhaseChange { _, new, scroll in
                held = new == .interacting
                if held { fromTop = scroll.geometry.contentOffset.y + scroll.geometry.contentInsets.top <= 4 } else { letGo() }
            }
            .onScrollGeometryChange(for: CGFloat.self) { max(0, -($0.contentOffset.y + $0.contentInsets.top)) } action: { _, now in
                app.pull = fromTop ? now : 0
                if !held { letGo() }
            }
    }
    private func letGo() {
        guard fromTop, app.pull > 60 else { return }
        fromTop = false
        app.pull = 0
        close()
    }
}
