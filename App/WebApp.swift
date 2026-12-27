import AuthenticationServices
import FamilyControls
import SafariServices
import SwiftUI
import WebKit

let site = "https://studystarx.app"

final class WebModel: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, ASWebAuthenticationPresentationContextProviding {
    @Published var offline = false
    @Published var loaded = false
    private var signIn: ASWebAuthenticationSession?

    @Published var picking = ""

    // Only our own site gets these. Focus Lock is the site's own Focus Lock page (focus.html); this tells it an iPhone is doing the blocking.
    private static let bridge = """
    if(location.origin==='\(site)'){window.SFiOS=true;window.__sfIos={};window.SFDesktop={canGoogle:function(){return true},googleSignIn:function(){webkit.messageHandlers.sf.postMessage('{"a":"google"}')},platform:'ios'};
    document.documentElement.classList.add('sf-edge');webkit.messageHandlers.sf.postMessage('{"a":"hello"}')}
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

    /// Tells the page how things stand, and how much room the clock and the home bar need.
    func push(_ err: String = "") {
        Lock.tidy()
        let pick = Lock.selection("apps"), study = Lock.selection("study"), i = web.window?.safeAreaInsets ?? .zero
        let o: [String: Any] = ["ok": AuthorizationCenter.shared.authorizationStatus == .approved, "count": pick.applicationTokens.count + pick.categoryTokens.count + pick.webDomainTokens.count, "cats": pick.categoryTokens.count,
            "study": study.applicationTokens.count, "until": Lock.running ? (Lock.end?.timeIntervalSince1970 ?? 0) * 1000 : 0, "strict": Lock.strict, "pause": (Lock.pause?.timeIntervalSince1970 ?? 0) * 1000, "blocks": Lock.blocks, "err": err]
        guard let d = try? JSONSerialization.data(withJSONObject: o), let j = String(data: d, encoding: .utf8) else { return }
        web.evaluateJavaScript("(function(){var r=document.documentElement;r.style.setProperty('--sat','\(Int(i.top))px');r.style.setProperty('--sab','\(Int(i.bottom))px');r.classList.add('sf-edge');window.__sfIos=\(j);var f=document.getElementById('sfFl2'),w=f&&f.contentWindow;if(w&&w.document){w.document.documentElement.style.setProperty('--sat','\(Int(i.top))px');w.document.documentElement.style.setProperty('--sab','\(Int(i.bottom))px');w.flIOS&&w.flIOS()}})()")
    }
    private func ask(then next: @escaping () -> Void) {
        if AuthorizationCenter.shared.authorizationStatus == .approved { return next() }
        Task { @MainActor in
            do { try await AuthorizationCenter.shared.requestAuthorization(for: .individual); next() }
            catch { push("Screen Time is still off. Tap Allow Screen Time, then Continue.") }
        }
    }
    private func handle(_ o: [String: Any]) {
        let mins = o["m"] as? Int ?? 0
        switch o["a"] as? String ?? "" {
        case "hello": push()
        case "google": google()
        case "perm": ask { self.push() }
        case "pick": ask { self.picking = o["k"] as? String == "study" ? "study" : "apps" }
        case "start": ask { do { try Lock.start(minutes: mins, strict: o["strict"] as? Bool ?? false, everything: o["all"] as? Bool ?? false); self.push() } catch { self.push("The lock could not start, so nothing is blocked. Try again.") } }
        case "stop": Lock.cancel(); push()
        case "pause": do { try Lock.takeBreak(minutes: mins); push() } catch { push("The break could not start. Blocking is still on.") }
        case "resume": do { try Lock.endBreak(); push() } catch { push("Blocking comes back when the break ends.") }
        default: break
        }
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.host == "studystarx.app", let s = m.body as? String else { return }
        if let d = s.data(using: .utf8), let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] { handle(o) }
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
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) { loaded = true; offline = false; push() }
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
