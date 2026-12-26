import SwiftUI

/// Training plans or nutrition plans, and who's following each.
struct PlansScreen: View {
    enum Kind: String { case training, nutrition }
    let kind: Kind
    @Environment(AppModel.self) private var app

    var body: some View {
        Load(path: kind.rawValue) { (list: PlanList) in
            if list.plans.isEmpty {
                Empty(title: "No \(kind.rawValue) plans yet", detail: "Start one from a template, and give it to a client.", image: kind.rawValue) {
                    if kind == .training || app.me?.food == true { Button("New plan") { app.add(kind == .training ? .training : .nutrition) }.buttonStyle(PrimaryButton()).fixedSize() }
                }
            } else {
                List(list.plans) { PlanRow(plan: $0, kind: kind) }.practiceList().contentMargins(.top, 6, for: .scrollContent)
            }
        }
        .navigationTitle(kind == .training ? "Training" : "Nutrition").navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if kind == .training || app.me?.food == true {
                ToolbarItem(placement: .topBarTrailing) { AddButton(what: kind == .training ? .training : .nutrition, label: "New plan") }
            }
        }
    }
}

struct PlanRow: View {
    let plan: PlanList.Row
    let kind: PlansScreen.Kind
    var body: some View {
        let route = kind == .training ? Route.program(plan.id, nil) : .nutritionPlan(plan.id)
        NavigationLink(value: route) {
            Row(title: plan.name, detail: plan.detail) { EmptyView() } trail: { Faces(people: plan.clients) }
        }.onRow(route)
    }
}

/// The first few people following something, overlapping, and how many more.
struct Faces: View {
    let people: [Person]
    var body: some View {
        if !people.isEmpty {
            HStack(spacing: -8) {
                ForEach(people.prefix(3)) { p in Avatar(name: p.name, url: p.avatarUrl, size: 28).padding(2).background(Color.card, in: .circle) }
                if people.count > 3 { Text("+\(people.count - 3)").font(.tiny).foregroundStyle(Color.muted).padding(.leading, 14) }
            }
            .accessibilityElement().accessibilityLabel("\(people.count) \(people.count == 1 ? "client" : "clients")")
        }
    }
}

/// A training plan. With a client, it's theirs to train: what's next is open and ready to start.
struct ProgramScreen: View {
    let id: String
    var client: Person?
    @Environment(AppModel.self) private var app
    @Environment(\.openURL) private var openURL
    @State private var open: Set<Int>?
    @State private var picking = false
    @State private var page: Page?
    @State private var replacing: Workout?
    @State private var problem: Problem?

