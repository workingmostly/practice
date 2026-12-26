import StripePayments
import SwiftUI

// What the practice pays Practice: the same plan, card and invoices as Settings → Subscription on the web. Cards are only
// ever typed into Stripe's own field: see Core/Till.swift.

struct SubscriptionScreen: View {
    @Environment(AppModel.self) private var app
    @State private var page: Page?
    @State private var cancelling = false
    @State private var changingCard = false
    @State private var busy = false
    @State private var problem: Problem?

    var body: some View {
        Load(path: "subscription", shape: .header) { (s: Subscription) in
            List {
                if let seats = s.seats { summary(s, seats) } else {
                    VStack(alignment: .leading, spacing: 10) {
                        ProBadge()
                        Text("It’s all yours, free").font(.heading).foregroundStyle(Color.words)
                        Text("Unlimited clients and everything in Pro, on us. Thank you for helping Practice grow.").font(.small).foregroundStyle(Color.muted)
                    }.card()
                }

                if !s.live {
                    Section { ProExtras() } header: { SectionTitle("Also in Pro") }
                }

                if !s.unlimited {
                    Section {
                        Row(title: s.card ?? "No card saved", detail: cardLine(s)) { Image(systemName: "creditcard").font(.system(size: 17)).foregroundStyle(Color.muted).frame(width: 40, height: 40).background(Color.soft, in: .rect(cornerRadius: 11)) }.onPanel()
                        if s.owner, let key = s.stripeKey { Button(s.card == nil ? "Add card" : "Change card") { Till.open(key); changingCard = true }.font(.text).foregroundStyle(Color.words).onPanel() }
                    } header: { SectionTitle("Payment method") }
                }

                if !s.bills.isEmpty {
                    Section {
                        ForEach(s.bills) { b in
                            Button { if let link = b.link { page = .init(url: link) } } label: {
                                HStack(spacing: 8) {
                                    Text(b.day).foregroundStyle(Color.words)
                                    Spacer()
                                    if !b.paid { Pill(text: "Not paid", tone: .bad) }
                                    Text(money(b.amount, "GBP")).foregroundStyle(Color.words).monospacedDigit()
                                    if b.link != nil { Arrow(icon: "arrow.up.right") }
                                }.font(.text).contentShape(.rect)
                            }.disabled(b.link == nil).onPanel()
                        }
                        if s.owner && !s.unlimited { out("Billing details") { details() } }
                    } header: { SectionTitle("Invoices") }
                }

                if s.owner, s.live, s.renewsOn != nil {
                    Section { Button("Cancel subscription") { cancelling = true }.font(.text).foregroundStyle(Color.stop).onPanel() }
                }
            }
            .practiceList().listSectionSpacing(20).contentMargins(.top, 0, for: .scrollContent)
            .alert("Cancel Pro?", isPresented: $cancelling) {
                Button("Cancel subscription", role: .destructive) { end(true, "Pro ends on \(s.renewsOn ?? "your next bill")") }
                Button("Keep it", role: .cancel) {}
            } message: { Text(leaving(s)) }
        }
        .navigationTitle("Subscription").navigationBarTitleDisplayMode(.inline)
        .sheet(item: $page, onDismiss: { app.changed() }) { WebPage(url: $0.url).ignoresSafeArea() }
        .sheet(isPresented: $changingCard) { NewCard() }
        .problem($problem)
    }

    @ViewBuilder private func summary(_ s: Subscription, _ seats: Subscription.Seats) -> some View {
        VStack(alignment: .leading, spacing: 16) {
            if s.live { ProBadge() } else { Text("Free").font(.strong).foregroundStyle(Color.words) }
            if let p = s.problem { Text(p).font(.small).foregroundStyle(Color.stop) }
            if let day = s.endsOn { Text("Pro ends on \(day).").font(.small).foregroundStyle(Color.words) }
            HStack(alignment: .top) {
                figure("Seats taken", "\(s.active)", of: seats.now)
                figure("Total each month", money(seats.cost, "GBP"))
            }
            Capsule().fill(Color.soft).frame(height: 6)
                .overlay(alignment: .leading) { GeometryReader { g in Capsule().fill(Color.ink).frame(width: g.size.width * min(1, Double(s.active) / Double(max(seats.now, 1)))) } }
                .accessibilityHidden(true)
            Text(seats.about).font(.small).foregroundStyle(Color.muted)
        }.card()

        if s.owner {
            Group {
                if s.pastDue == true { Button("Change card") { if let key = s.stripeKey { Till.open(key); changingCard = true } }.buttonStyle(PrimaryButton()) }
                else if s.endsOn != nil { Button("Keep Pro") { end(false, "Your subscription carries on") }.buttonStyle(PrimaryButton(busy: busy)) }
                else { Button(s.live ? "Change seats" : "Go Pro") { app.push(.seats) }.buttonStyle(PrimaryButton()) }
            }
            .disabled(busy).listRowBackground(Color.clear).listRowSeparator(.hidden).listRowInsets(.init(top: 14, leading: 0, bottom: 0, trailing: 0))
        }
    }

