import SwiftUI

@main
struct StudyStarXApp: App {
    @StateObject private var m = WebModel()
    private var demo: String { UserDefaults.standard.string(forKey: "demo") ?? "" }
    var body: some Scene {
        WindowGroup {
            #if DEBUG
            if !demo.isEmpty { FocusLockView(close: {}, demo: demo) } else { main }
            #else
            main
            #endif
        }
    }
    private var main: some View {
        ZStack {
            Color(red: 0.07, green: 0.22, blue: 0.66).ignoresSafeArea()
            WebHolder(web: m.web).ignoresSafeArea(.container, edges: .bottom)
            if m.offline {
                VStack(spacing: 16) {
                    Text("No internet").font(.title.bold())
                    Text("Check your connection, then try again. A lock that is running stays on.").multilineTextAlignment(.center)
                    Button("Try again") { m.reload() }.font(.headline).padding(.horizontal, 28).frame(minHeight: 52).background(.white, in: Capsule()).foregroundStyle(.blue)
                }.foregroundStyle(.white).padding(32).frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(red: 0.07, green: 0.22, blue: 0.66).ignoresSafeArea())
            }
        }
        .onAppear {
            Lock.tidy()
            #if DEBUG
            SelfTest.run(m)
            #endif
        }
        .fullScreenCover(isPresented: $m.focus) { FocusLockView(close: { m.leaveFocus() }) }
    }
}

#if DEBUG
import DeviceActivity
/// Only in test builds: checks that a lock starts, refuses to cancel when strict, and always ends.
enum SelfTest {
    static func run(_ m: WebModel) {
        guard UserDefaults.standard.bool(forKey: "selftest") else { return }
        func say(_ s: String) { print("SELFTEST " + s); fflush(stdout) }
        func booked() -> Bool { DeviceActivityCenter().activities.contains(Lock.activity) }
        do {
            try Lock.start(minutes: 25, strict: false)
            say("start running=\(Lock.running) booked=\(booked()) minutes=\(Int((Lock.end!.timeIntervalSinceNow / 60).rounded()))")
            Lock.cancel(); say("cancel running=\(Lock.running) booked=\(booked())")
            try Lock.start(minutes: 15, strict: true); Lock.cancel(); say("strict-cancel-refused running=\(Lock.running) noDelete=\(Lock.store.application.denyAppRemoval == true)")
            Lock.saved.set(Date().addingTimeInterval(-1).timeIntervalSince1970, forKey: "end"); Lock.tidy(); say("time-up running=\(Lock.running) booked=\(booked()) noDelete=\(Lock.store.application.denyAppRemoval == true)")
        } catch { say("ERROR \(error)"); Lock.finish() }
        DispatchQueue.main.asyncAfter(deadline: .now() + 22) { m.web.evaluateJavaScript("window.go?(go('focuslock'),'went'):'no go'") { r, e in say("page \(String(describing: r)) \(String(describing: e))") } }
        DispatchQueue.main.asyncAfter(deadline: .now() + 26) { say("native screen open=\(m.focus)") }
    }
}
#endif