    var body: some View {
        Load(path: "training/\(id)", shape: .header) { (p: TrainingPlan) in
            let theirs = client.flatMap { c in p.clients.first { $0.id == c.id } }
            let shown = open ?? [theirs?.next ?? p.days.first { !$0.isEmpty }?.position ?? 0]
            List {
                VStack(alignment: .leading, spacing: 6) {
                    if let client {
                        HStack(spacing: 8) { Avatar(name: client.name, url: client.avatarUrl, size: 26); Text("With \(client.name)").font(.small).foregroundStyle(Color.muted) }.padding(.bottom, 2)
                    }
                    Text(p.name).font(.display).kerning(-0.5).foregroundStyle(Color.words).accessibilityAddTraits(.isHeader)
                    Text(p.detail).font(.small).foregroundStyle(Color.muted)
                    if client == nil, let about = p.description { Text(about).font(.text).foregroundStyle(Color.words).padding(.top, 6) }
                }
                .frame(maxWidth: .infinity, alignment: .leading).plain(top: 8, bottom: 8)

                ForEach(p.days) { d in
                    Section { day(d, p, theirs, isOpen: shown.contains(d.position), shown: shown) }
                }

                if client == nil {
                    Section {
                        ForEach(p.clients) { c in
                            LinkRow(link: c.link, send: c.send, whose: "\(c.person.firstName)’s", open: { app.push(.program(id, c.person)) }) { Row(title: c.name) { Avatar(name: c.name, url: c.avatarUrl, size: 34) } }
                                .swipeActions { Button("Take off") { remove(c) }.tint(.stop) }
                                .onPanel()
                        }
                        AddRow(label: "Add a client") { picking = true }
                    } header: { SectionTitle("Clients") }
                }
            }
            .practiceList().listSectionSpacing(14).contentMargins(.top, 0, for: .scrollContent)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Menu("More", systemImage: "ellipsis") {
                        if let theirs {
                            Button("See what \(client?.firstName ?? "they") sees", systemImage: "iphone") { page = .init(url: theirs.link) }
                            LinkActions(link: theirs.link, send: theirs.send)
                            Button("Open client", systemImage: "person") { app.push(.client(theirs.id)) }
                        }
                        Button("Edit on the web", systemImage: "arrow.up.right") { openURL(p.webUrl) }
                    }
                }
            }
            .sheet(isPresented: $picking) { PersonPicker(title: "Add a client", people: p.people.filter { x in !p.clients.contains { $0.id == x.id } }, note: "It takes over from any training plan they’re on now.") { give($0) } }
            .sheet(item: $page) { WebPage(url: $0.url).ignoresSafeArea() }
        }
        .navigationTitle("Training plan").navigationBarTitleDisplayMode(.inline).toolbar(removing: .title)
        .alert("You’ve a workout going", isPresented: .init(get: { replacing != nil }, set: { if !$0 { replacing = nil } }), presenting: replacing) { new in
            Button("Go back to it") { app.playing = true }
            Button("Start this instead", role: .destructive) { app.begin(new) }
            Button("Cancel", role: .cancel) {}
        } message: { _ in Text("Starting another loses \(app.workout.map { "\($0.day.name)\($0.client.map { " with \($0.firstName)" } ?? "")" } ?? "it").") }
        .problem($problem)
    }

    @ViewBuilder private func day(_ d: Day, _ p: TrainingPlan, _ theirs: Follower?, isOpen: Bool, shown: Set<Int>) -> some View {
        Button { withAnimation(.snappy) { open = isOpen ? shown.subtracting([d.position]) : shown.union([d.position]) } } label: {
            HStack(spacing: 12) {
                Image(d.icon).resizable().frame(width: 19, height: 19).foregroundStyle(Color.words).frame(width: 40, height: 40).background(Color.soft, in: .rect(cornerRadius: 11))
                VStack(alignment: .leading, spacing: 2) {
                    Text(d.name).font(.name).foregroundStyle(Color.words)
                    Text(d.detail).font(.small).foregroundStyle(Color.muted)
                }
                Spacer(minLength: 8)
                if let theirs, theirs.next == d.position { Pill(text: "Next", tone: .good) }
                Arrow().rotationEffect(.degrees(isOpen ? 90 : 0))
            }.padding(.vertical, 2).contentShape(.rect)
        }
        .buttonStyle(.plain).disabled(d.isEmpty).accessibilityHint(isOpen ? "Hides what’s in it" : "Shows what’s in it").onPanel()

        if isOpen && !d.isEmpty {
            if let s = d.session {
                VStack(alignment: .leading, spacing: 12) {
                    SessionShape(steps: s.steps).frame(height: 44)
                    if let note = s.note { Text(note).font(.small).foregroundStyle(Color.words) }
                    SessionSteps(blocks: s.blocks)
                    if let was = theirs?.last?.first(where: { $0.day == d.position })?.session { Text("Last time: \(was)").font(.small).foregroundStyle(Color.muted) }
                }.padding(.vertical, 4).onPanel()
            }
            ForEach(d.exercises) { x in
                HStack(spacing: 12) {
                    ExerciseTile(exercise: x)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(x.name).font(.smallStrong).foregroundStyle(Color.words)
                        Text(x.summary).font(.tinyText).foregroundStyle(Color.muted)
                        if let n = x.notes { Text(n).font(.tinyText).foregroundStyle(Color.muted).italic() }
                    }
                    Spacer(minLength: 4)
                    if let g = x.group { Pill(text: "Superset \(g)") }
                }.onPanel()
            }
            start(d, p).listRowBackground(Color.panel).listRowInsets(.init(top: 14, leading: 20, bottom: 18, trailing: 20))
        }
    }

    /// Straight in with a client, or when nobody's on the plan. Otherwise, who it's with.
    @ViewBuilder private func start(_ d: Day, _ p: TrainingPlan) -> some View {
        let label = PlayLabel(d.session == nil ? "Start workout" : "Start session")
        if let w = app.workout, w.planId == id, w.day.position == d.position, client == nil || w.client?.id == client?.id {
            Button { app.playing = true } label: { PlayLabel("Carry on") }.buttonStyle(PrimaryButton())
        } else if client != nil || p.clients.isEmpty {
            Button { begin(d, p, client) } label: { label }.buttonStyle(PrimaryButton())
        } else {
            Menu {
                ForEach(p.clients) { c in Button("With \(c.name)") { begin(d, p, c.person) } }
                Button("Just me") { begin(d, p, nil) }
            } label: { label }.buttonStyle(PrimaryButton())
        }
    }

    private func begin(_ d: Day, _ p: TrainingPlan, _ who: Person?) {
        let new = Workout(plan: p, day: d, client: who)
        if app.workout != nil { replacing = new } else { app.begin(new) }
    }
    private func give(_ c: Person) {
        Task { do { try await app.send("POST", "training/\(id)/clients", ["clientId": c.id], say: "\(c.firstName) is on this plan") } catch { problem = Problem(error) } }
    }
    private func remove(_ c: Follower) {
        Task { do { try await app.send("DELETE", "training/\(id)/clients", ["clientId": c.id], say: "\(c.person.firstName) is off this plan") } catch { problem = Problem(error) } }
    }
}

