import SwiftUI

struct InboxScreen: View {
    @Environment(AppModel.self) private var app
    @Environment(\.onDesk) private var desk
    @State private var filter = "all"
    @State private var problem: Problem?
    @State private var form = false
    private let filters = [("all", "All"), ("unread", "Unread"), ("archived", "Archived")]

    var body: some View {
        Load(path: "inbox?filter=\(filter)") { (inbox: Inbox) in
            if inbox.items.isEmpty {
                Empty(title: filter == "all" ? "No messages yet" : "Nothing here", detail: filter == "all" ? "Enquiries from your profile’s form land here." : nil, icon: "tray") {
                    if filter == "all" { Button("Edit enquiry form") { form = true }.buttonStyle(SecondaryButton()).fixedSize() }
                }
            } else {
                List(inbox.items) { item in
                    NavigationLink(value: Route.message(item.id)) { row(item) }.onRow(.message(item.id))
                        .modifier(ClearAway(id: item.id, archived: item.archived))
                        .swipeActions(edge: .leading) {
                            Button(item.unread ? "Read" : "Unread", systemImage: item.unread ? "envelope.open" : "envelope.badge") { change(item.id, ["read": item.unread]) }.tint(.accent)
                        }
                }
                .practiceList().contentMargins(.top, desk ? 4 : nil, for: .scrollContent)
            }
        }
        .navigationTitle("Inbox").toolbarTitleDisplayMode(.inlineLarge)
        .toolbar {
            // In words: no icon says enquiry form.
            ToolbarItem(placement: .topBarTrailing) { Button("Enquiry form") { form = true }.font(.text) }
            ToolbarSpacer(.fixed, placement: .topBarTrailing)
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Picker("Show", selection: $filter) { ForEach(filters, id: \.0) { Text($0.1).tag($0.0) } }
                } label: { Label("Show", systemImage: "line.3.horizontal.decrease") }
            }
        }
        .sheet(isPresented: $form) { EnquiryFormSheet() }
        .problem($problem)
    }

    private func row(_ i: Inbox.Item) -> some View {
        HStack(alignment: .top, spacing: 12) {
            Avatar(name: i.name)
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 8) {
                    Text(i.name).font(i.unread ? .strong : .name).foregroundStyle(Color.words).lineLimit(1)
                    Spacer(minLength: 4)
                    Text(i.when).font(.tiny).foregroundStyle(Color.muted).layoutPriority(1)
                }
                HStack(alignment: .top, spacing: 8) {
                    Text(i.preview ?? i.subject ?? "").font(.small).foregroundStyle(Color.muted).lineLimit(2)
                    Spacer(minLength: 0)
                    if i.unread { Circle().fill(Color.accent).frame(width: 8, height: 8).padding(.top, 5).accessibilityLabel("Unread") }
                }
            }
        }
        .padding(.vertical, 4)
    }

    private func change(_ id: String, _ body: [String: Any?]) {
        Task { do { try await app.send("PATCH", "inbox/\(id)", body) } catch { problem = Problem(error) } }
    }
}

/// Swiped, a message can be archived or deleted, wherever it's listed.
struct ClearAway: ViewModifier {
    let id: String
    var archived = false
    @Environment(AppModel.self) private var app
    @State private var asking = false
    @State private var problem: Problem?
    static func warning(_ archived: Bool) -> String { archived ? "You can’t get it back." : "You can’t get it back. To keep it, archive it instead." }
    func body(content: Content) -> some View {
        content
            .swipeActions(edge: .trailing) {
                Button(archived ? "Move to inbox" : "Archive", systemImage: archived ? "tray.and.arrow.up" : "archivebox") {
                    send("PATCH", ["archived": !archived], archived ? "Moved to inbox" : "Archived")
                }.tint(.gray)
                Button("Delete", systemImage: "trash") { asking = true }.tint(.stop)
            }
            .alert("Delete this message?", isPresented: $asking) {
                Button("Delete", role: .destructive) { send("DELETE", [:], "Deleted") }
                Button("Cancel", role: .cancel) {}
            } message: { Text(ClearAway.warning(archived)) }
            .problem($problem)
    }
    private func send(_ method: String, _ body: [String: Any?], _ say: String) {
        Task { do { try await app.send(method, "inbox/\(id)", body, say: say) } catch { problem = Problem(error) } }
    }
}

