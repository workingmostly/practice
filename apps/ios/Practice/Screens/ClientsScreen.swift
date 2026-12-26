import SwiftUI

private let statuses = [("active", "Active"), ("paused", "Paused"), ("lead", "Lead"), ("archived", "Archived")]
func statusLabel(_ s: String) -> String { statuses.first { $0.0 == s }?.1 ?? s }

struct ClientsScreen: View {
    @State private var filter = "current"
    @Environment(AppModel.self) private var app

    var body: some View {
        Load(path: "clients") { (list: ClientList) in
            let shown = list.clients.filter { c in
                filter == "current" ? c.status != "archived" : c.status == filter
            }
            Group {
                if shown.isEmpty {
                    Empty(title: filter == "current" ? "No clients yet" : "No one here", detail: filter == "current" ? "Add your first client and they’ll show here." : nil, icon: "person.2") {
                        if filter == "current" { Button("Add client") { app.add(.client) }.buttonStyle(PrimaryButton()).fixedSize() }
                    }
                } else {
                    List(shown) { ClientRow(client: $0, status: filter == "current") }
                    .practiceList().contentMargins(.top, 6, for: .scrollContent)
                }
            }
        }
        .navigationTitle("Clients").navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Picker("Show", selection: $filter) {
                        Text("All").tag("current")
                        ForEach(statuses, id: \.0) { Text($0.1).tag($0.0) }
                    }
                } label: { Label("Show", systemImage: "line.3.horizontal.decrease") }
            }
            ToolbarItem(placement: .topBarTrailing) { AddButton(what: .client, label: "Add client") }
        }
    }
}

struct ClientRow: View {
    let client: ClientList.Row
    /// Whether to say so when they're not active.
    var status = true
    var body: some View {
        let c = client
        NavigationLink(value: Route.client(c.id)) {
            Row(title: c.name, detail: c.next.map { "Next: \($0.replacing(/^To/, with: "to"))" } ?? c.program ?? c.nutrition) { Avatar(name: c.name, url: c.avatarUrl) } trail: {
                if c.review { Pill(text: "Check health", tone: .waiting) } else if c.status != "active" && status { Pill(text: statusLabel(c.status)) }
            }
        }.onRow(.client(c.id))
    }
}

struct ClientScreen: View {
    let id: String
    @Environment(AppModel.self) private var app
    @State private var problem: Problem?
    @State private var sheet: Sheet?
    @State private var asking: Seat?
    @State private var expanded: Set<String> = []

    private enum Sheet: Identifiable {
        case edit, notes, event, pay, page(URL)
        var id: String { switch self { case .edit: "edit"; case .notes: "notes"; case .event: "event"; case .pay: "pay"; case .page(let u): u.absoluteString } }
    }