    private func figure(_ label: String, _ value: String, of: Int? = nil) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(label).font(.small).foregroundStyle(Color.muted)
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                Text(value).font(.display).foregroundStyle(Color.words)
                if let of { Text("of \(of)").font(.text).foregroundStyle(Color.muted) }
            }.monospacedDigit()
        }.frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine)
    }

    private func cardLine(_ s: Subscription) -> String {
        if s.pastDue == true { return "Your last payment failed" }
        if s.card == nil { return "Add one now, or when you go Pro" }
        if let day = s.renewsOn, let cost = s.seats?.cost { return "Next bill: \(money(cost, "GBP")) on \(day)" }
        return s.endsOn != nil ? "You won’t be charged again" : "Nothing to pay for now"
    }
    private func leaving(_ s: Subscription) -> String {
        let day = s.renewsOn ?? "your next bill", free = s.seats?.free ?? 0
        let after = s.active > free ? " You have \(s.active) active clients and \(free) free seats, so you won’t be able to add or reactivate clients." : ""
        return "You keep Pro until \(day), and won’t be charged again. After that your AI assistants stop, and your profile shows “Powered by Practice”.\(after) Nothing is deleted."
    }

    /// Something on Stripe's page.
    private func out(_ label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) { HStack { Text(label).font(.text).foregroundStyle(Color.words); Spacer(); Arrow(icon: "arrow.up.right") }.contentShape(.rect) }.disabled(busy).onPanel()
    }
    private func details() {
        struct Made: Decodable { var url: URL }
        busy = true
        Task {
            do { page = .init(url: try HTTP.decoder.decode(Made.self, from: try await app.request("POST", "subscription/details", Data("{}".utf8))).url) } catch { problem = Problem(error) }
            busy = false
        }
    }
    private func end(_ ending: Bool, _ say: String) {
        busy = true
        Task {
            do { try await app.send("PATCH", "subscription", ["ending": ending], say: say) } catch { problem = Problem(error) }
            busy = false
        }
    }
}

/// The card their bills are paid with, typed in here.
private struct NewCard: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var card: STPPaymentMethodParams?
    @State private var busy = false
    @State private var problem: Problem?
    var body: some View {
        NavigationStack {
            List {
                Section { CardField(card: $card, typing: true).padding(.horizontal, -13).disabled(busy).onPanel() } footer: { Text("You won’t be charged now.").font(.small).foregroundStyle(Color.muted) }
            }
            .practiceList().scrollDisabled(true)
            .navigationTitle("Card").navigationBarTitleDisplayMode(.inline)
            .sheetButtons(save: "Save", busy: busy, disabled: card == nil, action: save)
            .problem($problem)
        }
        .presentationDetents([.height(230)]).interactiveDismissDisabled(busy)
    }
    private func save() {
        guard let card else { return }
        busy = true
        Task {
            do {
                let made = try HTTP.decoder.decode(Till.Secret.self, from: try await app.request("POST", "subscription/card", Data("{}".utf8)))
                try await app.send("PUT", "subscription/card", ["saved": try await Till.save(made, card)], say: "Card saved")
                dismiss()
            } catch where error is CancellationError {} catch { problem = Problem(error) }
            busy = false
        }
    }
}

/// How many seats they want in all, and what that comes to. On the free plan this is where they go Pro.
struct SeatsScreen: View {
    var body: some View {
        Load(path: "subscription", shape: .header) { (s: Subscription) in
            if let seats = s.seats, s.owner, s.endsOn == nil { SeatsForm(s: s, seats: seats) } else {
                Empty(title: s.owner ? "Nothing to change" : "Only the owner can add seats", detail: s.owner ? "Your subscription has what you need." : "Ask them to add one from their own account.", icon: "person.2") { EmptyView() }
            }
        }
        .navigationTitle("Seats").navigationBarTitleDisplayMode(.inline)
    }
}

