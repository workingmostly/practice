import PhotosUI
import SwiftUI

/// The coach's public page, as it stands. Each part opens to change it. Its design, prices, qualifications and address
/// are changed on the web.
struct ProfileScreen: View {
    @Environment(AppModel.self) private var app
    @Environment(\.openURL) private var openURL
    @State private var sheet: Part?
    @State private var picking = false
    @State private var picked: PhotosPickerItem?
    @State private var uploading = false
    @State private var problem: Problem?
    private enum Part: String, Identifiable { case details, tags, services, form, booking, socials, links, verify, preview; var id: String { rawValue } }

    var body: some View {
        Load(path: "profile", shape: .header) { (p: Profile) in
            List {
                VStack(spacing: 14) {
                    photo(p)
                    VStack(spacing: 4) {
                        MarkedName(name: p.name) { tick(p.check) }
                        if p.published {
                            Button { openURL(p.url) } label: { HStack(spacing: 5) { Text(p.url.bare); Arrow(icon: "arrow.up.right") } }.buttonStyle(.plain).accessibilityLabel("View your profile, \(p.url.bare)")
                        } else { Text(p.url.bare) }
                    }
                    .font(.small).foregroundStyle(Color.muted)
                }
                .multilineTextAlignment(.center).frame(maxWidth: .infinity).plain(top: 8, bottom: 4)

                Section {
                    Switch(title: "Live", detail: p.published ? "Anyone with your link can see it" : "Only you can see it", on: p.published) { set("published", $0, $0 ? "Your profile is live" : "Your profile is hidden") }
                    Switch(title: "Taking clients", detail: "Turn it off when you’re full", on: p.accepting) { set("accepting", $0, "Saved") }
                }

                Section {
                    part(.details) {
                        let place = [p.location, p.online ? "Online" : nil].compactMap(\.self).joined(separator: " · ")
                        VStack(alignment: .leading, spacing: 6) {
                            if let h = p.headline { Text(h).font(.name).foregroundStyle(Color.words) }
                            if !place.isEmpty { Text(place).font(.small).foregroundStyle(Color.muted) }
                            if let bio = p.bio { Text(bio).font(.small).foregroundStyle(Color.words).lineLimit(4) }
                            if p.headline == nil && p.bio == nil { Text("Add a headline and a bio").font(.text).foregroundStyle(Color.muted) }
                        }
                    }
                    part(.tags) {
                        if p.tags.isEmpty { Text("Add tags").font(.text).foregroundStyle(Color.muted) } else { Flow { ForEach(p.tags, id: \.self) { Tag(text: $0) } } }
                    }
                } header: { SectionTitle("About you") }

                if !p.services.isEmpty {
                    let on = p.services.filter(\.on)
                    Section {
                        part(.services) {
                            VStack(alignment: .leading, spacing: 8) {
                                if on.isEmpty { Text("None showing").font(.text).foregroundStyle(Color.muted) }
                                ForEach(on) { s in HStack { Text(s.name).font(.text).foregroundStyle(Color.words); Spacer(minLength: 12); Text(s.price).font(.small).foregroundStyle(Color.muted) } }
                            }
                        }
                    } header: { SectionTitle("Services") }
                }

                Section {
                    fact(.form, "Enquiry form", p.form.on ? "\(p.form.questions.count) questions" : "Off")
                    fact(.booking, "Booking link", p.bookingUrl.flatMap { $0.replacing(/^(https?:\/\/)?(www\.)?/, with: "").split(separator: "/").first.map(String.init) } ?? "None")
                    fact(.socials, "Socials", names(p.socials))
                    fact(.links, "Links", p.links.isEmpty ? "None" : p.links.count == 1 ? p.links[0].label : "\(p.links.count)")
                } header: { SectionTitle("Getting in touch") }

                if let web = app.me?.webUrl.appending(path: "profile") {
                    Section {
                        Button { openURL(web) } label: {
                            HStack { VStack(alignment: .leading, spacing: 2) { Text("More on the web").font(.text).foregroundStyle(Color.words); Text("Design, prices, qualifications and your address").font(.small).foregroundStyle(Color.muted) }; Spacer(); Arrow(icon: "arrow.up.right") }.contentShape(.rect)
                        }.buttonStyle(.plain).onPanel()
                    }
                }
            }
            .practiceList().listSectionSpacing(20).contentMargins(.top, 0, for: .scrollContent)
            .sheet(item: $sheet) { part in
                switch part {
                case .details: DetailsSheet(profile: p)
                case .tags: TagsSheet(profile: p)
                case .services: ServicesSheet(profile: p)
                case .form: EnquiryFormSheet()
                case .booking: BookingSheet(profile: p)
                case .socials: SocialsSheet(profile: p)
                case .links: LinksSheet(profile: p)
                case .verify: VerifySheet(check: p.check)
                case .preview: ProfilePreview(profile: p)
                }
            }
            .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Preview") { sheet = .preview }.font(.text) } }
        }
        .navigationTitle("Your profile").navigationBarTitleDisplayMode(.inline)
        .photosPicker(isPresented: $picking, selection: $picked, matching: .images)
        .onChange(of: picked) { if let picked { upload(picked) } }
        .problem($problem)
    }

