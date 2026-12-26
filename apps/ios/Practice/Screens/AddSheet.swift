import SwiftUI

/// What a plus can add. It opens on the choices, or straight on one of them.
struct AddRequest: Identifiable {
    enum What: CaseIterable { case client, event, checkIn, payment, training, nutrition }
    let id = UUID()
    var what: What?
    /// When it starts, for an event added by tapping an hour on the calendar.
    var at: Date?
}

/// The plus at the top of a page: anything from Home, and straight to the one thing it's for everywhere else.
struct AddButton: View {
    var what: AddRequest.What?
    var label = "Add"
    @Environment(AppModel.self) private var app
    var body: some View { Button { app.add(what) } label: { Label(label, systemImage: "plus") } }
}

struct AddSheet: View {
    @Environment(AppModel.self) private var app
    @State private var what: AddRequest.What?
    @State private var detent: PresentationDetent
    private let at: Date?
    private static let short = PresentationDetent.height(272)

    init(_ request: AddRequest) {
        at = request.at
        _what = State(initialValue: request.what)
        _detent = State(initialValue: request.what == nil ? Self.short : .large)
    }

    var body: some View {
        Group {
            switch what {
            case nil: choices
            case .client: NewClient { app.push(.client($0)) }
            case .event: EventForm(day: app.tab == .calendar ? app.day : nil, at: at)
            case .checkIn: NewCheckIn()
            case .payment: PaymentForm()
            case .training: TrainingForm()
            case .nutrition: NutritionForm()
            }
        }
        .presentationDetents(what == nil ? [Self.short, .large] : [.large], selection: $detent)
        .presentationDragIndicator(what == nil ? .visible : .hidden)
    }

    private var choices: some View {
        ScrollView {
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: 3), spacing: 10) {
                choice(.client, "Client", "addClient")
                choice(.event, "Event", "addEvent")
                choice(.checkIn, "Check-in", "checkIn")
                if app.me?.training == true { choice(.training, "Training plan", "training") }
                if app.me?.food == true { choice(.nutrition, "Nutrition plan", "nutrition") }
                choice(.payment, "Payment", "billing")
            }
            .padding(16).padding(.top, 14)
        }
        .scrollBounceBehavior(.basedOnSize).dynamicTypeSize(...DynamicTypeSize.xxLarge)
    }

    private func choice(_ w: AddRequest.What, _ label: String, _ icon: String) -> some View {
        Button { withAnimation(.snappy) { what = w; detent = .large } } label: {
            VStack(spacing: 11) {
                Image(icon).resizable().frame(width: 24, height: 24)
                Text(label).font(.smallStrong).lineLimit(1).minimumScaleFactor(0.8)
            }
            .foregroundStyle(Color.words).frame(maxWidth: .infinity, minHeight: 108).padding(.horizontal, 4)
            .contentShape(.rect(cornerRadius: 24)).glassEffect(.regular.interactive(), in: .rect(cornerRadius: 24))
        }
        .buttonStyle(.plain).accessibilityLabel("Add \(label.lowercased())")
    }
}

/// What a new client costs has to load first.
private struct NewClient: View {
    let done: (String) -> Void
    var body: some View { Load(path: "clients") { (list: ClientList) in ClientForm(seat: list.seat, done: done) } }
}

/// Notes from a check-in that wasn't on a call: who it was with, then straight to writing it up.
private struct NewCheckIn: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        Load(path: "clients") { (list: ClientList) in
            PersonPicker(title: "Check-in with", people: list.clients.filter { $0.status != "archived" }.map { .init(id: $0.id, name: $0.name, avatarUrl: $0.avatarUrl) }) { c in
                Task { do { app.push(.checkIn(try await app.checkIn(with: c.id))) } catch { app.notice = Problem(error).message } }
            }
        }
    }
}

/// A new training plan, from a template. Building one from nothing is for the web.
private struct TrainingForm: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var clientId: String?
    @State private var template: PlanList.Template?
    @State private var busy = false
    @State private var problem: Problem?

    var body: some View {
        NavigationStack {
            Load(path: "training") { (list: PlanList) in
                Form {
                    Section {
                        TextField("Plan name", text: $name).onPanel()
                        ClientChoice(id: $clientId)
                    } footer: { if clientId != nil { Text("It takes over from any training plan they’re on now.").font(.small) } }
                    TemplateRows(templates: list.templates, chosen: $template)
                }
                .font(.text).foregroundStyle(Color.words).practiceList()
            }
            .navigationTitle("New training plan").navigationBarTitleDisplayMode(.inline)
            .sheetButtons(save: "Create", busy: busy, disabled: template == nil || name.trimmingCharacters(in: .whitespaces).isEmpty, action: save)
            .problem($problem)
        }
        .onChange(of: template) { old, new in if name.isEmpty || name == old?.name { name = new?.name ?? "" } }
    }

    private func save() {
        busy = true
        Task {
            struct Made: Decodable { var id: String }
            do {
                let made = try HTTP.decoder.decode(Made.self, from: try await app.send("POST", "training", ["name": name, "template": template?.key, "clientId": clientId], say: "Plan created"))
                dismiss()
                app.push(.program(made.id, nil))
            } catch { problem = Problem(error) }
            busy = false
        }
    }
}

