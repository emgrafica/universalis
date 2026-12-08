# Universalis persistent player

The original Musica Universalis idea: a website's music keeps playing as visitors move between its pages. This drop-in script brings that to any website, with SoundCloud, Apple Music, Bandcamp or the site's own audio files.

## Add it to a site

```html
<script defer src="https://www.universalis.music/assets/universalis-player.js"
        data-source="https://soundcloud.com/artist/sets/playlist"></script>
```

Put the same tag on every page. `data-source` can be:

| Source | What to paste |
| --- | --- |
| SoundCloud | Any track or playlist link |
| Apple Music | Any song, album or playlist link from music.apple.com. Subscribers who sign in hear full tracks; everyone else hears 30-second previews. |
| Bandcamp | The link from **Share / Embed → Embed this album** (it starts `https://bandcamp.com/EmbeddedPlayer/`), or the whole embed code |
| Your own audio | An `.mp3`, `.m4a`, `.ogg`, `.wav` or `.flac` file on the same website |

Each service plays in its own official player, with its branding and controls.

## How playback survives navigation

The player lives outside the page `<body>`. When a visitor follows a link within the site, the script fetches the next page and swaps the body in place, so the player is never reloaded. Back and Forward work the same way.

These load normally, so they stop the music:
- links to other websites
- links with `target`, `download` or `data-universalis-reload`
- pages that include `<meta name="universalis-player" content="off">`

Site scripts that set things up on page load can listen for the swap:

```js
addEventListener('universalis:navigate', event => {
  if (event.detail.phase === 'after') setUpPage();
});
```

Scripts inside the new page's body run again after each swap. A script file that already ran is not loaded twice.

## Visuals

The current level, from 0 to 1, is available three ways:
- the CSS variable `--universalis-level` on `<html>`
- `UniversalisPlayer.level`, or a callback registered with `UniversalisPlayer.onLevel(callback)`
- `universalis:level` events on `window`

Where the level comes from:
- **SoundCloud:** the track's real waveform at the current playback position.
- **The site's own audio files:** measured live from the sound.
- **Apple Music and Bandcamp:** these players don't share their sound with the page. The visuals drift gently, and visitors can choose **Use the microphone** to have them follow the sound in the room.

## Script API

```js
UniversalisPlayer.load('https://music.apple.com/…')   // switch source → { ok, service } or { ok: false, error }
UniversalisPlayer.navigate('/about/')                  // go to a page without stopping the music
UniversalisPlayer.playing                              // true while SoundCloud or a file plays
```

## Rules we keep

- **The services' own players stay intact.** No overlays, no hidden players, and no ads placed around a third-party stream.
- **It isn't a streaming service of its own.** SoundCloud's terms ask that its players aren't used to create one; this script plays a site's own programme in SoundCloud's own player.

## Demo

`/demo/` on universalis.music is a fictional four-page gallery site, Meridian Hall, that uses the player. Pick a service, press play, then move between the pages.
