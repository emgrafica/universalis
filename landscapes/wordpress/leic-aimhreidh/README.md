# Leic Aimhréidh · A Year in Particles

This WordPress plugin supplies the seasonal artwork on [Profile](https://expo.emgrafica.com/profile) and the [A Year in Particles case study](https://expo.emgrafica.com/project/leic-aimhreidh-a-year-in-particles). The [Fieldnotes night scene](https://expo.emgrafica.com/fieldnotes-1035) runs in the separate Studio Landscape plugin and links to the seasonal case study.

The four source PNGs share a 2000 × 1500 frame. Profile starts with Spring particles while the rest of the seasons load. The cover grows to show the full landscape at page width above the controls. The case study opens in full screen with a compact playback row. Opening Controls reveals the editor, waveform and season markers. The waveform uses swatches from the IISA Phasianus profile and supports mouse, touch and keyboard scrubbing.

From the repository root, run `python3 -m http.server 8760 --bind 127.0.0.1 --directory wordpress` and open `http://127.0.0.1:8760/leic-aimhreidh/scene/` for a standalone preview.

To package a release, run `zip -r leic-aimhreidh.zip leic-aimhreidh` from the `wordpress` directory. Upload the ZIP as an update to the existing Leic Aimhréidh plugin. The case study's Semplice code module contains a versioned iframe URL and a standalone artwork link. Update both version parameters when publishing a release.
