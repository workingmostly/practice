import SwiftUI

/// Light, dark, or whatever the phone is doing. Kept on this phone.
enum Theme: String, CaseIterable {
    case system, light, dark
    static let key = "theme"

    /// Set on the window, so sheets, menus and pages from the web follow it too.
    func apply() {
        let style: UIUserInterfaceStyle = switch self { case .system: .unspecified; case .light: .light; case .dark: .dark }
        for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
            for window in scene.windows { window.overrideUserInterfaceStyle = style }
        }
    }
}

/// The app's own settings. The practice's profile is in the menu on Home, and the rest of its settings are on the web.
struct SettingsScreen: View {
    @Environment(AppModel.self) private var app
    @AppStorage(Theme.key) private var theme = Theme.system
    @State private var leaving = false
    private var lock: Lock { .shared }

    var body: some View {
        List {
            if let me = app.me {
                VStack(spacing: 10) {
                    PracticeImage(name: me.practice, url: me.logoUrl, size: 76)
                    VStack(spacing: 3) {
                        MarkedName(name: me.practice) { if me.verifiedAt != nil || me.founder == true { NameMarks(me: me) } }
                        if let email = me.email { Text(email).font(.small).foregroundStyle(Color.muted) }
                    }
                }
                .multilineTextAlignment(.center).frame(maxWidth: .infinity).plain(top: 8, bottom: 4)
            }

            Section {
                Picker("Theme", selection: $theme) { ForEach(Theme.allCases, id: \.self) { Text($0.rawValue.capitalized).tag($0) } }
                    .pickerStyle(.segmented).controlSize(.large).labelsHidden()
                    .listRowBackground(Color.clear).listRowInsets(.init())
            } header: { SectionTitle("Theme") }

            Section {
                NavigationLink(value: Route.subscription) {
                    HStack { Text("Subscription").foregroundStyle(Color.words); Spacer(); if let pro = app.me?.pro { if pro { ProBadge() } else { Text("Free").foregroundStyle(Color.muted) } } }.font(.text)
                }.onPanel()
                door("Notifications", app.alerts == .unknown ? nil : app.alerts == .on ? "On" : "Off", .notifications)
            }

            Section {
                Toggle(isOn: .init(get: { lock.isOn }, set: { on in Task { await lock.turn(on) } })) { Text(Lock.name == "Passcode" ? "Lock with passcode" : "Unlock with \(Lock.name)").font(.text).foregroundStyle(Color.words) }.tint(.go).onPanel()
                if lock.isOn { Choice("Ask again", .init(get: { lock.after }, set: { lock.after = $0 }), [(0, "Every time"), (1, "After 1 minute"), (5, "After 5 minutes"), (15, "After 15 minutes"), (60, "After 1 hour")]).onPanel() }
            }

            Section {
                Link(destination: .site("privacy.html")) { item("Privacy policy") }.onPanel()
                Link(destination: .site("terms.html")) { item("Terms") }.onPanel()
            }

            Section {
                Button("Sign out") { if app.outbox.isEmpty && app.workout == nil { Task { await app.signOut() } } else { leaving = true } }.font(.text).foregroundStyle(Color.stop).onPanel()
            } footer: {
                Text("Version \(Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0")")
                    .font(.small).foregroundStyle(Color.muted).frame(maxWidth: .infinity).padding(.top, 8)
            }
        }
        .practiceList().listSectionSpacing(20).contentMargins(.top, 0, for: .scrollContent)
        .navigationTitle("Settings").navigationBarTitleDisplayMode(.inline)
        .alert("Sign out and lose \(app.workout != nil ? "the workout you’re in" : changes(app.outbox.count))?", isPresented: $leaving) {
            Button("Sign out", role: .destructive) { Task { await app.signOut() } }
            Button("Cancel", role: .cancel) {}
        } message: { Text(app.workout != nil ? "Finish it first to save it." : "\(app.outbox.count == 1 ? "It hasn’t" : "They haven’t") synced yet. Go online first to keep \(app.outbox.count == 1 ? "it" : "them").") }
    }

    private func door(_ label: String, _ value: String?, _ route: Route) -> some View {
        NavigationLink(value: route) { HStack { Text(label).foregroundStyle(Color.words); Spacer(); if let value { Text(value).foregroundStyle(Color.muted) } }.font(.text) }.onPanel()
    }
    private func item(_ text: String, icon: String = "arrow.up.right") -> some View {
        HStack { Text(text).font(.text).foregroundStyle(Color.words); Spacer(); Arrow(icon: icon) }.contentShape(.rect)
    }
}

extension URL {
    /// Without the "https://", for reading.
    var bare: String { absoluteString.replacing(/^https?:\/\/(www\.)?/, with: "").replacing(/\/$/, with: "") }
    /// A page of Practice's website.
    static func site(_ path: String) -> URL { URL(string: "https://www.ourpractice.co/\(path)")! }
}