/// A new nutrition plan: the coach's calories, split the way a template splits them, or numbers of their own.
private struct NutritionForm: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var clientId: String?
    @State private var template: PlanList.Template?
    @State private var calories = ""
    @State private var protein = ""
    @State private var carbs = ""
    @State private var fat = ""
    @State private var notes = ""
    @State private var busy = false
    @State private var asking: Person?
    @State private var made: String?
    @State private var problem: Problem?

    var body: some View {
        NavigationStack {
            Load(path: "nutrition") { (list: PlanList) in
                Form {
                    Section {
                        TextField("Plan name", text: $name).onPanel()
                        ClientChoice(id: $clientId)
                    } footer: { if clientId != nil { Text("It takes over from any nutrition plan they’re on now.").font(.small) } }
                    Section {
                        number("Calories", $calories, "kcal").onChange(of: calories) { split() }
                        number("Protein", $protein, "g")
                        number("Carbs", $carbs, "g")
                        number("Fat", $fat, "g")
                    } header: { SectionTitle("Each day") } footer: { if template?.split != nil { Text("Fill in the calories, and the rest follows the template.").font(.small) } }
                    Section { TextField("Notes", text: $notes, axis: .vertical).lineLimit(2...6).onPanel() }
                    TemplateRows(templates: list.templates, chosen: $template)
                }
                .font(.text).foregroundStyle(Color.words).practiceList()
            }
            .navigationTitle("New nutrition plan").navigationBarTitleDisplayMode(.inline)
            .sheetButtons(save: "Create", busy: busy, disabled: name.trimmingCharacters(in: .whitespaces).isEmpty, action: save)
            .problem($problem)
        }
        .onChange(of: template) { old, new in
            if name.isEmpty || name == old?.name { name = new?.name ?? "" }
            if let t = new, t.own { calories = text(t.calories); protein = text(t.protein); carbs = text(t.carbs); fat = text(t.fat) } else { split() }
        }
        // Left without answering: the plan's made, and nobody's on it yet.
        .supplements($asking, cancel: leave) { who, choice in finish(who, choice) }
    }

    private func text(_ n: Int?) -> String { n.map(String.init) ?? "" }
    private func split() {
        guard let s = template?.split, let kcal = Double(calories) else { return }
        protein = "\(Int((kcal * s.protein / 400).rounded()))"; carbs = "\(Int((kcal * s.carbs / 400).rounded()))"; fat = "\(Int((kcal * s.fat / 900).rounded()))"
    }
    private func number(_ label: String, _ value: Binding<String>, _ unit: String) -> some View {
        HStack(spacing: 5) {
            Text(label)
            TextField("–", text: value).keyboardType(.numberPad).multilineTextAlignment(.trailing).monospacedDigit().accessibilityLabel(label)
            Text(unit).foregroundStyle(Color.muted)
        }.onPanel()
    }

    private func save() {
        busy = true
        Task {
            struct Made: Decodable { var id: String; var ask: Bool; var warning: String? }
            do {
                let new = try HTTP.decoder.decode(Made.self, from: try await app.send("POST", "nutrition", [
                    "name": name, "template": template?.key, "clientId": clientId, "notes": notes, "calories": Int(calories), "protein": Int(protein), "carbs": Int(carbs), "fat": Int(fat),
                ], say: "Plan created"))
                made = new.id
                if let w = new.warning { app.notice = w }
                if new.ask, let clientId, let list: ClientList = app.cached("clients"), let c = list.clients.first(where: { $0.id == clientId }) { asking = .init(id: c.id, name: c.name) } else { leave() }
            } catch { problem = Problem(error) }
            busy = false
        }
    }
    private func finish(_ who: Person, _ choice: String) {
        guard let made else { return }
        busy = true
        Task {
            do { _ = try await app.giveNutrition(made, to: who, choice) } catch { app.notice = Problem(error).message }
            leave()
        }
    }
    private func leave() {
        dismiss()
        if let made { app.push(.nutritionPlan(made)) }
        made = nil
    }
}

/// Who a new plan is for. Nobody, to begin with.
private struct ClientChoice: View {
    @Binding var id: String?
    @Environment(AppModel.self) private var app
    @State private var people: [ClientList.Row] = []
    var body: some View {
        Choice("For", $id, [(nil, "No one yet")] + people.map { (Optional($0.id), $0.name) }).onPanel()
        .task {
            if let seen: ClientList = app.cached("clients") { people = seen.clients.filter { $0.status != "archived" } }
            if let new: ClientList = try? await app.get("clients") { people = new.clients.filter { $0.status != "archived" } }
        }
    }
}

/// The coach's own templates, then Practice's.
private struct TemplateRows: View {
    let templates: [PlanList.Template]
    @Binding var chosen: PlanList.Template?
    var body: some View {
        ForEach([true, false], id: \.self) { own in
            let some = templates.filter { $0.own == own }
            if !some.isEmpty {
                Section {
                    ForEach(some) { t in
                        let on = chosen == t
                        Button { chosen = on ? nil : t } label: {
                            HStack(spacing: 12) {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(t.name).font(.name).foregroundStyle(Color.words)
                                    if let d = t.detail { Text(d).font(.small).foregroundStyle(Color.muted) }
                                    if on, let s = t.summary { Text(s).font(.small).foregroundStyle(Color.words).padding(.top, 4) }
                                }
                                Spacer(minLength: 8)
                                Image(systemName: on ? "checkmark.circle.fill" : "circle").font(.system(size: 21)).foregroundStyle(on ? Color.ink : .faint.opacity(0.5))
                            }.padding(.vertical, 2).contentShape(.rect)
                        }
                        .buttonStyle(.plain).accessibilityAddTraits(on ? .isSelected : []).onPanel()
                    }
                } header: { SectionTitle(own ? "Start from your templates" : "Start from Practice’s templates") }
            }
        }
    }
}