struct MessageScreen: View {
    let id: String
    @Environment(AppModel.self) private var app
    @Environment(\.openURL) private var openURL
    @State private var problem: Problem?
    @State private var asking: Ask?
    @State private var busy = false
    private enum Ask { case convert(String), delete(archived: Bool) }

    var body: some View {
        Load(path: "inbox/\(id)", shape: .header) { (m: Message) in
            List {
                VStack(spacing: 10) {
                    Avatar(name: m.name, size: 64)
                    VStack(spacing: 3) {
                        Text(m.name).font(.heading).foregroundStyle(Color.words)
                        Text(m.when).font(.small).foregroundStyle(Color.muted)
                    }
                    if !m.reach.isEmpty { ReachBar(ways: m.reach).padding(.top, 8) }
                }
                .frame(maxWidth: .infinity).plain(top: 12, bottom: 4)

                Section {
                    if m.answers.isEmpty {
                        Text(m.body ?? "").font(.text).foregroundStyle(Color.words).textSelection(.enabled).onPanel()
                    }
                    ForEach(m.answers, id: \.self) { a in
                        VStack(alignment: .leading, spacing: 3) {
                            Text(a.label.prefix(1).uppercased() + a.label.dropFirst()).font(.small).foregroundStyle(Color.muted)
                            Text(a.value).font(.text).foregroundStyle(Color.words).textSelection(.enabled)
                        }.padding(.vertical, 2).onPanel()
                    }
                }

                if let client = m.client {
                    Section { NavigationLink(value: Route.client(client.id)) { Row(title: client.name, detail: "Client") { Avatar(name: client.name) } }.onPanel() }
                } else if m.kind == "enquiry" {
                    Section {
                        Button("Convert to client") { if let note = m.seat.note { asking = .convert(note) } else { convert(known: m.known ?? false) } }
                            .buttonStyle(PrimaryButton(busy: busy)).disabled(busy).listRowBackground(Color.clear).listRowInsets(.init())
                    }
                }
            }
            .practiceList().listSectionSpacing(20).contentMargins(.top, 0, for: .scrollContent)
            .task(id: m.unread) {
                if m.unread { _ = try? await app.send("PATCH", "inbox/\(id)", ["read": true]) }
            }
            .toolbar {
                ToolbarItemGroup(placement: .topBarTrailing) {
                    Button(m.archived ? "Move to inbox" : "Archive", systemImage: m.archived ? "tray.and.arrow.up" : "archivebox") {
                        leave("PATCH", ["archived": !m.archived], m.archived ? "Moved to inbox" : "Archived")
                    }
                    Button("Delete", systemImage: "trash") { asking = .delete(archived: m.archived) }
                }
            }
        }
        .navigationTitle("Message").navigationBarTitleDisplayMode(.inline)
        .alert(isDelete ? "Delete this message?" : "Convert to client?", isPresented: .init(get: { asking != nil }, set: { if !$0 { asking = nil } }), presenting: asking) { ask in
            switch ask {
            case .convert: Button("Convert to client") { convert() }
            case .delete: Button("Delete", role: .destructive) { leave("DELETE", [:], "Deleted") }
            }
            Button("Cancel", role: .cancel) {}
        } message: { ask in switch ask { case .convert(let note): Text(note); case .delete(let archived): Text(ClearAway.warning(archived)) } }
        .problem($problem)
    }

    private var isDelete: Bool { if case .delete = asking { true } else { false } }

    private func convert(known: Bool = false) {
        busy = true
        Task {
            struct Made: Decodable { var id: String }
            do { app.push(.client(try HTTP.decoder.decode(Made.self, from: try await app.send("POST", "inbox/\(id)/client", say: known ? "Linked to their client page" : "Client added")).id)) } catch { problem = Problem(error) }
            busy = false
        }
    }
    private func leave(_ method: String, _ body: [String: Any?], _ say: String) {
        Task { do { try await app.send(method, "inbox/\(id)", body, say: say, quietly: true); app.leave(.message(id)); app.changed() } catch { problem = Problem(error) } }
    }
}
