import AuthenticationServices
import SwiftUI

/// The same account as on the web, however it was made: with Google, or a code Practice emails to type in here.
struct SignIn: View {
    @Environment(AppModel.self) private var app
    @State private var email = ""
    @State private var code = ""
    @State private var sent = false
    @State private var busy = false
    @State private var withGoogle = false
    @Environment(\.webAuthenticationSession) private var window
    @State private var problem: String?
    private enum Field { case email, code }
    @FocusState private var typing: Field?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Mark().fill(Color.ink).frame(width: 44, height: 34).padding(.bottom, 28)
                Text(sent ? (reviewing ? "Enter your password" : "Check your email") : "Sign in to Practice").font(.display).kerning(-0.5)
                Text(sent ? (reviewing ? "For \(address)." : "Enter the code we sent to \(address).") : "With the account you use on the web.")
                    .font(.text).foregroundStyle(Color.muted).padding(.top, 6)

                if !sent {
                    Button { google() } label: { HStack(spacing: 9) { GoogleG(); Text("Continue with Google") }.opacity(withGoogle ? 0 : 1).overlay { if withGoogle { ProgressView() } } }
                        .buttonStyle(SecondaryButton()).disabled(busy || withGoogle).padding(.top, 28)
                    HStack(spacing: 12) { Color.line.frame(height: 1); Text("or").font(.small).foregroundStyle(Color.muted); Color.line.frame(height: 1) }.padding(.top, 20).accessibilityHidden(true)
                }
                field.padding(.top, sent ? 28 : 20)
                if let problem { Text(problem).font(.small).foregroundStyle(Color.stop).padding(.top, 10) }

                Button("Continue") { go() }.buttonStyle(PrimaryButton(busy: busy)).disabled(busy || withGoogle || !ready).padding(.top, 14)
                if sent {
                    Button("Use a different email") { sent = false; code = ""; problem = nil }
                        .font(.small).foregroundStyle(Color.muted).frame(maxWidth: .infinity, minHeight: 44).padding(.top, 6)
                } else {
                    Text("New to Practice? [Sign up on the web](\(Server.url.absoluteString)/signup)").foregroundStyle(Color.muted)
                        .font(.small).frame(maxWidth: .infinity).padding(.top, 20)
                }
            }
            .foregroundStyle(Color.words)
            .padding(.horizontal, 24).padding(.top, Device.isPad ? 150 : 72).frame(maxWidth: 460).frame(maxWidth: .infinity)
        }
        .scrollBounceBehavior(.basedOnSize)
        .onChange(of: app.linkProblem) { _, new in if let new { problem = new; app.linkProblem = nil } }
        .background(Color.card)
    }

    @ViewBuilder private var field: some View {
        Group {
            if sent && reviewing {
                SecureField("Password", text: $code).textContentType(.password).focused($typing, equals: .code).onAppear { typing = .code }
                    .submitLabel(.continue).onSubmit { if ready { go() } }
            } else if sent {
                TextField("123456", text: $code).keyboardType(.numberPad).textContentType(.oneTimeCode)
                    .focused($typing, equals: .code).onAppear { typing = .code }
                    .onChange(of: code) { old, new in
                        code = String(new.filter(\.isNumber).prefix(10))
                        // Filled in from the email or pasted, so it's all there. Typed codes wait for Continue.
                        if code.count >= 6 && code.count > old.count + 1 && !busy { go() }
                    }
            } else {
                TextField("you@example.com", text: $email).keyboardType(.emailAddress).textContentType(.emailAddress)
                    .textInputAutocapitalization(.never).autocorrectionDisabled()
                    .focused($typing, equals: .email)
                    .submitLabel(.continue).onSubmit { if ready { go() } }
            }
        }
        .font(.text)
        .padding(.horizontal, 16).frame(height: 52)
        .background(Color.panel, in: .capsule)
        .overlay { Capsule().strokeBorder(Color.line) }
        .accessibilityLabel(sent ? (reviewing ? "Password" : "Sign-in code") : "Email")
    }

    private var address: String { email.trimmingCharacters(in: .whitespaces) }
    private var reviewing: Bool { address.lowercased() == Account.reviewer }
    private var ready: Bool { sent ? code.count >= 6 : address.contains(/.+@.+\..+/) }

    private func google() {
        withGoogle = true
        problem = nil
        typing = nil
        Task {
            do { try await app.signIn(google: window) } catch where error is CancellationError {} catch { problem = Problem(error).message }
            withGoogle = false
        }
    }

    private func go() {
        busy = true
        problem = nil
        Task {
            do {
                if sent { try await app.signIn(email: address, code: code) } else {
                    if !reviewing { try await app.sendCode(to: address) }
                    sent = true
                }
            } catch { problem = Problem(error).message }
            busy = false
        }
    }
}
