import AudioToolbox
import Combine
import SwiftUI

/// Playing a workout in the gym, over the whole screen. Putting it away keeps it going, above the tab bar.
struct WorkoutScreen: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        Group {
            if let w = app.workout ?? app.ended {
                if w.endedAt != nil {
                    if w.day.session == nil { LiftsDone(w: w) } else { SessionDone(w: w) }
                } else if w.day.session == nil { Lifts(w: w) } else { Follow(w: w) }
            } else { Color.card }
        }
        .typesOver()
        .onPage()
        .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
        .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
    }
}

extension View {
    /// Tapping a number selects it, so typing replaces it.
    func typesOver() -> some View {
        onReceive(NotificationCenter.default.publisher(for: UITextField.textDidBeginEditingNotification)) { note in
            guard let field = note.object as? UITextField else { return }
            // After the tap itself has put the cursor somewhere.
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { field.selectedTextRange = field.textRange(from: field.beginningOfDocument, to: field.endOfDocument) }
        }
    }
}

/// The end of a rest or a step: a buzz and a sound.
private func chime() {
    UINotificationFeedbackGenerator().notificationOccurred(.success)
    AudioServicesPlaySystemSound(1057)
}

/// Put it away, what it is and how long it's been, and finish.
private struct WorkoutBar: View {
    let title: String
    let client: Person?
    let time: (Date) -> TimeInterval
    var ready = false
    let finish: () -> Void
    @Environment(AppModel.self) private var app
    var body: some View {
        HStack(spacing: 8) {
            Button { app.playing = false } label: {
                Image(systemName: "chevron.down").font(.system(size: 17, weight: .semibold)).foregroundStyle(Color.words).frame(width: 44, height: 44).contentShape(.circle)
                    .glassEffect(.regular.interactive(), in: .circle)
            }.buttonStyle(.plain).accessibilityLabel("Put away").accessibilityHint("The workout carries on")
            VStack(spacing: 1) {
                Text(title).font(.strong).foregroundStyle(Color.words).lineLimit(1)
                TimelineView(.periodic(from: .now, by: 1)) { t in
                    Text([client?.name, clock(time(t.date))].compactMap(\.self).joined(separator: " · ")).font(.small).foregroundStyle(Color.muted).monospacedDigit().lineLimit(1)
                }
            }.frame(maxWidth: .infinity)
            Button(action: finish) {
                Text("Finish").font(.smallStrong).foregroundStyle(ready ? Color.onInk : .words).padding(.horizontal, 16).frame(height: 44).contentShape(.capsule)
                    .glassEffect(ready ? .regular.tint(.ink).interactive() : .regular.interactive(), in: .capsule)
            }.buttonStyle(.plain)
        }
        .padding(.horizontal, 16).padding(.top, 10).padding(.bottom, 12).dynamicTypeSize(...DynamicTypeSize.xxLarge)
    }
}

// MARK: - Exercises and sets

private struct Lifts: View {
    let w: Workout
    @Environment(AppModel.self) private var app
    @Environment(\.horizontalSizeClass) private var width
    @State private var guide = false
    @FocusState private var typing: Field?
    struct Field: Hashable { var set: Int; var what: What; enum What { case weight, reps, time } }
    /// An iPad, propped up on a bench or held between two people, so everything's bigger.
    private var big: Bool { width == .regular }

    var body: some View {
        VStack(spacing: 0) {
            WorkoutBar(title: w.day.name, client: w.client, time: { $0.timeIntervalSince(w.startedAt) }, ready: w.doneCount == w.total) { app.workout?.endedAt = .now }
            if big { GeometryReader { across($0.size.width) } } else {
                progress.padding(.horizontal, 16)
                sets
            }
        }
        .toolbar {
            ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Done") { typing = nil }.font(.strong) }
        }
        .sensoryFeedback(.impact(weight: .medium), trigger: w.doneCount) { $1 > $0 }
        .task(id: w.rest) {
            guard let rest = w.rest else { return }
            // Over while the app was away: nothing to announce.
            if rest.until.timeIntervalSinceNow < -5 { app.workout?.rest = nil; return }
            try? await Task.sleep(for: .seconds(max(0, rest.until.timeIntervalSinceNow)))
            if Task.isCancelled { return }
            chime()
            try? await Task.sleep(for: .seconds(1.5))
            if !Task.isCancelled { withAnimation(.snappy) { app.workout?.rest = nil } }
        }
    }

