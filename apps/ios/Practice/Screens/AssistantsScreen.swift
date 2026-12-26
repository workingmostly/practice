import SwiftUI

// Claude and ChatGPT, reading the practice so a coach can ask about it. The same connection as Settings → AI assistants on the web.

struct AssistantsScreen: View {
    @Environment(AppModel.self) private var app
    @Environment(\.openURL) private var openURL
    @Environment(\.scenePhase) private var phase
    @State private var steps = false
    @State private var leaving: Assistants.App?
    @State private var problem: Problem?

    var body: some View {
        Load(path: "ai", shape: .header) { (a: Assistants) in
            List {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Ask about your practice").font(.heading).foregroundStyle(Color.words)
                    Text("Connect Claude or ChatGPT, then ask about your clients in plain English. They can read your practice, but can’t change anything.").font(.text).foregroundStyle(Color.muted)
                }.plain(top: 8, bottom: 4)

                if a.pro {
                    Section { kind(.claude, a) } footer: {
                        if a.app(.claude) == nil {
                            Text("Claude opens with everything filled in. Add it there, then sign in to Practice and choose Connect.").font(.small).foregroundStyle(Color.muted)
                        }
                    }
                    Section {
                        kind(.chatgpt, a)
                        ForEach(a.apps.filter { $0.assistant == nil }) { connected($0, a) }
                    }
                } else {
                    Section {
                        ForEach(a.apps) { connected($0, a) }
                        HStack(spacing: 10) {
                            ProBadge()
                            if !a.owner { Text("Ask the owner to go Pro").font(.text).foregroundStyle(Color.words) }
                            Spacer()
                            if a.owner { Button("Go Pro") { app.push(.seats) }.buttonStyle(SecondaryButton(small: true)) }
                        }.onPanel()
                    }
                }

                Section {
                    ForEach(questions, id: \.self) { q in question(q, a) }
                } header: { SectionTitle(a.pro && a.apps.contains { $0.assistant != nil } ? "Ask" : "Things to ask") }
            }
            .practiceList().listSectionSpacing(20).contentMargins(.top, 0, for: .scrollContent)
        }
        .navigationTitle("AI assistants").navigationBarTitleDisplayMode(.inline)
        // Connecting happens in the assistant's app, so see how it went on the way back.
        .onChange(of: phase) { old, new in if new == .active, old == .inactive || old == .background { app.changed() } }
        .alert("Disconnect \(leaving?.name ?? "it")?", isPresented: .init(get: { leaving != nil }, set: { if !$0 { leaving = nil } }), presenting: leaving) { gone in
            Button("Disconnect", role: .destructive) {
                Task { do { try await app.send("DELETE", "ai/\(gone.id)", say: "\(gone.name) disconnected") } catch { problem = Problem(error) } }
            }
            Button("Cancel", role: .cancel) {}
        } message: { _ in Text("It won’t be able to read your practice any more.") }
        .problem($problem)
    }

    @ViewBuilder private func kind(_ kind: Assistants.Kind, _ a: Assistants) -> some View {
        if let on = a.app(kind) { connected(on, a) } else if kind == .claude {
            Row(title: kind.label, detail: "Not connected") { icon("claude") } trail: {
                Button { if let link = a.addToClaude { openURL(link) } } label: { HStack(spacing: 6) { Text("Connect"); Arrow(icon: "arrow.up.right") } }.buttonStyle(SecondaryButton(small: true)).accessibilityHint("Opens Claude")
            }.onPanel()
        } else {
            Row(title: kind.label, detail: "Needs a computer") { icon("chatgpt") } trail: {
                Button(steps ? "Hide" : "Set up") { withAnimation(.snappy) { steps.toggle() } }.buttonStyle(SecondaryButton(small: true))
            }.onPanel()
            if steps {
                VStack(alignment: .leading, spacing: 12) {
                    step(1, "On a computer, go to **chatgpt.com/plugins**.")
                    step(2, "Choose **+**, then **Add custom MCP server**.")
                    step(3, "Name it Practice and paste this address:")
                    HStack(spacing: 8) {
                        Text(a.address.absoluteString.replacing(/^https?:\/\//, with: "")).font(.small).foregroundStyle(Color.words).lineLimit(1).truncationMode(.middle).textSelection(.enabled)
                        Spacer(minLength: 0)
                        Button { app.copy(a.address) } label: { small("link") }.accessibilityLabel("Copy address")
                        ShareLink(item: a.address) { small("square.and.arrow.up") }.accessibilityLabel("Send address")
                    }
                    .buttonStyle(.plain).padding(.leading, 12).padding(6).background(Color.soft, in: .rect(cornerRadius: 14)).padding(.leading, 34)
                    step(4, "Sign in to Practice and choose **Connect**.")
                    Text("ChatGPT only offers this on its Business, Enterprise and Edu plans.").font(.small).foregroundStyle(Color.muted).padding(.leading, 34)
                }.padding(.vertical, 4).onPanel()
            }
        }
    }

    private func connected(_ on: Assistants.App, _ a: Assistants) -> some View {
        Row(title: on.name, detail: a.pro ? "Connected \(on.since)" : "Paused until you go Pro") { icon(on.assistant?.rawValue, name: on.name) } trail: {
            Menu {
                if let k = on.assistant { Link(destination: k.home) { Label("Open \(k.label)", systemImage: "arrow.up.right") } }
                Button("Disconnect", systemImage: "xmark", role: .destructive) { leaving = on }
            } label: { small("ellipsis") }.menuOrder(.fixed).buttonStyle(.plain).accessibilityLabel("\(on.name) options")
        }.onPanel()
    }

    /// Asks it there and then if there's something to ask. The question's copied as well, in case the app opens without it.
    @ViewBuilder private func question(_ q: String, _ a: Assistants) -> some View {
        let on = a.pro ? Assistants.Kind.allCases.filter { a.app($0) != nil } : []
        let label = HStack { Text(q).font(.text).foregroundStyle(Color.words).frame(maxWidth: .infinity, alignment: .leading); if !on.isEmpty { Arrow(icon: "arrow.up.right") } }.contentShape(.rect)
        Group {
            if on.count > 1 {
                Menu { ForEach(on, id: \.self) { k in Button("Ask \(k.label)", image: ImageResource(name: k.rawValue, bundle: .main)) { ask(q, k) } } } label: { label }.buttonStyle(.plain)
            } else if let k = on.first {
                Button { ask(q, k) } label: { label }.accessibilityHint("Asks \(k.label)")
            } else { label }
        }.onPanel()
    }
    private func ask(_ q: String, _ kind: Assistants.Kind) {
        UIPasteboard.general.string = q
        app.notice = "Question copied"
        openURL(kind.ask(q))
    }
    private var questions: [String] {
        ["Who hasn’t checked in this week?", "Which payments are still outstanding?"] + (app.me?.training == true ? ["Who’s training with me tomorrow?"] : []) + ["How much have I billed this month?"]
    }

    @ViewBuilder private func icon(_ image: String?, _ size: CGFloat = 40, name: String = "") -> some View {
        Group {
            if let image { Image(image).resizable() } else { Color.soft.overlay { Text(name.prefix(1)).font(.strong).foregroundStyle(Color.words) } }
        }.frame(width: size, height: size).clipShape(.rect(cornerRadius: size * 0.28)).accessibilityHidden(true)
    }
    private func small(_ symbol: String) -> some View {
        Image(systemName: symbol).font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.words).frame(width: 36, height: 36).contentShape(.circle)
    }
    private func step(_ n: Int, _ text: LocalizedStringKey) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 10) {
            Text("\(n)").font(.tiny).foregroundStyle(Color.onInk).frame(width: 24, height: 24).background(Color.ink, in: .circle)
            Text(text).font(.text).foregroundStyle(Color.words)
        }
    }
}

