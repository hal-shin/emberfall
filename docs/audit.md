# Emberfall release audit

Tested on December 16, 2026 UTC. The release was `470101e`. The baseline was `996006d`.

The home deployment is reachable on the local network. Search engines and agents outside that network cannot crawl it. Public indexing and search placement remain untested.

## Load speed and discovery

The mobile player transferred **513 KiB** on a fresh load, down 56% from 1,169 KiB. Largest contentful paint (LCP) went from 3.77 s to **0.81 s**. The mobile performance score increased from 89 to 100, SEO from 92 to 100 and Agentic Browsing from 50 to 100.

These are lab measurements from Lighthouse 13.7.0 in Chrome 159.0.8154.59. Each run used a fresh browser profile on the same Mac. Mobile and desktop refer to the Lighthouse presets. The baseline used one run per device on the same home server. The updated player, About and Corner Café numbers below are medians of three runs each. The other 12 scenes had one run per device.

| Page | Profile | Performance | Accessibility | Best Practices | SEO | Agentic Browsing | LCP | Blocking time | Transfer |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Player | mobile | 100 | 100 | 78 | 100 | 100 | 0.81 s | 18 ms | 513 KiB |
| Player | desktop | 100 | 100 | 78 | 100 | 100 | 0.26 s | 0 ms | 651 KiB |
| About | mobile | 100 | 100 | 78 | 100 | 100 | 0.81 s | 9 ms | 502 KiB |
| About | desktop | 100 | 100 | 78 | 100 | 100 | 0.26 s | 0 ms | 597 KiB |
| Corner Café | mobile | 100 | 100 | 78 | 100 | 100 | 0.81 s | 12 ms | 541 KiB |
| Corner Café | desktop | 100 | 100 | 78 | 100 | 100 | 0.26 s | 0 ms | 682 KiB |

All 15 pages scored **100 for performance, accessibility, SEO and Agentic Browsing** in every mobile and desktop run on the home server. Cumulative layout shift was zero throughout the 42 release runs.

The first round of scene tests exposed unnecessary thumbnail downloads when a link opened near the end of the gallery. After the fix, mobile LCP fell from 2.52 s to 1.13 s on Stardust and from 2.05 s to 1.35 s on First Snow. Each pair compares single runs on the same host.

The [Lighthouse data](lighthouse.csv) includes four baseline runs, 42 runs before the gallery fix (`5ad2603`), 42 release runs on the home server and six release runs on localhost.

The home server uses plain HTTP. The two Best Practices deductions were for HTTPS and HTTP redirection. On localhost, the same build scored 100 for Best Practices across the six mobile and desktop checks on the player, About and Corner Café. Browsers treat [loopback addresses as trustworthy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts). Only the home-server scores describe the deployed address.

### From first paint to a moving scene

On the home server, the first content appeared in **0.88 s** and the first live draw in **3.50 s**. With cached assets the first live draw took 0.25 s. These are medians of three visits per condition. The earlier cold reference run recorded 2.83 s and 8.01 s respectively.

The loading image can appear before animation starts. A separate Chrome test measured first contentful paint and the first WebGL draw on a 390 × 844 screen at 1.6 Mbps download and 150 ms latency. It used the Mac’s CPU. Across the three cold visits, first content appeared at 876 ms and first draw at 3489–3498 ms.

The gallery opens at the requested scene before the application script loads. It fetches the nearby thumbnails for the screen size, then loads more as the listener scrolls. The browser chooses the artwork for its aspect ratio and can fall back to the original image if AVIF decoding fails. No audio engine or standalone download is requested on entry. The server compresses HTML, CSS, JavaScript and machine-readable documents. The test revalidated HTML and versioned media with HTTP 304 responses.

### What search engines and agents can read

