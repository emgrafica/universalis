# Portfolio particle editor

This local preview loads the actual landscape, dome and catalogue renderers. It starts with the Cassiopeia size and motion settings and retains each artwork's authored density. The comparison checkbox restores the original rendering while you compare. **Copy settings** exports the shared values as JSON.

Keep the `tiso-iisa-semplice` and `particle-landscape-generator` checkouts next to each other. From the root of the TISO/IISA checkout, run:

```sh
particle_preview_dir=$(mktemp -d)
ln -s "$PWD/tools" "$particle_preview_dir/tools"
ln -s "$PWD/plugins" "$particle_preview_dir/plugins"
ln -s "$PWD/../particle-landscape-generator" "$particle_preview_dir/landscapes"
python3 -m http.server 48746 --bind 127.0.0.1 --directory "$particle_preview_dir"
```

Open [the particle editor](http://127.0.0.1:48746/tools/portfolio-particle-tuning/). Use the same address and browser to recover the slider values saved in that browser. Stop the server with Ctrl+C.
