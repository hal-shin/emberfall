# Emberfall

Created by [Hal Shin](https://halshin.com/) at [Overseed AI](https://overseed.ai/).

A full-screen ambience player for a TV, a second monitor, or a quiet corner of your desk. Choose from 13 scenes, nine visual styles and 22 sounds. The fire, weather, and stereo sound evolve on your device. Emberfall plays no recorded audio or video.

![The Lakeside Fire player at twilight](docs/emberfall.webp)

## Start listening

Open [Emberfall](https://emberfall.overseed.ai/). Press **Play with sound** to start listening. After about six seconds, the controls fade out. Tap once or move the pointer to bring them back.

Scroll down or choose **[Browse scenes](https://emberfall.overseed.ai/#scenes)** to see the other scenes in your current art style. Use the palette to change styles or the hearts to save favorites without interrupting playback. Select a scene to return to the player, or use the up arrow beside the current scene or **Esc** to keep listening to it. The filmstrip still scrolls sideways.

Select the **Emberfall** wordmark to open [About Emberfall](https://emberfall.overseed.ai/about). The current scene keeps playing while you browse Hal’s links. **Back to player** or **Esc** returns to the same mix. Press **?** for the player guide.

For a trip or a screen without a server, click the **Emberfall** wordmark and choose **Download for offline use**. Open the downloaded HTML file in a modern browser. The complete player, model, fonts, paintings, and sound engine are inside. No account, API key, subscription, or internet connection is needed during playback.

## Make a mix

- **Sounds** lets you layer up to six sounds. Select a layer’s name to swap it, adjust its level, or mute it independently. New layers start quietly. Swapping a layer keeps the lower of its current volume and the new sound’s starting level.
- **Solo** lets you hear one layer at its current level. If the sound comes and goes, the player brings its next phrase forward. Select **Full mix** or close the mixer to hear the others again.
- Turn on **Keep sounds across scenes** to carry one mix through the gallery. Turn it off to restore each scene’s own sounds. **Reset** restores the current scene’s default sound layers, leaving the picture and master volume alone.
- **Visual style** opens nine previews for the current scene. Choose a style, adjust brightness and the main effect, or rotate scenes every 5, 15, 30, or 60 minutes. Rotation waits while you browse the grid or use a panel.
- **Pixel art** defaults to Fine. Choose Classic or Chunky for bigger pixels. Each scene remembers its pixel size, and saved and shared mixes include it.
- **Library** holds favorites and named mixes. A mix saves the picture, style, effect strength, brightness, layers, and individual levels. You can rename, replace, and delete saved mixes. Changes live in this browser’s local storage, which can be separate for each address and offline file.
- **Sleep timer** accepts 1 to 720 minutes. With **Wind down** on, the motion eases over the last ten minutes or the last half of a shorter timer, whichever is shorter. Picture and sound fade to black and silence. Tap to wake the controls. Press Play when you want to start again.

### Try a style

Press **V** to open the picker. With a style in focus, the arrow keys move between previews and Enter applies one. The scene and the sound continue while you compare.

| [Realistic](https://emberfall.overseed.ai/#tokyo/natural) | [Van Gogh](https://emberfall.overseed.ai/#tokyo/oil) | [Pixel art](https://emberfall.overseed.ai/#tokyo/pixel) |
| --- | --- | --- |
| ![Tokyo Rain](public/thumbs/tokyo-natural.webp) | ![Tokyo in oils](public/thumbs/tokyo-oil.webp) | ![Pixel skyline](public/thumbs/tokyo-pixel.webp) |
| **[Woodblock](https://emberfall.overseed.ai/#tokyo/wood)** | **[Watercolor](https://emberfall.overseed.ai/#tokyo/wash)** | **[Paper cut](https://emberfall.overseed.ai/#tokyo/paper)** |
| ![Indigo woodblock print](public/thumbs/tokyo-wood.webp) | ![Washed ink and color](public/thumbs/tokyo-wash.webp) | ![Layered paper](public/thumbs/tokyo-paper.webp) |
| **[Neon](https://emberfall.overseed.ai/#tokyo/neon)** | **[Stained glass](https://emberfall.overseed.ai/#tokyo/glass)** | **[Film noir](https://emberfall.overseed.ai/#tokyo/noir)** |
| ![Electric night](public/thumbs/tokyo-neon.webp) | ![Leaded glass](public/thumbs/tokyo-glass.webp) | ![Black and white film](public/thumbs/tokyo-noir.webp) |

### Try a scene

Each scene has a direct link, such as [/scenes/midnight-library](https://emberfall.overseed.ai/scenes/midnight-library) or [/scenes/corner-cafe](https://emberfall.overseed.ai/scenes/corner-cafe). The shorter links below also work in the offline file. On a different host, append the same fragment to that address.

| Scene                                             | When the controls are visible                                                                  |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [Lakeside Fire](https://emberfall.overseed.ai/#alpine)    | Tap the logs for sparks or the sky for a meteor.                                               |
| [Tokyo Rain](https://emberfall.overseed.ai/#tokyo)        | Tap the skyline to call a train. Keep city traffic in the mix to hear it pass.                 |
| [Stone Hearth](https://emberfall.overseed.ai/#hearth/oil) | Stoke a painted fire. Try [Pixel art](https://emberfall.overseed.ai/#hearth/pixel) for a quieter glow. |
| [Midnight Library](https://emberfall.overseed.ai/#library) | Touch the book to turn a page. Watch dust rise in the light of the reading lamp. |
| [Corner Café](https://emberfall.overseed.ai/#cafe)         | Tap the cup to stir the steam, or the window to send a drop sliding down the glass. |
| [Sleeper Train](https://emberfall.overseed.ai/#train)      | Tap the window to cross a bridge. The wheels echo as the lamps go by. |
| [Amalfi Sunset](https://emberfall.overseed.ai/#coast)     | Touch the sea and watch the sunset reflection break apart.                                     |
| [Fern Hollow](https://emberfall.overseed.ai/#forest)      | Shake leaves loose above the waterfall.                                                        |
| [Northern Lights](https://emberfall.overseed.ai/#aurora)  | Send a shooting star over the fjord.                                                           |
| [Kyoto Spring](https://emberfall.overseed.ai/#sakura)     | Release petals from the canopy or draw ripples on the pond.                                    |
| [First Snow](https://emberfall.overseed.ai/#snow)         | Stir up a flurry.                                                                              |
| [Blue Drift](https://emberfall.overseed.ai/#jellies)      | Light up plankton near the jellyfish.                                                          |
| [Stardust](https://emberfall.overseed.ai/#galaxy)         | Tap the nebula for a shooting star.                                                            |

**Pause motion** freezes the picture independently of the sound. Emberfall remembers your choice. With reduced motion enabled on the device, each visit starts still. You can resume gentle motion for this visit. Interactive bursts and lightning stay off. The first tap when controls are hidden only reveals the controls.

### Another screen

On the hosted player, choose **Library → Share current mix**. Copy the link or scan the QR code. Both devices need access to the same server. A link captures the settings of the mix, so the receiving screen starts with fresh motion. Each listener retains control of volume, mute, and sleep. Use **Save mix** to keep a shared mix after changing scenes.

The QR code is generated locally. The settings live after `#` in the URL and never reach the server. Local file paths, saved names, and favorites stay on the original device. The offline file has no share button.

### Keyboard

| Action                            | Shortcut |
| --------------------------------- | -------- |
| Play or pause                     | Space or Enter |
| Previous or next scene            | ← or →   |
| Adjust volume                     | ↑ or ↓   |
| Browse scenes, return to player    | Page Down, Page Up |
| Mute or unmute                    | M        |
| Sounds, visual style, sleep timer | S, V, T  |
| Favorite, library                 | L, B     |
| Hide controls, full screen        | H, F     |
| Scene interaction, alternate action | I, Shift + I |
| Help, close                       | ?, Esc   |

Choose **About → Player guide** to turn off single-key shortcuts for speech input, or to use the current scene's actions as buttons. The guide stays available when shortcuts are off.

For a TV browser that sends keyboard events, use **OK** (Enter) to start or pause, **Left** and **Right** to change scenes, and **Up** and **Down** for volume. OK still activates a focused button. The controls enlarge automatically on high-resolution screens.

## How it works

1. A [small neural network](src/engine/weather.ts) generates correlated changes in wind, intensity, movement, and detail. It samples fresh noise and overlaps short and long changes to keep the scene continuous. The [training script](scripts/train.py) uses 32,768 synthetic sequences and exports quantized weights. Inference runs entirely in the browser.
2. [WebGL 2 shaders](src/engine/shaders) and [particle simulation](src/engine/motion.ts) render the movement. Eleven scenes use still, AI-generated scenery. The light, flames, weather, and water change independently. Blue Drift and Stardust are drawn entirely in code. See the [original landscapes](docs/artwork.md) and [indoor paintings](docs/rooms.md) for the artwork, portraits and prompts.
3. The [stereo synthesizer](public/audio/engine.js) generates all 22 sounds from scratch. Droplets, passing tires, sheets of paper and the rim of a coffee cup each have a different sound. The café blends 16 synthesized voices into an indistinct murmur without recording speech. Neural controls shape the timing, intensity and stereo field. White noise gives a bright hiss, pink noise sounds softer, and brown noise is a low, steady rumble.
4. The renderer adapts its resolution to available frame time. A hidden tab stops drawing while its sound continues where the browser permits. The sleep fade uses the audio clock, so it can finish while the tab is hidden.

Each mix has a main sound. Brief details wait for an opening, so a wind chime can ring out before a bird starts singing. Changes of scenery take 2.4 seconds to crossfade. Manual edits take 0.6 seconds. The mixer reserves extra headroom for loud combinations based on the fader levels. A sharp crackle never turns down the whole scene.

A current browser with WebGL 2 gives the fullest picture. Canvas 2D provides simpler effects if graphics acceleration is unavailable. Audio runs in an AudioWorklet where supported. On plain HTTP, the player [schedules fresh samples](src/engine/buffered.ts) about a third of a second ahead on the audio clock. This keeps sound continuous through brief drawing delays. If the browser stalls longer, the sound fades out and back in when playback can resume. **Keep screen awake** depends on browser and power settings. A plain HTTP home network address often lacks this feature. Full screen and background audio also depend on the device.

## Development

Use Node 24 and pnpm 10.33.0. Packages are pinned, and the workspace retains a seven-day release age gate.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

- `pnpm check` type-checks the app. `pnpm test` exercises the model, timing, particles, settings, links, and audio.
- `pnpm build` creates the static site in `.work/dist`, including the offline download. `pnpm portable` also places `Emberfall.html` at the project root.
- `pnpm thumbnails` rebuilds the gallery from real frames using Chrome and `cwebp`. Pass style IDs to regenerate a subset, for example `pnpm thumbnails wood glass`. Only this capture process fixes the scene seed and clock.
- `node scripts/web-art.mjs` encodes full-resolution AVIF backgrounds from the original PNGs with `avifenc`. `pnpm thumbnails --previews` renders the light gallery tiles, loading stills and social images with Chrome, `cwebp` and ImageMagick. These web-only files stay out of the offline download.
- `node scripts/benchmark.mjs` measures audio rendering in 128-frame blocks for silence, fire, the café, six layers, and a stress test with all 22 layers.
- `node scripts/levels.mjs --check` uses FFmpeg to measure three different one-minute runs of each default mix at the initial volume, before the browser’s final compressor. It checks that scene averages stay between −35 and −32 LUFS, the loudest and quietest averages stay within 2 loudness units, and sample peaks leave at least 12 dB of headroom. Omit `--check` for just the report.

### Browser checks

The default test configuration uses an installed Chrome plus Playwright’s WebKit and Firefox. If Chrome is unavailable, install Playwright Chromium as well and set `EMBERFALL_CHROMIUM=1`.

```sh
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.work/browsers"
pnpm exec playwright install webkit firefox
pnpm portable
pnpm test:e2e
EMBERFALL_URL="file://$PWD/Emberfall.html" pnpm test:e2e
EMBERFALL_STEADY=1 pnpm exec playwright test -g 'one-minute'
EMBERFALL_SOAK=1 pnpm exec playwright test --project chrome -g 'unattended playback'
```

The ordinary suite starts and stops its own preview server on port 4193 unless `EMBERFALL_URL` supplies a deployed URL. The file test disables networking. The optional checks run a real one-minute wind-down and over five minutes of unattended playback.

### Site audits

The [release audit](docs/audit.md) covers the public site, the home server, load times, search and agent discovery, keyboard operation, contrast and the offline player.

Run `pnpm audit:site` against the built Docker site on port 4187. Lighthouse launches a clean Chrome profile for each mobile and desktop run. It checks performance, accessibility, best practices, SEO and Agentic Browsing on the player and About page. To check another deployment or repeat a run, use `EMBERFALL_URL=http://localhost:4187 AUDIT_RUNS=3 pnpm audit:site / /about`. Reports and a machine-readable summary land in `.work/audit/`. Compare the same address and device profile across runs. An HTTP-only LAN deployment incurs the two HTTPS deductions.

Use `AUDIT_RUNS=3 pnpm audit:startup` for a separate timing check on a 390 × 844 screen at 1.6 Mbps and 150 ms latency. It measures first contentful paint and the first live WebGL draw on both fresh and repeat visits. The same `EMBERFALL_URL` setting works for scene URLs.

Use `pnpm audit:accessibility` for the axe checks across the player, panels and reduced-motion settings. Use `pnpm audit:contrast` for text over all scene and style combinations on narrow and desktop screens. Both use the same `EMBERFALL_URL` and store detailed results alongside Lighthouse. They exit with an error on violations or incomplete runs. Review axe's inconclusive results separately. A sampled frame cannot represent every moment of a live scene.

### Retrain the model

The trained weights are committed. Training is only needed if you want to change the dynamics.

```sh
docker build -f scripts/train.Dockerfile -t emberfall-train:local .
docker run --rm -v "$PWD/src/engine:/out" emberfall-train:local /out/weather.json
pnpm test
```

## Hosting

### Public site

[emberfall.overseed.ai](https://emberfall.overseed.ai/) runs on Cloudflare Workers with Static Assets. The [Wrangler configuration](deploy/cloudflare/wrangler.json) sets the public hostname and the build uses it for canonical URLs. The public site and the home player have separate deployments. A Git push alone updates neither.

Build from the project root with Docker running. The publisher has its own pinned tooling so the home image stays small.

```sh
pnpm --dir deploy/cloudflare install --frozen-lockfile
pnpm build:public
pnpm --dir deploy/cloudflare exec wrangler deploy --dry-run
```

The Docker `site` target exports the same files as the home build with the public origin. Only `.work/cloudflare/assets` is served. The [build script](deploy/cloudflare/build.mjs) splits the standalone HTML file into 20 MiB pieces to fit [Cloudflare’s asset limit](https://developers.cloudflare.com/workers/platform/limits/). The Worker streams those parts in order from the same release when someone downloads `/Emberfall.html`. A normal visit skips the download. The HTML response headers prevent automatic markup changes that conflict with the player’s script policy.

For a release, use a shell with the Overseed AI account’s `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` set only for Wrangler. Confirm the account, note the current version for rollback and deploy. Cloudflare manages DNS and TLS for this hostname.

```sh
pnpm --dir deploy/cloudflare exec wrangler whoami
pnpm --dir deploy/cloudflare exec wrangler deployments list
pnpm --dir deploy/cloudflare exec wrangler deploy
```

Verify the site from the project root. The final test downloads the full offline player and opens it without network access.

```sh
export EMBERFALL_URL=https://emberfall.overseed.ai
pnpm exec playwright test --project chrome tests/discovery.spec.ts
pnpm exec playwright test --project chrome -g 'live silent preview|portable file that works'
```

If a release fails, restore the previous version with `pnpm --dir deploy/cloudflare exec wrangler rollback <version-id>` and reconcile the source before publishing again.

### Home version

Run `docker compose up --build` and open [the local player](http://localhost:4187/). Docker Compose serves a single static Nginx container with a health check. There is no database. The default address is `127.0.0.1:4187`. Stop with Ctrl+C. On a trusted home network, run `EMBERFALL_BIND=0.0.0.0 docker compose up --build` and open the host’s address on the other device. Set `EMBERFALL_PORT` to change the port.

Set `EMBERFALL_ORIGIN` to the full origin at **build time** for deployments, for example `EMBERFALL_ORIGIN=https://example.org docker compose build`. Change it and rebuild if the host moves. It determines the canonical and social links, structured data, sitemap and agent resources. Device-to-device mix sharing keeps using the address the listener opened. No library entries or personal settings are written to the generated site.

The build renders the home page, About and all 13 scene pages to HTML. A browser without JavaScript can read the scene guides and follow links. The live player needs JavaScript. The server maps extensionless scene links to the matching HTML documents and returns a real 404 for unknown paths. The offline download is built separately before the static pages.

The generated `/robots.txt` points to `/sitemap.xml`. Each document links to its Markdown version, `/llms.txt`, `/catalog.json` and `/.well-known/ard.json`. The catalog lists scene IDs, art styles, sounds, default layers and playable URLs. Use the scene URL to respect the listener's settings, or the default mix URL for a specific starting mix. Neither starts audio automatically.

On secure browsers with WebMCP support, `list_emberfall_scenes` returns the catalog and `create_emberfall_mix_link` returns a URL for a scene, style and up to six unique sound layers. Specify per-layer volume as an integer percentage. Omit the layer list for scene defaults, or pass an empty array for silence. The tools use no saved settings and cannot start playback. The Markdown guide also documents the URL format for agents without browser tools.

For a Linux host with user services, the [included unit](deploy/emberfall.service) expects this checkout at `~/projects/emberfall` and binds to the network. It runs Compose in the foreground and restarts it after a failure.

```sh
cd ~/projects/emberfall
docker compose build
mkdir -p ~/.config/systemd/user
ln -s "$PWD/deploy/emberfall.service" ~/.config/systemd/user/emberfall.service
systemctl --user daemon-reload
systemctl --user enable --now emberfall.service
systemctl --user status emberfall.service
```

After pulling an update, run `docker compose build && systemctl --user restart emberfall.service`. For logs use `journalctl --user -u emberfall.service`. Stop it with `systemctl --user stop emberfall.service`, or disable it with `systemctl --user disable --now emberfall.service`. The host needs Docker access for the service account and user lingering for startup before login.

[Third-party notices](public/THIRD_PARTY_NOTICES.txt)
