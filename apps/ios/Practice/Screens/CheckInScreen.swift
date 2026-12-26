import SwiftUI

/// Notes for a check-in, saved as they're typed, with the last few underneath to refer back to.
struct CheckInScreen: View {
    let id: String
    @Environment(AppModel.self) private var app
    var body: some View {
        Load(path: "check-ins/\(id)") { (c: CheckIn) in Editor(checkIn: c, draft: app.drafts[id]).id(c.id) }
            .navigationTitle("Check-in").navigationBarTitleDisplayMode(.inline)
    }
}

private struct Editor: View {
    let checkIn: CheckIn
    @Environment(AppModel.self) private var app
    @Environment(\.openURL) private var openURL
    @State private var text: String
    @State private var saved: String
    @State private var state = ""
    @State private var touched = false
    @State private var problem: Problem?
    @FocusState private var typing: Bool

    init(checkIn: CheckIn, draft: String?) {
        self.checkIn = checkIn
        _text = State(initialValue: draft ?? checkIn.notes)
        _saved = State(initialValue: checkIn.notes)
    }

    var body: some View {
        List {
            HStack(spacing: 12) {
                if let c = checkIn.client { Avatar(name: c.name, url: c.avatarUrl, size: 48) }
                VStack(alignment: .leading, spacing: 2) {
                    Text(checkIn.client?.name ?? "Check-in").font(.heading).foregroundStyle(Color.words)
                    Text(checkIn.when).font(.small).foregroundStyle(Color.muted)
                }
                Spacer()
                Pill.checkIn(checkIn.status)
            }.plain(top: 8, bottom: 16)

            if let meet = checkIn.meetUrl, checkIn.status == "upcoming" {
                Button { openURL(meet) } label: { JoinLabel(url: meet) }.buttonStyle(PrimaryButton()).listRowBackground(Color.clear).listRowInsets(.init())
            }

            Section {
                TextField("How did the week go?\nWins, struggles, weight and energy\nChanges to training or nutrition\nActions for next week", text: $text, axis: .vertical)
                    .font(.text).foregroundStyle(Color.words).lineLimit(8...).focused($typing).onPanel()
            } header: {
                HStack { SectionTitle("Notes"); Spacer(); Text(state == "Saved" && waiting ? "Saved on this \(Device.name)" : state).font(.small).foregroundStyle(Color.faint).textCase(nil) }
            }

            if checkIn.status != "done" {
                Button("Mark as done") { typing = false; set("done", "Marked as done") }.buttonStyle(SecondaryButton()).listRowBackground(Color.clear).listRowInsets(.init())
            }

            let earlier = checkIn.previous.filter { $0.notes?.isEmpty == false }
            if !earlier.isEmpty {
                Section {
                    ForEach(earlier) { p in
                        NavigationLink(value: Route.checkIn(p.id)) {
                            VStack(alignment: .leading, spacing: 3) {
                                Text(p.when).font(.smallStrong).foregroundStyle(Color.words)
                                Text(p.notes ?? "").font(.small).foregroundStyle(Color.muted).lineLimit(3)
                            }.padding(.vertical, 2)
                        }.onPanel()
                    }
                } header: { SectionTitle("Previous check-ins") }
            }
        }
        .practiceList().listSectionSpacing(20).contentMargins(.top, 0, for: .scrollContent)
        .scrollDismissesKeyboard(.interactively)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                if typing { Button("Done") { typing = false }.font(.strong) } else {
                    Menu("More", systemImage: "ellipsis") {
                        Picker("Status", selection: .init(get: { checkIn.status }, set: { set($0, "Status updated") })) {
                            Text("Upcoming").tag("upcoming"); Text("To review").tag("to_review"); Text("Done").tag("done"); Text("Missed").tag("missed")
                        }
                    }
                }
            }
        }
        // A moment after they stop typing, and straight away if they leave.
        .task(id: text) {
            guard text != saved else { return }
            app.draft(checkIn.id, text)
            touched = true
            guard (try? await Task.sleep(for: .milliseconds(800))) != nil else { return }
            await save()
        }
        .onDisappear {
            guard touched else { return }
            touched = false
            let late = text != saved
            if late { app.draft(checkIn.id, text) }
            Task {
                do { if late { try await app.saveNotes(checkIn.id) } } catch { app.notice = "Your notes aren’t saved yet. Open the check-in to try again." }
                app.changed()
            }
        }
        // Changed somewhere else, and not being typed in here.
        .onChange(of: checkIn.notes) { _, new in if text == saved { text = new; saved = new } }
        .problem($problem)
    }

    private var waiting: Bool { app.outbox.contains { $0.path == "check-ins/\(checkIn.id)" } }

    private func save() async {
        let now = text
        state = "Saving…"
        do {
            try await app.saveNotes(checkIn.id)
            saved = now
            if text == now { state = "Saved" }
        } catch {
            // Said beside the notes rather than in the way of typing them.
            state = "Not saved"
        }
    }

    private func set(_ status: String, _ say: String) {
        Task {
            do {
                if text != saved { app.draft(checkIn.id, text); try await app.saveNotes(checkIn.id); saved = text }
                try await app.send("PATCH", "check-ins/\(checkIn.id)", ["status": status], say: say)
            } catch { problem = Problem(error) }
        }
    }
}
