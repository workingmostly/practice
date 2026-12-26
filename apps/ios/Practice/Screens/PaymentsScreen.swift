import SwiftUI

struct PaymentsScreen: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        Load(path: "payments") { (p: Payments) in
            let owed = p.payments.filter(\.isOwed), rest = p.payments.filter { !$0.isOwed }
            Group {
                if p.payments.isEmpty {
                    Empty(title: "No payments yet", detail: "Request a payment and send the link to your client. It shows here, and is marked paid when they pay.", icon: "creditcard") {
                        Button("Request a payment") { app.add(.payment) }.buttonStyle(PrimaryButton()).fixedSize()
                    }
                } else {
                    List {
                        HStack(spacing: 10) {
                            Tile(label: "Paid this month", value: money(p.paidThisMonth, p.currency))
                            Tile(label: "Outstanding", value: money(p.outstanding, p.currency))
                        }.listRowBackground(Color.clear).listRowInsets(.init())
                        if !owed.isEmpty { Section { ForEach(owed) { PaymentRow(payment: $0) } } header: { SectionTitle("Outstanding", flush: true) } }
                        if !rest.isEmpty { Section { ForEach(rest) { PaymentRow(payment: $0) } } header: { SectionTitle("Paid", flush: true) } }
                    }
                    .practiceList().contentMargins(.top, 6, for: .scrollContent).listSectionSpacing(20)
                }
            }
        }
        .navigationTitle("Billing").navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .topBarTrailing) { AddButton(what: .payment, label: "Request a payment") } }
    }
}

struct PaymentRow: View {
    let payment: Payment
    @Environment(\.dynamicTypeSize) private var size
    var body: some View {
        let p = payment
        NavigationLink(value: Route.payment(p.id)) {
            Row(title: p.client?.name ?? "No client", detail: "\(p.description) · \(p.when)") {
                Avatar(name: p.client?.name ?? "–", url: p.client?.avatarUrl)
            } trail: {
                (size.isAccessibilitySize ? AnyLayout(HStackLayout(spacing: 10)) : AnyLayout(VStackLayout(alignment: .trailing, spacing: 4))) {
                    Text(money(p.amount, p.currency)).font(.name).foregroundStyle(Color.words).monospacedDigit()
                    if p.isOwed { Pill.payment(p.status, transferSent: p.transferSent) }
                }
            }
        }.onRow()
    }
}

struct PaymentScreen: View {
    let id: String
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @State private var asking: Ask?
    @State private var problem: Problem?
    private enum Ask { case paid, unpaid, void }

    var body: some View {
        Load(path: "payments", shape: .header) { (all: Payments) in
            if let p = all.payments.first(where: { $0.id == id }) { page(p) } else {
                Empty(title: "It’s gone", detail: "That payment isn’t there any more.", icon: "creditcard")
            }
        }
        .navigationTitle("Payment").navigationBarTitleDisplayMode(.inline)
        .alert(question, isPresented: .init(get: { asking != nil }, set: { if !$0 { asking = nil } }), presenting: asking) { ask in
            switch ask {
            case .paid: Button("Mark as paid") { set("paid", "Marked as paid") }
            case .unpaid: Button("Mark as unpaid") { set("open", "Marked as unpaid") }
            case .void: Button("Void request", role: .destructive) { set("void", "Request voided") }
            }
            Button("Cancel", role: .cancel) {}
        } message: { ask in if ask == .void { Text("Its link stops working.") } }
        .problem($problem)
    }

    private var question: String {
        switch asking { case .paid: "Mark this as paid?"; case .unpaid: "Mark this as unpaid?"; default: "Void this request?" }
    }

