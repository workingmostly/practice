import SafariServices
import SwiftUI

/// Someone's photo, or their initials in a colour that's always theirs (the same one as on the web).
struct Avatar: View {
    let name: String
    var url: URL?
    var size: CGFloat = 40
    /// The coach themselves: neutral, because the colours belong to clients.
    var coach = false

    private static let tints: [(UInt32, UInt32)] = [
        (0xF6D7C8, 0x4A3026), (0xCFE0F7, 0x27374E), (0xD5EBDD, 0x243E2F), (0xE3DAF5, 0x3A3152),
        (0xF2E6BE, 0x433A1F), (0xCBE8E6, 0x1F403F), (0xF3DCE4, 0x482E3A), (0xE1EBC4, 0x38401F),
    ]
    private var tint: (UInt32, UInt32) {
        if coach { return (0xE3DFD8, 0x3A3733) }
        let h = name.unicodeScalars.reduce(UInt32(0)) { $0 &* 31 &+ UInt32(String($1).utf16.first ?? 0) }
        return Self.tints[Int((h ^ (h >> 16)) % UInt32(Self.tints.count))]
    }
    private var initials: String {
        let parts = name.split(whereSeparator: \.isWhitespace)
        let letters = [parts.first?.first, parts.count > 1 ? parts.last?.first : nil].compactMap(\.self)
        return letters.isEmpty ? "?" : String(letters).uppercased()
    }

    var body: some View {
        Photo(url: url) {
            Circle().fill(Color(light: tint.0, dark: tint.1)).overlay {
                Text(initials)
                    .font(.custom("Geist-SemiBold", fixedSize: size * 0.36))
                    .foregroundStyle(coach ? Color(light: 0x4A4845, dark: 0xECE9E3) : Color(light: 0x4A4845, dark: tint.0))
            }
        }
        .frame(width: size, height: size)
        .clipShape(.circle)
        .accessibilityHidden(true)
    }
}

/// A picture that's kept on the phone once it's been seen.
struct Photo<Without: View>: View {
    let url: URL?
    @ViewBuilder let without: Without
    @State private var image: UIImage?
    private static var ready: NSCache<NSURL, UIImage> { photos }
    var body: some View {
        ZStack {
            if let image = image ?? url.flatMap({ Self.ready.object(forKey: $0 as NSURL) }) { Image(uiImage: image).resizable().scaledToFill() } else { without }
        }
        .task(id: url) {
            guard let url else { image = nil; return }
            if let had = Self.ready.object(forKey: url as NSURL) { image = had; return }
            image = nil
            var data = Pictures.read(url)
            if data == nil { data = await Pictures.fetch(url) }
            // None are shown bigger than this.
            guard let new = await data.flatMap(UIImage.init)?.byPreparingThumbnail(ofSize: .init(width: 300, height: 300)) else { return }
            Self.ready.setObject(new, forKey: url as NSURL)
            image = new
        }
    }
}
private let photos = NSCache<NSURL, UIImage>()

/// The practice's own image, or its initials: a rounded square, so it isn't mistaken for a person.
struct PracticeImage: View {
    let name: String
    var url: URL?
    var size: CGFloat = 44
    var body: some View {
        Photo(url: url) {
            Color(light: 0xE3DFD8, dark: 0x3A3733).overlay {
                if url == nil {
                    Text(name.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined().uppercased())
                        .font(.custom("Geist-SemiBold", fixedSize: size * 0.36)).foregroundStyle(Color(light: 0x4A4845, dark: 0xECE9E3))
                }
            }
        }
        .frame(width: size, height: size).clipShape(.rect(cornerRadius: size * 0.28))
        .accessibilityHidden(true)
    }
}

/// What each kind of event looks like, as on the web's calendar. No green: that reads as done.
struct Look {
    let label: String, icon: String, key: Color, ground: Color, words: Color

