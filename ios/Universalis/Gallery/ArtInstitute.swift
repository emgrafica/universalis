import Foundation

/// A public-domain work from the Art Institute of Chicago (images released under CC0).
struct Artwork: Identifiable, Hashable, Codable, Sendable {
    let id: Int
    let title: String
    let artist: String
    let date: String
    let imageID: String
    let altText: String?

    /// 843 px wide is the size the museum recommends for IIIF requests.
    var imageURL: URL { Self.iiif(imageID, width: 843) }
    var thumbnailURL: URL { Self.iiif(imageID, width: 200) }

    /// The credit line the museum asks reproductions to carry.
    var caption: String {
        [artist, [title, date].filter { !$0.isEmpty }.joined(separator: ", ")]
            .filter { !$0.isEmpty }.joined(separator: ". ") + ". The Art Institute of Chicago."
    }

    private static func iiif(_ id: String, width: Int) -> URL {
        URL(string: "https://www.artic.edu/iiif/2/\(id)/full/\(width),/0/default.jpg")!
    }
}

/// A curated starting point in the museum's collection.
struct ArtCollection: Identifiable, Hashable, Sendable {
    let id: String
    let title: String
    let detail: String
    let query: String

    static let all = [
        ArtCollection(id: "impressionism", title: "Impressionism", detail: "Light, colour and the open air", query: "impressionism"),
        ArtCollection(id: "ukiyo-e", title: "Japanese prints", detail: "Ukiyo-e woodblock prints", query: "ukiyo-e woodblock print"),
        ArtCollection(id: "landscape", title: "Landscapes", detail: "Fields, coasts and skies", query: "landscape painting"),
        ArtCollection(id: "still-life", title: "Still life", detail: "Flowers, fruit and objects", query: "still life"),
        ArtCollection(id: "portraits", title: "Portraits", detail: "Faces across five centuries", query: "portrait painting"),
        ArtCollection(id: "pattern", title: "Pattern and textile", detail: "Weaving, ornament and design", query: "textile pattern"),
    ]
}

enum ArtInstituteClient {
    private struct Response: Decodable {
        let data: [Item]

        struct Item: Decodable {
            let id: Int
            let title: String?
            let artist_title: String?
            let artist_display: String?
            let date_display: String?
            let image_id: String?
            let is_public_domain: Bool?
            let thumbnail: Thumbnail?
        }

        struct Thumbnail: Decodable {
            let alt_text: String?
        }
    }

    /// Searches public-domain works that have an image. The museum's API needs no key.
    static func search(_ query: String, limit: Int = 40) async throws -> [Artwork] {
        var valueCharacters = CharacterSet.urlQueryAllowed
        valueCharacters.remove(charactersIn: "&=+?")
        var components = URLComponents(string: "https://api.artic.edu/api/v1/artworks/search")!
        components.percentEncodedQueryItems = [
            URLQueryItem(name: "q", value: query.addingPercentEncoding(withAllowedCharacters: valueCharacters)),
            URLQueryItem(name: "query%5Bterm%5D%5Bis_public_domain%5D", value: "true"),
            URLQueryItem(name: "fields", value: "id,title,artist_title,artist_display,date_display,image_id,is_public_domain,thumbnail"),
            URLQueryItem(name: "limit", value: String(limit)),
        ]
        var request = URLRequest(url: components.url!)
        // The museum asks API clients to identify themselves.
        request.setValue("Universalis (studio.emgrafica.universalis)", forHTTPHeaderField: "AIC-User-Agent")
        let (data, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        // Filter again here: only works the museum marks public domain are shown.
        return try JSONDecoder().decode(Response.self, from: data).data.compactMap { item in
            guard item.is_public_domain == true, let image = item.image_id, !image.isEmpty else { return nil }
            let artist = item.artist_title ?? item.artist_display?
                .split(separator: "\n").first.map(String.init) ?? "Unknown artist"
            return Artwork(id: item.id, title: item.title ?? "Untitled", artist: artist,
                           date: item.date_display ?? "", imageID: image, altText: item.thumbnail?.alt_text)
        }
    }
}
