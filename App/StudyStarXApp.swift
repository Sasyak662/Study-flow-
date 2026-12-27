import FamilyControls
import SwiftUI

@main
struct StudyStarXApp: App {
    @StateObject private var m = WebModel()
    @Environment(\.scenePhase) private var phase
    private let blue = Color(red: 0.07, green: 0.22, blue: 0.66)

    var body: some Scene {
        WindowGroup {
            ZStack {
                blue.ignoresSafeArea()
                WebHolder(web: m.web).ignoresSafeArea()
                if m.offline {
                    VStack(spacing: 16) {
                        Text("No internet").font(.title.bold())
                        Text("Check your connection, then try again. A lock that is running stays on.").multilineTextAlignment(.center)
                        Button("Try again") { m.reload() }.font(.headline).padding(.horizontal, 28).frame(minHeight: 52).background(.white, in: Capsule()).foregroundStyle(blue)
                    }.foregroundStyle(.white).padding(32).frame(maxWidth: .infinity, maxHeight: .infinity).background(blue.ignoresSafeArea())
                }
            }
            .onAppear {
                Lock.tidy()
                #if DEBUG
                SelfTest.run(m)
                #endif
            }
            .onChange(of: phase) { if $0 == .active, m.loaded { m.push() } }
            .sheet(isPresented: Binding(get: { !m.picking.isEmpty }, set: { if !$0 { m.picking = ""; m.push() } })) { PickSheet(kind: m.picking) { m.picking = ""; m.push() } }
        }
    }
}

/// Apple's own app list. StudyStarX only gets a secret token for each pick, never the app's name.
struct PickSheet: View {
    let kind: String
    let done: () -> Void
    @State private var pick: FamilyActivitySelection
    init(kind: String, done: @escaping () -> Void) { self.kind = kind; self.done = done; _pick = State(initialValue: Lock.selection(kind == "study" ? "study" : "apps")) }
    var body: some View {
        NavigationStack {
            FamilyActivityPicker(selection: $pick)
                .navigationTitle(kind == "study" ? "Apps that stay open" : "Apps to block").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done", action: done).bold() } }
        }
        .onChange(of: pick) { Lock.setSelection($0, kind == "study" ? "study" : "apps") }
    }
}

#if DEBUG
/// Only in test builds: walks through Focus Lock with an example student so the screens can be photographed.
enum SelfTest {
    static func run(_ m: WebModel) {
        guard UserDefaults.standard.bool(forKey: "shots") else { return }
        let clean = "document.querySelectorAll('.lg-ov,#lgOv,#pmTour,.sfm-ov,#pmPlus,#sfNudgeAsk,#sfOutBar').forEach(function(e){e.remove()});document.body.style.overflow='';"
        let fake = "function N(o){window.__sfIos=Object.assign(window.__sfIos||{},o);document.getElementById('sfFl2').contentWindow.flIOS()};var D=document.getElementById('sfFl2').contentWindow.document;"
        func at(_ t: Double, _ js: String) { DispatchQueue.main.asyncAfter(deadline: .now() + t) { m.web.evaluateJavaScript(js + ";1") { r, e in print("SELFTEST \(Int(t)) \(e.map { String(describing: $0).prefix(300) } ?? "ok")"); fflush(stdout) } } }
        at(14, "localStorage.setItem('studyflow-data',JSON.stringify({profile:{name:'Maya',onboarded:true,role:'student',grade:'Class 10',board:'Cambridge IGCSE',level:'Class 10',subjects:['Maths','Business Studies','Biology','ICT'],goal:45,starterBuilt:Date.now()}}));localStorage.setItem('sf-ob3','1');location.href='/?open=1'")
        at(34, clean + "go('focuslock')")
        at(36, clean)                                                   // setup screen, photographed at 38
        at(40, fake + "N({ok:true,count:4})")                           // focus, at 46
        at(48, fake + "D.querySelector('[data-sheet=time]').click()")   // session sheet, at 50
        at(52, fake + "D.querySelector('#sheet [data-close]').click();D.defaultView.localStorage.setItem('fl-run',JSON.stringify({mins:45,subj:'Maths',snd:'Off',start:Date.now()-826e3,end:Date.now()+1874e3,b0:0}));N({ok:true,until:Date.now()+1874e3,blocks:3})") // running, at 54
    }
}
#endif