    /// The tick, which says what it means, or the place for one, which opens how to get it.
    private func tick(_ c: Profile.Check) -> some View {
        let got = c.status == "verified"
        let says = got ? "Verified by Practice\(c.checkedAt.map { ", \(Days(app.me?.zone ?? .current).text($0, "MMM yyyy"))" } ?? "")" : c.status == "pending" ? "Being checked for a verified tick" : "Get verified"
        return Button { if got { app.notice = says } else { sheet = .verify } } label: {
            VerifiedMark(empty: got ? nil : c.status == "pending" ? "ellipsis" : "checkmark").contentShape(.rect.inset(by: -12))
        }.buttonStyle(.plain).accessibilityLabel(says)
    }

    private func names(_ socials: [String: String]) -> String {
        let on = SocialsSheet.all.filter { socials[$0.key]?.isEmpty == false }.map(\.label)
        return on.isEmpty ? "None" : on.count < 3 ? on.joined(separator: ", ") : "\(on.count)"
    }

    private func part(_ which: Part, @ViewBuilder _ label: () -> some View) -> some View {
        Button { sheet = which } label: { HStack(spacing: 12) { label().frame(maxWidth: .infinity, alignment: .leading); Arrow() }.padding(.vertical, 3).contentShape(.rect) }
            .buttonStyle(.plain).onPanel()
    }
    private func fact(_ which: Part, _ label: String, _ value: String) -> some View {
        part(which) { HStack { Text(label).foregroundStyle(Color.words); Spacer(minLength: 16); Text(value).foregroundStyle(Color.muted).lineLimit(1) }.font(.text) }
    }

    // MARK: The photo

    private func photo(_ p: Profile) -> some View {
        Group {
            if p.logoUrl == nil { Button { picking = true } label: { face(p) } } else {
                Menu {
                    Button("Choose a photo", systemImage: "photo") { picking = true }
                    Button("Remove photo", systemImage: "trash", role: .destructive) { set("logoUrl", nil, "Photo removed") }
                } label: { face(p) }
            }
        }
        .buttonStyle(.plain).disabled(uploading).accessibilityLabel(p.logoUrl == nil ? "Add a photo or logo" : "Change your photo or logo")
    }
    /// Round, as it is on the profile.
    private func face(_ p: Profile) -> some View {
        Avatar(name: p.name, url: p.logoUrl, size: 88, coach: true)
            .overlay { if uploading { Circle().fill(.black.opacity(0.4)); ProgressView().tint(.white) } }
            .overlay(alignment: .bottomTrailing) {
                Image(systemName: "camera.fill").font(.system(size: 12)).foregroundStyle(Color.onInk).frame(width: 28, height: 28).background(Color.ink, in: .circle)
                    .overlay { Circle().stroke(Color.card, lineWidth: 3) }.offset(x: 3, y: 3)
            }
            .contentShape(.circle)
    }

