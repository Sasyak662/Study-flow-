import ManagedSettings
import ManagedSettingsUI
import UIKit

/// The screen a student sees when they open a blocked app.
final class LockShield: ShieldConfigurationDataSource {
    private func screen(_ name: String?) -> ShieldConfiguration {
        let until = Lock.end.map { DateFormatter.localizedString(from: $0, dateStyle: .none, timeStyle: .short) }
        let what = name ?? "This"
        let ink = UIColor(red: 0.04, green: 0.11, blue: 0.27, alpha: 1), gold = UIColor(red: 1, green: 0.76, blue: 0.1, alpha: 1)
        let star = UIImage(systemName: "sparkle", withConfiguration: UIImage.SymbolConfiguration(pointSize: 64, weight: .bold))?.withTintColor(gold, renderingMode: .alwaysOriginal)
        return ShieldConfiguration(backgroundBlurStyle: nil, backgroundColor: ink, icon: star,
            title: .init(text: "Stay in focus", color: .white),
            subtitle: .init(text: until.map { "\(what) is closed until \($0)." } ?? "\(what) is closed while you study.", color: UIColor(white: 1, alpha: 0.8)),
            primaryButtonLabel: .init(text: "Back to studying", color: ink), primaryButtonBackgroundColor: gold, secondaryButtonLabel: nil)
    }
    override func configuration(shielding application: Application) -> ShieldConfiguration { screen(application.localizedDisplayName) }
    override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration { screen(application.localizedDisplayName) }
    override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration { screen(webDomain.domain) }
    override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration { screen(webDomain.domain) }
}
