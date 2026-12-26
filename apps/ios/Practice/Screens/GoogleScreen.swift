import AuthenticationServices
import SwiftUI

// The coach's Google Calendar, kept in step with Practice's: the same connection as Settings → Connections on the web.

struct GoogleStanding: Decodable, Equatable {
    /// `ended`: Google stopped sharing it, so it needs connecting again.
    enum State: String, Decodable { case on, off, ended }
    var state: State
    var account: String?
    var owner: Bool
    var available: Bool
}

struct GoogleScreen: View {
    @Environment(AppModel.self) private var app
    @State private var leaving = false
    @State private var problem: Problem?

    var body: some View {
        Load(path: "google", shape: .header) { (g: GoogleStanding) in
            List {
                VStack(alignment: .leading, spacing: 16) {
                    HStack(spacing: 12) {
                        GoogleCalendarIcon(size: 48)
                        VStack(alignment: .leading, spacing: 2) {
                            if let account = g.account { Text(account).font(.name).foregroundStyle(Color.words).lineLimit(1).truncationMode(.middle) }
                            switch g.state {
                            case .on: Text("Connected").font(.small).foregroundStyle(Color.muted)
                            case .ended: Text("Stopped syncing").font(.small).foregroundStyle(Color.stop)
                            case .off: Text("Not connected").font(.name).foregroundStyle(Color.words)
                            }
                        }
                        Spacer(minLength: 0)
                    }
                    if g.state != .on {
                        if !g.owner { Text("Ask the practice owner to connect it.").font(.text).foregroundStyle(Color.muted) }
                        else if !g.available { Text("Connecting isn’t available just now.").font(.text).foregroundStyle(Color.muted) }
                        else { ConnectGoogle(again: g.state == .ended, problem: $problem).buttonStyle(PrimaryButton()) }
                    }
                }.card()

                Section {
                    point("arrow.left.arrow.right", "Events you add, move or cancel in either calendar change in both.")
                    point("video", "You can add a Google Meet link to an event.")
                    point("lock", "Your notes, and which client an event is with, stay in Practice.")
                }

                if g.owner, g.state != .off {
                    Section { Button("Disconnect") { leaving = true }.font(.text).foregroundStyle(Color.stop).onPanel() }
                }
            }
            .practiceList().listSectionSpacing(20).contentMargins(.top, 0, for: .scrollContent)
        }
        .navigationTitle("Google Calendar").navigationBarTitleDisplayMode(.inline)
        .alert("Disconnect Google Calendar?", isPresented: $leaving) {
            Button("Disconnect", role: .destructive) {
                Task { do { try await app.send("DELETE", "google", say: "Google Calendar disconnected") } catch { problem = Problem(error) } }
            }
            Button("Cancel", role: .cancel) {}
        } message: { Text("Google events leave Practice, except any you’ve given a client or notes. Nothing in Google changes.") }
        .problem($problem)
    }

    private func point(_ icon: String, _ text: String) -> some View {
        HStack(spacing: 14) {
            Image(systemName: icon).font(.system(size: 16, weight: .medium)).foregroundStyle(Color.muted).frame(width: 22).accessibilityHidden(true)
            Text(text).font(.text).foregroundStyle(Color.words)
        }.padding(.vertical, 2).onPanel()
    }
}

/// Under the week, until it's connected or they'd rather not. If Google stops sharing it, it's back until that's put right.
struct GoogleStrip: View {
    let google: GoogleStanding
    @AppStorage("googleNotNow") private var notNow = false
    @State private var problem: Problem?
    var body: some View {
        if google.owner, google.available, google.state == .ended || (google.state == .off && !notNow) {
            HStack(spacing: 12) {
                GoogleCalendarIcon(size: 36)
                VStack(alignment: .leading, spacing: 1) {
                    Text("Google Calendar").font(.name).foregroundStyle(Color.words)
                    Text(google.state == .ended ? "Stopped syncing" : "Keep both in step").font(.small).foregroundStyle(google.state == .ended ? Color.stop : .muted)
                }.lineLimit(1).minimumScaleFactor(0.8).accessibilityElement(children: .combine)
                Spacer(minLength: 4)
                ConnectGoogle(again: google.state == .ended, problem: $problem, short: true).buttonStyle(SecondaryButton(small: true))
                if google.state == .off {
                    Button { withAnimation { notNow = true } } label: { Image(systemName: "xmark").font(.system(size: 12, weight: .semibold)).foregroundStyle(Color.muted).frame(width: 30, height: 44).contentShape(.rect) }
                        .buttonStyle(.plain).accessibilityLabel("Not now")
                }
            }
            .padding(.leading, 16).padding(.trailing, google.state == .off ? 6 : 16).padding(.vertical, 10)
            .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
            .overlay(alignment: .bottom) { Color.line.frame(height: 1) }
            .problem($problem)
        }
    }
}