    var body: some View {
        Load(path: "clients/\(id)", shape: .header) { (c: ClientDetail) in
            List {
                VStack(spacing: 10) {
                    Avatar(name: c.name, url: c.avatarUrl, size: 76)
                    VStack(spacing: 6) {
                        Text(c.name).font(.heading).foregroundStyle(Color.words)
                        if c.status != "active" { Pill(text: statusLabel(c.status)) }
                        if !c.goals.isEmpty { Text(c.goals.joined(separator: " · ")).font(.small).foregroundStyle(Color.muted).multilineTextAlignment(.center) }
                    }
                    if !c.reach.isEmpty { ReachBar(ways: c.reach).padding(.top, 8) }
                    if let p = c.program, c.status == "active" {
                        Button { app.push(.program(p.id, .init(id: c.id, name: c.name, avatarUrl: c.avatarUrl))) } label: { PlayLabel("Train \(c.name.split(separator: " ").first.map(String.init) ?? c.name)") }
                            .buttonStyle(PrimaryButton()).padding(.top, 8).padding(.horizontal, -4)
                    }
                }
                .frame(maxWidth: .infinity).plain(top: 12, bottom: 4)

                if let w = c.waiver, w.review {
                    Section {
                        Row(title: "Check their health answers", detail: "Something to talk through, on the web") {
                            Image(systemName: "heart.text.square").font(.system(size: 20)).foregroundStyle(Color.accent).frame(width: 40, height: 40)
                        }.onPanel()
                    }
                }

                Section {
                    ForEach(c.upcoming) { e in NavigationLink(value: Route.event(e.id)) { UpcomingRow(event: e) }.onPanel() }
                    add("Add to calendar") { sheet = .event }
                } header: { SectionTitle("Coming up") }

                if c.program != nil || c.nutrition != nil {
                    Section {
                        if let p = c.program {
                            planRow(p, "training") { app.push(.program(p.id, .init(id: c.id, name: c.name, avatarUrl: c.avatarUrl))) }
                        }
                        // Opens what the client sees.
                        if let n = c.nutrition { planRow(n, "nutrition") { sheet = .page(n.link) } }
                    } header: { SectionTitle("Plans") }
                }

                Section {
                    Button { sheet = .notes } label: {
                        Text(c.notes.isEmpty ? "Add a note" : c.notes).font(.text).foregroundStyle(c.notes.isEmpty ? Color.muted : .words)
                            .lineLimit(6).frame(maxWidth: .infinity, alignment: .leading).contentShape(.rect)
                    }.onPanel()
                } header: { SectionTitle("Notes") }

                if !c.workouts.isEmpty {
                    Section { ForEach(c.workouts.prefix(5)) { workout($0) } } header: { SectionTitle("Workouts") }
                }

                Section {
                    ForEach(c.checkIns) { k in
                        NavigationLink(value: Route.checkIn(k.id)) {
                            HStack(spacing: 8) {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(k.when).font(.name).foregroundStyle(Color.words)
                                    if let p = k.preview { Text(p).font(.small).foregroundStyle(Color.muted).lineLimit(1) }
                                }
                                Spacer(minLength: 8)
                                Pill.checkIn(k.status)
                            }.padding(.vertical, 2)
                        }.onPanel()
                    }
                    add("Log a check-in") { log() }
                } header: { SectionTitle("Check-ins") }

                Section {
                    ForEach(c.payments) { p in
                        NavigationLink(value: Route.payment(p.id)) {
                            HStack(spacing: 8) {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(money(p.amount, p.currency)).font(.name).foregroundStyle(Color.words)
                                    Text("\(p.description) · \(p.when)").font(.small).foregroundStyle(Color.muted).lineLimit(1)
                                }
                                Spacer(minLength: 8)
                                Pill.payment(p.status, transferSent: p.transferSent)
                            }.padding(.vertical, 2)
                        }.onPanel()
                    }
                    add("Request a payment") { sheet = .pay }
                } header: { SectionTitle("Payments") }

                if let w = c.waiver, let name = w.emergencyName {
                    Section {
                        HStack {
                            Text(name).font(.text).foregroundStyle(Color.words)
                            Spacer()
                            if let phone = w.emergencyPhone, let url = URL(string: "tel:\(phone.filter { !$0.isWhitespace })") { Link(phone, destination: url).font(.name).foregroundStyle(Color.words) }
                        }.onPanel()
                    } header: { SectionTitle("Emergency contact") }
                }
            }
            .practiceList().listSectionSpacing(20).contentMargins(.top, 0, for: .scrollContent)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Menu("More", systemImage: "ellipsis") {
                        Button("Edit details", systemImage: "pencil") { sheet = .edit }
                        Picker(selection: .init(get: { c.status }, set: { change(to: $0, c) })) {
                            ForEach(statuses, id: \.0) { Text($0.1).tag($0.0) }
                        } label: { Label("Status", systemImage: "person.badge.clock") }.pickerStyle(.menu)
                    }
                }
            }
            .sheet(item: $sheet) { sheet in
                switch sheet {
                case .edit: ClientForm(editing: c, seat: c.seat)
                case .notes: NotesSheet(id: id, saved: c.notes)
                case .event: EventForm(client: .init(id: c.id, name: c.name, avatarUrl: c.avatarUrl))
                case .pay: PaymentForm(client: .init(id: c.id, name: c.name, avatarUrl: c.avatarUrl))
                case .page(let url): WebPage(url: url).ignoresSafeArea()
                }
            }
        }
        .navigationTitle("Client").navigationBarTitleDisplayMode(.inline)
        .alert("Make them active?", isPresented: .init(get: { asking != nil }, set: { if !$0 { asking = nil } })) {
            Button("Make active") { set("active") }
            Button("Cancel", role: .cancel) {}
        } message: { Text(asking?.note ?? "") }
        .problem($problem)
    }

    private func add(_ label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 8) { Image(systemName: "plus"); Text(label) }
                .font(.smallStrong).foregroundStyle(Color.muted).frame(maxWidth: .infinity, alignment: .leading).contentShape(.rect)
        }.onPanel()
    }

    private func planRow(_ p: ClientDetail.Plan, _ icon: String, open: @escaping () -> Void) -> some View {
        LinkRow(link: p.link, send: p.send, whose: "their \(icon) plan", open: open) {
            Row(title: p.name, detail: p.detail) {
                Image(icon).resizable().frame(width: 19, height: 19).foregroundStyle(Color.muted).frame(width: 40, height: 40).background(Color.soft, in: .rect(cornerRadius: 11))
            }
        }.onPanel()
    }

    private func workout(_ w: ClientDetail.Workout) -> some View {
        let facts = [w.when, w.minutes.map { "\($0) min" }, w.sets > 0 ? "\(w.sets) \(w.sets == 1 ? "set" : "sets")" : nil].compactMap(\.self).joined(separator: " · ")
        let open = expanded.contains(w.id)
        return VStack(alignment: .leading, spacing: 12) {
            Button { withAnimation(.snappy) { if open { expanded.remove(w.id) } else { expanded.insert(w.id) } } } label: {
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(w.day).font(.name).foregroundStyle(Color.words)
                        Text(facts).font(.small).foregroundStyle(Color.muted)
                    }
                    Spacer()
                    Arrow().rotationEffect(.degrees(open ? 90 : 0))
                }.contentShape(.rect)
            }
            .buttonStyle(.plain).accessibilityHint(open ? "Hides what they did" : "Shows what they did")
            if open {
                ForEach(w.exercises, id: \.self) { e in
                    VStack(alignment: .leading, spacing: 1) {
                        Text(e.name).font(.smallStrong).foregroundStyle(Color.words)
                        Text(e.did ?? "Skipped").font(.small).foregroundStyle(Color.muted)
                    }
                }
                if let note = w.note { Text("“\(note)”").font(.small).foregroundStyle(Color.words) }
            }
        }
        .padding(.vertical, 2).onPanel()
    }

    private func change(to status: String, _ c: ClientDetail) {
        guard status != c.status else { return }
        if status == "active", c.seat.note != nil { asking = c.seat } else { set(status) }
    }
    private func set(_ status: String) {
        Task { do { try await app.send("PATCH", "clients/\(id)", ["status": status], say: "Moved to \(statusLabel(status).lowercased())") } catch { problem = Problem(error) } }
    }
    private func log() {
        Task {
            do { app.push(.checkIn(try await app.checkIn(with: id))) } catch { problem = Problem(error) }
        }
    }
}