    /// The whole workout down one side, the sets in the middle, and how to do it on the other. Upright, there isn't room
    /// for the first, so it's along the top as on a phone.
    private func across(_ room: CGFloat) -> some View {
        VStack(spacing: 0) {
            if room < 1000 { progress.padding(.horizontal, 24) }
            HStack(alignment: .top, spacing: 0) {
                if room >= 1000 { exercises.frame(width: 300) }
                sets
                ScrollView { HowTo(plan: w.planId, name: w.exercise.name).background(Color.panel, in: .rect(cornerRadius: 26, style: .continuous)).clipShape(.rect(cornerRadius: 26, style: .continuous)).padding(.top, 20).padding(.bottom, 24) }
                    .id(w.exercise.name).scrollIndicators(.hidden).padding(.trailing, 24).frame(width: room >= 1000 ? 364 : room >= 800 ? 314 : 284)
            }
        }
    }

    /// Every exercise, and how far through each they are. Tapping one goes to it.
    private var exercises: some View {
        ScrollView {
            VStack(spacing: 2) {
                ForEach(w.day.exercises.indices, id: \.self) { i in
                    let x = w.day.exercises[i], done = w.sets[i].count(where: \.done), all = w.sets[i].count
                    Button { withAnimation(.snappy) { app.workout?.current = i } } label: {
                        HStack(spacing: 12) {
                            ExerciseTile(exercise: x, size: 46)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(x.name).font(.name).foregroundStyle(Color.words).lineLimit(2).multilineTextAlignment(.leading)
                                Text((x.superset == nil ? "" : "Superset · ") + "\(done) of \(all) sets").font(.small).foregroundStyle(Color.muted).monospacedDigit()
                            }
                            Spacer(minLength: 0)
                            if done == all { Image(systemName: "checkmark.circle.fill").font(.system(size: 20)).foregroundStyle(Color.go).accessibilityHidden(true) }
                        }
                        .padding(10).background(i == w.current ? Color.soft : .clear, in: .rect(cornerRadius: 20, style: .continuous)).contentShape(.rect(cornerRadius: 20))
                    }
                    .buttonStyle(.plain).accessibilityElement(children: .combine).accessibilityAddTraits(i == w.current ? .isSelected : [])
                }
            }
            .padding(.leading, 14).padding(.top, 14).padding(.bottom, 24)
        }
        .scrollIndicators(.hidden).dynamicTypeSize(...DynamicTypeSize.xxLarge)
    }

    /// The exercise they're on, and what's next under it.
    private var sets: some View {
        let x = w.exercise
        return ScrollViewReader { scroll in
                ScrollView {
                    VStack(alignment: .leading, spacing: 18) {
                        VStack(alignment: .leading, spacing: 12) {
                            if x.superset != nil {
                                Label("Superset: " + w.group(w.current).map { w.day.exercises[$0].name }.joined(separator: " + "), systemImage: "link").font(.small).foregroundStyle(Color.muted)
                            }
                            HStack(spacing: 14) {
                                if !big { ExerciseTile(exercise: x, size: 76) }
                                VStack(alignment: .leading, spacing: 3) {
                                    Text("Exercise \(w.current + 1) of \(w.day.exercises.count)").font(.small).foregroundStyle(Color.muted)
                                    Text(x.name).font(big ? .greeting : .heading).kerning(big ? -0.8 : -0.3).foregroundStyle(Color.words).fixedSize(horizontal: false, vertical: true).accessibilityAddTraits(.isHeader)
                                    Text(x.summary).font(big ? .text : .small).foregroundStyle(Color.muted)
                                }
                            }
                        }
                        if let n = x.notes { Text(n).font(.text).foregroundStyle(Color.words).padding(14).frame(maxWidth: .infinity, alignment: .leading).background(Color.panel, in: .rect(cornerRadius: 18)) }
                        table(x)
                        if !big { howTo(x) }
                    }
                    .padding(.horizontal, big ? 24 : 16).padding(.top, 20).padding(.bottom, 24).id("top")
                }
                .scrollDismissesKeyboard(.interactively)
                .onChange(of: w.current) { guide = false; typing = nil; scroll.scrollTo("top", anchor: .top) }
            }
            .safeAreaBar(edge: .bottom) { if typing == nil { foot } }
    }

    /// A piece for each exercise, filling as its sets are done. Tapping one goes to it.
    private var progress: some View {
        HStack(spacing: 4) {
            ForEach(w.day.exercises.indices, id: \.self) { i in
                let done = w.sets[i].count(where: \.done), all = max(w.sets[i].count, 1)
                Button { withAnimation(.snappy) { app.workout?.current = i } } label: {
                    Capsule().fill(i == w.current ? Color.ink.opacity(0.28) : .soft).frame(height: 6)
                        .overlay(alignment: .leading) { GeometryReader { g in Capsule().fill(Color.go).frame(width: g.size.width * CGFloat(done) / CGFloat(all)) } }
                        .frame(height: 28).contentShape(.rect)
                }
                .buttonStyle(.plain).accessibilityLabel("\(w.day.exercises[i].name), \(done) of \(w.sets[i].count) sets").accessibilityAddTraits(i == w.current ? .isSelected : [])
            }
        }
    }

    /// Whether there's a last time to compare with. Without one, the numbers have the room.
    private var seen: Bool { w.sets[w.current].indices.contains { w.lastSet($0) != nil } }
    private var wide: CGFloat { seen ? (big ? 100 : 84) : .infinity }
    private var tall: CGFloat { big ? 60 : 48 }
    private var check: CGFloat { big ? 68 : 50 }

    private func table(_ x: Day.Exercise) -> some View {
        VStack(spacing: 4) {
            HStack(spacing: 8) {
                Text("Set").frame(width: 30)
                if seen { Text("Last time").frame(maxWidth: .infinity, alignment: .leading) }
                if x.weight { Text("kg").frame(maxWidth: wide) }
                if x.reps { Text("Reps").frame(maxWidth: wide) } else if x.time { Text("Time").frame(maxWidth: wide) }
                Color.clear.frame(width: check, height: 1)
            }
            .font(big ? .small : .tiny).foregroundStyle(Color.muted).padding(.horizontal, 6).accessibilityHidden(true)
            ForEach(w.sets[w.current].indices, id: \.self) { set(x, $0) }
            Button { withAnimation(.snappy) { app.workout?.addSet() } } label: {
                Label("Add a set", systemImage: "plus").font(.smallStrong).foregroundStyle(Color.muted).frame(maxWidth: .infinity, minHeight: 44).contentShape(.rect)
            }.buttonStyle(.plain)
        }
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
    }

    private func set(_ x: Day.Exercise, _ i: Int) -> some View {
        let s = w.sets[w.current][i], plan = x.sets.indices.contains(i) ? x.sets[i] : nil
        let short = ["warmup": "W", "drop": "D", "failure": "F"][s.kind]
        let number = w.number(i), name = w.name(i)
        return HStack(spacing: 8) {
            Text(short ?? "\(number)").font(.smallStrong).foregroundStyle(short == nil ? Color.muted : Color(light: 0x85560F, dark: 0xEBC585))
                .frame(width: 30, height: 30).background(short == nil ? .clear : Color(light: 0xFBF1DD, dark: 0x3B3222), in: .rect(cornerRadius: 9))
                .accessibilityLabel(name)
            if seen { Text(before(x, i)).font(big ? .text : .small).foregroundStyle(Color.muted).lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: .infinity, alignment: .leading) }
            if x.weight { field(name, i, .weight, \.weight, plan?.weight, "kg", .decimalPad) }
            if x.reps { field(name, i, .reps, \.reps, plan?.reps.replacing("-", with: "–"), "Reps", .numberPad) } else if x.time { field(name, i, .time, \.time, plan?.time, "Time", .default) }
            Button { typing = nil; withAnimation(.snappy) { app.workout?.tick(i) } } label: {
                Image(systemName: "checkmark").font(.system(size: big ? 23 : 18, weight: .bold)).foregroundStyle(s.done ? .white : Color.muted)
                    .frame(width: check, height: tall).background(s.done ? Color.go : .soft, in: .rect(cornerRadius: 15, style: .continuous)).contentShape(.rect)
            }
            .buttonStyle(.plain).accessibilityElement().accessibilityLabel(s.done ? "\(name), undo" : "\(name) done").accessibilityAddTraits(.isButton).accessibilityRemoveTraits(.isSelected)
        }
        .padding(6).background(s.done ? Color.go.opacity(0.12) : .clear, in: .rect(cornerRadius: 20, style: .continuous))
        .contextMenu { if w.sets[w.current].count > 1 { Button("Remove set", systemImage: "trash", role: .destructive) { withAnimation(.snappy) { _ = app.workout?.sets[w.current].remove(at: i) } } } }
    }

    private func field(_ name: String, _ i: Int, _ what: Field.What, _ key: WritableKeyPath<Workout.Done, String>, _ hint: String?, _ unit: String, _ keys: UIKeyboardType) -> some View {
        let at = w.current
        let value = Binding(get: { app.workout.flatMap { $0.sets.indices.contains(at) && $0.sets[at].indices.contains(i) ? $0.sets[at][i][keyPath: key] : nil } ?? "" }, set: { new in
            guard let now = app.workout, now.sets.indices.contains(at), now.sets[at].indices.contains(i) else { return }
            let clean = what == .weight ? String(new.replacing(",", with: ".").filter { $0.isNumber || $0 == "." }.prefix(6)) : what == .reps ? String(new.filter(\.isNumber).prefix(3)) : String(new.prefix(12))
            if now.sets[at][i][keyPath: key] != clean { app.workout?.sets[at][i][keyPath: key] = clean }
        })
        return TextField(unit, text: value, prompt: Text(hint.flatMap { $0.isEmpty ? nil : $0 } ?? unit).foregroundStyle(Color.faint))
            .font(big ? .figure : .strong).monospacedDigit().foregroundStyle(Color.words).multilineTextAlignment(.center).keyboardType(keys).focused($typing, equals: .init(set: i, what: what))
            .frame(maxWidth: wide, minHeight: tall).background(Color.panel, in: .rect(cornerRadius: 15, style: .continuous))
            .overlay { if typing == .init(set: i, what: what) { RoundedRectangle(cornerRadius: 15, style: .continuous).stroke(Color.ink.opacity(0.5), lineWidth: 1.5) } }
            .accessibilityLabel("\(name), \(unit == "kg" ? "weight in kg" : unit.lowercased())")
    }
    private func before(_ x: Day.Exercise, _ i: Int) -> String {
        guard let s = w.lastSet(i) else { return "–" }
        let said = [x.weight && !s.weight.isEmpty ? "\(s.weight) kg" : nil, x.reps && !s.reps.isEmpty ? "× \(s.reps)" : nil, x.time && !s.time.isEmpty ? s.time : nil].compactMap(\.self).joined(separator: " ")
        return said.isEmpty ? "–" : said
    }

    /// Opens on the page rather than over it, so the sets are still there underneath.
    private func howTo(_ x: Day.Exercise) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Button { withAnimation(.snappy) { guide.toggle() } } label: {
                HStack { Label("How to do it", systemImage: "play.circle").font(.name).foregroundStyle(Color.words); Spacer(); Arrow().rotationEffect(.degrees(guide ? 90 : 0)) }
                    .padding(16).contentShape(.rect)
            }.buttonStyle(.plain)
            if guide { HowTo(plan: w.planId, name: x.name) }
        }
        .background(Color.panel, in: .rect(cornerRadius: 22, style: .continuous)).clipShape(.rect(cornerRadius: 22, style: .continuous))
    }

    /// The rest, counting down, or the way between exercises.
    @ViewBuilder private var foot: some View {
        Group {
            if let rest = w.rest {
                TimelineView(.periodic(from: .now, by: 0.25)) { t in
                    let left = rest.until.timeIntervalSince(t.date)
                    HStack(spacing: 14) {
                        Circle().stroke(Color.soft, lineWidth: 5).overlay { Circle().trim(from: 0, to: min(1, max(0, left / rest.total))).stroke(Color.ink, style: .init(lineWidth: 5, lineCap: .round)).rotationEffect(.degrees(-90)) }
                            .frame(width: 40, height: 40).accessibilityHidden(true)
                        VStack(alignment: .leading, spacing: 0) {
                            Text(left > 0 ? "Rest" : "Go").font(.tinyText).foregroundStyle(Color.muted)
                            Text(clock(left)).font(big ? .greeting : .figure).foregroundStyle(Color.words).monospacedDigit().contentTransition(.numericText())
                        }.accessibilityElement(children: .combine)
                        Spacer(minLength: 0)
                        nudge(-15, "gobackward.15", "15 seconds less")
                        nudge(15, "goforward.15", "15 seconds more")
                        Button("Skip") { withAnimation(.snappy) { app.workout?.rest = nil } }.font(.smallStrong).foregroundStyle(Color.words).padding(.horizontal, 12).frame(height: 44)
                    }
                    .padding(.leading, 14).padding(.trailing, 8).frame(minHeight: big ? 84 : 68).glassEffect(.regular, in: .rect(cornerRadius: big ? 42 : 34))
                }
            } else {
                HStack(spacing: 10) {
                    if w.current > 0 {
                        Button { withAnimation(.snappy) { app.workout?.current -= 1 } } label: { Image(systemName: "chevron.left") }.buttonStyle(SecondaryButton()).frame(width: 64).accessibilityLabel("Back to \(w.day.exercises[w.current - 1].name)")
                    }
                    if w.day.exercises.indices.contains(w.current + 1) {
                        Button { withAnimation(.snappy) { app.workout?.current += 1 } } label: { Text("Next: \(w.day.exercises[w.current + 1].name)").lineLimit(1) }.buttonStyle(SecondaryButton())
                    } else {
                        Button("Finish") { app.workout?.endedAt = .now }.buttonStyle(PrimaryButton())
                    }
                }
            }
        }
        .buttonStyle(.plain).padding(.horizontal, big ? 24 : 16).padding(.bottom, 8).dynamicTypeSize(...DynamicTypeSize.xxLarge)
    }
    private func nudge(_ by: Double, _ icon: String, _ label: String) -> some View {
        Button { app.workout?.rest?.until.addTimeInterval(by); if by > 0 { app.workout?.rest?.total += by } } label: {
            Image(systemName: icon).font(.system(size: 20, weight: .medium)).foregroundStyle(Color.words).frame(width: 40, height: 44).contentShape(.rect)
        }.accessibilityLabel(label)
    }
}

