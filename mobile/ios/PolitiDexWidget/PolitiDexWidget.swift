import WidgetKit
import SwiftUI

struct WidgetFeedResponse: Decodable {
    struct Featured: Decodable {
        let pid: String
        let name: String
        let office: String
        let party: String
        let url: String
        let headline: String
    }
    struct LedgerUpdate: Decodable {
        let date: String
        let kind: String
        let title: String
        let subtitle: String
        let url: String
    }
    let brand: String
    let updatedAt: String
    let featured: Featured
    let ledgerUpdates: [LedgerUpdate]
}

struct PolitiDexEntry: TimelineEntry {
    let date: Date
    let name: String
    let office: String
    let headline: String
    let latestUpdate: String
    let deepLink: URL
}

struct PolitiDexProvider: TimelineProvider {
    private let feedURL = URL(string: "https://politidex.fyi/api/widget-feed")!

    func placeholder(in context: Context) -> PolitiDexEntry {
        PolitiDexEntry(
            date: Date(),
            name: "PolitiDex Ledger",
            office: "Primary-source Word vs Action",
            headline: "Comparing stated positions against official roll-call votes.",
            latestUpdate: "politidex.fyi",
            deepLink: URL(string: "https://politidex.fyi/")!
        )
    }

    func getSnapshot(in context: Context, completion: @escaping (PolitiDexEntry) -> Void) {
        completion(placeholder(in: context))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PolitiDexEntry>) -> Void) {
        let task = URLSession.shared.dataTask(with: feedURL) { data, _, _ in
            let nextRefresh = Calendar.current.date(byAdding: .hour, value: 1, to: Date()) ?? Date().addingTimeInterval(3600)
            guard let data = data,
                  let decoded = try? JSONDecoder().decode(WidgetFeedResponse.self, from: data) else {
                let fallback = placeholder(in: context)
                completion(Timeline(entries: [fallback], policy: .after(nextRefresh)))
                return
            }
            let officeLine = decoded.featured.party.isEmpty
                ? decoded.featured.office
                : "\(decoded.featured.office) (\(decoded.featured.party))"
            let latest = decoded.ledgerUpdates.first.map { "Latest: \($0.title)" } ?? "politidex.fyi"
            let entry = PolitiDexEntry(
                date: Date(),
                name: decoded.featured.name,
                office: officeLine,
                headline: decoded.featured.headline,
                latestUpdate: latest,
                deepLink: URL(string: decoded.featured.url) ?? URL(string: "https://politidex.fyi/")!
            )
            completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
        }
        task.resume()
    }
}

struct PolitiDexWidgetView: View {
    @Environment(\.widgetFamily) var family
    var entry: PolitiDexEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("POLITIDEX · LEDGER")
                .font(.system(size: 9, weight: .bold))
                .tracking(1)
                .foregroundColor(Color(red: 0.96, green: 0.62, blue: 0.04))

            Text(entry.name)
                .font(.system(size: family == .systemSmall ? 15 : 17, weight: .bold))
                .foregroundColor(.white)
                .lineLimit(1)

            Text(entry.office)
                .font(.system(size: 11))
                .foregroundColor(Color(red: 0.58, green: 0.64, blue: 0.72))
                .lineLimit(1)

            Text(entry.headline)
                .font(.system(size: 12))
                .foregroundColor(Color(red: 0.89, green: 0.91, blue: 0.94))
                .lineLimit(family == .systemSmall ? 2 : 3)
                .padding(.top, 2)

            if family != .systemSmall {
                Spacer(minLength: 2)
                Text(entry.latestUpdate)
                    .font(.system(size: 10))
                    .foregroundColor(Color(red: 0.39, green: 0.45, blue: 0.55))
                    .lineLimit(1)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(14)
        .background(Color(red: 0.04, green: 0.06, blue: 0.12))
        .widgetURL(entry.deepLink)
    }
}

@main
struct PolitiDexWidget: Widget {
    let kind: String = "PolitiDexWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: PolitiDexProvider()) { entry in
            PolitiDexWidgetView(entry: entry)
        }
        .configurationDisplayName("PolitiDex Ledger")
        .description("Featured politician Word vs Action record and today's ledger update.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
