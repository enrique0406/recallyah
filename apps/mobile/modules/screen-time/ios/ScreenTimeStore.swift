import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings

enum ScreenTimeStore {
  static let appGroup = "group.com.recallyah.app"
  static let selectionKey = "ligas.selection"
  static let dayKey = "ligas.distract.day"
  static let minutesKey = "ligas.distract.minutes"
  static let activityName = DeviceActivityName("ligas")

  static let minuteThresholds = [
    1, 2, 3, 5, 8, 10, 15, 20, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 420, 480,
  ]

  static var defaults: UserDefaults {
    UserDefaults(suiteName: appGroup) ?? .standard
  }

  static var dayFormatter: DateFormatter {
    let f = DateFormatter()
    f.calendar = Calendar(identifier: .gregorian)
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = .current
    f.dateFormat = "yyyy-MM-dd"
    return f
  }

  static func todayKey() -> String {
    dayFormatter.string(from: Date())
  }

  static var hasSelection: Bool {
    guard let data = defaults.data(forKey: selectionKey) else { return false }
    return (try? PropertyListDecoder().decode(FamilyActivitySelection.self, from: data)) != nil
  }

  static func loadSelection() -> FamilyActivitySelection? {
    guard let data = defaults.data(forKey: selectionKey) else { return nil }
    return try? PropertyListDecoder().decode(FamilyActivitySelection.self, from: data)
  }

  static func saveSelection(_ selection: FamilyActivitySelection) {
    if let data = try? PropertyListEncoder().encode(selection) {
      defaults.set(data, forKey: selectionKey)
    }
  }

  static func recordThreshold(minutes: Int) {
    let today = todayKey()
    if defaults.string(forKey: dayKey) != today {
      defaults.set(today, forKey: dayKey)
      defaults.set(0, forKey: minutesKey)
    }
    let current = defaults.integer(forKey: minutesKey)
    if minutes > current {
      defaults.set(minutes, forKey: minutesKey)
    }
  }

  static func distractingMinutesToday() -> Int {
    if defaults.string(forKey: dayKey) != todayKey() { return 0 }
    return defaults.integer(forKey: minutesKey)
  }

  static func startMonitoring() throws {
    guard let selection = loadSelection() else { return }
    let center = DeviceActivityCenter()
    center.stopMonitoring([activityName])

    var events: [DeviceActivityEvent.Name: DeviceActivityEvent] = [:]
    for minutes in minuteThresholds {
      let name = DeviceActivityEvent.Name("m_\(minutes)")
      if #available(iOS 17.4, *) {
        events[name] = DeviceActivityEvent(
          applications: selection.applicationTokens,
          categories: selection.categoryTokens,
          webDomains: selection.webDomainTokens,
          threshold: DateComponents(minute: minutes),
          includesPastActivity: true
        )
      } else {
        events[name] = DeviceActivityEvent(
          applications: selection.applicationTokens,
          categories: selection.categoryTokens,
          webDomains: selection.webDomainTokens,
          threshold: DateComponents(minute: minutes)
        )
      }
    }

    let schedule = DeviceActivitySchedule(
      intervalStart: DateComponents(hour: 0, minute: 0, second: 0),
      intervalEnd: DateComponents(hour: 23, minute: 59, second: 59),
      repeats: true
    )
    try center.startMonitoring(activityName, during: schedule, events: events)
  }
}