private struct SeatsForm: View {
    let s: Subscription
    let seats: Subscription.Seats
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var typed: Int?
    @State private var anotherCard = false
    @State private var busy = false
    @State private var card: STPPaymentMethodParams?
    @State private var problem: Problem?

    private var typing: Bool { !s.live && (s.card == nil || anotherCard) }
    private var room: Int { min(max(typed ?? (s.live ? seats.now + 1 : seats.least), seats.least), seats.most) }
    private var cost: Int { seats.cost(room) }
    /// More than they have, or fewer.
    private var change: Int { room - seats.now }

    var body: some View {
        List {
            VStack(spacing: 18) {
                HStack(spacing: 22) {
                    step("minus", "One fewer", -1).disabled(room <= seats.least)
                    VStack(spacing: 2) {
                        Text("\(room)").font(.custom("Geist-SemiBold", size: 68, relativeTo: .largeTitle)).kerning(-2.5).monospacedDigit().contentTransition(.numericText(value: Double(room))).foregroundStyle(Color.words)
                        Text("seats").font(.text).foregroundStyle(Color.muted)
                    }
                    .frame(minWidth: 116).accessibilityElement().accessibilityLabel("Seats").accessibilityValue("\(room)")
                    .accessibilityAdjustableAction { move($0 == .increment ? 1 : -1) }
                    step("plus", "One more", 1).disabled(room >= seats.most)
                }
                People(count: abs(change), removing: change < 0)
                Text(taken).font(.small).foregroundStyle(Color.muted)
            }
            .dynamicTypeSize(...DynamicTypeSize.accessibility1)
            .frame(maxWidth: .infinity).plain(top: 24, bottom: 12)

            Section {
                HStack(alignment: .center, spacing: 12) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Total each month").font(.name).foregroundStyle(Color.words)
                        Text(sum).font(.small).foregroundStyle(Color.muted)
                    }
                    Spacer(minLength: 8)
                    Text(money(cost, "GBP")).font(.display).monospacedDigit().contentTransition(.numericText(value: Double(cost))).foregroundStyle(Color.words)
                }.padding(.vertical, 6).accessibilityElement(children: .combine).onPanel()
                if !s.live, let card = s.card, !anotherCard {
                    HStack(spacing: 10) {
                        Image(systemName: "creditcard").foregroundStyle(Color.muted).accessibilityHidden(true)
                        Text(card).font(.name).foregroundStyle(Color.words)
                        Spacer(minLength: 8)
                        Button("Use another") { withAnimation { anotherCard = true } }.buttonStyle(.plain).font(.smallStrong).foregroundStyle(Color.muted)
                    }.onPanel()
                }
                if typing { CardField(card: $card).padding(.horizontal, -13).disabled(busy).onPanel() }
            }

            VStack(spacing: 12) {
                Button(label) { go() }.buttonStyle(PrimaryButton(busy: busy)).disabled(busy || (s.live && change == 0) || (typing && card == nil))
                Text(note).font(.small).foregroundStyle(Color.muted).multilineTextAlignment(.center).frame(maxWidth: .infinity)
            }.plain(top: 4, bottom: 4)