/// At the top of the calendar: how the connection stands, and the way to change it.
struct GoogleButton: View {
    let google: GoogleStanding
    @Environment(AppModel.self) private var app
    var body: some View {
        Button { app.push(.google) } label: {
            GoogleCalendarIcon(size: 24).saturation(google.state == .off ? 0 : 1).opacity(google.state == .off ? 0.6 : 1)
                .overlay(alignment: .bottomTrailing) {
                    if google.state != .off {
                        Image(systemName: google.state == .on ? "checkmark" : "exclamationmark").font(.system(size: 7, weight: .black)).foregroundStyle(.white)
                            .frame(width: 13, height: 13).background(google.state == .on ? Color.go : .stop, in: .circle).overlay { Circle().strokeBorder(Color.card, lineWidth: 1.5).padding(-1.5) }.offset(x: 4, y: 3)
                    }
                }
        }
        .accessibilityLabel("Google Calendar").accessibilityValue(google.state == .on ? "Connected" : google.state == .ended ? "Stopped syncing" : "Not connected")
    }
}

/// Google's own page, over the app, and straight back.
private struct ConnectGoogle: View {
    let again: Bool
    @Binding var problem: Problem?
    var short = false
    @Environment(AppModel.self) private var app
    @Environment(\.webAuthenticationSession) private var window
    @State private var busy = false
    var body: some View {
        Button { go() } label: {
            HStack(spacing: 9) {
                if !short { GoogleG() }
                Text(again ? "Connect again" : short ? "Connect" : "Connect Google")
            }.opacity(busy ? 0 : 1).overlay { if busy { ProgressView().tint(short ? .words : .onInk) } }
        }
        .disabled(busy).accessibilityLabel(again ? "Connect Google Calendar again" : "Connect Google Calendar")
    }
    private func go() {
        busy = true
        Task {
            do { try await app.connectGoogle(in: window) } catch where error is CancellationError {} catch { problem = Problem(error) }
            busy = false
        }
    }
}

extension AppModel {
    /// The server says where to go, and finishes it with what Google hands back.
    func connectGoogle(in window: WebAuthenticationSession) async throws {
        struct Way: Decodable { var url: URL }
        let mine = Trip.secret()
        let way = try HTTP.decoder.decode(Way.self, from: try await request("POST", "google", try HTTP.json(["state": mine])))
        let answer = try await Trip.go(to: way.url, in: window)
        if answer["error"] == "access_denied" { throw CancellationError() }
        guard answer["state"] == "app.\(mine)", let code = answer["code"] else { throw Problem(message: "Couldn’t connect Google. Please try again.") }
        defer { expire("google", [:]); changed() }
        // Their events come in before it answers, which takes a while for a busy calendar.
        _ = try await request("PUT", "google", try HTTP.json(["code": code]), timeout: 60)
        notice = "Google Calendar connected"
    }
}

struct GoogleCalendarIcon: View {
    var size: CGFloat = 40
    var body: some View {
        // It comes with a wide white edge, which small ones do without.
        Image("googlecalendar").resizable().scaleEffect(size < 30 ? 1.5 : 1.12).frame(width: size, height: size).background(.white).clipShape(.rect(cornerRadius: size * 0.26))
            .overlay { RoundedRectangle(cornerRadius: size * 0.26).strokeBorder(Color.line) }.accessibilityHidden(true)
    }
}

/// Google's "G" on white, so it reads on any button.
struct GoogleG: View {
    var body: some View { Image("google").resizable().frame(width: 14, height: 14).padding(4).background(.white, in: .circle).accessibilityHidden(true) }
}