/// The movement, the steps and the one thing to watch.
private struct HowTo: View {
    let plan: String, name: String
    @Environment(AppModel.self) private var app
    @State private var guide: Guide?
    @State private var looked = false
    @State private var problem: Problem?
    private var path: String { "training/\(plan)/guides" }
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            if let g = guide ?? (app.cached(path) as [String: Guide]?)?[name] {
                MovingFigure(guide: g).frame(height: 230)
                VStack(alignment: .leading, spacing: 12) {
                    if !g.muscles.isEmpty { Text(g.muscles).font(.small).foregroundStyle(Color.muted) }
                    ForEach(Array(g.steps.enumerated()), id: \.offset) { i, s in
                        HStack(alignment: .firstTextBaseline, spacing: 10) {
                            Text("\(i + 1)").font(.smallStrong).foregroundStyle(Color.muted).frame(width: 14)
                            Text(s).font(.text).foregroundStyle(Color.words)
                        }
                    }
                    if let t = g.tip { Label { Text(t) } icon: { Image(systemName: "lightbulb").foregroundStyle(Color.muted) }.font(.small).foregroundStyle(Color.words).padding(.top, 4) }
                }.padding(.horizontal, 16).padding(.bottom, 18)
            } else if let problem {
                Text(problem.message).font(.small).foregroundStyle(Color.muted).padding(.horizontal, 16).padding(.bottom, 16)
            } else if looked { Text("There’s no guide for this one.").font(.small).foregroundStyle(Color.muted).padding(16).frame(maxWidth: .infinity, alignment: .leading) } else { ProgressView().frame(maxWidth: .infinity, minHeight: 230) }
        }
        .task { do { guide = (try await app.get(path) as [String: Guide])[name]; looked = true } catch where !error.wasCancelled { problem = Problem(error) } catch {} }
    }
}

