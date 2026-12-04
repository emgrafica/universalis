# GPU artwork renderer provenance

Three.js 0.186.1 (MIT) and Motion 14.6.0 (MIT), bundled locally with esbuild 0.28.2. Motion motionValue/animate/threeEffect control Three TSL uniforms. WebGL2 backend is retained for broad browser/local-network compatibility. No external runtime CDN or model download. Build source: gpu-src/art-renderer.js and dispersion-geometry.mjs.

Displacement, seed and turbulence formulae are ported from the original MU Milkmaid v0.3.0 study, scaled from 1.68 to 1.8 world-height units. The standalone prototype is preserved unchanged. This is MU’s adaptation of the Motion/TSL approach, not a claim that Motion supplies a dedicated explosion library.

Original dependencies’ licence notices are stored in vendor/ and gpu-art.js.LEGAL.txt. Preview image/depth assets remain outside the WordPress plugin ZIP.
