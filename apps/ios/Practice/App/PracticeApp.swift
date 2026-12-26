import SwiftUI

@main
struct PracticeApp: App {
    @UIApplicationDelegateAdaptor private var delegate: AppDelegate
    @State private var app = AppModel.shared
    @Environment(\.scenePhase) private var phase
    @AppStorage(Theme.key) private var theme = Theme.system

    init() { Geist.register() }

    var body: some Scene {
        WindowGroup {
            Root().environment(app).tint(.ink)
                .background(Color.paper.ignoresSafeArea())
                .task { await app.open() }
                .task { await app.watch() }
                .task { await app.nudge() }
                .onOpenURL { link in if !Till.returned(link) { Task { await app.follow(link) } } }
                .onChange(of: theme, initial: true) { theme.apply() }
                .onChange(of: phase) { _, now in
                    Lock.shared.moved(to: now)
                    if now == .active { app.returned(); Task { await app.checkAlerts() } } else if now == .background { app.left() }
                }
        }
        .backgroundTask(.appRefresh(Background.id)) { await wake() }
    }

    /// Opened by iOS rather than the coach, there may be no screen to have started things.
    private func wake() async {
        Background.schedule(soon: false)
        if app.me == nil { await app.open() } else { await app.background() }
    }
}

private struct Root: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        // Until they've been let in once, there's nothing behind the lock to see.
        if Lock.shared.opening, app.isSignedIn { LockScreen() } else { stage }
    }
    @ViewBuilder private var stage: some View {
        switch app.stage {
        case .opening:
            Color.paper.ignoresSafeArea().overlay { Mark().fill(Color.ink).frame(width: 52, height: 40) }
        case .signedOut: SignIn().onPage()
        case .blocked(let problem): Blocked(problem: problem).onPage()
        case .ready: Main()
        }
    }
}

private struct Main: View {
    @Environment(AppModel.self) private var app
    @Environment(\.horizontalSizeClass) private var width
    var body: some View {
        @Bindable var app = app
        Group { if width == .regular { Desk() } else { tabs } }
            .overlay { PracticeMenuLayer() }
            .overlay(alignment: .top) { NoticeBar() }
            .sheet(item: $app.adding) { AddSheet($0) }
            .sheet(item: $app.writing) { LetterSheet(letter: $0) }
            .fullScreenCover(isPresented: $app.playing) { WorkoutScreen() }
            .sensoryFeedback(.success, trigger: app.notice) { _, new in new != nil }
    }

    private var tabs: some View {
        @Bindable var app = app
        // The three things a coach opens the app for, and search for everything else. Adding is the plus at the top.
        return TabView(selection: $app.tab) {
            Tab("Home", systemImage: "house", value: Tabs.home) { Stack(tab: .home) { HomeScreen() } }
            Tab("Inbox", systemImage: "tray", value: Tabs.inbox) { Stack(tab: .inbox) { InboxScreen() } }.badge(app.me?.unread ?? 0)
            Tab("Calendar", systemImage: "calendar", value: Tabs.calendar) { Stack(tab: .calendar) { CalendarScreen() } }
            Tab(value: Tabs.search, role: .search) { Stack(tab: .search) { SearchScreen() } }
        }
        .tabViewSearchActivation(.searchTabSelection)
        .tabBarMinimizeBehavior(.onScrollDown)
        .modifier(WorkoutUnderway())
    }
}

private struct WorkoutUnderway: ViewModifier {
    @Environment(AppModel.self) private var app
    func body(content: Content) -> some View { content.tabViewBottomAccessory(isEnabled: app.workout != nil && app.area(in: app.tab) == nil) { WorkoutStrip() } }
}

/// Anywhere a screen can lead. Every tab can open any of them.
enum Route: Hashable {
    case clients, billing, plans(PlansScreen.Kind), settings, notifications, subscription, seats, assistants, google, waiting, profile
    case client(String), message(String), event(String), checkIn(String), payment(String), program(String, Person?), nutritionPlan(String)
}

