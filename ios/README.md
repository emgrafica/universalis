# Universalis for iPhone and iPad

A SwiftUI app (bundle ID `studio.emgrafica.universalis`, iOS/iPadOS 17+) that hosts the Musica Universalis renderers. Native code handles sound and art. The music comes from the room, so no streaming account is involved.

## Build

1. Install Node.js 22 or newer. Xcode runs `npm run build:ios` as the first build phase. That phase writes the renderer bundle to `ios/Web`, which Git ignores. It also loads `nvm` if Node was installed that way.
2. Open `ios/Universalis.xcodeproj`.
3. Select the **Universalis** target. Under **Signing & Capabilities**, choose your team.
4. Run on a device. The microphone and AirPlay don't work in the Simulator.

## How it fits together

| Part | What it does |
| --- | --- |
| `Renderer/BundleSchemeHandler.swift` | Serves `ios/Web` at `universalis://localhost/` so pages, iframes and fetches share one origin. |
| `Renderer/RendererController.swift` | Owns the single web view and moves it between the phone and a TV. Passes in gallery works, sends audio levels, switches scenes, starts camera particles and opens outside links in Safari. Grants the page the camera only. |
| `Renderer/ExternalDisplay.swift` | When Screen Mirroring or a cable connects a display, gives that screen the renderer full size. |
| `app/native-bridge.js` | Gives the page `window.UniversalisNative`, which takes over `MUAudioResponse.displacement()` so every renderer follows the native level. |
| `app/native.css` | Hides the SoundCloud transport and the web navigation. The app provides its own controls. |
| `Audio/AudioReactiveEngine.swift` | **Listen**: microphone metering, mixed with other apps so their playback continues. **My music**: plays imported files with lock-screen controls. |
| `Audio/MusicLibrary.swift` | Copies the files the listener picks into the app's own storage. |
| `Gallery/` | Public-domain works from the Art Institute of Chicago (CC0), with the museum's requested credit line. |

## Check on a device

- **Listen:** play music in another app or on a speaker. The particles should respond, and the other app should keep playing.
- **My music:** play an imported file, then check lock-screen controls, background audio and AirPlay to a HomePod or Apple TV.
- **Gallery:** pick a collection. Each work should appear with its credit and become particles in the listening room. This needs the museum's images to allow cross-origin access in WebKit.
- **Camera particles:** try both cameras. The first use should show the iOS camera prompt, and the particles should follow the image.
- **TV:** use Screen Mirroring to an Apple TV. The visuals should fill the TV, the phone should show "Showing on your TV" with its controls, and stopping mirroring should bring the visuals back to the phone.
- **Strength:** the Listen and My music sliders should each change only their own source.
- **Scenes:** check Cassiopeia, Expo ’67, Seasons, Fieldnotes and Bearna 1043. Fieldnotes and Bearna should react to the sound.
