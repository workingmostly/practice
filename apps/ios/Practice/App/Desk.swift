import SwiftUI

/// The app on an iPad. The same places as on a phone, with the tabs down the side, and what's opened from a list shown
/// beside it rather than over it. A small window gets the phone's layout instead.
struct Desk: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        @Bindable var app = app
        HStack(spacing: 0) {
            Rail()
            TabView(selection: $app.tab) {
                tab(.home) { HomeScreen() }
                tab(.inbox) { InboxScreen() }
                tab(.calendar) { CalendarScreen() }
                tab(.search) { SearchScreen() }
                tab(.settings) { SettingsScreen() }
            }
            .overlay(alignment: .bottomTrailing) { search }
        }
        .background(Color.paper.ignoresSafeArea())
        .environment(\.onDesk, true)
        .onAppear { app.desk = true }
        .onDisappear {
            app.desk = false; app.roomy = false
            // The phone's layout has no tab for it.
            if app.tab == .settings { app.tab = .home; app.push(.settings) }
        }
    }
    /// Where it is on a phone. Its own page has a way to close it instead.
    private var search: some View {
        ZStack {
            if app.tab != .search {
                Button("Search", systemImage: "magnifyingglass") { app.tab = .search }.font(.system(size: 23, weight: .medium)).buttonStyle(RoundButton(size: DeskPages<SearchScreen>.search))
                    .keyboardShortcut("f", modifiers: .command).hoverEffect(.lift).transition(.scale(scale: 0.6).combined(with: .opacity))
            }
        }
        .animation(.snappy, value: app.tab == .search)
        .padding(.trailing, 28).padding(.bottom, 4).ignoresSafeArea(.keyboard).dynamicTypeSize(...DynamicTypeSize.xLarge)
    }
    private func tab(_ tab: Tabs, @ViewBuilder _ root: @escaping () -> some View) -> some TabContent<Tabs> {
        Tab(value: tab) { DeskPages(tab: tab, root: root).toolbarVisibility(.hidden, for: .tabBar) } label: { Text(verbatim: "") }
    }
}

extension EnvironmentValues {
    /// Whether the tabs are down the side.
    @Entry var onDesk = false
    /// What's open beside a list, for its row to show.
    @Entry var openBeside: Route?
}

extension AppModel {
    /// How many of the pages a tab has opened are on the left, with the rest beside them. Nothing when one page has all the room.
    func left(in tab: Tabs) -> Int? {
        guard roomy else { return nil }
        let path = paths[tab] ?? []
        let area = path.lastIndex { Area($0) != nil }
        if path[(area.map { $0 + 1 } ?? 0)...].contains(where: \.takesPage) { return nil }
        // An empty list says so with the whole page.
        if let area, let which = Area(path[area]) { return path.count > area + 1 || !isEmpty(which) ? area + 1 : nil }
        switch tab {
        case .home, .settings: return nil
        case .calendar: return path.isEmpty ? nil : 0
        case .inbox: return path.isEmpty && (cached("inbox?filter=all") as Inbox?)?.items.isEmpty == true ? nil : 0
        case .search: return 0
        }
    }
    private func isEmpty(_ area: Area) -> Bool {
        switch area {
        case .clients: (cached("clients") as ClientList?)?.clients.isEmpty == true
        case .billing: (cached("payments") as Payments?)?.payments.isEmpty == true
        case .plans(let kind): (cached(kind.rawValue) as PlanList?)?.plans.isEmpty == true
        }
    }
    /// Opens something from a list. With the list still there beside it, it takes the place of whatever was open.
    func show(_ route: Route) {
        if desk, route == .settings { tab = .settings; return }
        paths[tab] = Array((paths[tab] ?? []).prefix(left(in: tab) ?? .max)) + [route]
    }
    /// It's gone, or finished with. The first page beside a list has nothing to go back to, so it can't just be dismissed.
    func leave(_ route: Route) {
        for (tab, path) in paths { if let i = path.lastIndex(of: route) { paths[tab] = Array(path[..<i]) } }
    }
}