    static func of(_ kind: String, source: String = "practice", client: Bool = false) -> Look {
        switch kind {
        case "session": Look(label: "Session", icon: "training", key: .init(light: 0x5B8BD0, dark: 0x5B8BD0), ground: .init(light: 0xE6EEF9, dark: 0x25303F), words: .init(light: 0x1F3A5F, dark: 0xB9D2F2))
        case "check_in": Look(label: "Check-in", icon: "checkIn", key: .init(light: 0xA26BC4, dark: 0xA26BC4), ground: .init(light: 0xF3E9F9, dark: 0x362A3F), words: .init(light: 0x542C6E, dark: 0xDFC4EF))
        case "consult": Look(label: "Consult", icon: "consult", key: .init(light: 0xD8708F, dark: 0xD8708F), ground: .init(light: 0xFBE9EE, dark: 0x412A31), words: .init(light: 0x74283F, dark: 0xF3C3D0))
        default:
            source == "google" && !client
                ? Look(label: "Event", icon: "event", key: .init(light: 0xA8A39A, dark: 0x7A756E), ground: .soft, words: .muted)
                : Look(label: "Other", icon: "event", key: .init(light: 0xD9A441, dark: 0xD9A441), ground: .init(light: 0xF8EFDC, dark: 0x3B3222), words: .init(light: 0x5C4419, dark: 0xEBD3A0))
        }
    }
}

struct EventIcon: View {
    let look: Look
    var size: CGFloat = 40
    var body: some View {
        Image(look.icon).resizable().frame(width: size * 0.48, height: size * 0.48)
            .foregroundStyle(look.words)
            .frame(width: size, height: size)
            .background(look.ground, in: .rect(cornerRadius: size * 0.28))
            .accessibilityLabel(look.label)
    }
}

/// A small label for how something stands.
struct Pill: View {
    enum Tone { case plain, waiting, good, bad }
    let text: String
    var tone: Tone = .plain
    var body: some View {
        Text(text).font(.tiny).lineLimit(1).fixedSize()
            .padding(.horizontal, 8).padding(.vertical, 3)
            .foregroundStyle(words).background(ground, in: .capsule)
    }
    private var ground: Color {
        switch tone {
        case .plain: .soft
        case .waiting: Color(light: 0xFBF1DD, dark: 0x3B3222)
        case .good: Color(light: 0xE3F3E9, dark: 0x233A2D)
        case .bad: Color(light: 0xFBE8E4, dark: 0x432A25)
        }
    }
    private var words: Color {
        switch tone {
        case .plain: .muted
        case .waiting: Color(light: 0x85560F, dark: 0xEBC585)
        case .good: Color(light: 0x1E6E42, dark: 0x9CD9B4)
        case .bad: Color(light: 0xA33322, dark: 0xF2AFA2)
        }
    }

    static func payment(_ status: String, transferSent: Bool) -> Pill {
        switch status {
        case "paid": Pill(text: "Paid", tone: .good)
        case "failed": Pill(text: "Failed", tone: .bad)
        case "open": Pill(text: transferSent ? "Transfer sent" : "Unpaid", tone: .waiting)
        default: Pill(text: status.capitalized)
        }
    }
    static func checkIn(_ status: String) -> Pill {
        switch status {
        case "done": Pill(text: "Done", tone: .good)
        case "missed": Pill(text: "Missed")
        case "to_review": Pill(text: "To review", tone: .waiting)
        default: Pill(text: "Upcoming")
        }
    }
}

/// An icon right beside its words. Lists space them out to line up down the page, which looks lost in a button.
struct Beside: LabelStyle {
    func makeBody(configuration: Configuration) -> some View { HStack(spacing: 9) { configuration.icon; configuration.title } }
}

/// The main thing to do on a screen: glass, tinted with ink like the web's buttons.
struct PrimaryButton: ButtonStyle {
    var busy = false
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        let live = enabled || busy
        configuration.label.labelStyle(Beside()).font(.strong).lineLimit(1).minimumScaleFactor(0.8)
            .opacity(busy ? 0 : 1).overlay { if busy { ProgressView().tint(.onInk) } }
            .foregroundStyle(live ? Color.onInk : .faint)
            .padding(.horizontal, 20).frame(maxWidth: .infinity, minHeight: 50)
            .contentShape(.capsule)
            .glassEffect(live ? .regular.tint(.ink).interactive() : .regular, in: .capsule)
    }
}