    private func upload(_ item: PhotosPickerItem) {
        uploading = true
        Task {
            do {
                guard let data = try await item.loadTransferable(type: Data.self), let small = await UIImage(data: data)?.shrunk(to: 1000), let jpeg = small.jpegData(compressionQuality: 0.85) else {
                    throw Problem(message: "Couldn’t open that photo. Try another.")
                }
                try await app.send("POST", "profile/photo", ["image": jpeg.base64EncodedString()], say: "Photo saved")
            } catch { problem = Problem(error) }
            uploading = false
            picked = nil
        }
    }

    private func set(_ key: String, _ value: Any?, _ say: String) {
        Task { do { try await app.send("PATCH", "profile", [key: value], say: say) } catch { problem = Problem(error); app.revision += 1 } }
    }
}

extension UIImage {
    /// No bigger than this either way, and the right way up.
    func shrunk(to most: CGFloat) async -> UIImage? {
        let k = min(1, most / max(size.width * scale, size.height * scale))
        return await byPreparingThumbnail(ofSize: .init(width: size.width * scale * k, height: size.height * scale * k))
    }
}

/// Moves as soon as it's touched, then follows what's saved.
private struct Switch: View {
    let title: String, detail: String, on: Bool
    let change: (Bool) -> Void
    @Environment(AppModel.self) private var app
    @State private var now: Bool?
    var body: some View {
        Toggle(isOn: .init(get: { now ?? on }, set: { now = $0; change($0) })) {
            VStack(alignment: .leading, spacing: 2) { Text(title).font(.text).foregroundStyle(Color.words); Text(detail).font(.small).foregroundStyle(Color.muted) }
        }
        .tint(.go).padding(.vertical, 2).onPanel()
        .onChange(of: on) { now = nil }
        // It didn't work, so it goes back.
        .onChange(of: app.revision) { now = nil }
    }
}

struct Tag: View {
    let text: String
    var on = false
    var body: some View {
        HStack(spacing: 6) {
            Text(text).font(.smallStrong).lineLimit(1)
            // Pressing it again takes it off.
            if on { Image(systemName: "xmark").font(.system(size: 9, weight: .bold)).opacity(0.6).accessibilityHidden(true) }
        }
        .foregroundStyle(on ? Color.onInk : .words).padding(.horizontal, 11).padding(.vertical, 6).background(on ? Color.ink : .soft, in: .capsule)
    }
}

/// One after another, on as many lines as it takes.
struct Flow: Layout {
    var space: CGFloat = 7
    private func place(_ width: CGFloat, _ views: Subviews) -> ([CGPoint], CGSize) {
        var points: [CGPoint] = [], x: CGFloat = 0, y: CGFloat = 0, tall: CGFloat = 0, wide: CGFloat = 0
        for v in views {
            let size = v.sizeThatFits(.init(width: width, height: nil))
            if x > 0, x + size.width > width { x = 0; y += tall + space; tall = 0 }
            points.append(.init(x: x, y: y))
            x += size.width + space; tall = max(tall, size.height); wide = max(wide, x - space)
        }
        return (points, .init(width: wide, height: y + tall))
    }
    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize { place(proposal.width ?? .infinity, subviews).1 }
    func placeSubviews(in r: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for (v, p) in zip(subviews, place(r.width, subviews).0) { v.place(at: .init(x: r.minX + p.x, y: r.minY + p.y), proposal: .init(width: r.width, height: nil)) }
    }
}

// MARK: Changing a part of it

