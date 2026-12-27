import DeviceActivity

/// iOS wakes this at the start and the end of a lock, even when StudyStarX is closed.
final class LockMonitor: DeviceActivityMonitor {
    override func intervalDidStart(for activity: DeviceActivityName) { super.intervalDidStart(for: activity); if activity == Lock.activity { Lock.apply() } }
    override func intervalDidEnd(for activity: DeviceActivityName) { super.intervalDidEnd(for: activity); done(activity) }
    override func intervalWillEndWarning(for activity: DeviceActivityName) { super.intervalWillEndWarning(for: activity); done(activity) }
    // Changing a lock also lands here, so it only clears when the time is really up.
    private func done(_ a: DeviceActivityName) { if a == Lock.activity, (Lock.end ?? .distantPast).timeIntervalSinceNow < 5 { Lock.finish() } }
}