struct SecondaryButton: ButtonStyle {
    /// Beside something else in a row, rather than on its own.
    var small = false
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.labelStyle(Beside()).font(small ? .smallStrong : .strong).lineLimit(1).minimumScaleFactor(0.8)
            .foregroundStyle(Color.words)
            .padding(.horizontal, small ? 14 : 20).frame(maxWidth: small ? nil : .infinity, minHeight: small ? 34 : 50)
            .contentShape(.capsule)
            .glassEffect(.regular.interactive(), in: .capsule)
            .opacity(enabled ? 1 : 0.4)
    }
}

/// A round button beside a wide one, for the smaller of two things to do.
struct RoundButton: ButtonStyle {
    var size: CGFloat = 50
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.labelStyle(.iconOnly).foregroundStyle(Color.words).frame(width: size, height: size)
            .contentShape(.circle).glassEffect(.regular.interactive(), in: .circle).opacity(enabled ? 1 : 0.4)
    }
}

/// What can be done with a client's own link: send it the way they like to be reached, copy it, or share it some other way.
struct LinkActions: View {
    let link: URL
    var send: Send?
    @Environment(AppModel.self) private var app
    @Environment(\.openURL) private var openURL
    var body: some View {
        if let send {
            Button { openURL(send.href) } label: {
                if send.method == "whatsapp" { Label("Send on WhatsApp", image: "whatsapp") } else { Label("Send by \(send.label)", systemImage: send.method == "email" ? "envelope" : "message") }
            }
        }
        Button("Copy link", systemImage: "link") { app.copy(link) }
        ShareLink("Share link", item: link)
    }
}
/// A row that opens, with a client's link beside it. They're two buttons, so each can be pressed, and read out, by itself.
struct LinkRow<Label: View>: View {
    let link: URL
    var send: Send?
    let whose: String
    let open: () -> Void
    @ViewBuilder var label: Label
    var body: some View {
        HStack(spacing: 10) {
            Button(action: open) { label }.buttonStyle(.plain)
            Menu { LinkActions(link: link, send: send) } label: {
                Image(systemName: "link").font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.words).frame(width: 34, height: 34).glassEffect(.regular.interactive(), in: .circle).contentShape(.circle)
            }
            .menuOrder(.fixed).buttonStyle(.plain).accessibilityLabel("Send or copy \(whose) link")
            Arrow()
        }
    }
}

/// A row: something to recognise it by, a name, a line about it, and how it stands.
struct Row<Lead: View, Trail: View>: View {
    let title: String
    var detail: String?
    @ViewBuilder var lead: Lead
    @ViewBuilder var trail: Trail
    @Environment(\.dynamicTypeSize) private var size
    var body: some View {
        // With very large text, how it stands goes underneath, so names aren't cut short.
        let big = size.isAccessibilitySize
        let across = big ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8)) : AnyLayout(HStackLayout(spacing: 8))
        HStack(spacing: 12) {
            lead
            across {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.name).foregroundStyle(Color.words).lineLimit(big ? 3 : 1)
                    if let detail, !detail.isEmpty { Text(detail).font(.small).foregroundStyle(Color.muted).lineLimit(big ? 3 : 1) }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                trail
            }
        }
        .padding(.vertical, 2)
        .contentShape(.rect)
    }
}
extension Row where Trail == EmptyView {
    init(title: String, detail: String? = nil, @ViewBuilder lead: () -> Lead) { self.init(title: title, detail: detail, lead: lead, trail: { EmptyView() }) }
}

struct UpcomingRow: View {
    let event: Upcoming
    /// On Home: a way straight into the call.
    var joins = false
    @Environment(\.openURL) private var openURL
    @Environment(AppModel.self) private var app
    var body: some View {
        let place = event.location?.isEmpty == false ? event.location : event.meetUrl != nil && !joins ? "Video call" : nil
        Row(title: event.title, detail: [event.when, place].compactMap(\.self).joined(separator: " · ")) {
            EventIcon(look: .of(event.kind, source: event.source, client: event.client != nil))
        } trail: {
            if joins, let meet = event.meetUrl {
                Button("Join") { openURL(meet) }.buttonStyle(SecondaryButton(small: true)).accessibilityLabel("Join \(event.title)")
            } else if joins, let plan = event.program, let client = event.client {
                Button("Train") { app.push(.program(plan.id, client)) }.buttonStyle(SecondaryButton(small: true)).accessibilityLabel("Train \(client.name)")
            }
        }
    }
}

struct JoinLabel: View {
    let url: URL
    var body: some View { Label(url.host() == "meet.google.com" ? "Join Google Meet" : "Join call", systemImage: "video") }
}

