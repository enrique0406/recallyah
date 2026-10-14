import ExpoModulesCore
import FamilyControls
import Foundation
import UIKit

public class ScreenTimeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ScreenTime")

    Function("isSupported") { () -> Bool in
      #if targetEnvironment(simulator)
        return false
      #else
        return true
      #endif
    }

    Function("authorizationStatus") { () -> String in
      switch AuthorizationCenter.shared.authorizationStatus {
      case .approved: return "approved"
      case .denied: return "denied"
      default: return "notDetermined"
      }
    }

    Function("hasSelection") {
      ScreenTimeStore.hasSelection
    }

    Function("distractingMinutesToday") {
      ScreenTimeStore.distractingMinutesToday()
    }

    AsyncFunction("requestAuthorization") { () -> Bool in
      try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
      return AuthorizationCenter.shared.authorizationStatus == .approved
    }

    AsyncFunction("presentPicker") { () -> Bool in
      try await withCheckedThrowingContinuation { (cont: CheckedContinuation<Bool, Error>) in
        DispatchQueue.main.async {
          guard let host = self.appContext?.utilities?.currentViewController() else {
            cont.resume(throwing: NSError(
              domain: "ScreenTime",
              code: 1,
              userInfo: [NSLocalizedDescriptionKey: "No hay una pantalla visible para el selector."],
            ))
            return
          }
          let initial = ScreenTimeStore.loadSelection() ?? FamilyActivitySelection()
          ScreenTimePickerPresenter.present(from: host, initial: initial) { selection in
            let empty =
              selection.applicationTokens.isEmpty
              && selection.categoryTokens.isEmpty
              && selection.webDomainTokens.isEmpty
            if !empty {
              ScreenTimeStore.saveSelection(selection)
              do {
                try ScreenTimeStore.startMonitoring()
              } catch {
                cont.resume(throwing: error)
                return
              }
            }
            cont.resume(returning: !empty || ScreenTimeStore.hasSelection)
          }
        }
      }
    }

    AsyncFunction("ensureMonitoring") { () -> Bool in
      guard ScreenTimeStore.hasSelection else { return false }
      try ScreenTimeStore.startMonitoring()
      return true
    }
  }
}
