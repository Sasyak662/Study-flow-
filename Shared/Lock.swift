import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings

/// The one place that starts and ends a lock. The app and its helpers share it, so a lock ends on time even when the app is closed.
enum Lock {
    static let group = "group.app.studystarx.ios"
    static let activity = DeviceActivityName("focus")
    static let shortest = 15 // Apple does not allow a shorter timed block
    static var store: ManagedSettingsStore { ManagedSettingsStore(named: ManagedSettingsStore.Name("focus")) }
    static var saved: UserDefaults { UserDefaults(suiteName: group) ?? .standard }

    static var end: Date? { let t = saved.double(forKey: "end"); return t > 0 ? Date(timeIntervalSince1970: t) : nil }
    static var begin: Date? { let t = saved.double(forKey: "begin"); return t > 0 ? Date(timeIntervalSince1970: t) : nil }
    static var strict: Bool { saved.bool(forKey: "strict") }
    static var running: Bool { (end ?? .distantPast) > Date() }

    static var selection: FamilyActivitySelection {
        get { saved.data(forKey: "pick").flatMap { try? JSONDecoder().decode(FamilyActivitySelection.self, from: $0) } ?? FamilyActivitySelection() }
        set { saved.set(try? JSONEncoder().encode(newValue), forKey: "pick") }
    }

    static func start(minutes: Int, strict: Bool) throws {
        let now = Date(), stop = now.addingTimeInterval(Double(max(shortest, minutes)) * 60)
        let parts: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
        let plan = DeviceActivitySchedule(intervalStart: Calendar.current.dateComponents(parts, from: now), intervalEnd: Calendar.current.dateComponents(parts, from: stop), repeats: false)
        // The ending is booked first. If that fails nothing is blocked, so nobody can be locked out with no end.
        let centre = DeviceActivityCenter()
        centre.stopMonitoring([activity])
        saved.set(now.timeIntervalSince1970, forKey: "begin"); saved.set(stop.timeIntervalSince1970, forKey: "end"); saved.set(strict, forKey: "strict")
        do { try centre.startMonitoring(activity, during: plan) } catch { finish(); throw error }
        apply()
    }

    static func apply() {
        guard running else { return finish() }
        let pick = selection, s = store
        s.shield.applications = pick.applicationTokens.isEmpty ? nil : pick.applicationTokens
        s.shield.applicationCategories = pick.categoryTokens.isEmpty ? nil : .specific(pick.categoryTokens)
        s.shield.webDomains = pick.webDomainTokens.isEmpty ? nil : pick.webDomainTokens
        s.shield.webDomainCategories = pick.categoryTokens.isEmpty ? nil : .specific(pick.categoryTokens)
        s.application.denyAppRemoval = strict ? true : nil
    }

    static func finish() {
        store.clearAllSettings()
        for k in ["begin", "end", "strict"] { saved.removeObject(forKey: k) }
    }

    /// Called whenever the app opens: a lock whose time has passed is always cleared.
    static func tidy() { if end != nil, !running { DeviceActivityCenter().stopMonitoring([activity]); finish() } }
    static func cancel() { guard !strict else { return }; DeviceActivityCenter().stopMonitoring([activity]); finish() }
}