struct SectionTitle: View {
    let text: String
    /// Over rows that are straight on the page, rather than a panel.
    var flush = false
    init(_ text: String, flush: Bool = false) { self.text = text; self.flush = flush }
    var body: some View { Text(text).font(.smallStrong).foregroundStyle(Color.muted).textCase(nil).padding(.leading, flush ? -16 : 0) }
}

extension View {
    /// The big card each tab is on, with the paper showing behind the status bar, as in the website's phones.
    /// `down` is how far it's been pulled. Only the card moves: what's on it is a list, which moves by itself.
    func onPage(down: CGFloat = 0) -> some View {
        padding(.top, 10)
            // What scrolls up goes out softly at the top of the card, above the buttons.
            .overlay(alignment: .top) { LinearGradient(stops: [.init(color: .card, location: 0.4), .init(color: .card.opacity(0), location: 1)], startPoint: .top, endPoint: .bottom).frame(height: 20).offset(y: down).allowsHitTesting(false) }
            .clipShape(PageShape(down: down))
            .background { PageShape(down: down).fill(Color.card).ignoresSafeArea(edges: .bottom) }
            // Over the page and just inside the screen, so nothing covers it and it doesn't fade out down the sides.
            .overlay { PageShape(down: down).inset(by: 0.5).stroke(Color.edge, lineWidth: 1).ignoresSafeArea(edges: .bottom).allowsHitTesting(false) }
            .padding(.top, 4)
            .background(Color.paper.ignoresSafeArea())
    }
    /// Practice's lists: panels, or rows with a line between them, on the page.
    func practiceList() -> some View {
        listStyle(.insetGrouped).scrollContentBackground(.hidden).background(Color.card).modifier(Readable())
            .environment(\.defaultMinListRowHeight, 48)
            .scrollEdgeEffectStyle(.soft, for: .all)
    }
    func onPanel() -> some View { listRowBackground(Color.panel).listRowSeparatorTint(.line) }
    /// Straight on the page, with a line under it. On an iPad, the one that's open beside the list is filled in.
    func onRow(_ route: Route? = nil) -> some View { listRowBackground(RowGround(route: route)).listRowSeparatorTint(.line).modifier(RowInsets(opens: route != nil)).alignmentGuide(.listRowSeparatorTrailing) { $0.width + 24 } }
    /// A heading or a picture: straight on the page, and no line.
    func plain(top: CGFloat = 0, bottom: CGFloat = 0) -> some View {
        listRowBackground(Color.clear).listRowSeparator(.hidden).listRowInsets(.init(top: top, leading: 4, bottom: bottom, trailing: 4))
    }

    /// Shows a problem, and takes it away again.
    func problem(_ problem: Binding<Problem?>) -> some View {
        alert(problem.wrappedValue?.code == "plan" ? "Add a seat first" : "That didn’t work", isPresented: .init(get: { problem.wrappedValue != nil }, set: { if !$0 { problem.wrappedValue = nil } })) {
            // Out of seats: straight to adding one.
            if problem.wrappedValue?.code == "plan" { Button("Add a seat") { AppModel.shared.adding = nil; AppModel.shared.push(.seats) } }
            Button(problem.wrappedValue?.code == "plan" ? "Not now" : "OK", role: .cancel) {}
        } message: { Text(problem.wrappedValue?.message ?? "") }
    }
}

private struct RowGround: View {
    let route: Route?
    @Environment(\.openBeside) private var open
    var body: some View { if let route, route == open { RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.soft) } else { Color.clear } }
}
/// A little further in where the row can be filled in.
private struct RowInsets: ViewModifier {
    let opens: Bool
    @Environment(\.onDesk) private var desk
    func body(content: Content) -> some View { let side: CGFloat = desk && opens ? 10 : 4; content.listRowInsets(.init(top: 10, leading: side, bottom: 10, trailing: side)) }
}

/// Keeps a list to a width that's easy to read across, in the middle of a page that's wider than that.
private struct Readable: ViewModifier {
    @State private var wide: CGFloat = 0
    private static var most: CGFloat { 680 }
    func body(content: Content) -> some View {
        content.contentMargins(.horizontal, wide > Self.most + 40 ? (wide - Self.most) / 2 : nil, for: .scrollContent)
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { wide = $0 }
    }
}

