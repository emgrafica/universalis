# MU v1.17.1 — waveform visibility and light overlays

Candidate for review, 26 October 2026. Based on v1.17.0; no live deployment.

Added a waveform icon immediately to the right of the track-list button and left of volume. It toggles Hide waveform / Show waveform with aria-expanded, aria-pressed and aria-controls. Hiding removes the waveform row and its spacing; restoring reuses the same waveform component and current playback progress. The choice persists while the existing player remains mounted across website navigation. It does not change the compact controls-only mode.

The particle canvas and approved MU SVG now fill the player as background layers. The black UI surface remains opaque, while the header, timeline, visual controls, transport, waveform row and playlist backgrounds use rgba(0,0,0,0.05). Text, icons and hit targets retain full opacity. Interactive UI layers sit above the visuals, and ResizeObserver watches the player for waveform collapse/expansion. The artwork fallback image remains in its existing reserved stage.

Desktop browser: waveform row 48px → 0px; regular expanded player height 541.59375px → 483.59375px, a 58px reduction including spacing. Computed header, timeline, transport, waveform and playlist backgrounds are 5% black. Canvas fills the interior player bounds. Fullscreen uses the newly available height for the visual. Local preview audio is simulated; live playback/mobile installation review remains required.

Seven core modules match v1.17.0 byte-for-byte. Playback lifecycle tests additionally verify waveform toggling never calls play/pause/seek or replaces the iframe and that progress updates continue while hidden. All existing source, metadata, artwork/depth data and approved animation are preserved.
