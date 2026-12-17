import SwiftUI
import Capacitor
import WidgetKit

@objc(PrayerWidgetPlugin)
final class PrayerWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PrayerWidgetPlugin"
    let jsName = "PrayerWidget"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "publish", returnType: CAPPluginReturnPromise)]

    @objc func publish(_ call: CAPPluginCall) {
        guard let file = WidgetSchedule.file,
              let json = call.getString("snapshot"),
              let data = json.data(using: .utf8),
              let snapshot = try? JSONDecoder().decode(WidgetSchedule.self, from: data) else {
            call.reject("Widget data or shared container unavailable")
            return
        }
        do {
            let encoder = JSONEncoder()
            encoder.outputFormatting = .sortedKeys
            let encoded = try encoder.encode(snapshot)
            if (try? Data(contentsOf: file)) != encoded {
                try encoded.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
                WidgetCenter.shared.reloadTimelines(ofKind: WidgetSchedule.kind)
            }
            call.resolve()
        } catch {
            call.reject("Could not save prayer schedule")
        }
    }
}

final class CalendarBridge: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PrayerWidgetPlugin())
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        CalendarBridge()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