struct PlayLabel: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View { HStack(spacing: 9) { Image(systemName: "play.fill").font(.system(size: 13)); Text(text) } }
}

/// "+ Add a client", at the end of a panel.
struct AddRow: View {
    let label: String
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            HStack(spacing: 8) { Image(systemName: "plus"); Text(label) }
                .font(.smallStrong).foregroundStyle(Color.muted).frame(maxWidth: .infinity, alignment: .leading).contentShape(.rect)
        }.onPanel()
    }
}

/// Picks one person.
struct PersonPicker: View {
    let title: String
    let people: [Person]
    var note: String?
    let done: (Person) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var search = ""
    var body: some View {
        let shown = people.filter { search.isEmpty || $0.name.localizedStandardContains(search) }
        NavigationStack {
            Group {
                if shown.isEmpty { Empty(title: search.isEmpty ? "No one to add" : "No one called “\(search)”", image: "clients") } else {
                    List {
                        Section {
                            ForEach(shown) { p in
                                Button { dismiss(); done(p) } label: { Row(title: p.name) { Avatar(name: p.name, url: p.avatarUrl) } }.buttonStyle(.plain).onRow()
                            }
                        } footer: { if let note { Text(note).font(.small).foregroundStyle(Color.muted) } }
                    }.practiceList().contentMargins(.top, 6, for: .scrollContent)
                }
            }
            .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
            .searchable(text: $search, placement: .navigationBarDrawer(displayMode: .always), prompt: "Search clients")
            .toolbar { ToolbarItem(placement: .topBarLeading) { Button("Cancel") { dismiss() }.font(.text) } }
        }
    }
}

struct NutritionPlanScreen: View {
    let id: String
    @Environment(AppModel.self) private var app
    @Environment(\.openURL) private var openURL
    @State private var picking = false
    @State private var page: Page?
    @State private var asking: Person?
    @State private var problem: Problem?

