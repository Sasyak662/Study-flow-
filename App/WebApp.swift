import AuthenticationServices
import SafariServices
import SwiftUI
import WebKit

let site = "https://studystarx.app"

final class WebModel: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, ASWebAuthenticationPresentationContextProviding {
    @Published var focus = false
    @Published var offline = false
    @Published var loaded = false
    private var signIn: ASWebAuthenticationSession?

    // Only our own site gets these. Opening Focus Lock on the page opens the real one.
    private static let bridge = """
    if(location.origin==='\(site)'){window.SFiOS=true;window.SFDesktop={canGoogle:function(){return true},googleSignIn:function(){webkit.messageHandlers.sf.postMessage('google')},platform:'ios'};
    document.addEventListener('DOMContentLoaded',function(){var p=document.getElementById('page-focuslock');if(!p)return;p.style.visibility='hidden';var on=false;new MutationObserver(function(){var a=p.classList.contains('active');if(a&&!on)webkit.messageHandlers.sf.postMessage('focus');on=a}).observe(p,{attributes:true,attributeFilter:['class']})})}
    """
    lazy var web: WKWebView = {
        let c = WKWebViewConfiguration()
        c.allowsInlineMediaPlayback = true
        c.applicationNameForUserAgent = "StudyStarXiOS/1"
        c.userContentController.addUserScript(WKUserScript(source: Self.bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        c.userContentController.add(self, name: "sf")
        let w = WKWebView(frame: .zero, configuration: c)
        w.navigationDelegate = self; w.uiDelegate = self
        w.isOpaque = false; w.backgroundColor = UIColor(red: 0.07, green: 0.22, blue: 0.66, alpha: 1); w.scrollView.contentInsetAdjustmentBehavior = .never
        w.allowsBackForwardNavigationGestures = false
        w.load(URLRequest(url: URL(string: site + "/?open=1")!))
        return w
    }()
    func reload() { offline = false; web.load(URLRequest(url: URL(string: site + "/?open=1")!)) }
    func leaveFocus() { focus = false; web.evaluateJavaScript("window.go&&go('dashboard')") }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.host == "studystarx.app", let s = m.body as? String else { return }
        if s == "focus" { focus = true } else if s == "google" { google() }
    }
    private func google() {
        let s = ASWebAuthenticationSession(url: URL(string: site + "/appsignin.html?desktop=1")!, callbackURLScheme: "studystarx") { [weak self] url, _ in
            guard let url, let code = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "code" })?.value,
                  code.range(of: "^[A-Za-z0-9_-]{6,200}$", options: .regularExpression) != nil else { return }
            self?.web.evaluateJavaScript("window.sfAppAuth&&sfAppAuth('\(code)')")
        }
        s.presentationContextProvider = self; signIn = s; s.start()
    }
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor { web.window ?? ASPresentationAnchor() }

    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler done: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let u = a.request.url, a.targetFrame?.isMainFrame != false else { return done(.allow) }
        if u.host == "studystarx.app" { if u.path == "/welcome" { done(.cancel); reload() } else { done(.allow) }; return }
        if u.scheme == "about" || u.scheme == "blob" || u.scheme == "data" { return done(.allow) }
        done(.cancel); outside(u)
    }
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let u = a.request.url { if u.host == "studystarx.app" { w.load(a.request) } else { outside(u) } }; return nil
    }
    private func outside(_ u: URL) {
        if u.scheme == "https" || u.scheme == "http" { top?.present(SFSafariViewController(url: u), animated: true) } else if ["mailto", "tel"].contains(u.scheme ?? "") { UIApplication.shared.open(u) }
    }
    private var top: UIViewController? { var v = web.window?.rootViewController; while let p = v?.presentedViewController { v = p }; return v }
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) { loaded = true; offline = false }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { if (e as NSError).code != NSURLErrorCancelled { offline = true } }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { reload() }

    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping () -> Void) { panel(m, [("OK", { done() })], fallback: done) }
    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping (Bool) -> Void) { panel(m, [("Cancel", { done(false) }), ("OK", { done(true) })], fallback: { done(false) }) }
    private func panel(_ m: String, _ b: [(String, () -> Void)], fallback: () -> Void) {
        guard let t = top else { return fallback() }
        let a = UIAlertController(title: nil, message: m, preferredStyle: .alert); b.forEach { x in a.addAction(UIAlertAction(title: x.0, style: .default) { _ in x.1() }) }; t.present(a, animated: true)
    }
    @available(iOS 15.0, *)
    func webView(_ w: WKWebView, requestMediaCapturePermissionFor o: WKSecurityOrigin, initiatedByFrame f: WKFrameInfo, type: WKMediaCaptureType, decisionHandler d: @escaping (WKPermissionDecision) -> Void) { d(o.host == "studystarx.app" ? .prompt : .deny) }
}

struct WebHolder: UIViewRepresentable {
    let web: WKWebView
    func makeUIView(context: Context) -> WKWebView { web }
    func updateUIView(_ v: WKWebView, context: Context) {}
}