/// What was done, and saving it to the client's record.
private struct LiftsDone: View {
    let w: Workout
    var body: some View {
        DonePage(w: w, title: "Workout done", canSave: w.doneCount > 0, log: { $0.log() }) {
            HStack(spacing: 10) {
                fact("Time", clock((w.endedAt ?? .now).timeIntervalSince(w.startedAt)))
                fact("Sets", "\(w.doneCount)")
                fact("Volume", w.volume > 0 ? "\(Int(w.volume.rounded()).formatted()) kg" : "–")
            }
            VStack(spacing: 0) {
                ForEach(Array(w.day.exercises.enumerated()), id: \.offset) { i, x in
                    let done = w.sets[i].filter(\.done)
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        Text(x.name).font(.text).foregroundStyle(Color.words).lineLimit(1)
                        Spacer(minLength: 8)
                        Text(done.isEmpty ? "Skipped" : done.map { s in x.reps ? (s.weight.isEmpty ? "" : "\(s.weight)×") + (s.reps.isEmpty ? "?" : s.reps) : s.time.isEmpty ? "Done" : s.time }.joined(separator: ", "))
                            .font(.small).foregroundStyle(Color.muted).monospacedDigit().lineLimit(1).truncationMode(.tail)
                    }
                    .padding(.vertical, 12).overlay(alignment: .bottom) { Color.line.frame(height: 1) }
                }
            }
        }
    }
    private func fact(_ label: String, _ value: String) -> some View {
        VStack(spacing: 2) {
            Text(label).font(.small).foregroundStyle(Color.muted)
            Text(value).font(.heading).foregroundStyle(Color.words).monospacedDigit().lineLimit(1).minimumScaleFactor(0.6)
        }
        .frame(maxWidth: .infinity).padding(.vertical, 14).padding(.horizontal, 6).background(Color.panel, in: .rect(cornerRadius: 22)).accessibilityElement(children: .combine)
    }
}

