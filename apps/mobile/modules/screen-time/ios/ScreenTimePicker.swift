import FamilyControls
import SwiftUI
import UIKit

struct ScreenTimePickerView: View {
  @State private var presented = true
  @State private var selection: FamilyActivitySelection
  let onFinish: (FamilyActivitySelection) -> Void

  init(initial: FamilyActivitySelection, onFinish: @escaping (FamilyActivitySelection) -> Void) {
    _selection = State(initialValue: initial)
    self.onFinish = onFinish
  }

  var body: some View {
    Color.clear
      .frame(width: 1, height: 1)
      .familyActivityPicker(
        headerText: "Elegí redes, juegos y videos",
        footerText: "Eso es lo que Recallyah resta del tiempo salvado. Música y productividad no cuentan.",
        isPresented: $presented,
        selection: $selection
      )
      .onChange(of: presented) { value in
        if !value { onFinish(selection) }
      }
  }
}

enum ScreenTimePickerPresenter {
  static func present(
    from host: UIViewController,
    initial: FamilyActivitySelection,
    completion: @escaping (FamilyActivitySelection) -> Void
  ) {
    let picker = ScreenTimePickerView(initial: initial) { selection in
      host.dismiss(animated: false) {
        completion(selection)
      }
    }
    let vc = UIHostingController(rootView: picker)
    vc.modalPresentationStyle = .overFullScreen
    vc.view.backgroundColor = .clear
    host.present(vc, animated: false)
  }
}
