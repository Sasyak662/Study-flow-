import FamilyControls
import SwiftUI

private let ink = Color(red: 0.04, green: 0.11, blue: 0.27), blue = Color(red: 0.08, green: 0.27, blue: 0.82), gold = Color(red: 1, green: 0.76, blue: 0.1), paper = Color(red: 0.93, green: 0.95, blue: 0.98)

struct FocusLockView: View {
    var close: () -> Void
    var demo = ""
    @Environment(\.scenePhase) private var phase
    @State private var allowed = AuthorizationCenter.shared.authorizationStatus == .approved
    @State private var pick = Lock.selection
    @State private var picking = false
    @State private var minutes = 45
    @State private var strict = false
    @State private var running = Lock.running
    @State private var note = ""
    @State private var sure = false

    private var count: Int { demo.isEmpty ? pick.applicationTokens.count + pick.categoryTokens.count + pick.webDomainTokens.count : 4 }
    private var ok: Bool { allowed || !demo.isEmpty }

    var body: some View {
        Group { if running || demo == "run" { lockScreen } else { setup } }
            .familyActivityPicker(isPresented: $picking, selection: $pick)
            .onChange(of: pick) { Lock.selection = $0 }
            .onChange(of: phase) { if $0 == .active { Lock.tidy(); running = Lock.running; allowed = AuthorizationCenter.shared.authorizationStatus == .approved } }
            .onAppear { Lock.tidy(); running = Lock.running }
    }

    private var bar: some View {
        HStack {
            Button(action: close) { Image(systemName: "chevron.left").font(.system(size: 18, weight: .bold)).frame(width: 46, height: 46) }.accessibilityLabel("Back")
            Spacer()
        }.padding(.horizontal, 12)
    }

    private var setup: some View {
        VStack(spacing: 0) {
            bar.foregroundStyle(ink)
            ScrollView {
                VStack(alignment: .leading, spacing: 28) {
                    Text("Focus Lock").font(.system(size: 42, weight: .heavy)).tracking(-1.4)
                    VStack(alignment: .leading, spacing: 12) {
                        Text("What distracts you?").font(.title3.bold())
                        Button { ask { picking = true } } label: {
                            HStack(spacing: 14) {
                                Image(systemName: count > 0 ? "checkmark.circle.fill" : "plus.circle.fill").font(.system(size: 30)).foregroundStyle(count > 0 ? Color(red: 0.04, green: 0.52, blue: 0.54) : blue)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(count > 0 ? "\(count) chosen" : "Choose apps").font(.headline)
                                    Text(count > 0 ? "Tap to change" : "YouTube, Instagram, games").font(.subheadline).foregroundStyle(ink.opacity(0.65))
                                }
                                Spacer()
                                Image(systemName: "chevron.right").font(.headline).foregroundStyle(ink.opacity(0.4))
                            }.padding(18).background(.white, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                        }.buttonStyle(.plain)
                    }
                    VStack(alignment: .leading, spacing: 12) {
                        Text("For how long?").font(.title3.bold())
                        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: 3), spacing: 10) {
                            ForEach([15, 25, 45, 60, 120, 180], id: \.self) { m in
                                Button { minutes = m } label: {
                                    Text(m < 60 ? "\(m) min" : m == 60 ? "1 hour" : "\(m / 60) hours").font(.headline).frame(maxWidth: .infinity, minHeight: 56)
                                        .foregroundStyle(minutes == m ? .white : ink).background(minutes == m ? blue : .white, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                                }.buttonStyle(.plain).accessibilityAddTraits(minutes == m ? .isSelected : [])
                            }
                        }
                    }
                    Toggle(isOn: $strict) {
                        VStack(alignment: .leading, spacing: 2) { Text("Strict lock").font(.headline); Text("You can’t cancel it, or delete any app, until the time is up.").font(.subheadline).foregroundStyle(ink.opacity(0.65)) }
                    }.tint(blue).padding(18).background(.white, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                    if !ok { Text("The first time, iPhone asks you to allow Screen Time. StudyStarX can’t see which apps you choose or what you do in them.").font(.subheadline).foregroundStyle(ink.opacity(0.7)) }
                }.foregroundStyle(ink).padding(.horizontal, 20).padding(.bottom, 24)
            }
            VStack(spacing: 10) {
                if !note.isEmpty { Text(note).font(.subheadline.weight(.semibold)).foregroundStyle(Color(red: 0.7, green: 0.12, blue: 0.1)).multilineTextAlignment(.center) }
                Button { go() } label: { Text("Start").font(.title3.bold()).frame(maxWidth: .infinity, minHeight: 60).foregroundStyle(ink).background(gold, in: RoundedRectangle(cornerRadius: 18, style: .continuous)) }.buttonStyle(.plain)
            }.padding(.horizontal, 20).padding(.vertical, 12)
        }.background(paper.ignoresSafeArea())
    }

