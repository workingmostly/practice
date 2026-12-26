import SwiftUI
import WebKit

/// The coach's page as visitors will see it, live or not. It's the real one, from the website, with nothing on it that sends.
struct ProfilePreview: View {
    let profile: Profile
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var page: URLRequest?
    @State private var problem: Problem?
    @State private var shown = false

    var body: some View {
        NavigationStack {
            ZStack {
                Color.paper.ignoresSafeArea()
                if let problem {
                    Empty(title: "Couldn’t open the preview", detail: problem.message, icon: "eye.slash") {
                        Button("Try again") { Task { await open() } }.buttonStyle(SecondaryButton()).fixedSize()
                    }
                } else {
                    // Behind the page, which takes a moment to draw once it's here, and covers this when it has.
                    ProgressView()
                    if let page { PageView(page: page, shown: $shown, problem: $problem).ignoresSafeArea(edges: .bottom).opacity(shown ? 1 : 0) }
                }
            }
            .navigationTitle("Preview").navigationSubtitle(profile.published ? "" : "Only you can see it").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Done") { dismiss() }.font(.strong) } }
        }
        .task { await open() }
    }

    private func open() async {
        problem = nil
        shown = false
        do { page = try await app.page("p/\(profile.url.lastPathComponent)/preview") } catch { if !error.wasCancelled { problem = Problem(error) } }
    }
}

private struct PageView: UIViewRepresentable {
    let page: URLRequest
    @Binding var shown: Bool
    @Binding var problem: Problem?
    @Environment(\.openURL) private var openURL

    func makeUIView(context: Context) -> WKWebView {
        let set = WKWebViewConfiguration()
        // Nothing of it is kept.
        set.websiteDataStore = .nonPersistent()
        let view = WKWebView(frame: .zero, configuration: set)
        view.isOpaque = false
        view.backgroundColor = .clear
        view.navigationDelegate = context.coordinator
        view.load(page)
        return view
    }
    func updateUIView(_: WKWebView, context: Context) { context.coordinator.page = self }
    func makeCoordinator() -> Coordinator { Coordinator(page: self) }

    final class Coordinator: NSObject, WKNavigationDelegate {
        var page: PageView
        init(page: PageView) { self.page = page }
        /// Links open where they would for a visitor, not in here.
        func webView(_: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
            guard action.navigationType == .linkActivated, let url = action.request.url else { return .allow }
            page.openURL(url)
            return .cancel
        }
        func webView(_: WKWebView, decidePolicyFor response: WKNavigationResponse) async -> WKNavigationResponsePolicy {
            guard let status = (response.response as? HTTPURLResponse)?.statusCode, status >= 400 else { return .allow }
            page.problem = .unknown
            return .cancel
        }
        func webView(_: WKWebView, didFinish _: WKNavigation!) { page.shown = true }
        func webView(_: WKWebView, didFail _: WKNavigation!, withError error: Error) { failed(error) }
        func webView(_: WKWebView, didFailProvisionalNavigation _: WKNavigation!, withError error: Error) { failed(error) }
        private func failed(_ error: Error) { if page.problem == nil, !error.wasCancelled { page.problem = Problem(error) } }
    }
}