    private func page(_ p: Payment) -> some View {
        List {
            VStack(spacing: 8) {
                Text(money(p.amount, p.currency)).font(.custom("Geist-SemiBold", size: 40, relativeTo: .largeTitle)).kerning(-1).foregroundStyle(Color.words).monospacedDigit()
                Text(p.description).font(.text).foregroundStyle(Color.muted).multilineTextAlignment(.center)
                Pill.payment(p.status, transferSent: p.transferSent).padding(.top, 2)
            }.frame(maxWidth: .infinity).plain(bottom: 8)

            if let r = p.reminder {
                Section {
                    if let send = r.send {
                        HStack(spacing: 10) {
                            Button { openURL(send.href); reminded() } label: { Label { Text("Send reminder") } icon: { WayIcon(method: send.method, size: 18) } }.buttonStyle(PrimaryButton())
                            Button("Copy reminder", systemImage: "doc.on.doc") { copy(r) }.buttonStyle(RoundButton())
                        }.listRowBackground(Color.clear).listRowInsets(.init())
                    } else {
                        Button { copy(r) } label: { Label("Copy reminder", systemImage: "doc.on.doc") }
                            .buttonStyle(PrimaryButton()).listRowBackground(Color.clear).listRowInsets(.init())
                    }
                } footer: { if let last = r.last { Text(last).font(.small).foregroundStyle(Color.muted).frame(maxWidth: .infinity) } }
            }

            Section {
                if let c = p.client { NavigationLink(value: Route.client(c.id)) { fact("Client", c.name) }.onPanel() }
                fact("Requested", p.when).onPanel()
                if let due = p.due { fact("Due", due).onPanel() }
                if let ref = p.reference { fact("Reference", ref).onPanel() }
                if p.repeats { fact("Part of", "A subscription").onPanel() }
            }

            Section {
                if p.isOwed {
                    if let link = p.link {
                        Button { app.copy(link) } label: { action("Copy payment link", "link") }.onPanel()
                        ShareLink(item: link) { action("Share payment link", "square.and.arrow.up") }.onPanel()
                    }
                    Button { asking = .paid } label: { action("Mark as paid", "checkmark") }.onPanel()
                    Button { asking = .void } label: { Text("Void request").font(.text).foregroundStyle(Color.stop) }.onPanel()
                } else if p.status == "paid" {
                    Button { asking = .unpaid } label: { action("Mark as unpaid", "arrow.uturn.backward") }.onPanel()
                }
            }
        }
        .practiceList().listSectionSpacing(20).contentMargins(.top, 8, for: .scrollContent)
    }

    private func fact(_ label: String, _ value: String) -> some View {
        HStack { Text(label).font(.text).foregroundStyle(Color.muted); Spacer(); Text(value).font(.text).foregroundStyle(Color.words).multilineTextAlignment(.trailing) }
    }
    private func action(_ label: String, _ icon: String) -> some View {
        HStack { Text(label).font(.text).foregroundStyle(Color.words); Spacer(); Image(systemName: icon).foregroundStyle(Color.faint).accessibilityHidden(true) }.contentShape(.rect)
    }
    private func set(_ status: String, _ say: String) {
        Task {
            do { try await app.send("PATCH", "payments/\(id)", ["status": status], say: say, quietly: true); if status == "void" { dismiss() }; app.changed() } catch { problem = Problem(error) }
        }
    }
    private func copy(_ r: Payment.Reminder) { UIPasteboard.general.string = r.text; app.notice = "Reminder copied"; reminded() }
    private func reminded() { Task { _ = try? await app.send("PATCH", "payments/\(id)", ["reminded": true]) } }
}

/// Asks a client to pay, then gives the coach the message to send. The same request as on the web.
struct PaymentForm: View {
    var client: Person?
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @State private var clientId: String?
    @State private var serviceId: String?
    @State private var what = ""
    @State private var amount = ""
    @State private var every = "one_off"
    @State private var method = ""
    @State private var busy = false
    @State private var made: Requested?
    @FocusState private var pricing: Bool
    @State private var problem: Problem?

    var body: some View {
        NavigationStack {
            Group {
                if let made { ready(made) } else {
                    Load(path: "payments") { (p: Payments) in
                        form(p)
                            .sheetButtons(save: "Request", busy: busy, disabled: what.trimmingCharacters(in: .whitespaces).isEmpty || pence == nil) { ask(p) }
                    }
                }
            }
            .navigationTitle(made == nil ? "Request a payment" : "Payment link ready").navigationBarTitleDisplayMode(.inline)
            .problem($problem)
        }
        .onAppear { if clientId == nil { clientId = client?.id } }
    }