private extension Route {
    /// About the practice rather than something in a list, so never beside one.
    var takesPage: Bool { switch self { case .profile, .assistants, .settings: true; default: false } }
}

/// A tab's pages: one card, or a list and what's open from it.
private struct DeskPages<Root: View>: View {
    let tab: Tabs
    @ViewBuilder let root: () -> Root
    @Environment(AppModel.self) private var app
    private static var gap: CGFloat { 10 }
    /// How big the search button is. What's under it can scroll clear of it.
    static var search: CGFloat { 60 }
    private var clear: CGFloat? { tab == .search ? nil : Self.search + 20 }

    var body: some View {
        GeometryReader { g in
            let path = app.paths[tab] ?? [], left = app.left(in: tab), open = left.flatMap { path.indices.contains($0) ? path[$0] : nil }
            // The calendar keeps the room. A list needs less than what's in it.
            let calendar = tab == .calendar && left == 0, list = min(max(g.size.width * 0.36, 320), 400)
            HStack(spacing: Self.gap) {
                NavigationStack(path: pages(left)) {
                    root().navigationDestination(for: Route.self) { route in
                        if let area = Area(route) { RoutePage(route: route).modifier(ListSearch(area: area)) } else { RoutePage(route: route) }
                    }
                }
                .contentMargins(.bottom, left == nil ? clear : nil, for: .scrollContent)
                .environment(\.openBeside, open).onPage().frame(width: left != nil && !calendar ? list : nil)
                if let left {
                    Group {
                        if let open {
                            NavigationStack(path: beside(left, open)) {
                                RoutePage(route: open).navigationDestination(for: Route.self) { RoutePage(route: $0) }
                                    .toolbar { if calendar { ToolbarItem(placement: .topBarLeading) { Button("Close", systemImage: "xmark") { app.paths[tab] = [] } } } }
                            }.id(open)
                        } else { Nothing(tab: tab, area: path.last.flatMap(Area.init)) }
                    }
                    .contentMargins(.bottom, clear, for: .scrollContent)
                    .onPage().frame(width: calendar ? list : nil).transition(.move(edge: .trailing).combined(with: .opacity))
                }
            }
            .padding(.trailing, Self.gap).background(Color.paper.ignoresSafeArea())
            .animation(.snappy, value: left)
            .onChange(of: g.size.width >= 700, initial: true) { _, now in if app.tab == tab, app.roomy != now { app.roomy = now } }
            .onChange(of: app.tab) { _, now in if now == tab, app.roomy != (g.size.width >= 700) { app.roomy = g.size.width >= 700 } }
        }
    }

    /// The list's own pages. Opening something from it replaces what's beside it.
    private func pages(_ left: Int?) -> Binding<[Route]> {
        func now() -> [Route] { let path = app.paths[tab] ?? []; return left.map { Array(path.prefix($0)) } ?? path }
        return .init(get: now) { new in if new != now() { app.paths[tab] = new } }
    }
    private func beside(_ left: Int, _ open: Route) -> Binding<[Route]> {
        .init { Array((app.paths[tab] ?? []).dropFirst(left + 1)) } set: { new in
            let path = app.paths[tab] ?? []
            guard path.indices.contains(left), path[left] == open, Array(path.dropFirst(left + 1)) != new else { return }
            app.paths[tab] = Array(path[...left]) + new
        }
    }
}

/// Beside a list, before anything's been opened from it.
private struct Nothing: View {
    let tab: Tabs
    let area: Area?
    /// One of our own icons, where there is one.
    private var icon: String? { switch area { case .clients: "clients"; case .billing: "billing"; case .plans(let kind): kind.rawValue; case nil: nil } }
    private var words: String {
        switch area { case .clients: "Choose a client"; case .billing: "Choose a payment"; case .plans: "Choose a plan"; case nil: tab == .inbox ? "Choose a message" : "What you open shows here" }
    }
    var body: some View {
        VStack(spacing: 12) {
            Group { if let icon { Image(icon).resizable().frame(width: 28, height: 28) } else { Image(systemName: tab == .inbox ? "tray" : "magnifyingglass").font(.system(size: 26)) } }.foregroundStyle(Color.faint)
            Text(words).font(.text).foregroundStyle(Color.muted)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity).accessibilityElement(children: .combine)
    }
}