/// The end of either kind: how it went, who it's for, and saving it.
private struct DonePage<Content: View>: View {
    let w: Workout
    let title: String
    let canSave: Bool
    let log: (Workout) -> [String: Any?]
    @ViewBuilder var content: Content
    @Environment(AppModel.self) private var app
    @State private var busy = false
    @State private var dropping = false
    @State private var people: [Person] = []
    @State private var problem: Problem?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(title).font(.greeting).kerning(-0.8).foregroundStyle(Color.words).accessibilityAddTraits(.isHeader)
                    Text([w.day.name, w.client?.name].compactMap(\.self).joined(separator: " · ")).font(.text).foregroundStyle(Color.muted)
                }.padding(.top, 28)
                content
                if !people.isEmpty {
                    Choice("Save to", .init(get: { w.client?.id }, set: { id in app.workout?.client = people.first { $0.id == id } }), [(nil, "Choose a client")] + people.map { (Optional($0.id), $0.name) })
                        .padding(16).background(Color.panel, in: .rect(cornerRadius: 22))
                }
            }.padding(.horizontal, 16).padding(.bottom, 24).frame(maxWidth: 640).frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .safeAreaBar(edge: .bottom) {
            VStack(spacing: 10) {
                Button("Save workout", action: save).buttonStyle(PrimaryButton(busy: busy)).disabled(!canSave || w.client == nil || busy)
                HStack(spacing: 10) {
                    Button("Keep going") { withAnimation { app.workout?.carryOn() } }.buttonStyle(SecondaryButton())
                    Button("Don’t save") { if canSave { dropping = true } else { app.endWorkout() } }.buttonStyle(SecondaryButton())
                }.disabled(busy)
            }.padding(.horizontal, 16).padding(.bottom, 8).frame(maxWidth: 640)
        }
        .task {
            // Started without a client: they can say who it was.
            guard w.client == nil, let list: ClientList = (try? await app.get("clients")) ?? app.cached("clients") else { return }
            people = list.clients.filter { $0.status != "archived" }.map { .init(id: $0.id, name: $0.name, avatarUrl: $0.avatarUrl) }
        }
        .alert("Close without saving?", isPresented: $dropping) {
            Button("Don’t save", role: .destructive) { app.endWorkout() }
            Button("Cancel", role: .cancel) {}
        }
        .problem($problem)
    }

    private func save() {
        busy = true
        Task {
            do {
                try await app.send("POST", "training/\(w.planId)/workouts", log(w), say: "Saved for \(w.client?.firstName ?? "them")")
                app.endWorkout()
            } catch { problem = Problem(error) }
            busy = false
        }
    }
}