    private func form(_ p: Payments) -> some View {
        let ways = ways(p)
        return Form {
            Section {
                Picker("Client", selection: $clientId) {
                    Text("No one").tag(String?.none)
                    ForEach(p.clients + (client.map { c in p.clients.contains { $0.id == c.id } ? [] : [c] } ?? [])) { Text($0.name).tag(Optional($0.id)) }
                }.pickerStyle(.navigationLink).onPanel()
                if !p.services.isEmpty {
                    Choice("Service", $serviceId, [(nil, "Something else")] + p.services.map { (Optional($0.id), $0.name) }).onPanel()
                    .onChange(of: serviceId) {
                        guard let s = p.services.first(where: { $0.id == serviceId }) else { return }
                        what = s.name; every = s.repeat
                        amount = s.amount % 100 == 0 ? String(s.amount / 100) : String(format: "%.2f", Double(s.amount) / 100)
                    }
                }
            }
            Section {
                TextField("What it’s for", text: $what).onPanel()
                HStack {
                    Text("Amount")
                    Spacer()
                    Text(symbol(p.currency)).foregroundStyle(Color.muted)
                    TextField("0", text: $amount).keyboardType(.decimalPad).multilineTextAlignment(.trailing).monospacedDigit().fixedSize().focused($pricing)
                }.contentShape(.rect).onTapGesture { pricing = true }.onPanel()
                Choice("Repeats", $every, [("one_off", "Doesn’t repeat"), ("week", "Every week"), ("four_weeks", "Every 4 weeks"), ("month", "Every month")]).onPanel()
            }
            Section {
                Choice("They pay by", .init(get: { chosen(ways) }, set: { method = $0 }), ways).onPanel()
            } footer: {
                if !p.card && !p.bank { Text("To send a payment link, set up card payments or bank transfers on the web.").font(.small) }
                else if chosen(ways) == "manual" { Text("Keeps a record for you to mark as paid. Nothing is sent.").font(.small) }
            }
        }
        .font(.text).foregroundStyle(Color.words).practiceList()
    }

    /// Card subscriptions renew by themselves and transfers don't, so a repeating one is one or the other.
    private func ways(_ p: Payments) -> [(String, String)] {
        var out: [(String, String)] = []
        if p.card && p.bank && every == "one_off" { out.append(("either", "Card or bank transfer")) }
        if p.card { out.append(("stripe", "Card")) }
        if p.bank { out.append(("bank", "Bank transfer")) }
        return out + [("manual", "Cash or other")]
    }
    private func chosen(_ ways: [(String, String)]) -> String { ways.contains { $0.0 == method } ? method : ways[0].0 }

    private var pence: Int? {
        guard let n = Decimal(string: amount.replacing(",", with: "."), locale: Locale(identifier: "en_GB")), n > 0 else { return nil }
        return NSDecimalNumber(decimal: n * 100).rounding(accordingToBehavior: NSDecimalNumberHandler(roundingMode: .plain, scale: 0, raiseOnExactness: false, raiseOnOverflow: false, raiseOnUnderflow: false, raiseOnDivideByZero: false)).intValue
    }
    private func symbol(_ code: String) -> String {
        let f = NumberFormatter()
        f.numberStyle = .currency; f.locale = Locale(identifier: "en_GB"); f.currencyCode = code.uppercased()
        return f.currencySymbol
    }

    private func ask(_ p: Payments) {
        busy = true
        Task {
            do {
                let data = try await app.send("POST", "payments", ["clientId": clientId, "serviceId": serviceId, "description": what, "amount": pence, "repeat": every, "method": chosen(ways(p))])
                let new = try HTTP.decoder.decode(Requested.self, from: data)
                if new.url == nil { app.notice = "Payment recorded"; dismiss() } else { made = new }
            } catch { problem = Problem(error) }
            busy = false
        }
    }

    private func ready(_ r: Requested) -> some View {
        ScrollView {
            VStack(spacing: 12) {
                Text(r.message ?? "").font(.text).foregroundStyle(Color.words).frame(maxWidth: .infinity, alignment: .leading)
                    .padding(16).background(Color.panel, in: .rect(cornerRadius: 22)).padding(.bottom, 8)
                if let send = r.send {
                    Button { openURL(send.href); dismiss() } label: { Label { Text(send.method == "whatsapp" ? "Send on WhatsApp" : "Send by \(send.label)") } icon: { WayIcon(method: send.method, size: 18) } }.buttonStyle(PrimaryButton())
                }
                if let url = r.url {
                    Button { app.copy(url); dismiss() } label: { Label("Copy link", systemImage: "link") }.buttonStyle(SecondaryButton())
                }
            }.padding(16)
        }
        .background(Color.card)
        .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Done") { dismiss() }.font(.strong) } }
    }
}
