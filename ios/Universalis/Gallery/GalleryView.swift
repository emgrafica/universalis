import SwiftUI

struct GalleryView: View {
    @EnvironmentObject private var gallery: GalleryStore
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List {
                Section {
                    Button {
                        gallery.showStudioArt()
                        dismiss()
                    } label: {
                        row(title: "Studio particles", detail: "Musica Universalis’ own particle art",
                            selected: gallery.shownCollectionID == nil)
                    }
                    .foregroundStyle(.primary)
                }
                Section {
                    ForEach(ArtCollection.all) { collection in
                        NavigationLink {
                            CollectionView(collection: collection, onShow: { dismiss() })
                        } label: {
                            row(title: collection.title, detail: collection.detail,
                                selected: gallery.shownCollectionID == collection.id)
                        }
                    }
                } header: {
                    Text("The Art Institute of Chicago")
                } footer: {
                    Text("Public-domain works, released by the museum under CC0. Artworks need an internet connection.")
                }
            }
            .navigationTitle("Gallery")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
        }
    }

    private func row(title: String, detail: String, selected: Bool) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                Text(detail).font(.footnote).foregroundStyle(.secondary)
            }
            Spacer()
            if selected {
                Image(systemName: "checkmark").foregroundStyle(.tint)
                    .accessibilityLabel("Showing now")
            }
        }
    }
}

private struct CollectionView: View {
    let collection: ArtCollection
    let onShow: () -> Void
    @EnvironmentObject private var gallery: GalleryStore
    @State private var detail: Artwork?

    var body: some View {
        Group {
            switch gallery.states[collection.id] {
            case .loaded(let works)?:
                ScrollView {
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 104), spacing: 4)], spacing: 4) {
                        ForEach(works) { work in
                            Button { detail = work } label: { Thumbnail(work: work) }
                                .buttonStyle(.plain)
                                .accessibilityLabel(work.caption)
                        }
                    }
                    .padding(4)
                }
                .safeAreaInset(edge: .bottom) {
                    Button {
                        gallery.show(collection, works: works)
                        onShow()
                    } label: {
                        Text("Show \(works.count) works").frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.borderedProminent)
                    .controlSize(.large)
                    .padding()
                    .background(.bar)
                }
            case .failed(let message)?:
                ContentUnavailableView {
                    Label("Gallery unavailable", systemImage: "wifi.exclamationmark")
                } description: {
                    Text(message)
                } actions: {
                    Button("Try again") { Task { await gallery.load(collection) } }
                }
            case .loading?, nil:
                ProgressView()
            }
        }
        .navigationTitle(collection.title)
        .navigationBarTitleDisplayMode(.inline)
        .task { await gallery.load(collection) }
        .sheet(item: $detail) { work in ArtworkDetail(work: work) }
    }
}

private struct Thumbnail: View {
    let work: Artwork

    var body: some View {
        Color.secondary.opacity(0.15)
            .aspectRatio(1, contentMode: .fit)
            .overlay {
                AsyncImage(url: work.thumbnailURL) { image in
                    image.resizable().scaledToFill()
                } placeholder: {
                    EmptyView()
                }
            }
            .clipped()
    }
}

private struct ArtworkDetail: View {
    let work: Artwork
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    AsyncImage(url: work.imageURL) { image in
                        image.resizable().scaledToFit()
                    } placeholder: {
                        ProgressView().frame(maxWidth: .infinity, minHeight: 240)
                    }
                    .accessibilityLabel(work.altText ?? work.title)
                    Text(work.caption).font(.callout)
                }
                .padding()
            }
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
        }
        .presentationDetents([.medium, .large])
    }
}