- Verified the 15 canonical pages from the sitemap, 84 linked URLs, six redirects and four missing URLs on the running server. Every page has its own title, description, social image, structured data and Markdown version. The player and scene guides are present in the initial HTML. See [Google's JavaScript search guide](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics).
- Checked `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/.well-known/ard.json` and `/catalog.json` against the app. The [Lighthouse Agentic Browsing score](https://developer.chrome.com/docs/lighthouse/agentic-browsing/scoring) measures technical support for agents. It cannot predict whether a particular assistant will recommend Emberfall.
- In a separate [WebMCP](https://developer.chrome.com/docs/ai/webmcp) test on localhost with experimental Chrome features enabled, both read-only tools worked. The catalog returned 13 scenes, nine styles and 22 sounds. A link for Corner Café opened in Woodblock with rain on glass at 40% and cups at 10%. Playback stayed silent and the original local settings were unchanged. Agents without these browser tools can use the Markdown and JSON resources.

## Accessibility

The initial keyboard audit passed 47 of 62 assertions. The release passed **63 of 63** in 23 scenarios, including a new check for disabling single-key shortcuts. Keyboard focus follows dynamic mixer and library controls. Arrow keys scroll Help without changing playback. Motion can stop separately from sound and stays still on entry if the user prefers reduced motion.

- **46 interactive axe scans** found zero definite violations and zero page errors. Axe 4.14.1 ran its tagged WCAG A and AA rules through 2.2 plus best practices. It left 568 text instances for contrast review. Each was measured against the rendered background with the scene frozen after inspection.
- **234 scene views** covered all 13 scenes and nine styles at 1280 × 800 and 320 × 568. All 1,638 sampled player text areas met their thresholds. Across those and the 568 follow-up samples, the lowest observed ratio was 6.57 to 1. The checks use [WCAG’s minimum ratios](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) of 4.5 to 1 for ordinary text and 3 to 1 for large text.
- **30 static views** covered every page at both sizes with application scripts disabled. Axe reported no definite violations. Its remaining navigation and contrast questions were checked separately. Each had a main landmark, navigation and a single first-level heading. All 468 links across these views were reachable with Tab in document order. The audit also checked 614 rendered text areas, with no contrast failures. The test driver enabled its measurement scripts after loading the static documents and checked that the app had not started.
- **Additional checks** covered both light and dark forced colors, increased letter, word and paragraph spacing, windows down to 320 × 200, a 4K layout and touch controls. Keyboard testing included mixer edits, favorites, saved mixes, sharing, timer controls, panel focus and returning from About.

These checks sample particular frames of a changing scene. They cannot establish full WCAG conformance or replace testing by people who use screen readers. No physical phone, TV or screen reader was used for this audit.

## Playback and regression checks

All 48 unit tests passed. Playwright passed 112 checks against the hosted build and 101 against the standalone HTML file with networking disabled. These totals span Chrome, WebKit and Firefox. The suites skip checks that require a particular browser or server. Another 15 targeted checks passed on the home deployment.

During 24 interactions per profile, the longest event-to-paint time was 64 ms on the desktop and 72 ms on a 390 × 844 screen with fourfold CPU slowdown. The sample included Play, mixing, changing scenes and styles, favorites, the timer and About. These values measure visible responses in a controlled test. The audio device can take longer to open.

On the home server, a one-minute wind-down reached a still, silent scene. A separate five-minute playback test observed 80 distinct frames before rotation and a stable canvas count. The final rapid-pause test also checked that a pending audio device closes when playback is cancelled. That case passed four consecutive times in each engine.

## Reproduce the main checks

Use the [browser and audit setup in the README](../README.md#browser-checks) and point these commands at a running Docker release. Run the timing audit separately from the other suites to limit CPU contention.

```sh
export EMBERFALL_URL=http://127.0.0.1:4187
pnpm check
pnpm test
pnpm test:e2e
pnpm audit:accessibility
pnpm audit:contrast
AUDIT_RUNS=3 pnpm audit:startup
AUDIT_RUNS=3 pnpm audit:site / /about /scenes/corner-cafe
```

The audit scripts save raw reports under `.work/audit/`. To check another scene, pass its path to `pnpm audit:site`.
