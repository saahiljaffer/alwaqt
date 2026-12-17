import Foundation

struct WidgetSchedule: Codable {
    static let kind = "AlwaqtPrayerTimes"
    static var file: URL? {
        FileManager.default.containerURL(
            forSecurityApplicationGroupIdentifier: "group.com.saahiljaffer.alwaqt"
        )?.appendingPathComponent("prayers-v1.json")
    }

    struct Day: Codable {
        let hijri: String
        let occasion: String?
        let fajr: Int?
        let dhuhr: Int?
        let maghrib: Int?
    }

    let location: String
    let days: [String: Day]

    static func read() -> WidgetSchedule? {
        guard let file, let data = try? Data(contentsOf: file) else { return nil }
        return try? JSONDecoder().decode(Self.self, from: data)
    }

    static var calendar: Calendar {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = .autoupdatingCurrent
        return cal
    }

    static func key(_ date: Date) -> String {
        let parts = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!)
    }

    struct Prayer {
        let name: String
        let date: Date
    }

    func prayers(on date: Date) -> [Prayer] {
        guard let day = days[Self.key(date)] else { return [] }
        let times = [("Fajr", day.fajr), ("Dhuhr", day.dhuhr), ("Maghrib", day.maghrib)]
        return times.compactMap { name, minutes in
            guard let minutes, (0..<1440).contains(minutes),
                  let time = Self.calendar.date(bySettingHour: minutes / 60, minute: minutes % 60,
                                                second: 0, of: date) else { return nil }
            return Prayer(name: name, date: time)
        }
    }
}
