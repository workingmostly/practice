import LocalAuthentication
import SwiftUI

/// Face ID, or whatever this phone has, before anything of the practice's shows. The coach stays signed in behind it.
@Observable
final class Lock {
    static let shared = Lock()
    /// Long enough to send a message and come back.
    private static let usual = 1
    private enum Key { static let on = "lockOn", after = "lockAfter" }

    private(set) var isOn = UserDefaults.standard.bool(forKey: Key.on) { didSet { UserDefaults.standard.set(isOn, forKey: Key.on) } }
    /// How many minutes they can be away before it asks again.
    var after = UserDefaults.standard.object(forKey: Key.after) as? Int ?? Lock.usual { didSet { UserDefaults.standard.set(after, forKey: Key.after) } }
    private(set) var locked: Bool
    /// Not been past it since the app was opened, so there's nothing on screen to cover yet.
    private(set) var opening: Bool

    /// Hidden while the coach is switching apps, so nobody sees a client over their shoulder.
    private var covered = false
    private var asking = false
    /// Counts on while the phone's asleep, and can't be changed by changing the time.
    @ObservationIgnored private var leftAt: ContinuousClock.Instant?
    @ObservationIgnored private var window: UIWindow?

    private init() {
        let on = UserDefaults.standard.bool(forKey: Key.on)
        locked = on; opening = on
    }

    /// What this phone calls it.
    static var name: String {
        let c = LAContext()
        _ = c.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil)
        return switch c.biometryType { case .faceID: "Face ID"; case .touchID: "Touch ID"; default: "Passcode" }
    }
    static var icon: String { switch name { case "Face ID": "faceid"; case "Touch ID": "touchid"; default: "lock" } }

    private var matters: Bool { isOn && AppModel.shared.isSignedIn }

    func moved(to phase: ScenePhase) {
        guard matters else { covered = false; show(); return }
        switch phase {
        case .background:
            leftAt = leftAt ?? .now
            covered = true
            if after == 0 { locked = true }
            UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
        case .inactive:
            // iOS's own question does this too, and that isn't leaving.
            if !asking { covered = true }
        default:
            // Only on the way in. Turning the question down comes through here as well, and asking again would go on for ever.
            let arriving = leftAt != nil || opening
            if let leftAt, .now - leftAt >= .seconds(after * 60) { locked = true }
            leftAt = nil
            covered = false
            if locked && arriving { Task { await unlock() } }
        }
        show()
    }

    func unlock() async {
        guard locked, !asking else { return }
        if await ask("Open Practice") { locked = false; opening = false; covered = false; show() }
    }

    /// Turning it on or off takes the same proof as getting past it.
    func turn(_ on: Bool) async {
        guard on != isOn, !asking, await ask(on ? "Lock Practice when you’re away" : "Stop locking Practice") else { return }
        isOn = on
    }

    /// Signed out, or someone else signing in. There's nothing left to lock.
    func forget() { isOn = false; after = Self.usual; locked = false; opening = false; covered = false; show() }

    private func ask(_ why: String) async -> Bool {
        asking = true
        defer { asking = false }
        do { return try await LAContext().evaluatePolicy(.deviceOwnerAuthentication, localizedReason: why) } catch LAError.passcodeNotSet {
            // They've taken the passcode off the phone itself, so there's nothing to ask for.
            isOn = false
            return locked
        } catch { return false }
    }

    /// In a window of its own, so it covers sheets, workouts and pages from the web too.
    private func show() {
        let needed = matters && (locked || covered)
        if needed, window == nil, let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first {
            let w = UIWindow(windowScene: scene)
            w.windowLevel = .alert + 1
            let page = UIHostingController(rootView: LockScreen())
            page.view.accessibilityViewIsModal = true
            w.rootViewController = page
            window = w
            (UserDefaults.standard.string(forKey: Theme.key).flatMap(Theme.init) ?? .system).apply()
        }
        window?.isHidden = !needed
        if !needed { window = nil }
    }
}

struct LockScreen: View {
    private var lock: Lock { .shared }
    var body: some View {
        Color.paper.ignoresSafeArea()
            .overlay { Mark().fill(Color.ink).frame(width: 52, height: 40).accessibilityHidden(true) }
            .overlay(alignment: .bottom) {
                if lock.locked {
                    Button { Task { await lock.unlock() } } label: { Label(Lock.name == "Passcode" ? "Unlock" : "Unlock with \(Lock.name)", systemImage: Lock.icon) }
                        .buttonStyle(SecondaryButton()).fixedSize().padding(.bottom, 40)
                }
            }
    }
}