// MARK: - A run, ride or swim

private let effortColour: [String: Color] = [
    "rest": .init(light: 0xB5AEA4, dark: 0x6F6A63), "easy": .init(light: 0x6FB584, dark: 0x5E9E72), "steady": .init(light: 0x5F9FCB, dark: 0x5288AE),
    "hard": .init(light: 0xE6976F, dark: 0xC97F5A), "max": .init(light: 0xD97C8B, dark: 0xBC6876),
]

/// The shape of a session: each step as wide as it is long, and as tall as it is hard.
struct SessionShape: View {
    let steps: [Session.Step]
    /// The one being done now.
    var at: Int?
    private static let height = ["rest": 0.18, "easy": 0.38, "steady": 0.58, "hard": 0.8, "max": 1.0]
    var body: some View {
        GeometryReader { g in
            let gap = 1.5, room = max(g.size.width - gap * Double(max(steps.count - 1, 0)), 1), all = max(steps.reduce(0) { $0 + max($1.minutes, 0.2) }, 0.1)
            HStack(alignment: .bottom, spacing: gap) {
                ForEach(Array(steps.enumerated()), id: \.offset) { i, s in
                    UnevenRoundedRectangle(topLeadingRadius: 4, topTrailingRadius: 4).fill(effortColour[s.effort] ?? .soft)
                        .opacity(at.map { i == $0 ? 1 : i < $0 ? 0.25 : 0.55 } ?? 1)
                        .frame(width: room * max(s.minutes, 0.2) / all, height: g.size.height * (Self.height[s.effort] ?? 0.4))
                }
            }.frame(maxHeight: .infinity, alignment: .bottom)
        }.accessibilityHidden(true)
    }
}

