import DeviceActivity
import Foundation

/// Recibe los umbrales de Device Activity y guarda el piso de minutos
/// distractores del día en el App Group. La app lee eso al hacer sync.
class DeviceActivityMonitorExtension: DeviceActivityMonitor {
  static let appGroup = "group.com.recallyah.app"
  static let dayKey = "ligas.distract.day"
  static let minutesKey = "ligas.distract.minutes"

  override func eventDidReachThreshold(
    _ event: DeviceActivityEvent.Name,
    activity: DeviceActivityName
  ) {
    super.eventDidReachThreshold(event, activity: activity)
    let raw = event.rawValue
    guard raw.hasPrefix("m_"), let minutes = Int(raw.dropFirst(2)) else { return }
    record(minutes: minutes)
  }

  private func record(minutes: Int) {
    let defaults = UserDefaults(suiteName: Self.appGroup) ?? .standard
    let formatter = DateFormatter()
    formatter.calendar = Calendar(identifier: .gregorian)
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.timeZone = .current
    formatter.dateFormat = "yyyy-MM-dd"
    let today = formatter.string(from: Date())
    if defaults.string(forKey: Self.dayKey) != today {
      defaults.set(today, forKey: Self.dayKey)
      defaults.set(0, forKey: Self.minutesKey)
    }
    if minutes > defaults.integer(forKey: Self.minutesKey) {
      defaults.set(minutes, forKey: Self.minutesKey)
    }
  }
}