    var body: some View {
        Load(path: "nutrition/\(id)", shape: .header) { (p: NutritionPlan) in
            List {
                VStack(alignment: .leading, spacing: 14) {
                    Text(p.name).font(.display).kerning(-0.5).foregroundStyle(Color.words).accessibilityAddTraits(.isHeader)
                    if let kcal = p.calories {
                        VStack(alignment: .leading, spacing: 10) {
                            HStack(alignment: .firstTextBaseline, spacing: 5) {
                                Text(kcal.formatted()).font(.figure).kerning(-0.6).foregroundStyle(Color.words)
                                Text("kcal a day").font(.small).foregroundStyle(Color.muted)
                            }
                            HStack(spacing: 0) { macro("Protein", p.protein); macro("Carbs", p.carbs); macro("Fat", p.fat) }
                        }
                        .padding(16).frame(maxWidth: .infinity, alignment: .leading).background(Color.panel, in: .rect(cornerRadius: 24)).padding(.horizontal, -4)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading).plain(top: 8, bottom: 4)

                if !p.targets.isEmpty {
                    Section { ForEach(p.targets, id: \.self) { t in fact(t.name, t.amount) } } header: { SectionTitle("Targets") }
                }
                if !p.supplements.isEmpty { Section { ForEach(p.supplements, id: \.self) { Text($0).font(.text).foregroundStyle(Color.words).onPanel() } } header: { SectionTitle("Supplements") } }
                ForEach(p.foods, id: \.self) { f in
                    Section { Text(f.items.joined(separator: ", ")).font(.text).foregroundStyle(Color.words).onPanel() } header: { SectionTitle(f.label) }
                }
                if let n = p.notes, !n.isEmpty { Section { Text(n).font(.text).foregroundStyle(Color.words).onPanel() } header: { SectionTitle("Notes") } }

                Section {
                    ForEach(p.clients) { c in
                        LinkRow(link: c.link, send: c.send, whose: "\(c.person.firstName)’s", open: { page = .init(url: c.link) }) { Row(title: c.name, detail: "See what they see") { Avatar(name: c.name, url: c.avatarUrl, size: 34) } }
                            .swipeActions { Button("Take off") { remove(c) }.tint(.stop) }
                            .onPanel()
                    }
                    AddRow(label: "Add a client") { picking = true }
                } header: { SectionTitle("Clients") }
            }
            .practiceList().listSectionSpacing(20).contentMargins(.top, 0, for: .scrollContent)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Menu("More", systemImage: "ellipsis") { Button("Edit on the web", systemImage: "arrow.up.right") { openURL(p.webUrl) } }
                }
            }
            .sheet(isPresented: $picking) { PersonPicker(title: "Add a client", people: p.people.filter { x in !p.clients.contains { $0.id == x.id } }, note: "It takes over from any nutrition plan they’re on now.") { give($0) } }
            .sheet(item: $page) { WebPage(url: $0.url).ignoresSafeArea() }
        }
        .navigationTitle("Nutrition plan").navigationBarTitleDisplayMode(.inline).toolbar(removing: .title)
        .supplements($asking) { who, choice in give(who, choice) }
        .problem($problem)
    }

    private func macro(_ label: String, _ grams: Int?) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(grams.map { "\($0) g" } ?? "–").font(.strong).foregroundStyle(Color.words).monospacedDigit()
            Text(label).font(.tinyText).foregroundStyle(Color.muted)
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
    private func fact(_ label: String, _ value: String) -> some View {
        HStack { Text(label).font(.text).foregroundStyle(Color.words); Spacer(); Text(value).font(.text).foregroundStyle(Color.muted) }.onPanel()
    }
    private func give(_ c: Person, _ choice: String? = nil) {
        Task {
            do { if try await app.giveNutrition(id, to: c, choice) { asking = c } } catch { problem = Problem(error) }
        }
    }
    private func remove(_ c: Follower) {
        Task { do { try await app.send("DELETE", "nutrition/\(id)/clients", ["clientId": c.id], say: "\(c.person.firstName) is off this plan") } catch { problem = Problem(error) } }
    }
}

extension AppModel {
    /// Gives someone a nutrition plan. True when nothing's changed yet, because it needs to know what to do with supplements they already take.
    func giveNutrition(_ id: String, to c: Person, _ choice: String?) async throws -> Bool {
        struct Given: Decodable { var ask: Bool }
        let ask = try HTTP.decoder.decode(Given.self, from: try await send("POST", "nutrition/\(id)/clients", ["clientId": c.id, "choice": choice], quietly: true)).ask
        if !ask { notice = "\(c.firstName) is on this plan"; changed() }
        return ask
    }
}

extension View {
    /// When someone already takes supplements and is given a plan with its own: which should they take?
    func supplements(_ who: Binding<Person?>, cancel: @escaping () -> Void = {}, choose: @escaping (Person, String) -> Void) -> some View {
        alert("\(who.wrappedValue?.firstName ?? "They") already takes supplements", isPresented: .init(get: { who.wrappedValue != nil }, set: { if !$0 { who.wrappedValue = nil } }), presenting: who.wrappedValue) { c in
            Button("Keep theirs") { choose(c, "keep") }
            Button("Add this plan’s to theirs") { choose(c, "add") }
            Button("Use this plan’s instead") { choose(c, "replace") }
            Button("Cancel", role: .cancel, action: cancel)
        } message: { _ in Text("This plan has some of its own.") }
    }
}