/// A session written out, with repeated steps kept together.
struct SessionSteps: View {
    let blocks: [Session.Block]
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(Array(blocks.enumerated()), id: \.offset) { _, b in
                VStack(alignment: .leading, spacing: 10) {
                    if b.times > 1 { Text("\(b.times) times").font(.smallStrong).foregroundStyle(Color.words) }
                    ForEach(Array(b.steps.enumerated()), id: \.offset) { _, s in
                        HStack(spacing: 10) {
                            Capsule().fill(effortColour[s.effort] ?? .soft).frame(width: 4, height: 32)
                            VStack(alignment: .leading, spacing: 1) { Text(s.amount).font(.smallStrong).foregroundStyle(Color.words); Text(s.detail).font(.tinyText).foregroundStyle(Color.muted) }
                        }
                    }
                }
                .padding(b.times > 1 ? 12 : 0).frame(maxWidth: .infinity, alignment: .leading).background(b.times > 1 ? Color.soft.opacity(0.6) : .clear, in: .rect(cornerRadius: 16))
            }
        }
    }
}

/// One step at a time. Timed ones count down and move on by themselves; for a distance, they tap when they've got there.
private struct Follow: View {
    let w: Workout
    @Environment(AppModel.self) private var app
    @Environment(\.horizontalSizeClass) private var width
    private var big: Bool { width == .regular }
    private let tick = Timer.publish(every: 0.25, on: .main, in: .common).autoconnect()

    var body: some View {
        if let s = w.day.session, let going = w.going, !s.steps.isEmpty {
            let i = min(going.step, s.steps.count - 1), step = s.steps[i], next = s.steps.indices.contains(i + 1) ? s.steps[i + 1] : nil
            VStack(spacing: 0) {
                WorkoutBar(title: w.day.name, client: w.client, time: going.overall) { app.workout?.endedAt = .now }
                Spacer(minLength: 12)
                VStack(spacing: 6) {
                    HStack(spacing: 8) { Circle().fill(effortColour[step.effort] ?? .soft).frame(width: 12, height: 12); Text(step.label).font(big ? .greeting : .heading).foregroundStyle(Color.words) }
                    TimelineView(.periodic(from: .now, by: 0.25)) { t in
                        VStack(spacing: 2) {
                            Text(step.seconds > 0 ? clock(step.seconds - going.inStep(t.date)) : step.amount).font(.custom("Geist-SemiBold", size: big ? 150 : 76, relativeTo: .largeTitle)).kerning(big ? -5 : -2.5).foregroundStyle(Color.words).monospacedDigit().lineLimit(1).minimumScaleFactor(0.5)
                            if step.seconds == 0 { Text(clock(going.inStep(t.date))).font(.heading).foregroundStyle(Color.muted).monospacedDigit() }
                        }
                    }
                    Text(step.target ?? step.feels).font(big ? .figure : .name).foregroundStyle(Color.words).padding(.top, 10)
                    if step.target != nil { Text(step.feels).font(big ? .text : .small).foregroundStyle(Color.muted) }
                    if step.rounds > 1 { Text("Repeat \(step.round) of \(step.rounds)").font(.small).foregroundStyle(Color.muted).padding(.top, 10) }
                }.multilineTextAlignment(.center).padding(.horizontal, 24)
                Spacer(minLength: 12)
                SessionShape(steps: s.steps, at: i).frame(height: big ? 110 : 56).padding(.horizontal, 16).frame(maxWidth: 900)
                Text(next.map { "Next: \($0.amount) \($0.label.lowercased())" + ($0.target.map { ", \($0)" } ?? "") } ?? "Last one").font(.small).foregroundStyle(Color.muted).padding(.vertical, 14)
                HStack(spacing: 10) {
                    Button { app.workout?.going?.go(to: i - 1, .now) } label: { Image(systemName: "backward.end.fill") }.buttonStyle(SecondaryButton()).frame(width: 72).disabled(i == 0).accessibilityLabel("Previous step")
                    Button { app.workout?.going?.pauseOrResume(.now) } label: { Text(going.paused == nil ? "Pause" : "Carry on") }.buttonStyle(SecondaryButton())
                    Button(next == nil ? "Finish" : "Next") { if next == nil { app.workout?.endedAt = .now } else { app.workout?.going?.go(to: i + 1, .now) } }.buttonStyle(PrimaryButton())
                }.padding(.horizontal, 16).padding(.bottom, 8).frame(maxWidth: 640)
            }
            .onReceive(tick) { now in
                guard var g = app.workout?.going, app.workout?.endedAt == nil else { return }
                let was = g.step
                g.catchUp(s.steps, now)
                guard g.step != was else { return }
                chime()
                if g.step >= s.steps.count { g.step = s.steps.count - 1; app.workout?.going = g; app.workout?.endedAt = now } else { app.workout?.going = g }
            }
        }
    }
}

/// How a session went, to save.
private struct SessionDone: View {
    let w: Workout
    @State private var minutes = ""
    @State private var distance = ""
    @State private var unit = "km"
    @State private var effort: Int?
    @State private var note = ""
    @FocusState private var typing: Bool

