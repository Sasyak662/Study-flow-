import DeviceActivity

/// iOS wakes this at the start and the end of a lock, even when StudyStarX is closed.
final class LockMonitor: DeviceActivityMonitor {
    override func intervalDidStart(for activity: DeviceActivityName) { super.intervalDidStart(for: activity); if activity == Lock.activity { Lock.apply() } }
    override func intervalDidEnd(for activity: DeviceActivityName) {
        super.intervalDidEnd(for: activity)
        // stopping an old lock to start a new one also lands here: only clear when the time is really up
        if activity == Lock.activity, (Lock.end ?? .distantPast).timeIntervalSinceNow < 5 { Lock.finish() }
    }
}
