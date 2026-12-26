import SwiftUI

/// The practice's picture, which opens the menu under it. The menu's drawn over the whole app rather than by iOS, whose own
/// menus grow out of their button: that cuts into the picture on the way, and covers it.
struct PracticeButton: View {
    let me: Me
    @Environment(AppModel.self) private var app
    @Environment(\.onDesk) private var desk
    @State private var frame = CGRect.zero
    var body: some View {
        Button { app.menu = app.menu == nil ? frame : nil } label: {
            HStack(spacing: 9) {
                PracticeImage(name: me.practice, url: me.logoUrl)
                // Down the side of an iPad they'd push the picture out of line with what's under it.
                if !desk { Image(systemName: "chevron.up.chevron.down").font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.muted) }
            }
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { frame = $0 }
        .accessibilityLabel("\(me.practice), menu")
    }
}

/// Shows the menu while it's open, and closes it when anywhere else is touched.
struct PracticeMenuLayer: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        ZStack(alignment: .topLeading) {
            if let me = app.me, let under = app.menu {
                Color.clear.contentShape(.rect).onTapGesture { app.menu = nil }.accessibilityHidden(true)
                VStack(spacing: 0) { PracticeMenu(me: me); Spacer(minLength: 24) }
                    .padding(.top, under.maxY + 8).padding(.horizontal, under.minX)
                    .transition(.scale(scale: 0.86, anchor: .init(x: 0.05, y: 0.12)).combined(with: .opacity))
                    .accessibilityAddTraits(.isModal).accessibilityAction(.escape) { app.menu = nil }
            }
        }
        .ignoresSafeArea()
        .animation(.snappy(duration: 0.26), value: app.menu)
        .sensoryFeedback(.selection, trigger: app.menu) { _, new in new != nil }
    }
}

/// Their page, this app's helpers, and getting in touch, as in the menu on the web.
private struct PracticeMenu: View {
    let me: Me
    @Environment(AppModel.self) private var app
    @Environment(\.openURL) private var openURL
    @Environment(\.dynamicTypeSize) private var size

    var body: some View {
        // Scrolls only when the text's too big to fit.
        ViewThatFits(in: .vertical) { items; ScrollView { items }.clipShape(.rect(cornerRadius: 28)) }
            .frame(width: size.isAccessibilitySize ? nil : 312).glassEffect(.regular, in: .rect(cornerRadius: 28))
            .shadow(color: .black.opacity(0.08), radius: 24, y: 10)
    }

    private var items: some View {
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                row("Your profile", "person.text.rectangle", detail: me.profileUrl?.bare ?? "Hidden") { app.push(.profile) }
                if let profile = me.profileUrl {
                    Button { choose { app.copy(profile) } } label: { side("link") }.accessibilityLabel("Copy profile link")
                    Button { let from = app.menu; choose { share(profile, from) } } label: { side("square.and.arrow.up") }.accessibilityLabel("Share your profile")
                }
            }.padding(.trailing, 8)
            line
            row("AI assistants", "sparkles", pro: me.pro == false) { app.push(.assistants) }
            row("Practice on the web", "safari", out: true) { openURL(me.webUrl) }
            line
            row("Help", "questionmark.circle", out: true) { openURL(.site("help/")) }
            row("Contact support", "envelope") { app.writing = .support }
            row("Feedback", "heart.text.square") { app.writing = .feedback }
        }
        .buttonStyle(.plain).padding(.vertical, 8)
    }

    private func choose(_ what: () -> Void) { app.menu = nil; what() }
    /// A ShareLink would go when the menu does.
    private func share(_ link: URL, _ from: CGRect?) {
        let window = UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.first
        let sheet = UIActivityViewController(activityItems: [link], applicationActivities: nil)
        // An iPad points it at something.
        sheet.popoverPresentationController?.sourceView = window
        sheet.popoverPresentationController?.sourceRect = from ?? .zero
        window?.rootViewController?.present(sheet, animated: true)
    }

    private func row(_ label: String, _ icon: String, detail: String? = nil, pro: Bool = false, out: Bool = false, action: @escaping () -> Void) -> some View {
        Button { choose(action) } label: {
            HStack(spacing: 12) {
                Image(systemName: icon).font(.system(size: 17)).foregroundStyle(Color.words).frame(width: 24)
                VStack(alignment: .leading, spacing: 1) {
                    Text(label).font(.text).foregroundStyle(Color.words)
                    if let detail { Text(detail).font(.small).foregroundStyle(Color.muted).lineLimit(1).minimumScaleFactor(0.85).truncationMode(.middle) }
                }
                Spacer(minLength: 0)
                if pro { ProBadge() }
                if out { Arrow(icon: "arrow.up.right") }
            }
            .padding(.leading, 18).padding(.trailing, detail == nil ? 18 : 4).padding(.vertical, 6).frame(minHeight: 46).contentShape(.rect)
        }
    }
    private func side(_ icon: String) -> some View {
        Image(systemName: icon).font(.system(size: 15, weight: .medium)).foregroundStyle(Color.words).frame(width: 40, height: 46).contentShape(.rect)
    }
    private var line: some View { Rectangle().fill(Color.line).frame(height: 1).padding(.horizontal, 18).padding(.vertical, 6) }
}

/// A message to the people who make Practice.
enum Letter: String, Identifiable {
    case support, feedback
    var id: String { rawValue }
    var title: String { self == .support ? "Contact support" : "Feedback" }
    func about(_ email: String?) -> String {
        self == .support ? "Tell us what you’re trying to do and what’s going wrong. We’ll reply to \(email ?? "the email you sign in with")."
            : "What’s working, what isn’t, and what you’d like Practice to do. It goes straight to the people building it."
    }
    var start: String { self == .support ? "I’m trying to… but…" : "I’d love it if…" }
    var sent: String { self == .support ? "Sent. We’ll reply by email" : "Thanks. Your feedback has been sent" }
}

struct LetterSheet: View {
    let letter: Letter
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var text = ""
    @State private var busy = false
    @State private var problem: Problem?
    /// The same if it's sent again, so it can't arrive twice.
    @State private var id = UUID().uuidString.lowercased()
    @FocusState private var typing: Bool
    private var message: String { text.trimmingCharacters(in: .whitespacesAndNewlines) }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(letter.about(app.me?.email)).font(.small).foregroundStyle(Color.muted)
                    TextField(letter.start, text: $text, axis: .vertical).font(.text).foregroundStyle(Color.words).focused($typing).lineLimit(6...)
                        .accessibilityLabel(letter.title)
                }.padding(.horizontal, 20).padding(.top, 8).frame(maxWidth: .infinity, alignment: .leading)
            }
            .contentShape(.rect).onTapGesture { typing = true }
            .background(Color.card)
            .navigationTitle(letter.title).navigationBarTitleDisplayMode(.inline)
            .sheetButtons(save: "Send", busy: busy, disabled: message.isEmpty, action: send)
            .problem($problem)
        }
        .onAppear { typing = true }
        .interactiveDismissDisabled(!message.isEmpty)
    }

    private func send() {
        busy = true
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0"
        Task {
            do {
                try await app.send("POST", "feedback", ["id": id, "kind": letter.rawValue, "message": message, "from": "\(Device.isPad ? "iPad" : "iPhone") app \(version), iOS \(UIDevice.current.systemVersion)"], quietly: true)
                app.notice = app.outbox.contains { $0.path == "feedback" } ? "It’ll send when you’re back online" : letter.sent
                dismiss()
            } catch { problem = Problem(error) }
            busy = false
        }
    }
}