/// A form for some of the profile. Only what's in `fields` is saved.
private struct PartSheet<Content: View>: View {
    let title: String
    /// Something's different, so it isn't lost to a stray swipe.
    let changed: Bool
    var ready = true
    let fields: () -> [String: Any?]
    @ViewBuilder let content: Content
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var busy = false
    @State private var problem: Problem?
    var body: some View {
        NavigationStack {
            Form { content }
                .font(.text).foregroundStyle(Color.words).practiceList()
                .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
                .sheetButtons(save: "Save", busy: busy, disabled: !changed || !ready) {
                    busy = true
                    Task {
                        do { try await app.send("PATCH", "profile", fields(), say: "Saved"); dismiss() } catch { problem = Problem(error) }
                        busy = false
                    }
                }
                .problem($problem)
        }
        .interactiveDismissDisabled(changed)
    }
}

private struct DetailsSheet: View {
    let profile: Profile
    private struct Details: Equatable { var name: String, headline: String, location: String, online: Bool, bio: String }
    private let was: Details
    @State private var now: Details
    init(profile p: Profile) {
        profile = p
        was = .init(name: p.name, headline: p.headline ?? "", location: p.location ?? "", online: p.online, bio: p.bio ?? "")
        _now = State(initialValue: was)
    }
    private var renamed: Bool { profile.verified && now.name.trimmingCharacters(in: .whitespaces) != was.name }

    var body: some View {
        PartSheet(title: "About you", changed: now != was, ready: !now.name.trimmingCharacters(in: .whitespaces).isEmpty) {
            // Only what's different, so nothing changed on the web in the meantime is put back.
            var fields: [String: Any?] = [:]
            if now.name != was.name { fields["name"] = now.name }
            if now.headline != was.headline { fields["headline"] = now.headline }
            if now.location != was.location { fields["location"] = now.location }
            if now.online != was.online { fields["online"] = now.online }
            if now.bio != was.bio { fields["bio"] = now.bio }
            return fields
        } content: {
            Section { TextField("Practice name", text: $now.name.most(80)).onPanel() } header: { SectionTitle("Practice name") } footer: {
                if renamed { Text("A new name takes off your verified tick until we’ve checked it again.").font(.small).foregroundStyle(Color.muted) }
            }
            Section { TextField("Strength coach", text: $now.headline.most(140), axis: .vertical).lineLimit(1...3).onPanel() } header: { SectionTitle("Headline") }
            Section { TextField("Who you help, how you coach, your background…", text: $now.bio.most(4000), axis: .vertical).lineLimit(5...).onPanel() } header: { SectionTitle("Bio") }
            Section {
                NavigationLink { PlacePicker(place: $now.location) } label: { HStack { Text("Location"); Spacer(minLength: 16); Text(now.location.isEmpty ? "None" : now.location).foregroundStyle(Color.muted).lineLimit(1) } }.onPanel()
                Toggle("I coach online", isOn: $now.online).tint(.go).onPanel()
            } header: { SectionTitle("Where you coach") }
        }
    }
}

/// A town or city, from real ones, as on the web.
private struct PlacePicker: View {
    @Binding var place: String
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var typed = ""
    @State private var found: [Place]?
    @State private var problem: Problem?
    @FocusState private var typing: Bool
    private struct Place: Decodable, Hashable { var label: String; var detail: String }
    private struct Places: Decodable { var places: [Place] }

