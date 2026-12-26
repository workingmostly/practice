import SwiftUI

/// Asking for the tick by the practice's name, and where that's got to.
struct VerifySheet: View {
    let check: Profile.Check
    @State private var how: String
    @State private var busy = false
    @State private var problem: Problem?
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    init(check: Profile.Check) { self.check = check; _how = State(initialValue: check.status == "rejected" ? check.evidence ?? "" : "") }
    private var pending: Bool { check.status == "pending" }
    private var answer: String { how.trimmingCharacters(in: .whitespacesAndNewlines) }

    var body: some View {
        NavigationStack {
            Group { if pending { waiting } else { asking } }
                .navigationTitle(pending ? "Being checked" : "Get verified").navigationBarTitleDisplayMode(.inline)
                .problem($problem)
        }
        .interactiveDismissDisabled(!pending && answer != (check.evidence ?? "") && !answer.isEmpty)
    }

    private var asking: some View {
        Form {
            VStack(spacing: 12) {
                VerifiedMark(size: 44)
                Text("We check your practice is real and run by you. Then this tick shows by your name.").foregroundStyle(Color.muted).multilineTextAlignment(.center)
            }
            .frame(maxWidth: .infinity).plain(top: 8, bottom: 4)
            if check.status == "rejected", let note = check.note {
                Section { Text(note).onPanel() } header: { SectionTitle("From our last check") }
            }
            Section {
                TextField("Your website, Instagram, a register you’re on (like CIMSPA), or a gym you coach at", text: $how.most(1000), axis: .vertical).lineLimit(4...10).onPanel()
            } header: { SectionTitle("How can we check it’s you?") } footer: {
                Text("Only we see this. It usually takes a couple of working days, and you don’t need to send ID.").font(.small).foregroundStyle(Color.muted)
            }
        }
        .font(.text).foregroundStyle(Color.words).practiceList()
        .sheetButtons(save: "Send", busy: busy, disabled: answer.isEmpty) { send("POST", ["evidence": answer], "Sent for checking") }
    }

    private var waiting: some View {
        Form {
            Section { Text(check.evidence ?? "").onPanel() } header: { SectionTitle("What you sent") } footer: {
                Text(["You asked\(check.askedAt.map { " on \(Days(app.me?.zone ?? .current).text($0, "d MMMM"))" } ?? "").", "It usually takes a couple of working days."].joined(separator: " ")).font(.small).foregroundStyle(Color.muted)
            }
            Section { Button("Withdraw request") { send("DELETE", [:], "Request withdrawn") }.foregroundStyle(Color.stop).disabled(busy).onPanel() }
        }
        .font(.text).foregroundStyle(Color.words).practiceList()
        .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Done") { dismiss() }.font(.strong) } }
    }

    private func send(_ method: String, _ body: [String: Any?], _ say: String) {
        busy = true
        Task {
            do { try await app.send(method, "profile/verify", body, say: say); dismiss() } catch { problem = Problem(error) }
            busy = false
        }
    }
}

/// The blue tick, or its empty place.
struct VerifiedMark: View {
    var size: CGFloat = 22
    /// Nil for the real one.
    var empty: String?
    var body: some View {
        Image(empty == nil ? "verified" : "seal").resizable().foregroundStyle(empty == nil ? Color(light: 0x1D9BF0, dark: 0x1D9BF0) : .faint).frame(width: size, height: size)
            .overlay { Image(systemName: empty ?? "checkmark").font(.system(size: size * 0.41, weight: .heavy)).foregroundStyle(empty == nil ? Color.card : .faint) }
            .accessibilityHidden(true)
    }
}