            if !s.live { Section { ProExtras() } header: { SectionTitle("Also in Pro") } }
        }
        .practiceList().listSectionSpacing(16).contentMargins(.top, 0, for: .scrollContent)
        .sensoryFeedback(.selection, trigger: room)
        .task { if let key = s.stripeKey { Till.open(key) } }
        .problem($problem)
    }

    private var taken: String {
        let empty = room - s.active
        return empty > 0 ? "\(s.active) taken, \(empty) empty" : "All taken"
    }
    private var sum: String {
        if cost == seats.cap { return "The most you’ll ever pay" }
        return s.live && change != 0 ? "\(money(seats.cost, "GBP")) now" : "\(seats.free) free and \(room - seats.free) at \(money(seats.each, "GBP")) each"
    }
    private var label: String {
        guard s.live else { return "Pay \(money(cost, "GBP"))" }
        let n = abs(change)
        return change == 0 ? "Add seats" : "\(change > 0 ? "Add" : "Remove") \(n) \(n == 1 ? "seat" : "seats")"
    }
    private var note: String {
        guard s.live else { return "\(money(cost, "GBP")) today, then monthly through Stripe. Cancel any time." }
        if change < 0 { return s.renewsOn.map { "Your bill goes down from \($0)." } ?? "Your next bill will be lower." }
        if cost == seats.cost { return "Your bill stays the same." }
        return s.renewsOn.map { "Nothing to pay today. New seats are free until your next bill on \($0)." } ?? "Nothing to pay today."
    }

    private func move(_ by: Int) { withAnimation(.snappy(duration: 0.2)) { typed = min(max(room + by, seats.least), seats.most) } }
    private func step(_ icon: String, _ label: String, _ by: Int) -> some View {
        Button { move(by) } label: { Image(systemName: icon).font(.system(size: 19, weight: .medium)) }
            .buttonStyle(RoundButton()).buttonRepeatBehavior(.enabled).accessibilityLabel(label)
    }

    private struct Answer: Decodable { var paid: Bool }
    private struct Bill: Decodable { var pay: Till.Secret? }
    private struct Standing: Decodable { var live: Bool }

    private func go() {
        busy = true
        let asked: [String: Any?] = ["room": room, "cost": cost], n = abs(change)
        Task {
            do {
                if s.live {
                    try await app.send("POST", "subscription", asked, say: "\(n) \(n == 1 ? "seat" : "seats") \(change < 0 ? "removed" : "added")")
                    dismiss()
                } else if s.card != nil, !anotherCard {
                    if try HTTP.decoder.decode(Answer.self, from: try await app.send("POST", "subscription", asked, quietly: true)).paid { won() } else {
                        problem = Problem(message: "Your bank didn’t approve that card this way, and you haven’t been charged. Enter it again to pay with it.")
                        anotherCard = true
                    }
                } else if let card {
                    let made = try HTTP.decoder.decode(Bill.self, from: try await app.request("POST", "subscription/pay", try HTTP.json(asked)))
                    if let pay = made.pay { try await Till.pay(pay, with: card) }
                    if await paid() { won() } else { problem = Problem(message: "Your payment is still going through. Check back in a minute or two.") }
                }
            } catch where error is CancellationError {
            } catch {
                // The answer can be lost after it went through.
                if !s.live, await paid() { won() } else { problem = Problem(error) }
            }
            busy = false
        }
    }
    private func paid() async -> Bool {
        guard let data = try? await app.request("GET", "subscription/pay"), let now = try? HTTP.decoder.decode(Standing.self, from: data) else { return false }
        return now.live
    }
    private func won() {
        card = nil
        app.notice = "You’re on Pro"
        app.changed()
        dismiss()
    }
}

/// The seats being added or removed, as people still to come.
private struct People: View {
    let count: Int, removing: Bool
    private let most = 7
    var body: some View {
        HStack(spacing: 6) {
            ForEach(0..<min(count, count > most ? most - 1 : most), id: \.self) { _ in
                Image(systemName: "person").font(.system(size: 14, weight: .medium)).foregroundStyle(removing ? Color.faint : .accent)
                    .frame(width: 34, height: 34).background(removing ? Color.clear : .accent.opacity(0.1), in: .circle)
                    .overlay { Circle().strokeBorder(removing ? Color.faint : .accent.opacity(0.6), style: .init(lineWidth: 1, dash: [3, 3])) }
                    .transition(.scale(scale: 0.7).combined(with: .opacity))
            }
            if count > most { Text("+\(count - most + 1)").font(.smallStrong).foregroundStyle(removing ? Color.muted : .accent).monospacedDigit().padding(.leading, 2) }
        }
        .frame(height: 34).accessibilityHidden(true)
    }
}

/// What Pro adds besides seats.
private struct ProExtras: View {
    var body: some View {
        ForEach([("text.bubble", "Ask Claude or ChatGPT about your practice"), ("eye.slash", "Hide “Powered by Practice” on your profile"), ("globe", "Use your own domain")], id: \.0) { icon, text in
            HStack(spacing: 12) {
                Image(systemName: icon).font(.system(size: 15)).foregroundStyle(Color.muted).frame(width: 22).accessibilityHidden(true)
                Text(text).font(.text).foregroundStyle(Color.words)
            }.onPanel()
        }
    }
}

/// The mark of Pro, as on the web: the logo on sand.
struct ProBadge: View {
    var body: some View {
        HStack(spacing: 6) {
            Mark().fill(Color.sandInk).frame(width: 11, height: 8.5)
            Text("Pro").font(.tiny)
        }
        .padding(.horizontal, 10).frame(minHeight: 24)
        .sand(in: .capsule)
        .accessibilityElement(children: .combine)
    }
}

