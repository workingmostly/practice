import SwiftUI

/// What the coach hears about on this phone: things that happen, which the web shares, and reminders the phone sets itself.
struct NotificationsScreen: View {
    @Environment(AppModel.self) private var app
    @AppStorage(Reminders.Key.lead) private var lead = 30
    @AppStorage(Reminders.Key.overdue) private var overdue = true
    @AppStorage(Reminders.Key.rest) private var rest = true
    @State private var problem: Problem?

    var body: some View {
        Load(path: "notifications") { (choices: AlertChoices) in
            List {
                if app.alerts == .off || app.alerts == .notAsked {
                    Section {
                        VStack(alignment: .leading, spacing: 12) {
                            words("Notifications are off", app.alerts == .off ? "Allow them for Practice in your \(Device.isPad ? "iPad" : "iPhone")’s settings." : "Turn them on to hear about these.")
                            Button(app.alerts == .off ? "Open settings" : "Turn on") {
                                if app.alerts == .off, let url = URL(string: UIApplication.openNotificationSettingsURLString) { UIApplication.shared.open(url) } else { Task { await app.askForAlerts() } }
                            }.buttonStyle(SecondaryButton(small: true))
                        }.padding(.vertical, 6).onPanel()
                    }
                }

                Group {
                    Section {
                        Choice("Before events", $lead, [(0, "Off"), (5, "5 minutes"), (15, "15 minutes"), (30, "30 minutes"), (60, "1 hour"), (120, "2 hours")]).onPanel()
                        Toggle(isOn: $overdue) { words("Overdue payments", "The morning after one was due") }.onPanel()
                        Toggle(isOn: $rest) { words("Rest timer", "When a rest ends and your \(Device.name)’s locked") }.onPanel()
                    } header: { SectionTitle("Reminders") }

                    Section {
                        ForEach(choices.kinds) { k in
                            Toggle(isOn: .init(get: { choices.on.contains(k.id) }, set: { change(choices, k.id, $0) })) { words(k.label, k.detail) }.onPanel()
                        }
                    } header: { SectionTitle("When something happens") }
                }
                .tint(.go).disabled(app.alerts != .on)
            }
            .practiceList().listSectionSpacing(20).contentMargins(.top, 6, for: .scrollContent)
        }
        .navigationTitle("Notifications").navigationBarTitleDisplayMode(.inline)
        .onChange(of: [lead, overdue ? 1 : 0]) { app.setReminders() }
        .onChange(of: rest) { Reminders.rest(app.workout) }
        .problem($problem)
    }

    private func words(_ title: String, _ detail: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title).font(.text).foregroundStyle(Color.words)
            Text(detail).font(.small).foregroundStyle(Color.muted)
        }
    }

    private func change(_ c: AlertChoices, _ kind: String, _ on: Bool) {
        let all = on ? c.on + [kind] : c.on.filter { $0 != kind }
        Task { do { try await app.send("PATCH", "notifications", ["on": all]) } catch { problem = Problem(error) } }
    }
}

/// Our own question, once, on Home. iOS only lets the app ask one time, so it waits for a yes to this first.
struct AskForAlerts: View {
    @Environment(AppModel.self) private var app
    @AppStorage("alertsNotNow") private var notNow = false
    var body: some View {
        if app.alerts == .notAsked && !notNow {
            VStack(alignment: .leading, spacing: 14) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Know when a client needs you").font(.strong).foregroundStyle(Color.words)
                    Text("Hear about new enquiries and payments, and get a reminder before each session.").font(.small).foregroundStyle(Color.muted)
                }
                HStack(spacing: 10) {
                    Button("Turn on notifications") { Task { await app.askForAlerts() } }.buttonStyle(SecondaryButton(small: true))
                    Button("Not now") { withAnimation { notNow = true } }.buttonStyle(.plain).font(.smallStrong).foregroundStyle(Color.muted).padding(.horizontal, 8).frame(minHeight: 34).contentShape(.rect)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading).padding(16).background(Color.panel, in: .rect(cornerRadius: 24))
            .listRowBackground(Color.clear).listRowSeparator(.hidden).listRowInsets(.init(top: 10, leading: 0, bottom: 0, trailing: 0))
        }
    }
}