/// A list's own search, at the top of it.
private struct ListSearch: ViewModifier {
    let area: Area
    @State private var text = ""
    func body(content: Content) -> some View {
        ZStack {
            content.accessibilityHidden(!text.words.isEmpty)
            if !text.words.isEmpty { AreaResults(area: area, text: text) }
        }
        .searchable(text: $text, placement: .navigationBarDrawer(displayMode: .always), prompt: area.prompt)
    }
}

// MARK: - Down the side

private struct Rail: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        VStack(spacing: 4) {
            if let me = app.me { PracticeButton(me: me).padding(.bottom, 18) }
            place(.home, "Home", "house", key: "1")
            place(.inbox, "Inbox", "tray", key: "2", count: app.me?.unread ?? 0)
            place(.calendar, "Calendar", "calendar", key: "3")
            Spacer(minLength: 12)
            if app.workout != nil { Underway().padding(.bottom, 6) }
            place(.settings, "Settings", "gearshape", key: ",")
        }
        .frame(width: 92).padding(.top, 14).padding(.bottom, 12)
        // Clear of the buttons iPadOS puts in the corner of a window.
        .containerCornerOffset(.top, sizeToFit: true)
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
    }

    private func place(_ tab: Tabs, _ label: String, _ icon: String, key: KeyEquivalent, count: Int = 0) -> some View {
        let on = app.tab == tab
        return Button { if on { app.paths[tab] = [] } else { app.tab = tab } } label: {
            VStack(spacing: 5) {
                Image(systemName: icon).symbolVariant(on && tab != .calendar ? .fill : .none).font(.system(size: 21, weight: on ? .semibold : .regular)).frame(height: 25)
                    .overlay(alignment: .topTrailing) {
                        if count > 0 { Text("\(count)").font(.tiny).foregroundStyle(.white).padding(.horizontal, 5).frame(minWidth: 18, minHeight: 18).background(Color.accent, in: .capsule).fixedSize().offset(x: 11, y: -7) }
                    }
                Text(label).font(.tiny)
            }
            .foregroundStyle(on ? Color.ink : .muted).frame(width: 76, height: 62)
            .background(on ? Color.card : .clear, in: .rect(cornerRadius: 20, style: .continuous))
            .overlay { if on { RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(Color.edge, lineWidth: 1) } }
            .contentShape(.rect(cornerRadius: 20)).hoverEffect(.highlight)
        }
        .buttonStyle(.plain).keyboardShortcut(key, modifiers: .command)
        .accessibilityElement(children: .ignore).accessibilityLabel(label).accessibilityValue(count > 0 ? "\(count) unread" : "").accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
    }
}

/// The workout that's going, from anywhere in the app: how long it's been, or how long's left of a rest.
private struct Underway: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        if let w = app.workout {
            Button { app.playing = true } label: {
                TimelineView(.periodic(from: .now, by: 1)) { t in
                    let left = w.rest.map { $0.until.timeIntervalSince(t.date) } ?? 0
                    VStack(spacing: 5) {
                        Image(w.day.icon).resizable().frame(width: 20, height: 20)
                        Text(left > 0 ? "Rest" : w.client?.firstName ?? "Workout").font(.tiny).lineLimit(1).minimumScaleFactor(0.8)
                        Text(clock(left > 0 ? left : w.going?.overall(t.date) ?? t.date.timeIntervalSince(w.startedAt))).font(.smallStrong).monospacedDigit()
                    }
                    .foregroundStyle(Color.onInk).padding(.horizontal, 6).frame(width: 76, height: 84)
                }
                .contentShape(.rect(cornerRadius: 22)).glassEffect(.regular.tint(.ink).interactive(), in: .rect(cornerRadius: 22))
            }
            .buttonStyle(.plain).accessibilityLabel("\(w.day.name)\(w.client.map { " with \($0.firstName)" } ?? "")").accessibilityHint("Opens the workout")
        }
    }
}