    var body: some View {
        DonePage(w: w, title: "How did it go?", canSave: true, log: { $0.log(said) }) {
            VStack(spacing: 0) {
                row("Time") { TextField("–", text: $minutes).keyboardType(.decimalPad); Text("min").foregroundStyle(Color.muted) }
                Color.line.frame(height: 1).padding(.leading, 16)
                row("Distance") {
                    TextField("–", text: $distance).keyboardType(.decimalPad)
                    Menu { Picker("Distance in", selection: $unit) { Text("km").tag("km"); Text("m").tag("m"); Text("miles").tag("mi") } } label: { Text(unit == "mi" ? "miles" : unit).foregroundStyle(Color.muted) }
                }
            }.background(Color.panel, in: .rect(cornerRadius: 22))
            VStack(alignment: .leading, spacing: 10) {
                Text("How hard was it?").font(.name).foregroundStyle(Color.words)
                HStack(spacing: 4) {
                    ForEach(1...10, id: \.self) { n in
                        Button { effort = effort == n ? nil : n } label: {
                            Text("\(n)").font(.smallStrong).monospacedDigit().foregroundStyle(effort == n ? Color.onInk : .words).frame(maxWidth: .infinity, minHeight: 44)
                                .background(effort == n ? Color.ink : .soft, in: .rect(cornerRadius: 11)).contentShape(.rect)
                        }.buttonStyle(.plain).accessibilityLabel("\(n) out of 10").accessibilityAddTraits(effort == n ? .isSelected : [])
                    }
                }.dynamicTypeSize(...DynamicTypeSize.xLarge)
                HStack { Text("Very easy"); Spacer(); Text("As hard as they can") }.font(.tinyText).foregroundStyle(Color.muted)
            }
            TextField("Anything to add?", text: $note, axis: .vertical).lineLimit(2...6).font(.text).foregroundStyle(Color.words).padding(16).background(Color.panel, in: .rect(cornerRadius: 22))
        }
        .onAppear {
            guard minutes.isEmpty, let s = w.day.session else { return }
            minutes = "\(max(1, Int(((w.going?.overall(w.endedAt ?? .now) ?? 0) / 60).rounded())))"
            unit = s.unit
            distance = s.distance.map { $0.formatted(.number.grouping(.never).precision(.fractionLength(0...1)).locale(Locale(identifier: "en_GB"))) } ?? ""
        }
    }

    private func row<C: View>(_ label: String, @ViewBuilder _ content: () -> C) -> some View {
        HStack(spacing: 6) { Text(label).foregroundStyle(Color.words); Spacer(); content().multilineTextAlignment(.trailing).monospacedDigit() }.font(.text).foregroundStyle(Color.words).padding(16)
    }
    private func number(_ s: String) -> Double? { Double(s.replacing(",", with: ".")).flatMap { $0 > 0 ? $0 : nil } }
    private var said: [String: Any] {
        [
            "sport": w.day.session?.sport ?? "other", "minutes": number(minutes).map { min(1440, $0.rounded()) } ?? NSNull() as Any, "distance": number(distance).map { min(unit == "m" ? 100_000 : 1000, $0) } ?? NSNull() as Any,
            "unit": unit, "effort": effort ?? NSNull() as Any, "note": String(note.trimmingCharacters(in: .whitespacesAndNewlines).prefix(500)),
        ]
    }
}

/// The workout that's under way, above the tab bar: what it is, and a way back to it.
struct WorkoutStrip: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        if let w = app.workout {
            Button { app.playing = true } label: {
                HStack(spacing: 10) {
                    Image(w.day.icon).resizable().frame(width: 18, height: 18)
                    TimelineView(.periodic(from: .now, by: 1)) { t in
                        let left = w.rest.map { $0.until.timeIntervalSince(t.date) } ?? 0
                        HStack(spacing: 6) {
                            Text([w.day.name, w.client?.firstName].compactMap(\.self).joined(separator: " · ")).font(.smallStrong).lineLimit(1)
                            Spacer(minLength: 8)
                            Text(left > 0 ? "Rest \(clock(left))" : clock(w.going?.overall(t.date) ?? t.date.timeIntervalSince(w.startedAt))).font(.small).foregroundStyle(Color.muted).monospacedDigit()
                        }
                    }
                    Image(systemName: "chevron.up").font(.footnote.weight(.semibold)).foregroundStyle(Color.faint)
                }
                .foregroundStyle(Color.words).padding(.horizontal, 16).frame(maxHeight: .infinity).contentShape(.rect)
            }
            .buttonStyle(.plain).accessibilityHint("Opens the workout").dynamicTypeSize(...DynamicTypeSize.xLarge)
        }
    }
}