    var body: some View {
        Form {
            Section { TextField("Search for your town or city", text: $typed).focused($typing).autocorrectionDisabled().textInputAutocapitalization(.words).submitLabel(.search).onPanel() }
            Section {
                if let problem { Text(problem.message).font(.small).foregroundStyle(Color.muted).onPanel() }
                else if let found, found.isEmpty { Text("No places found. Try a nearby town or city.").font(.small).foregroundStyle(Color.muted).onPanel() }
                ForEach(found ?? [], id: \.self) { p in
                    Button { place = p.label; dismiss() } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(p.label).font(.name).foregroundStyle(Color.words)
                            if !p.detail.isEmpty { Text(p.detail).font(.small).foregroundStyle(Color.muted) }
                        }.frame(maxWidth: .infinity, alignment: .leading).contentShape(.rect)
                    }.buttonStyle(.plain).onPanel()
                }
            }
            if !place.isEmpty && typed.isEmpty { Section { Button("Remove \(place)") { place = ""; dismiss() }.foregroundStyle(Color.stop).onPanel() } }
        }
        .font(.text).foregroundStyle(Color.words).practiceList()
        .navigationTitle("Location").navigationBarTitleDisplayMode(.inline)
        .onAppear { typing = true }
        .task(id: typed) {
            let q = typed.trimmingCharacters(in: .whitespaces)
            guard q.count > 1 else { found = nil; problem = nil; return }
            do {
                try await Task.sleep(for: .milliseconds(250))
                var c = URLComponents(); c.queryItems = [.init(name: "q", value: q)]
                let new = try HTTP.decoder.decode(Places.self, from: try await app.request("GET", "places?\(c.percentEncodedQuery ?? "")")).places
                if !Task.isCancelled { found = new; problem = nil }
            } catch where error.wasCancelled {
            } catch { found = nil; problem = Problem(error) }
        }
    }
}

private struct TagsSheet: View {
    let profile: Profile
    @State private var tags: [String]
    @State private var typed = ""
    init(profile: Profile) { self.profile = profile; _tags = State(initialValue: profile.tags) }
    private var full: Bool { tags.count >= profile.mostTags }
    private func same(_ a: String, _ b: String) -> Bool { a.words.joined(separator: " ").caseInsensitiveCompare(b.words.joined(separator: " ")) == .orderedSame }
    private func has(_ t: String) -> Bool { tags.contains { same($0, t) } }
    private func tap(_ t: String) { if has(t) { tags.removeAll { same($0, t) } } else if !full { tags.append(t) } }

    var body: some View {
        PartSheet(title: "Tags", changed: tags != profile.tags) { ["tags": tags] } content: {
            Section {
                if !tags.isEmpty { chips(tags) }
                HStack {
                    TextField(full ? "That’s the most you can have" : "Add your own", text: $typed.most(40)).submitLabel(.done).onSubmit(add).disabled(full)
                    if !typed.words.isEmpty { Button("Add", action: add).font(.smallStrong) }
                }.onPanel()
            } header: { SectionTitle("On your profile") } footer: { Text("\(tags.count) of \(profile.mostTags)").font(.small).foregroundStyle(Color.muted) }
            ForEach(profile.tagGroups, id: \.name) { g in
                let left = g.tags.filter { !has($0) }
                if !left.isEmpty { Section { chips(left).disabled(full).opacity(full ? 0.5 : 1) } header: { SectionTitle(g.name) } }
            }
        }
    }
    private func chips(_ some: [String]) -> some View {
        Flow(space: 8) { ForEach(some, id: \.self) { t in Button { withAnimation(.snappy) { tap(t) } } label: { Tag(text: t, on: has(t)) }.buttonStyle(.plain).accessibilityAddTraits(has(t) ? .isSelected : []) } }
            .padding(.vertical, 6).frame(maxWidth: .infinity, alignment: .leading).alignmentGuide(.listRowSeparatorLeading) { _ in 0 }.onPanel()
    }
    private func add() {
        let t = typed.words.joined(separator: " ")
        if !t.isEmpty, !has(t) { withAnimation(.snappy) { tap(t) } }
        typed = ""
    }
}

private struct ServicesSheet: View {
    let profile: Profile
    @State private var on: Set<String>
    private let was: Set<String>
    init(profile: Profile) { self.profile = profile; was = Set(profile.services.filter(\.on).map(\.id)); _on = State(initialValue: was) }
    var body: some View {
        PartSheet(title: "Services", changed: on != was) { ["showing": profile.services.map(\.id).filter(on.contains)] } content: {
            Section {
                ForEach(profile.services) { s in
                    Toggle(isOn: .init(get: { on.contains(s.id) }, set: { if $0 { on.insert(s.id) } else { on.remove(s.id) } })) {
                        VStack(alignment: .leading, spacing: 2) { Text(s.name).font(.text).foregroundStyle(Color.words); Text(s.price).font(.small).foregroundStyle(Color.muted) }
                    }.tint(.go).onPanel()
                }
            } header: { SectionTitle("Show on your profile") } footer: { Text("Names and prices are changed in Billing on the web.").font(.small).foregroundStyle(Color.muted) }
        }
    }
}

