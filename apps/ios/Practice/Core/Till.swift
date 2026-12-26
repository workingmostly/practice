import StripePayments
import StripePaymentsUI
import SwiftUI

/// Paying Practice by card. The number is typed into Stripe's own field and goes from there to Stripe: the app can't read
/// it, and neither it nor our server is ever sent it.
enum Till {
    /// What the server gives the app to finish one payment, or save one card. It's no use for anything else.
    struct Secret: Decodable { var key: String; var secret: String }

    static func open(_ key: String) {
        STPAPIClient.shared.publishableKey = key
        STPPaymentHandler.shared().threeDSCustomizationSettings.uiCustomization = look
    }

    /// The bank's own questions, in Practice's colours and type.
    private static let look: STPThreeDSUICustomization = {
        let l = STPThreeDSUICustomization.defaultSettings()
        let words = UIColor(Color.words), muted = UIColor(Color.muted), text = Geist.ui("Regular", 16, .body), strong = Geist.ui("SemiBold", 16, .body)
        l.backgroundColor = UIColor(Color.card)
        l.navigationBarCustomization.headerText = "Your bank"
        l.navigationBarCustomization.barTintColor = UIColor(Color.card)
        l.navigationBarCustomization.textColor = words
        l.navigationBarCustomization.font = Geist.ui("SemiBold", 17, .headline)
        l.labelCustomization.headingFont = Geist.ui("SemiBold", 20, .title3); l.labelCustomization.headingTextColor = words
        l.labelCustomization.font = text; l.labelCustomization.textColor = words
        l.textFieldCustomization.font = text; l.textFieldCustomization.textColor = words; l.textFieldCustomization.placeholderTextColor = UIColor(Color.faint); l.textFieldCustomization.borderWidth = 0
        l.footerCustomization.backgroundColor = UIColor(Color.panel); l.footerCustomization.chevronColor = muted
        l.footerCustomization.headingFont = text; l.footerCustomization.headingTextColor = words; l.footerCustomization.font = Geist.ui("Regular", 14, .subheadline); l.footerCustomization.textColor = muted
        l.selectionCustomization.primarySelectedColor = UIColor(Color.ink); l.selectionCustomization.secondarySelectedColor = UIColor(Color.onInk)
        for kind in [STPThreeDSCustomizationButtonType.submit, .continue, .next] {
            let b = l.buttonCustomization(for: kind)
            b.backgroundColor = UIColor(Color.ink); b.textColor = UIColor(Color.onInk); b.font = strong; b.cornerRadius = 22
        }
        let resend = l.buttonCustomization(for: .resend)
        resend.backgroundColor = .clear; resend.textColor = words; resend.font = strong
        return l
    }()

    /// Their bank may ask them to prove it's them, which shows over the app.
    static func pay(_ made: Secret, with card: STPPaymentMethodParams) async throws {
        open(made.key)
        let order = STPPaymentIntentConfirmParams(clientSecret: made.secret)
        order.paymentMethodParams = card
        order.returnURL = back
        _ = try await withCheckedThrowingContinuation { done in
            STPPaymentHandler.shared().confirmPaymentIntent(params: order, authenticationContext: bank) { status, paid, error in done.resume(with: outcome(status, paid?.stripeId, error)) }
        }
    }

    /// Saves a card without charging it, and says what Stripe calls that.
    static func save(_ made: Secret, _ card: STPPaymentMethodParams) async throws -> String {
        open(made.key)
        let order = STPSetupIntentConfirmParams(clientSecret: made.secret)
        order.paymentMethodParams = card
        order.returnURL = back
        return try await withCheckedThrowingContinuation { done in
            STPPaymentHandler.shared().confirmSetupIntent(params: order, authenticationContext: bank) { status, saved, error in done.resume(with: outcome(status, saved?.stripeID, error)) }
        }
    }

    private static let back = "co.ourpractice.app://bank"
    /// A bank's page or app, sending them back. False for any other link.
    static func returned(_ link: URL) -> Bool { StripeAPI.handleURLCallback(with: link) }

    private static func outcome(_ status: STPPaymentHandlerActionStatus, _ id: String?, _ error: NSError?) -> Result<String, Error> {
        switch status {
        case .succeeded: return id.map { .success($0) } ?? .failure(Problem.unknown)
        case .canceled: return .failure(CancellationError())
        default:
            guard let error else { return .failure(Problem.unknown) }
            if error.domain == NSURLErrorDomain { return .failure(Problem(URLError(.init(rawValue: error.code)))) }
            // Stripe's words for these are meant for the person paying: "Your card was declined."
            return .failure(Problem(message: error.localizedDescription))
        }
    }

    private static let bank = Bank()
    /// Where the bank's question goes: over whatever's in front.
    private final class Bank: NSObject, STPAuthenticationContext {
        func authenticationPresentingViewController() -> UIViewController {
            let windows = UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.windows.first { $0.windowLevel == .normal } }
            var top = windows.first?.rootViewController ?? UIViewController()
            while let next = top.presentedViewController, !next.isBeingDismissed { top = next }
            return top
        }
    }
}

/// Number, expiry and security code on one line. `card` is only there once they're all right. Stripe's field has 13 points
/// of its own space at each end, which the pages take back off.
struct CardField: UIViewRepresentable {
    @Binding var card: STPPaymentMethodParams?
    /// Straight to the keyboard, when it's all there is to do.
    var typing = false

    func makeUIView(context: Context) -> STPPaymentCardTextField {
        let f = STPPaymentCardTextField()
        f.font = Geist.ui("Regular", 16, .body)
        f.textColor = UIColor(Color.words); f.placeholderColor = UIColor(Color.faint); f.textErrorColor = UIColor(Color.stop); f.cursorColor = UIColor(Color.words)
        f.backgroundColor = .clear
        f.borderWidth = 0
        f.postalCodeEntryEnabled = false
        f.numberPlaceholder = "Card number"
        f.setContentHuggingPriority(.defaultLow, for: .horizontal)
        f.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        f.delegate = context.coordinator
        if typing { DispatchQueue.main.async { f.becomeFirstResponder() } }
        return f
    }
    func updateUIView(_ f: STPPaymentCardTextField, context: Context) { context.coordinator.field = self }
    func sizeThatFits(_ size: ProposedViewSize, uiView: STPPaymentCardTextField, context: Context) -> CGSize? {
        CGSize(width: size.width ?? 300, height: max(44, uiView.intrinsicContentSize.height))
    }
    func makeCoordinator() -> Watcher { Watcher(self) }

    final class Watcher: NSObject, STPPaymentCardTextFieldDelegate {
        var field: CardField
        init(_ field: CardField) { self.field = field }
        func paymentCardTextFieldDidChange(_ f: STPPaymentCardTextField) { field.card = f.isValid ? f.paymentMethodParams : nil }
    }
}
