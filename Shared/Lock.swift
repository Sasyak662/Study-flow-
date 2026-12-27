import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings

/// The one place that starts, pauses and ends a lock. The app and its helpers share it, so a lock ends on time even when the app is closed.
enum Lock {
    static let group = "group.app.studystarx.ios"
    static let activity = DeviceActivityName("focus")
    static var store: ManagedSettingsStore { ManagedSettingsStore(named: ManagedSettingsStore.Name("focus")) }
    static var saved: UserDefaults { UserDefaults(suiteName: group) ?? .standard }

    private static func date(_ k: String) -> Date? { let t = saved.double(forKey: k); return t > 0 ? Date(timeIntervalSince1970: t) : nil }
    static var end: Date? { date("end") }
    static var pause: Date? { date("pause") }
    static var strict: Bool { saved.bool(forKey: "strict") }
    static var everything: Bool { saved.bool(forKey: "all") }
    static var blocks: Int { get { saved.integer(forKey: "blocks") } set { saved.set(newValue, forKey: "blocks") } }
    static var running: Bool { (end ?? .distantPast) > Date() }
    /// iOS can wake the helper a moment early, so the last 3 seconds of a break count as over.
    static var paused: Bool { (pause ?? .distantPast).timeIntervalSinceNow > 3 }

    /// "apps" = what gets blocked. "study" = what stays open in Study apps only.
    static func selection(_ k: String) -> FamilyActivitySelection { saved.data(forKey: k).flatMap { try? JSONDecoder().decode(FamilyActivitySelection.self, from: $0) } ?? FamilyActivitySelection() }
    static func setSelection(_ v: FamilyActivitySelection, _ k: String) { saved.set(try? JSONEncoder().encode(v), forKey: k) }

    static func start(minutes: Int, strict: Bool, everything: Bool) throws {
        let now = Date(), stop = now.addingTimeInterval(Double(min(720, max(1, minutes))) * 60)
        saved.set(stop.timeIntervalSince1970, forKey: "end"); saved.set(strict, forKey: "strict"); saved.set(everything, forKey: "all"); saved.removeObject(forKey: "pause"); blocks = 0
        // The ending is booked before anything is blocked. If booking fails, nothing is blocked, so nobody can be stuck.
        do { try book(from: now, to: stop) } catch { finish(); throw error }
        apply()
    }

    /// Apple only allows timed blocks of 15 minutes or more. A shorter one is booked longer, with an early call at the real end.
    private static func book(from a: Date, to b: Date) throws {
        let parts: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second], c = Calendar.current
        let edge = max(b, a.addingTimeInterval(15 * 60 + 10)), early = Int(edge.timeIntervalSince(b).rounded())
        let plan = DeviceActivitySchedule(intervalStart: c.dateComponents(parts, from: a), intervalEnd: c.dateComponents(parts, from: edge), repeats: false, warningTime: early > 0 ? DateComponents(second: early) : nil)
        let centre = DeviceActivityCenter(); centre.stopMonitoring([activity]); try centre.startMonitoring(activity, during: plan)
    }

    static func apply() {
        guard running else { return finish() }
        let s = store
        guard !paused else { return s.clearAllSettings() }
        if everything {
            let open = selection("study")
            s.shield.applications = nil; s.shield.webDomains = nil
            s.shield.applicationCategories = .all(except: open.applicationTokens)
            s.shield.webDomainCategories = .all(except: open.webDomainTokens)
        } else {
            let pick = selection("apps")
            s.shield.applications = pick.applicationTokens.isEmpty ? nil : pick.applicationTokens
            s.shield.webDomains = pick.webDomainTokens.isEmpty ? nil : pick.webDomainTokens
            s.shield.applicationCategories = pick.categoryTokens.isEmpty ? nil : .specific(pick.categoryTokens)
            s.shield.webDomainCategories = pick.categoryTokens.isEmpty ? nil : .specific(pick.categoryTokens)
        }
        s.application.denyAppRemoval = strict ? true : nil
    }

    static func takeBreak(minutes: Int) throws {
        guard running, !strict, let stop = end else { return }
        let back = Date().addingTimeInterval(Double(min(15, max(1, minutes))) * 60)
        guard back < stop else { return cancel() }
        try book(from: back, to: stop) // the way back is booked first
        saved.set(back.timeIntervalSince1970, forKey: "pause"); store.clearAllSettings()
    }
    static func endBreak() throws {
        guard running, let stop = end else { return }
        saved.removeObject(forKey: "pause"); try book(from: Date(), to: stop); apply()
    }

    static func finish() {
        store.clearAllSettings()
        for k in ["end", "strict", "all", "pause"] { saved.removeObject(forKey: k) }
    }
    static func cancel() { guard !strict else { return }; DeviceActivityCenter().stopMonitoring([activity]); finish() }
    /// Called whenever the app opens: a lock whose time has passed is always cleared, and a break that is over ends.
    static func tidy() {
        guard end != nil else { return }
        if !running { DeviceActivityCenter().stopMonitoring([activity]); finish() } else if pause != nil, !paused { saved.removeObject(forKey: "pause"); apply() }
    }
}