/// The practice's name with its marks on the end, like a last word: they follow the name onto its last line, and never start one.
struct MarkedName: View {
    let me: Me
    /// A space in the name's typeface.
    @ScaledMetric(relativeTo: .title3) private var space: CGFloat = 5
    var body: some View {
        let words = me.practice.split(whereSeparator: \.isWhitespace).map(String.init)
        Words(space: space) {
            ForEach(words.indices.dropLast(), id: \.self) { Text(words[$0]).accessibilityHidden(true) }
            HStack(spacing: 7) {
                Text(words.last ?? "").accessibilityLabel(me.practice)
                if me.verifiedAt != nil || me.founder == true { NameMarks(me: me) }
            }
        }
        .font(.heading).foregroundStyle(Color.words)
    }
}

/// Words one after another, in centred lines.
private struct Words: Layout {
    let space: CGFloat
    private func lines(_ width: CGFloat, _ views: Subviews) -> [(items: [(Int, CGSize)], width: CGFloat, height: CGFloat)] {
        var all: [(items: [(Int, CGSize)], width: CGFloat, height: CGFloat)] = []
        for i in views.indices {
            let size = views[i].sizeThatFits(.init(width: width, height: nil))
            if let last = all.last, last.width + space + size.width <= width {
                all[all.count - 1] = (last.items + [(i, size)], last.width + space + size.width, max(last.height, size.height))
            } else { all.append(([(i, size)], size.width, size.height)) }
        }
        return all
    }
    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let all = lines(proposal.width ?? .infinity, subviews)
        return CGSize(width: all.map(\.width).max() ?? 0, height: all.map(\.height).reduce(0, +))
    }
    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = bounds.minY
        for line in lines(bounds.width + 0.5, subviews) {
            var x = bounds.midX - line.width / 2
            for (i, size) in line.items {
                subviews[i].place(at: CGPoint(x: x, y: y + line.height / 2), anchor: .leading, proposal: .init(size))
                x += size.width + space
            }
            y += line.height
        }
    }
}

/// The marks beside a coach's name, as on the web: a tick once Practice has checked them, and a medal if they were here early.
/// Tapping one says what it is.
struct NameMarks: View {
    let me: Me
    @Environment(AppModel.self) private var app
    var body: some View {
        HStack(spacing: 6) {
            if let at = me.verifiedAt {
                mark("Verified by Practice, \(Days(me.zone).text(at, "MMM yyyy"))") {
                    Image("verified").resizable().foregroundStyle(Color(light: 0x1D9BF0, dark: 0x1D9BF0)).frame(width: 22, height: 22)
                        .overlay { Image(systemName: "checkmark").font(.system(size: 9, weight: .heavy)).foregroundStyle(Color.card).accessibilityHidden(true) }
                }
            }
            if me.founder == true {
                mark("Founding coach. Thanks for being here early") {
                    Image("medal").resizable().frame(width: 13, height: 13).frame(width: 22, height: 22).sand(in: .circle)
                }
            }
        }
    }
    private func mark(_ says: String, @ViewBuilder _ look: () -> some View) -> some View {
        Button { app.notice = says } label: { look().contentShape(.rect.inset(by: -10)) }.buttonStyle(.plain).accessibilityLabel(says)
    }
}

private extension Color { static let sandInk = Color(light: 0x111111, dark: 0xECE3D4) }

extension View {
    /// Practice's sand, for marks like Pro.
    func sand(in shape: some InsettableShape) -> some View {
        foregroundStyle(Color.sandInk)
            .background(Color(uiColor: UIColor { @Sendable in $0.userInterfaceStyle == .dark ? UIColor(hex: 0xECE3D4).withAlphaComponent(0.1) : UIColor(hex: 0xECE3D4) }), in: shape)
            .overlay { shape.strokeBorder(Color(uiColor: UIColor { @Sendable in $0.userInterfaceStyle == .dark ? UIColor(hex: 0xECE3D4).withAlphaComponent(0.2) : UIColor(hex: 0xCDBFA8) })) }
    }
    /// The panel at the top of the page.
    func card() -> some View {
        frame(maxWidth: .infinity, alignment: .leading).padding(16).background(Color.panel, in: .rect(cornerRadius: 24))
            .listRowBackground(Color.clear).listRowSeparator(.hidden).listRowInsets(.init(top: 8, leading: 0, bottom: 0, trailing: 0))
    }
}
