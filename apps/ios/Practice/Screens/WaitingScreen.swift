import SwiftUI

func changes(_ n: Int) -> String { "\(n) \(n == 1 ? "change" : "changes")" }

/// Under the greeting, only when there's something to say: no connection, or changes that haven't synced.
struct SyncLine: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        let stuck = app.outbox.count { $0.problem != nil }, waiting = app.outbox.count - stuck
        let text = stuck > 0 ? "\(changes(stuck)) couldn’t sync" : app.offline ? (waiting > 0 ? "Offline · \(changes(waiting)) to sync" : "Offline") : waiting > 0 ? "Syncing \(changes(waiting))" : nil
        if let text {
            let label = HStack(spacing: 6) {
                Image(systemName: stuck > 0 ? "exclamationmark.icloud" : app.offline ? "icloud.slash" : "arrow.triangle.2.circlepath").font(.system(size: 13, weight: .medium)).foregroundStyle(stuck > 0 ? Color.accent : .muted)
                Text(text)
                if !app.outbox.isEmpty { Image(systemName: "chevron.right").font(.system(size: 10, weight: .bold)).foregroundStyle(Color.faint) }
            }.font(.small).foregroundStyle(Color.muted)
            if app.outbox.isEmpty { label } else { Button { app.push(.waiting) } label: { label.contentShape(.rect) }.buttonStyle(.plain) }
        }
    }
}

/// What's been done on this phone and hasn't reached Practice yet.
struct WaitingScreen: View {
    @Environment(AppModel.self) private var app
    @State private var asking: Change?
    var body: some View {
        Group {
            if app.outbox.isEmpty { Empty(title: "All synced", detail: "Everything you’ve done on this \(Device.name) is saved to Practice.", icon: "checkmark.icloud") } else {
                List {
                    Section {
                        ForEach(app.outbox) { c in
                            VStack(alignment: .leading, spacing: 10) {
                                Row(title: c.what, detail: c.problem ?? c.at.formatted(.relative(presentation: .named))) { EmptyView() } trail: {
                                    if c.problem != nil { Pill(text: "Couldn’t sync", tone: .waiting) }
                                }
                                if c.problem != nil {
                                    HStack(spacing: 10) {
                                        Button("Try again") { app.retry(c) }.buttonStyle(SecondaryButton(small: true))
                                        Button("Remove") { asking = c }.buttonStyle(SecondaryButton(small: true))
                                    }
                                }
                            }.onRow()
                        }
                    } footer: { if !app.waiting.isEmpty { Text("These sync by themselves when you’re online.").font(.small).foregroundStyle(Color.muted).padding(.leading, -16).padding(.top, 6) } }
                }
                .practiceList().contentMargins(.top, 6, for: .scrollContent).refreshable { await app.refresh() }
            }
        }
        .navigationTitle("To sync").navigationBarTitleDisplayMode(.inline)
        .alert("Remove this change?", isPresented: .init(get: { asking != nil }, set: { if !$0 { asking = nil } }), presenting: asking) { c in
            Button("Remove", role: .destructive) { app.drop(c) }
            Button("Cancel", role: .cancel) {}
        } message: { c in Text("“\(c.what)” won’t be saved to Practice.") }
    }
}
