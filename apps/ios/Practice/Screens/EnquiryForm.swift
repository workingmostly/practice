import SwiftUI

/// The form on the coach's profile. What people answer lands in the Inbox, so it opens from there as well as from the profile.
struct EnquiryFormSheet: View {
    var body: some View { Load(path: "profile", shape: .form) { (p: Profile) in FormEditor(saved: p.form, published: p.published) } }
}

private struct FormEditor: View {
    let published: Bool
    @State private var saved: Profile.Form
    @State private var form: Profile.Form
    /// The question that's open.
    @State private var path: [String] = []
    @State private var busy = false
    @State private var problem: Problem?
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    init(saved: Profile.Form, published: Bool) { self.published = published; _saved = State(initialValue: saved); _form = State(initialValue: saved) }

    var body: some View {
        NavigationStack(path: $path) {
            Form {
                Section { Toggle("Show on your profile", isOn: $form.on).tint(.go).onPanel() } footer: { if !published { Text("Your profile is hidden, so nobody can see the form yet.").font(.small).foregroundStyle(Color.muted) } }
                Section {
                    TextField("Title", text: $form.title.most(120)).onPanel()
                    TextField("An introduction, if you like", text: .init(get: { form.intro ?? "" }, set: { form.intro = $0.isEmpty ? nil : $0 }).most(1000), axis: .vertical).lineLimit(1...6).onPanel()
                } header: { SectionTitle("At the top") }
                Section {
                    ForEach(form.questions) { q in
                        NavigationLink(value: q.id) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(q.label).font(.text).foregroundStyle(Color.words)
                                Text([Profile.Question.types.first { $0.0 == q.type }?.1, q.required ? "Required" : nil].compactMap(\.self).joined(separator: " · ")).font(.small).foregroundStyle(Color.muted)
                            }.padding(.vertical, 1)
                        }
                        .onPanel()
                        .deleteDisabled(q.always)
                    }
                    .onMove { form.questions.move(fromOffsets: $0, toOffset: $1) }
                    .onDelete { form.questions.remove(atOffsets: $0) }
                    if form.questions.count < 20 { AddRow(label: "Add a question", action: add) }
                } header: { SectionTitle("Questions") } footer: { Text("Hold and drag to change the order. Name and email are always asked, so you can reply.").font(.small).foregroundStyle(Color.muted) }
                Section { TextField("Thanks, I’ll be in touch soon.", text: $form.thanks.most(500), axis: .vertical).lineLimit(1...4).onPanel() } header: { SectionTitle("After they send it") }
            }
            .font(.text).foregroundStyle(Color.words).practiceList()
            .navigationTitle("Enquiry form").navigationBarTitleDisplayMode(.inline)
            .sheetButtons(save: "Save", busy: busy, disabled: form == saved, action: save)
            .navigationDestination(for: String.self) { id in
                if let i = form.questions.firstIndex(where: { $0.id == id }) {
                    QuestionEditor(question: .init(get: { form.questions.indices.contains(i) ? form.questions[i] : .init(id: id, label: "", type: "short", required: false, options: []) }, set: { if form.questions.indices.contains(i), form.questions[i].id == id { form.questions[i] = $0 } })) {
                        path = []
                        form.questions.removeAll { $0.id == id }
                    }
                }
            }
            .problem($problem)
        }
        // Back from one that was never filled in.
        .onChange(of: path) { if path.isEmpty { form.questions.removeAll { !$0.always && $0.label.words.isEmpty } } }
        .interactiveDismissDisabled(form != saved)
    }

    private func add() {
        let new = Profile.Question(id: "q_\(String(Int(Date.now.timeIntervalSince1970 * 1000), radix: 36))", label: "", type: "short", required: false, options: [])
        form.questions.append(new)
        path = [new.id]
    }

    private func save() {
        // Said here as well as by the server, because without a connection the server doesn't hear about it until later.
        if form.title.words.isEmpty { problem = .init(message: "Give the form a title."); return }
        if form.thanks.words.isEmpty { problem = .init(message: "Add a message for after they send it."); return }
        if let q = form.questions.first(where: { $0.label.words.isEmpty }) { problem = .init(message: "Every question needs some words. Check your \(q.id) question."); return }
        for i in form.questions.indices { form.questions[i].options = form.questions[i].type == "select" ? form.questions[i].options.filter { !$0.words.isEmpty } : [] }
        if let q = form.questions.first(where: { $0.type == "select" && $0.options.isEmpty }) { problem = .init(message: "Give “\(q.label)” something to choose from."); return }
        busy = true
        Task {
            do {
                guard var fields = try JSONSerialization.jsonObject(with: JSONEncoder().encode(form)) as? [String: Any] else { throw Problem.unknown }
                if form.intro == nil { fields["intro"] = NSNull() }
                try await app.send("PATCH", "profile/form", fields, say: "Form saved")
                dismiss()
            } catch { problem = Problem(error) }
            busy = false
        }
    }
}

private struct QuestionEditor: View {
    @Binding var question: Profile.Question
    let delete: () -> Void
    @FocusState private var typing: Field?
    private enum Field: Hashable { case label, option(Int) }

    var body: some View {
        Form {
            Section { TextField("What would you like to ask?", text: $question.label.most(200), axis: .vertical).lineLimit(1...4).focused($typing, equals: .label).onPanel() } footer: {
                if question.always { Text("Always asked, so you can reply.").font(.small).foregroundStyle(Color.muted) }
            }
            if !question.always {
                Section {
                    Choice("Answer", $question.type, Profile.Question.types).onPanel()
                    Toggle("Required", isOn: $question.required).tint(.go).onPanel()
                }
                if question.type == "select" {
                    Section {
                        ForEach(question.options.indices, id: \.self) { i in
                            TextField("Option \(i + 1)", text: .init(get: { question.options.indices.contains(i) ? question.options[i] : "" }, set: { if question.options.indices.contains(i) { question.options[i] = $0 } }).most(100))
                                .focused($typing, equals: .option(i)).submitLabel(.next).onSubmit { another() }.onPanel()
                        }
                        .onDelete { question.options.remove(atOffsets: $0) }
                        if question.options.count < 20 { AddRow(label: "Add an option") { another() } }
                    } header: { SectionTitle("Options") } footer: { Text("Swipe one to remove it.").font(.small).foregroundStyle(Color.muted) }
                }
                Section { Button("Delete question", action: delete).foregroundStyle(Color.stop).onPanel() }
            }
        }
        .font(.text).foregroundStyle(Color.words).practiceList()
        .navigationTitle("Question").navigationBarTitleDisplayMode(.inline)
        .onAppear { if question.label.isEmpty { typing = .label } }
        .onChange(of: question.type) { if question.type == "select", question.options.isEmpty { question.options = ["", ""] } }
    }
    private func another() {
        // The next empty one, or a new one.
        let i = question.options.firstIndex { $0.isEmpty } ?? question.options.count
        if i == question.options.count { guard i < 20 else { return }; question.options.append("") }
        Task { typing = .option(i) }
    }
}