struct Assistants: Decodable {
    var pro: Bool
    var owner: Bool
    /// What a coach gives an assistant to connect it.
    var address: URL
    var apps: [App]

    struct App: Decodable, Identifiable { var id: String; var name: String; var assistant: Kind?; var since: String }
    enum Kind: String, Decodable, CaseIterable {
        case claude, chatgpt
        var label: String { self == .claude ? "Claude" : "ChatGPT" }
        /// These open the app if it's on the phone, or its website if it isn't.
        var home: URL { URL(string: self == .claude ? "https://claude.ai/new" : "https://chatgpt.com/app")! }
        func ask(_ question: String) -> URL { URL(string: "https://\(self == .claude ? "claude.ai/new" : "chatgpt.com/")?q=\(question.escaped)")! }
    }

    func app(_ kind: Kind) -> App? { apps.first { $0.assistant == kind } }

    /// Claude's form for adding a connector, filled in. ChatGPT has nothing like it, and only takes new ones on its website.
    /// https://claude.com/docs/connectors/building/directory-vs-custom
    var addToClaude: URL? { URL(string: "https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Practice&connectorUrl=\(address.absoluteString.escaped)") }
}

private extension String {
    var escaped: String { addingPercentEncoding(withAllowedCharacters: .alphanumerics.union(.init(charactersIn: "-._~"))) ?? self }
}
