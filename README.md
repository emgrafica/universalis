# Musica Universalis

Musica Universalis is Emgrafica’s standalone listening room and interactive particle application. The original WordPress player, visualisers and integration plugin are preserved alongside the standalone host.

## Run or deploy

With Node.js 22 or newer:

```sh
npm run serve
```

Open [localhost:4173](http://127.0.0.1:4173). The app runs without a database, WordPress, or npm dependencies. `npm run build` creates a static `dist/` directory that can be served from the root of an HTTPS site. Serve it over HTTP on loopback or HTTPS elsewhere for browser microphone and camera permissions. `HOST` and `PORT` configure the development server.

The listening room opens with the original introduction. Close the listening room to browse the artwork and case studies. Click **Play** to load the SoundCloud widget. The app preserves one player and one SoundCloud iframe across in-app views. SoundCloud continues to supply the audio, playlist, metadata and waveform data over the network. The browser requests microphone or camera permissions only when the corresponding control is used. Camera and microphone analysis run in the browser.

## Content and settings

- `config/settings.json` contains the live Beautiful Aural Aesthetics SoundCloud playlist URL, account, artwork interval and rotation preference. To use a different public playlist, edit the configuration and rebuild. The browser uses SoundCloud’s public Widget API and soundtrack waveform endpoints.
- `config/artwork-catalogue.json` contains the 250 artwork entries published by the Expo listening room, in selection order, including their public source URLs, alt text and available credits.
- `npm run import:artwork` mirrors the catalogue into a local `media/` directory. Run `npm run build` afterwards. The app uses that local gallery and samples the palette in the browser, including for the artwork at Epsilon. A checkout without the gallery uses the bundled Musica Universalis mark. Imported media is kept outside Git so the public source repository does not redistribute the third-party gallery.
- `app/` contains the standalone host and the published Musica Universalis and Cassiopeia case-study text. Routes include the listening room, Cassiopeia, Expo ’67, the seasonal Leic Aimhréidh scene, the night landscape and Bearna 1043.
- `tools/` contains the Beta orbit and portfolio particle editors. `plugins/studio-tiso-*/runtime/` retains the catalogue renderer dependencies used by the portfolio editor.

## Production sources

| Component | Origin |
| --- | --- |
| Studio Persistent SoundCloud 1.19.30, Cassiopeia and shared catalogue runtimes | [tiso-iisa-semplice at 358794d](https://github.com/emgrafica/tiso-iisa-semplice/tree/358794dd3edf60f79dd8b7236158a9f72effa426) |
| Expo ’67 1.0.8, seasonal and landscape companions | [particle-landscape-generator at b2a257b](https://github.com/emgrafica/particle-landscape-generator/tree/b2a257be0b79e962efedbe44e0904fc5bbe1ede3) |

`plugins/studio-persistent-soundcloud/` preserves the deployed WordPress plugin byte for byte, including its PHP integration, the shipped GPU bundles, the Buddhabrot and Vitruvian assets, and the licence notices. The standalone build copies browser assets into `dist/` and omits PHP. `landscapes/wordpress/` preserves the related WordPress integrations for reference.

`renderer-source/v1.18.3/` contains the newest editable GPU renderer source recovered from the original publication archive. The live renderer includes subsequent changes and runs from the shipped `gpu-evolution.js` bundle. Rebuilding the exact live bundle from equivalent unbundled source has not been verified. See the [renderer source notes](renderer-source/README.md) for scope.

## Persistent player for websites

The original idea, for any website: a SoundCloud, Apple Music or Bandcamp stream, or the site's own audio, keeps playing as visitors move between pages. One script tag adds it. See [docs/persistent-player.md](docs/persistent-player.md); the demo is at `/demo/`.

## universalis.music

`npm start` runs the product site, accounts and the browser player (see [docs/site.md](docs/site.md)). Build the player first with `npm run build:play`.

## iPhone and iPad app

`ios/` holds the Universalis app. `npm run build:ios` builds the renderer bundle it hosts, adding a native bridge (`app/native-bridge.js`) and leaving out the SoundCloud player and the third-party catalogue. See the [iOS README](ios/README.md) for building, and [docs/ios-app.md](docs/ios-app.md) for the product, licensing and music-service decisions.

## Validation

Run `npm test` to check a clean standalone build with no WordPress or media import. Run `npm run build` to produce the static site.

## Galleries

Seven demo galleries in seven graphic-design styles, and a manager for creating your own: see [docs/galleries.md](docs/galleries.md). Locally: `PORT=3100 npm start`, then open http://localhost:3100/galleries/.

## Musica Universalis on websites, and performer mode

The original player, its mixed queue and listening room for any website, and performer mode for producers, bands and DJs: see [docs/embed.md](docs/embed.md).