    private var lockScreen: some View {
        TimelineView(.periodic(from: .now, by: 1)) { t in
            let end = demo == "run" ? t.date.addingTimeInterval(1874) : (Lock.end ?? t.date), begin = demo == "run" ? t.date.addingTimeInterval(-826) : (Lock.begin ?? t.date)
            let left = max(0, Int(end.timeIntervalSince(t.date).rounded(.up))), all = max(1, end.timeIntervalSince(begin))
            VStack(spacing: 0) {
                bar.foregroundStyle(.white)
                Spacer()
                ZStack {
                    Circle().stroke(.white.opacity(0.14), lineWidth: 18)
                    Circle().trim(from: 0, to: Double(left) / all).stroke(gold, style: StrokeStyle(lineWidth: 18, lineCap: .round)).rotationEffect(.degrees(-90))
                    VStack(spacing: 6) {
                        Text(clock(left)).font(.system(size: 58, weight: .heavy).monospacedDigit()).tracking(-1.5)
                        Text("Free at \(end.formatted(date: .omitted, time: .shortened))").font(.headline).foregroundStyle(.white.opacity(0.75))
                    }
                }.frame(width: 286, height: 286)
                Text("\(count) blocked").font(.title2.bold()).padding(.top, 40)
                Text("You can close StudyStarX. The lock stays on.").font(.body).foregroundStyle(.white.opacity(0.75)).multilineTextAlignment(.center).padding(.top, 6)
                Spacer()
                if demo == "run" || !Lock.strict {
                    Button("End the lock early") { sure = true }.font(.headline).frame(minHeight: 50).foregroundStyle(.white.opacity(0.85))
                } else { Text("Strict lock is on").font(.headline).frame(minHeight: 50).foregroundStyle(.white.opacity(0.75)) }
            }.foregroundStyle(.white).padding(.horizontal, 8).padding(.bottom, 14).frame(maxWidth: .infinity).background(ink.ignoresSafeArea())
                .onChange(of: left) { if $0 == 0 { Lock.tidy(); running = false } }
        }
        .confirmationDialog("End the lock now?", isPresented: $sure, titleVisibility: .visible) {
            Button("End it", role: .destructive) { Lock.cancel(); running = Lock.running }
            Button("Keep going", role: .cancel) {}
        }
    }

    private func clock(_ s: Int) -> String { s >= 3600 ? String(format: "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60) : String(format: "%02d:%02d", s / 60, s % 60) }

    /// Asks for Screen Time access the first time, then carries on with what the student wanted.
    private func ask(then next: @escaping () -> Void) {
        note = ""
        if allowed { return next() }
        Task { @MainActor in
            do { try await AuthorizationCenter.shared.requestAuthorization(for: .individual); allowed = true; next() }
            catch { note = "Screen Time access is off. Tap again and choose Continue, or turn it on in Settings, Screen Time, Apps With Screen Time Access." }
        }
    }
    private func go() {
        ask {
            guard count > 0 else { note = "Choose at least one app first."; picking = true; return }
            do { try Lock.start(minutes: minutes, strict: strict); running = true } catch { note = "The lock could not start, so nothing is blocked. Try again." }
        }
    }
}
