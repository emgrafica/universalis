# Musica Universalis on any website

The original Musica Universalis idea: a website's music keeps playing as visitors move between its pages, in a player that opens into a room of particles moving with the music. One line adds it to an existing site. The site stays as it is.

```html
<script defer src="https://www.universalis.music/mu/mu.js" data-gallery="your-gallery"></script>
```

Put the same tag on every page. `data-gallery` is the gallery's name in the address `universalis.music/g/<name>/`; the gallery manager shows the exact line. Sites without a gallery can pass the configuration inline instead, with `data-config` (see `site/demo/index.html`).

## What visitors get

- **The MU player**, the original one: the orbit launcher in the corner, the tracklist, the waveform, and the compact, expanded and full-screen sizes.
- **One queue across services**: SoundCloud playlists and tracks, Apple Music playlists, albums and songs, Bandcamp albums, and the gallery's own audio and video uploads, played in the order the manager sets.
- **Music that carries on**: links within the site swap the page content in place. The player, its stream and the room are never reloaded.
- **The listening room**: the MU mark opens into the five phases (Alpha Chaos, Beta Universe, Gamma Gaia, Delta Consciousness, Epsilon Mundi), steered by the Cassiopeia star map. The gallery's collection supplies the artwork and particle palette, and its style tints the player.

Add `data-mu-room` to any link or button to open the listening room from it; `data-room="open"` on the script tag opens it on arrival. Links with `target`, `download` or `data-mu-reload`, links to other sites, and pages with `<meta name="universalis-player" content="off">` load normally.

## How each service plays

| Source | Control | Visuals follow |
| --- | --- | --- |
| SoundCloud | Full: play, pause, seek, skip; advances by itself | The track's real waveform |
| Uploads (audio and video) | Full; advances by itself | The file's own waveform, measured in the browser |
| Apple Music with MusicKit | Full; advances by itself. Signed-in subscribers hear whole tracks, everyone else Apple's previews | The microphone, if the visitor turns it on |
| Apple Music without MusicKit, Bandcamp | The service's own player shows in a card; the visitor presses play there, and Next moves on | The microphone, if the visitor turns it on |

Each service plays through its own official player or API, with its own branding and terms.

### Connecting MusicKit

Set three variables on the server (Railway → Variables, or a local `.env` file, which Git ignores):

- `APPLE_MUSIC_TEAM_ID`: the Apple Developer team ID
- `APPLE_MUSIC_KEY_ID`: the ID of a key with Media Services (MusicKit) enabled
- `APPLE_MUSIC_PRIVATE_KEY`: the contents of that key's `.p8` file, pasted any way (with or without line breaks)
- or, instead, `APPLE_MUSIC_PRIVATE_KEY_FILE`: the path to the `.p8` file, which is easiest locally

The server signs 12-hour developer tokens at `/api/musickit/token`. The key never reaches browsers.

## Script API

```js
Universalis.enterRoom()          // open the listening room over the page
Universalis.leaveRoom()
Universalis.navigate('/about/')  // change page without stopping the music
Universalis.player               // the MU player (StudioSoundCloudPlayer)
```

`universalis:navigate` events (`detail.phase` is `before` or `after`) let site scripts set pages up again after each swap. Scripts inside the new page's body run again; a script file that already ran is not loaded twice.

## Performer mode

`universalis.music/perform` is the room for producers, bands and DJs: choose an audio interface, mixer or the room as the input (or play a mix file), then cue the five phases with keys 1–5 or a MIDI controller, cue artwork (A), the camera (C) and a blackout (B), or let the phase move on every 16 to 128 beats. **Open output window** gives a second window with only the visuals, for a projector or screen; it follows the control window.

## How it's built

`npm run build:embed` writes `site/mu/`: the original plugin's browser files, `app/mu-queue.js` (the queue), `app/mu-embed.js` (served as `mu.js`) and their styles. A few exact-text edits let the original player take its tracks from the queue; they are applied to the built copy only (see `queuePatches` in `scripts/build.mjs`), so `plugins/studio-persistent-soundcloud/` stays as deployed. `npm run build:site` builds both the browser player (with performer mode) and the embed; Railway runs it on every deploy.
