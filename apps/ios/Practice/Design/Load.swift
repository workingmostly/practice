import SwiftUI

/// Loads a screen from Practice, and again whenever something changes. A screen seen before shows straight away
/// with what it had, while it checks for anything new.
struct Load<Value: Decodable, Content: View>: View {
    let path: String
    /// Which waiting state to show.
    var shape = Waiting.Shape.list
    /// Several pages side by side show the same answer, so it's asked for once between them.
    var shared = false
    @ViewBuilder let content: (Value) -> Content

    @Environment(AppModel.self) private var app
    @State private var value: Value?
    @State private var problem: Problem?

    var body: some View {
        Group {
            if let value = value ?? app.cached(path) {
                content(value)
            } else if let problem {
                Empty(title: problem.code == "gone" ? "It’s gone" : problem.code == "offline" ? "You’re offline" : "Couldn’t load this", detail: problem.code == "offline" ? "This hasn’t been opened on this \(Device.name) before, so it needs a connection." : problem.message, icon: problem.code == "offline" ? "wifi.slash" : "exclamationmark.circle") {
                    if problem.code != "gone" {
                        Button("Try again") { Task { await load() } }.buttonStyle(SecondaryButton()).fixedSize()
                    }
                }
            } else if shape == .day { WaitingDay() } else if shape == .form { WaitingForm() } else { Waiting(shape: shape) }
        }
        .task(id: "\(path) \(app.revision)") { await load() }
        .refreshable {
            // All of them, not only the one that was pulled.
            if shared { app.revision += 1 }
            await load()
            if app.offline, let date = Vault.date(path) { app.notice = "You’re offline. Saved \(date.formatted(.relative(presentation: .named)))" }
        }
        .onChange(of: path) { value = nil }
    }

    private func load() async {
        // Something done on this phone may have changed it already.
        if let now: Value = app.cached(path) { value = now }
        do {
            value = shared ? try await app.once(path) : try await app.get(path)
            problem = nil
        } catch where error.wasCancelled {
        } catch {
            let p = Problem(error)
            problem = p
            // It was here, and now it isn't.
            if p.code == "gone" { value = nil; app.forget(path) }
        }
    }
}

/// The shape of what's coming, while it loads.
struct Waiting: View {
    /// Rows, one person or thing with rows below, Home with its greeting and numbers, a day of the calendar, or a form.
    enum Shape { case list, header, home, day, form }
    var shape = Shape.list
    @State private var dim = false
    var body: some View {
        List {
            if shape == .home {
                VStack(alignment: .leading, spacing: 18) {
                    bar(240, 30).padding(.leading, 4).padding(.top, 5).padding(.bottom, 7)
                    ForEach(0..<2, id: \.self) { _ in
                        HStack(spacing: 10) {
                            ForEach(0..<2, id: \.self) { _ in
                                VStack(alignment: .leading, spacing: 10) { bar(90, 11); bar(44, 20); bar(110, 10) }
                                    .frame(maxWidth: .infinity, minHeight: 101, alignment: .leading).padding(.horizontal, 16)
                                    .background(Color.panel, in: .rect(cornerRadius: 24))
                            }
                        }
                        .padding(.bottom, -8)
                    }
                }
                .listRowBackground(Color.clear).listRowSeparator(.hidden).listRowInsets(.init(top: 14, leading: 0, bottom: 8, trailing: 0))
            }
            if shape == .header {
                VStack(spacing: 12) {
                    Circle().fill(Color.soft).frame(width: 76, height: 76)
                    bar(150, 20)
                }
                .frame(maxWidth: .infinity).plain(top: 8, bottom: 8)
            }
            Section {
                ForEach(0..<(shape == .list ? 7 : shape == .home ? 4 : 3), id: \.self) { i in
                    HStack(spacing: 12) {
                        RoundedRectangle(cornerRadius: shape == .home ? 12 : 20).fill(Color.soft).frame(width: 40, height: 40)
                        VStack(alignment: .leading, spacing: 8) { bar(CGFloat(110 + i * 37 % 60), 12); bar(CGFloat(150 + i * 53 % 70), 10) }
                    }
                    .padding(.vertical, 2).onRow()
                }
            }
        }
        .practiceList().scrollDisabled(true).contentMargins(.top, shape == .home ? 0 : nil, for: .scrollContent)
        .opacity(dim ? 0.55 : 1)
        .animation(.easeInOut(duration: 0.9).repeatForever(), value: dim)
        .onAppear { dim = true }
        .accessibilityElement().accessibilityLabel("Loading")
    }
    private func bar(_ width: CGFloat, _ height: CGFloat) -> some View {
        RoundedRectangle(cornerRadius: height / 2).fill(Color.soft).frame(width: width, height: height)
    }
}

/// A day of the calendar, while it loads: the hours, without anything in them yet.
private struct WaitingDay: View {
    var body: some View {
        VStack(spacing: 0) {
            ForEach(0..<16, id: \.self) { h in
                RoundedRectangle(cornerRadius: 5).fill(Color.soft).frame(width: 32, height: 10).padding(.top, 8).padding(.leading, 16)
                    .frame(maxWidth: .infinity, minHeight: 56, maxHeight: 56, alignment: .topLeading)
                    .overlay(alignment: .top) { if h > 0 { Color.line.frame(height: 1) } }
            }
        }
        .frame(maxHeight: .infinity, alignment: .top).clipped()
        .accessibilityElement().accessibilityLabel("Loading")
    }
}

/// A sheet to fill in, while what's in it loads.
private struct WaitingForm: View {
    var body: some View {
        List {
            ForEach(Array([1, 2, 4, 1].enumerated()), id: \.offset) { _, n in
                Section { ForEach(0..<n, id: \.self) { i in RoundedRectangle(cornerRadius: 6).fill(Color.soft).frame(width: CGFloat(130 + i * 47 % 90), height: 12).frame(minHeight: 28).onPanel() } }
            }
        }
        .practiceList().scrollDisabled(true).contentMargins(.top, 72, for: .scrollContent)
        .accessibilityElement().accessibilityLabel("Loading")
    }
}

/// Nothing to show, and why.
struct Empty<Action: View>: View {
    let title: String
    var detail: String?
    var icon = ""
    /// One of our own icons, in place of Apple's.
    var image: String?
    @ViewBuilder var action: Action
    var body: some View {
        ScrollView {
            VStack(spacing: 6) {
                Group { if let image { Image(image).resizable().frame(width: 28, height: 28) } else { Image(systemName: icon).font(.system(size: 26)) } }.foregroundStyle(Color.faint).padding(.bottom, 6)
                Text(title).font(.strong).foregroundStyle(Color.words)
                if let detail { Text(detail).font(.small).foregroundStyle(Color.muted) }
                action.padding(.top, 12)
            }
            .multilineTextAlignment(.center).padding(.horizontal, 40).frame(maxWidth: 480)
            .containerRelativeFrame([.horizontal, .vertical])
        }
        .background(Color.card)
    }
}
extension Empty where Action == EmptyView {
    init(title: String, detail: String? = nil, icon: String = "", image: String? = nil) { self.init(title: title, detail: detail, icon: icon, image: image) { EmptyView() } }
}
