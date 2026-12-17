import SwiftUI
import WidgetKit

private struct Entry: TimelineEntry {
    let date: Date
    let schedule: WidgetSchedule?
    var day: WidgetSchedule.Day? { schedule?.days[WidgetSchedule.key(date)] }
    var prayers: [WidgetSchedule.Prayer] { schedule?.prayers(on: date) ?? [] }
    var next: WidgetSchedule.Prayer? {
        if let prayer = prayers.first(where: { $0.date > date }) { return prayer }
        guard !prayers.isEmpty,
              let tomorrow = WidgetSchedule.calendar.date(byAdding: .day, value: 1, to: date)
        else { return nil }
        return schedule?.prayers(on: tomorrow).first
    }
}

private struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry {
        let now = Date()
        let day = WidgetSchedule.Day(hijri: "12 Ramadan 1448", occasion: nil,
                                     fajr: 340, dhuhr: 760, maghrib: 1120)
        return Entry(date: now, schedule: WidgetSchedule(location: "JCC",
            days: [WidgetSchedule.key(now): day, WidgetSchedule.key(now.addingTimeInterval(86400)): day]))
    }

    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        if let schedule = WidgetSchedule.read() {
            completion(Entry(date: Date(), schedule: schedule))
        } else {
            completion(context.isPreview ? placeholder(in: context) : Entry(date: Date(), schedule: nil))
        }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let schedule = WidgetSchedule.read()
        let now = Date()
        let calendar = WidgetSchedule.calendar
        let start = calendar.startOfDay(for: now)
        var dates = [now]
        // Queue the next week in case the system defers tomorrow's reload.
        for offset in 0...7 {
            guard let day = calendar.date(byAdding: .day, value: offset, to: start) else { continue }
            if day > now { dates.append(day) }
            dates += (schedule?.prayers(on: day) ?? []).map(\.date).filter { $0 > now }
        }
        let entries = dates.map { Entry(date: $0, schedule: schedule) }
        let reload = calendar.date(byAdding: .day, value: 1, to: start) ?? now.addingTimeInterval(86400)
        completion(Timeline(entries: entries, policy: .after(reload)))
    }
}

private let gold = Color(red: 1, green: 0.83, blue: 0.53)
private let mint = Color(red: 0.65, green: 0.91, blue: 0.84)

private struct Sky: View {
    var body: some View {
        LinearGradient(colors: [Color(red: 0.06, green: 0.14, blue: 0.22),
                                Color(red: 0.06, green: 0.29, blue: 0.31)],
                       startPoint: .bottomLeading, endPoint: .topTrailing)
            .overlay(alignment: .topTrailing) {
                ZStack {
                    ForEach([84, 114, 144], id: \.self) { size in
                        Circle().stroke(mint.opacity(0.12), lineWidth: 1)
                            .frame(width: CGFloat(size), height: CGFloat(size))
                    }
                }.offset(x: 38, y: -38)
            }.clipped()
    }
}

private struct PrayerView: View {
    let entry: Entry
    @Environment(\.widgetFamily) var family

    private var tomorrow: Bool {
        guard let next = entry.next else { return false }
        return !WidgetSchedule.calendar.isDate(next.date, inSameDayAs: entry.date)
    }

    private var lockScreen: some View {
        VStack(alignment: .leading, spacing: 2) {
            if let next = entry.next {
                Label {
                    Text(next.name) + Text("  ") + Text(next.date, style: .time)
                } icon: { Image(systemName: "moon.stars.fill") }
                .font(.headline)
                if tomorrow { Text("Tomorrow").font(.caption) }
            } else {
                Text("Open Alwaqt").font(.headline)
            }
            Text(entry.day?.hijri ?? "Prayer times").font(.caption)
        }
        .lineLimit(1).minimumScaleFactor(0.72)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var home: some View {
        let wide = family == .systemMedium
        return VStack(alignment: .leading, spacing: 4) {
            HStack(alignment: .top, spacing: 4) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(entry.date, format: .dateTime.weekday(.abbreviated).month(.abbreviated).day())
                        .textCase(.uppercase).tracking(1.2).font(.caption2.bold()).foregroundStyle(mint)
                    if let hijri = entry.day?.hijri {
                        Text(hijri).font(.system(size: wide ? 19 : 14, weight: .semibold, design: .rounded))
                    }
                }
                Spacer(minLength: 0)
                Image(systemName: "moon.stars.fill").font(wide ? .title : .title3).foregroundStyle(gold)
            }
            if wide, let title = entry.day?.occasion {
                Text(title).font(.caption).foregroundStyle(mint).lineLimit(1)
            }
            Spacer(minLength: 3)
            if let next = entry.next {
                if wide {
                    HStack(spacing: 12) {
                        ForEach(entry.prayers, id: \.name) { prayer in
                            VStack(alignment: .leading, spacing: 3) {
                                Text(prayer.name).font(.caption.weight(.medium))
                                Text(prayer.date, style: .time)
                                    .font(.system(size: 18, weight: .semibold, design: .rounded))
                            }
                            .foregroundStyle(next.date == prayer.date ? gold : .white)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                    Divider().overlay(mint.opacity(0.4)).padding(.vertical, 2)
                    HStack {
                        Text(tomorrow ? "Fajr tomorrow" : "Next · \(next.name)")
                        if tomorrow { Text(next.date, style: .time) }
                        Spacer()
                        Text(entry.schedule?.location ?? "")
                    }.font(.caption.weight(.medium)).foregroundStyle(mint)
                } else {
                    Text(tomorrow ? "Fajr tomorrow" : "Next · \(next.name)")
                        .font(.subheadline.weight(.medium)).foregroundStyle(gold)
                    Text(next.date, style: .time)
                        .font(.system(size: 29, weight: .bold, design: .rounded))
                    Text(entry.schedule?.location ?? "").font(.caption2.weight(.medium)).foregroundStyle(mint)
                }
            } else {
                Label("Open Alwaqt for prayer times", systemImage: "arrow.up.right")
                    .font(.subheadline.weight(.medium)).lineLimit(2).foregroundStyle(gold)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.68)
    }

    @ViewBuilder var body: some View {
        if #available(iOS 17.0, *) {
            if family == .accessoryRectangular {
                lockScreen.containerBackground(for: .widget) { Color.clear }
            } else {
                home.containerBackground(for: .widget) { Sky() }
            }
        } else if family == .accessoryRectangular {
            lockScreen
        } else {
            home.padding().background(Sky())
        }
    }
}

@main
struct AlwaqtWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetSchedule.kind, provider: Provider()) { entry in
            PrayerView(entry: entry)
        }
        .configurationDisplayName("Alwaqt")
        .description("See the Hijri date and the next prayer for your selected location.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular])
    }
}