private struct BookingSheet: View {
    let profile: Profile
    @State private var link: String
    init(profile: Profile) { self.profile = profile; _link = State(initialValue: profile.bookingUrl ?? "") }
    var body: some View {
        PartSheet(title: "Booking link", changed: link != profile.bookingUrl ?? "") { ["bookingUrl": link] } content: {
            Section { TextField("calendly.com/you", text: $link).modifier(Address()).onPanel() } footer: {
                Text(profile.form.on ? "Your main button becomes “Book a call” and opens this. Your enquiry form stays as a smaller link under it." : "Your main button becomes “Book a call” and opens this.").font(.small).foregroundStyle(Color.muted)
            }
        }
    }
}

private struct SocialsSheet: View {
    static let all: [(key: String, label: String, hint: String, keyboard: UIKeyboardType)] = [
        ("instagram", "Instagram", "@you", .twitter), ("youtube", "YouTube", "@yourchannel", .twitter), ("email", "Email", "you@example.com", .emailAddress),
        ("phone", "Phone", "+44 7700 900123", .phonePad), ("whatsapp", "WhatsApp", "+44 7700 900123", .phonePad),
    ]
    let profile: Profile
    @State private var now: [String: String]
    init(profile: Profile) { self.profile = profile; _now = State(initialValue: profile.socials) }
    var body: some View {
        PartSheet(title: "Socials", changed: now.filter { !$1.isEmpty } != profile.socials) { ["socials": now] } content: {
            Section {
                ForEach(Self.all, id: \.key) { s in
                    HStack(spacing: 16) {
                        Text(s.label)
                        TextField(s.hint, text: .init(get: { now[s.key] ?? "" }, set: { now[s.key] = $0 })).keyboardType(s.keyboard).textInputAutocapitalization(.never).autocorrectionDisabled().multilineTextAlignment(.trailing).accessibilityLabel(s.label)
                    }.onPanel()
                }
            } footer: { Text("Shown as icons under your bio. WhatsApp needs your country code.").font(.small).foregroundStyle(Color.muted) }
        }
    }
}

private struct LinksSheet: View {
    private struct Item: Identifiable, Equatable { let id = UUID(); var link: Profile.Link }
    let profile: Profile
    @State private var items: [Item]
    init(profile: Profile) { self.profile = profile; _items = State(initialValue: profile.links.map { Item(link: $0) }) }
    private var links: [Profile.Link] { items.map(\.link).filter { !$0.label.isEmpty || !$0.url.isEmpty } }
    var body: some View {
        PartSheet(title: "Links", changed: links != profile.links) { ["links": links.map { ["label": $0.label, "url": $0.url] }] } content: {
            ForEach($items) { $i in
                Section {
                    TextField("Title", text: $i.link.label.most(40)).onPanel()
                    TextField("Address", text: $i.link.url).modifier(Address()).onPanel()
                    Button("Remove") { withAnimation { items.removeAll { $0.id == i.id } } }.font(.small).foregroundStyle(Color.stop).onPanel()
                }
            }
            if items.count < 8 { Section { AddRow(label: "Add a link") { withAnimation { items.append(.init(link: .init(label: "", url: ""))) } } } }
        }
    }
}

/// For typing a web address.
private struct Address: ViewModifier { func body(content: Content) -> some View { content.keyboardType(.URL).textContentType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled() } }

extension Binding<String> {
    /// Stops at as many letters as there's room for.
    func most(_ n: Int) -> Binding<String> { .init(get: { wrappedValue }, set: { wrappedValue = String($0.prefix(n)) }) }
}
