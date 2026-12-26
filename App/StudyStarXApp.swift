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
            WebHolder(web: m.web).ignoresSafeArea()
            if m.offline {
                VStack(spacing: 16) {
                    Text("No internet").font(.title.bold())
                    Text("Check your connection, then try again. A lock that is running stays on.").multilineTextAlignment(.center)
                    Button("Try again") { m.reload() }.font(.headline).padding(.horizontal, 28).frame(minHeight: 52).background(.white, in: Capsule()).foregroundStyle(.blue)
                }.foregroundStyle(.white).padding(32).frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(red: 0.07, green: 0.22, blue: 0.66).ignoresSafeArea())
            }
        }
        .onAppear { Lock.tidy() }
        .fullScreenCover(isPresented: $m.focus) { FocusLockView(close: { m.leaveFocus() }) }
    }
}