/// Private notes about a client.
private struct NotesSheet: View {
    let id: String
    let saved: String
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var text = ""
    @State private var busy = false
    @State private var problem: Problem?
    @FocusState private var typing: Bool
    var body: some View {
        NavigationStack {
            TextEditor(text: $text).font(.text).foregroundStyle(Color.words).focused($typing).scrollContentBackground(.hidden)
                .padding(.horizontal, 16).background(Color.card)
                .navigationTitle("Notes").navigationBarTitleDisplayMode(.inline)
                .sheetButtons(save: "Save", busy: busy, disabled: text == saved) {
                    busy = true
                    Task {
                        do { try await app.send("PATCH", "clients/\(id)", ["notes": text], say: "Notes saved"); dismiss() } catch { problem = Problem(error) }
                        busy = false
                    }
                }
                .problem($problem)
        }
        .onAppear { text = saved; typing = true }
        .interactiveDismissDisabled(text != saved && !text.isEmpty)
    }
}

/// Adds a client, or changes how to reach one. Their goals, plans and apps are on the web.
struct ClientForm: View {
    var editing: ClientDetail?
    let seat: Seat
    var done: (String) -> Void = { _ in }
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var email = ""
    @State private var phone = ""
    @State private var prefers = "whatsapp"
    @State private var handle = ""
    @State private var busy = false
    @State private var problem: Problem?
    private let methods = ["whatsapp", "email", "phone", "sms", "instagram"]

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Name", text: $name).textContentType(.name).onPanel()
                    TextField("Email", text: $email).keyboardType(.emailAddress).textContentType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled().onPanel()
                    TextField("Phone", text: $phone).keyboardType(.phonePad).textContentType(.telephoneNumber).onPanel()
                }
                Section {
                    Choice("Prefers", $prefers, methods.map { ($0, $0 == "phone" ? "Phone call" : $0 == "sms" ? "Text message" : WayIcon.label($0)) }).onPanel()
                    if prefers == "instagram" { TextField("@handle", text: $handle).textInputAutocapitalization(.never).autocorrectionDisabled().onPanel() }
                } footer: {
                    if editing == nil {
                        if !seat.open {
                            VStack(alignment: .leading, spacing: 10) {
                                Text("Your seats are all taken, so they’ll be saved as a lead.").font(.small)
                                Button("Add a seat") { dismiss(); app.push(.seats) }.buttonStyle(SecondaryButton(small: true))
                            }
                        } else if let note = seat.note { Text(note).font(.small) }
                    }
                }
            }
            .font(.text).foregroundStyle(Color.words).practiceList()
            .navigationTitle(editing == nil ? "Add client" : "Edit details").navigationBarTitleDisplayMode(.inline)
            .sheetButtons(save: editing == nil ? "Add" : "Save", busy: busy, disabled: name.trimmingCharacters(in: .whitespaces).isEmpty, action: save)
            .problem($problem)
        }
        .onAppear {
            guard let c = editing, name.isEmpty else { return }
            name = c.name; email = c.email ?? ""; phone = c.phone ?? ""; prefers = c.preferredContact ?? (c.phone != nil ? "whatsapp" : "email"); handle = c.handle ?? ""
        }
    }

    private func save() {
        busy = true
        // A number or address of its own is kept until the one it was copied from changes.
        let keep = prefers == "instagram" || (editing?.preferredContact == prefers && handle != editing?.phone && handle != editing?.email)
        var body: [String: Any?] = ["name": name, "email": email, "phone": phone, "preferredContact": prefers, "handle": keep ? handle : nil]
        Task {
            do {
                if let editing {
                    try await app.send("PATCH", "clients/\(editing.id)", body, say: "Saved")
                    dismiss()
                } else {
                    struct Made: Decodable { var id: String }
                    body["status"] = seat.open ? "active" : "lead"
                    let made = try HTTP.decoder.decode(Made.self, from: try await app.send("POST", "clients", body, say: "Client added"))
                    dismiss()
                    done(made.id)
                }
            } catch { problem = Problem(error) }
            busy = false
        }
    }
}

extension View {
    /// Cancel on the left, and what the sheet is for on the right.
    func sheetButtons(save: String, busy: Bool, disabled: Bool, action: @escaping () -> Void) -> some View { modifier(SheetButtons(save: save, busy: busy, disabled: disabled, action: action)) }
}
private struct SheetButtons: ViewModifier {
    let save: String, busy: Bool, disabled: Bool, action: () -> Void
    @Environment(\.dismiss) private var dismiss
    func body(content: Content) -> some View {
        content.toolbar {
            ToolbarItem(placement: .topBarLeading) { Button("Cancel") { dismiss() }.font(.text).disabled(busy) }
            ToolbarItem(placement: .topBarTrailing) {
                Button(action: action) { if busy { ProgressView() } else { Text(save).font(.strong) } }.disabled(disabled || busy)
            }
        }
    }
}
