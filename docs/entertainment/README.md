# Home entertainment fork — milestone 1

Upstream: Seagey/couch-tv, MIT license retained. Fork base: `133bee65b15c651ba1dbe65385e93659e155e046`. This is a customized home screen for Google/Android TV, not a new operating system or firmware.

## Scope

The six fixed routes are Home, Movies, Shows, Discover, Photos and Cast. The Home route retains Couch TV's clock, scene and continue-watching engine. The fork reuses its existing keyboard, D-pad, OK, Back, settings and profile mechanics. Assistant and settings are quick controls, not dock destinations. Night is the supported home look for this first milestone. No dedicated audio/apps dock; no Home Assistant integration is planned. Existing upstream optional services and native settings are retained, not configured by this change.

Entertainment code is contained in `tv-home/web/entertainment.js` and `entertainment.css`, with the narrow integration in `app.js` and `index.html`. Demo scenery and fictitious catalog art were generated specifically for the project's earlier design prototype.

## Preview

With a complete checkout, run `python3 -m http.server 8766 --directory tv-home/web` from the repository root, then visit `http://localhost:8766/?mock=1`. The upstream mock mode uses synthetic keep-watching history. Use the arrow keys and Enter; Escape simulates Back. Original Couch TV preview remains available at `/?mock=1&couch-original=1`.

Movies and Shows show a local synthetic catalog with available, missing, requested, acquiring and partial states. Filter by Library or Watchlist, select a title, view its availability, add/remove a session-local watchlist entry, and return to the row. Request/play actions explicitly do not execute. Discover browses fixtures, Photos shows sample scenery, Cast and Assistant explain unconfigured capabilities. A non-mock launch shows no fabricated catalog, unverified casting status, and no microphone activity.

## Validation

Run `node --test tv-home/tests/entertainment.test.cjs` and `node --check tv-home/web/app.js`. The interaction tests use a stubbed DOM; these are not full browser, WebView, Android build or hardware tests. A real 16:9 browser and Android remote test is the next gate. Upstream scenes and optional settings still need visual/regression validation.

## Next milestones

1. Calibrate the launcher and catalog at 1080p and 4K; test D-pad, Back, focus restoration and screen safety in a real browser and Android WebView. Add search, filters, collections, season/episode pages, and persistent per-profile watchlists.
2. Add a small authenticated LAN API boundary on the Debian Docker server (Jellyfin library/progress, Seerr requests, Immich albums). Jellyfin is authoritative; catalog ownership and actual file-format metadata must remain distinct. Never expose keys in the TV bundle.
3. Verify native playback support and service handoff, Google Cast availability, photos privacy, cloud-only push-to-talk and cloud recommendations. Wake word is contingent on the actual device.
4. Finish server plan: Debian bare metal, SSD + 8 TB drive, Docker Compose, Jellyfin, Sonarr, Radarr, Seerr, Prowlarr, Bazarr, Jellystat, Immich, Audiobookshelf and Nord Meshnet. No local AI or Home Assistant. Keep remote access limited to authorized devices; do not forward bridge/debug ports to the public internet.

Do not install on a TV or change its OEM launcher until hardware and restore steps have been verified and approved.

## Milestone 2 — media interface and server adapters

The development branch now also includes the companion gateway in [entertainment-server](../../entertainment-server/README.md). The six-page interface uses a 16:9 safe-area layout, a resume shelf, search, genre and availability filtering, paginated catalog results, status-aware details, a session demo and server-persistent watchlist, season/episode browsing, explicit movie and fully missing-series request confirmation, album/video browsing, a direct-play WebView player, and opt-in cloud text/voice.

The previous disconnected state now offers device pairing. Real services **are not presently connected**. The app's real-mode server paths require a same-origin authenticated HTTPS deployment, an explicit dedicated TV identity and authorized service credentials. Demo mode requires none. On a complete checkout run the preview command above. The original Couch TV look remains available using `couch-original=1`. The TV-side controls consume the same code in either mode; real mode never falls back to invented media. The current home CSS is scaled to 1080p/4K using viewport-relative tokens; actual visual calibration is still pending.

Test results: Node syntax and seven initial node tests, and eight server adapter tests with mock upstreams. No Docker build, Android build, full browser render, real media service, cloud call, Google Cast session, or hardware microphone was verified. Advanced playback formats, native Media3/Jellyfin handoff, technical statistics, full season availability reconciliation, native voice permission, wake word, and hardware casting remain future validation/tasks.

Important: one configured user identity and limited allowed photo albums; no Home Assistant, no dedicated audio page, no local AI. Private profile isolation is not implemented, so use only a single authorized TV account until it is added.

## Owner-selected Couch TV Studio design

The exact Studio export is stored in `couch-night-design.json`. Entertainment mode uses that design as its default if the home has no configured design. Couch TV's renderer owns the clock depth, classic dock, original scene and glass artwork, typography, focus behavior and Keep watching card layout. The custom route icons and title/progress data use the native tile structures. The private browser preview bundles the original 1080p scene assets and fonts; the full checkout has the higher-resolution variants. The browser preview uses sample media, with no live services connected.