/// Rounded at the top, and carries on past the bottom of the screen.
nonisolated struct PageShape: InsettableShape {
    var inset: CGFloat = 0, down: CGFloat = 0
    var animatableData: CGFloat { get { down } set { down = newValue } }
    func path(in r: CGRect) -> Path {
        UnevenRoundedRectangle(topLeadingRadius: 28 - inset, topTrailingRadius: 28 - inset, style: .continuous).path(in: CGRect(x: r.minX + inset, y: r.minY + inset + down, width: r.width - inset * 2, height: r.height + 200))
    }
    func inset(by amount: CGFloat) -> PageShape { PageShape(inset: inset + amount, down: down) }
}

/// A choice from a short list, in a form. The picker iOS draws would show the answer in Apple's typeface.
struct Choice<Value: Hashable>: View {
    let label: String
    @Binding var value: Value
    let options: [(Value, String)]
    init(_ label: String, _ value: Binding<Value>, _ options: [(Value, String)]) { self.label = label; _value = value; self.options = options }
    var body: some View {
        let now = options.first { $0.0 == value }?.1 ?? ""
        Menu {
            Picker(label, selection: $value) { ForEach(options, id: \.0) { Text($0.1).tag($0.0) } }
        } label: {
            HStack(spacing: 6) {
                Text(label)
                Spacer(minLength: 12)
                Text(now).lineLimit(1)
                Image(systemName: "chevron.up.chevron.down").font(.system(size: 12, weight: .medium)).foregroundStyle(Color.faint)
            }
            .font(.text).foregroundStyle(Color.words).contentShape(.rect)
        }
        .accessibilityLabel(label).accessibilityValue(now)
    }
}

/// The arrow at the end of a row, to match the ones lists draw themselves. Up and right means it leaves the app.
struct Arrow: View {
    var icon = "chevron.right"
    var body: some View { Image(systemName: icon).font(.footnote.weight(.semibold)).foregroundStyle(Color(uiColor: .tertiaryLabel)).accessibilityHidden(true) }
}

/// A page from the web, shown over the app.
struct WebPage: UIViewControllerRepresentable {
    let url: URL
    func makeUIViewController(context: Context) -> SFSafariViewController { SFSafariViewController(url: url) }
    func updateUIViewController(_: SFSafariViewController, context: Context) {}
}
struct Page: Identifiable { let url: URL; var id: String { url.absoluteString } }

/// The icon for a way of getting in touch.
struct WayIcon: View {
    let method: String
    var size: CGFloat = 20
    var body: some View {
        if method == "whatsapp" {
            Image("whatsapp").resizable().scaledToFit().frame(width: size + 2, height: size + 2)
        } else {
            Image(systemName: ["phone": "phone", "sms": "message", "email": "envelope", "instagram": "camera"][method] ?? "paperplane").font(.system(size: size * 0.85, weight: .medium))
        }
    }
    static func label(_ method: String) -> String {
        ["whatsapp": "WhatsApp", "phone": "Call", "sms": "Text", "email": "Email", "instagram": "Instagram"][method] ?? "Message"
    }
}

/// Round buttons that open WhatsApp, a call, a text or an email.
struct ReachBar: View {
    let ways: [Way]
    @Environment(\.openURL) private var openURL
    var body: some View {
        if ways.count == 1, let way = ways.first {
            Button { openURL(way.href) } label: { HStack(spacing: 8) { WayIcon(method: way.method, size: 18); Text(WayIcon.label(way.method)) } }.buttonStyle(SecondaryButton()).fixedSize()
        } else { tiles }
    }
    private var tiles: some View {
        GlassEffectContainer(spacing: 0) {
            HStack(spacing: 0) {
                ForEach(ways) { way in
                    Button { openURL(way.href) } label: {
                        VStack(spacing: 7) {
                            WayIcon(method: way.method, size: 22).foregroundStyle(Color.words).frame(width: 54, height: 54)
                                .glassEffect(.regular.interactive(), in: .circle)
                            Text(WayIcon.label(way.method)).font(.tiny).foregroundStyle(Color.muted).lineLimit(1).minimumScaleFactor(0.7)
                        }
                        .frame(width: 80).contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }
}
