# Universalis app: decisions and constraints

Status: first build of the iOS/iPadOS app, December 2026.

## Product

Universalis turns the music people are listening to into live particle art, paired with classic art and design. Listeners use it at home and cast the result to a TV or Apple audio. Galleries license it to present their collections with music they have chosen, as a curator would. The technology that pairs art with music is Emgrafica's IP.

- Platforms: web, iPhone and iPad first; Mac, Apple TV and Vision Pro later.
- Business model: **Free** with family-safe lifestyle ads (no gambling, betting or junk categories), or **Premium**, paid, with no ads.
- Bundle ID: `studio.emgrafica.universalis`.

## Music sources and why

All four requested services restrict what a visualiser app can do with their music, as of December 2026:

| Service | Restriction |
| --- | --- |
| Spotify | The Developer Policy (III.6) bans syncing sound recordings with visual media. Section IV bans advertising and most commercial use in apps that stream Spotify content. The iOS SDK can't be used for commercial streaming integrations. |
| Apple Music (MusicKit) | MusicKit content can't be synchronised with other content, and access to it can't be monetised through payment, ads or user data. |
| SoundCloud | The public API is generally closed to commercial use, and every new app goes through review. |
| YouTube Music | There is no official API. Unofficial clients emulate the web app and break Google's terms. |

So the app never signs in to or reads these services. Instead:

1. **Listen** (main mode): the listener plays music anywhere, and Universalis follows the sound through the microphone, analysed on the device. The audio session mixes with other apps, so music from Spotify, Apple Music and other apps keeps playing on the same phone. Settings has shortcuts that open each service's own app.
2. **My music**: audio files the listener owns, imported from Files and analysed directly.
3. **Galleries** (planned): licensed music supplied by the gallery. Public-domain classical recordings, such as Musopen's, are good candidates, but check each recording's licence first.

Direct integrations need partner agreements with Spotify or Apple. These are worth pursuing once galleries are signed.

## Art

- The Art Institute of Chicago's open-access images are released under **CC0**. The app only requests works the museum marks as public domain, and filters for them again on the device.
- The museum asks for the credit "Artist. Title, Date. The Art Institute of Chicago." The renderer and the gallery both show it.
- The 250-work Expo catalogue includes third-party art. It stays out of the app bundle, as it does in the public repository.
- Gallery collections will be added through a licensing tier.

## Monetisation: still to build

- Ads: an SDK that blocks sensitive categories (gambling, dating, politics and similar), with UMP consent for the EU/UK and App Tracking Transparency. Ads must stay clear of any third-party music.
- Premium: StoreKit 2 subscription or one-time purchase, removing ads.
- App Privacy: the microphone is analysed on the device. Ads will add data collection, which must be declared.

## Who the app is for

The web build stays the product for branded listening rooms and commissions. Labels, DJs, stations and galleries publish their own programmes there, including their own SoundCloud content. The app is for performances, live particle portraits and home listening. That puts three things first:

- **Show on a TV:** with Screen Mirroring to an Apple TV, or a display plugged in, the renderer moves to that screen full size and the phone becomes the remote.
- **Camera particles:** a native camera button, with a choice of front or back camera. The camera points at the room or at a performer while the TV shows the result.
- **Separate strength settings:** one for Listen and one for My music. Listen can be subtle for a voice and strong for a DJ set.

All three are built. They need checking on a device.

## Next steps

1. Device testing (see `ios/README.md`), then a TestFlight build.
2. Frequency bands, beyond overall loudness, to drive more of the renderer.
3. The interactive previews (the Beta orb and the Cassiopeia pentagon) as the app's home screen and scene picker.
4. Premium and ads.
5. Mac (Catalyst or native), then tvOS and visionOS.
6. A gallery licensing tier: a curated collection plus licensed music, managed by the gallery, with the tuning tools as the curator's editor.