private struct Stack<Content: View>: View {
    let tab: Tabs
    @ViewBuilder let content: Content
    @Environment(AppModel.self) private var app
    var body: some View {
        NavigationStack(path: .init(get: { app.paths[tab] ?? [] }, set: { app.paths[tab] = $0 })) {
            content.navigationDestination(for: Route.self) { route in
                if let area = app.area(in: tab) { RoutePage(route: route).modifier(AreaSearch(area: area, whole: Area(route) != nil)) } else { RoutePage(route: route) }
            }
        }
        .onPage(down: tab == .search ? app.pull : 0)
        .overlay(alignment: .top) { if tab == .search, app.paths[.search]?.isEmpty != false { Handle().offset(y: app.pull) } }
    }
}

struct RoutePage: View {
    let route: Route
    var body: some View {
        switch route {
        case .clients: ClientsScreen()
        case .billing: PaymentsScreen()
        case .plans(let kind): PlansScreen(kind: kind)
        case .settings: SettingsScreen()
        case .notifications: NotificationsScreen()
        case .subscription: SubscriptionScreen()
        case .seats: SeatsScreen()
        case .assistants: AssistantsScreen()
        case .google: GoogleScreen()
        case .waiting: WaitingScreen()
        case .profile: ProfileScreen()
        case .program(let id, let client): ProgramScreen(id: id, client: client)
        case .nutritionPlan(let id): NutritionPlanScreen(id: id)
        case .client(let id): ClientScreen(id: id)
        case .message(let id): MessageScreen(id: id)
        case .event(let id): EventScreen(id: id)
        case .checkIn(let id): CheckInScreen(id: id)
        case .payment(let id): PaymentScreen(id: id)
        }
    }
}

/// Says that a page can be pulled down, and what to pull it by. The size and grey of the one iOS puts on a sheet, a little further in.
private struct Handle: View {
    var body: some View {
        Capsule().fill(Color(.secondaryLabel).opacity(0.6)).frame(width: 58, height: 11 / 3).padding(.top, 14)
            .frame(maxWidth: .infinity, minHeight: 28, alignment: .top).contentShape(.rect).modifier(PullsDown()).accessibilityHidden(true)
    }
}

/// "Marked as paid", for a moment.
private struct NoticeBar: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        ZStack {
            if let notice = app.notice {
                Text(notice).font(.smallStrong).foregroundStyle(Color.onInk)
                    .padding(.horizontal, 16).padding(.vertical, 10).glassEffect(.regular.tint(.ink), in: .capsule)
                    .transition(.move(edge: .top).combined(with: .opacity))
                    .task(id: notice) {
                        AccessibilityNotification.Announcement(notice).post()
                        try? await Task.sleep(for: .seconds(2.2))
                        if !Task.isCancelled { app.notice = nil }
                    }
            }
        }
        .animation(.snappy, value: app.notice)
        .allowsHitTesting(false)
    }
}

/// Signed in, but there's nothing to show yet: waiting to be approved, not set up, or offline.
private struct Blocked: View {
    let problem: Problem
    @Environment(AppModel.self) private var app
    @Environment(\.openURL) private var openURL
    @State private var busy = false
    var body: some View {
        Empty(title: ["waiting": "You’re on the list", "setup": "Nearly there"][problem.code ?? ""] ?? "Couldn’t open Practice", detail: problem.message, icon: ["waiting": "hourglass", "setup": "sparkles"][problem.code ?? ""] ?? "wifi.slash") {
            VStack(spacing: 10) {
                if problem.code == "setup" { Button("Open Practice on the web") { openURL(Server.url) }.buttonStyle(PrimaryButton()) }
                Button("Check again") { Task { busy = true; await app.open(); busy = false } }.buttonStyle(SecondaryButton()).disabled(busy)
                Button("Sign out") { Task { await app.signOut() } }.font(.small).foregroundStyle(Color.muted).padding(.top, 8)
            }
        }
    }
}
