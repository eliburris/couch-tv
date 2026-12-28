# Entertainment companion API

Local integration service for the modified Couch TV home. Run it on the Debian server with Couch TV's Linux bridge, Jellyfin, Seerr and Immich. Python does not run an AI model; optional OpenAI calls are made in the cloud.

## Deployment checklist (for when the hardware arrives)

1. Use upstream Couch TV's Linux bridge instructions, from this fork's branch, retaining the OEM launcher and documented recovery path. Keep its `bridge.pairing_key` configured and never port-forward port 5400. Make sure the modified home web assets are served by the bridge.
2. Establish private service networking. `compose.yaml` exposes the gateway only on **host loopback**. If these service containers are in separate stacks, join a named shared private Docker network or substitute the actual reachable LAN URLs in `.env`. Do not assume Docker service names resolve across stacks. Bind Docker services securely and use the router/firewall/Nord Meshnet only for approved devices.
3. Copy `.env.example` to `.env`, generate two independent tokens and set a trusted HTTPS origin matching the eventual TV URL. Never commit the filled file. Use a dedicated Jellyfin user with media-library permissions and a user-associated credential instead of a broad administrative key. Seerr must have an explicitly chosen, limited request user ID. Requests are disabled by default. Set a limited Immich credential (album and asset view/play) and explicitly allowlist album IDs. Without an allowlist, no private photos or videos are accessible.
4. Review `compose.yaml`, then on the Debian host run `docker compose up -d --build` from this directory. This gateway is one process and deliberately uses one TV identity and one persistent watchlist; it is not a multi-user identity provider.
5. Configure a **same-origin** trusted HTTPS reverse proxy to serve Couch TV's bridge, plus `/ent-api/*` from loopback 8780. `Caddyfile.example` illustrates routing only. Replace its placeholder hostname/IP, ensure local DNS and TLS trust on the actual TV, firewall the endpoint to approved private devices, and validate the upstream bridge's pairing/authentication and WebView behavior. A trusted certificate is especially important for browser microphone access. Never expose this reverse proxy or debug interfaces to the internet.
6. Open the fork's TV home through the configured origin, open Movies, then Connect server. Enter the pairing token. The gateway issues a seven-day HttpOnly, Secure, SameSite=Strict cookie. All API operations require this session; mutating operations check Origin. Rotate both secrets and restart to revoke all sessions. On logout, the cookie expires. This is a **single-user/TV** sandbox; do not use it for a shared household with independent private profiles yet.
7. Test Jellyfin resume, a known direct-play clip, small photos and a short authorized video. Enable requests only after confirming the Seerr request user's permissions and auto-approval behavior. Enable cloud AI only after adding a separate API credential and budget; the ChatGPT subscription is not an API credit.
8. Cloud voice uses explicit select-to-start then select-to-send, bounded at 15 seconds, Realtime over WebRTC, no wake word. The browser must support WebRTC and microphone permission; the Android launcher may require native permission wiring. Cloud voice dialogue gets no private library data or device controls. Text AI receives only the typed query and limited candidate titles/year/genre, never photo bytes, audio history or viewing progress. Voice and text are off unless explicitly enabled; all spoken output is AI-generated.

## Tests

From this directory, install requirements in a project venv and run `python -m unittest discover -s tests -v`. Tests use a mock HTTP transport. No outside requests, real media or cloud charges occur. The version pins match the development environment, but the Docker build itself has not been executed.

## API contract

- `POST /ent-api/session`, `POST /ent-api/logout`: paired single-TV session.
- `GET /ent-api/health`: configured capabilities, not a live service readiness probe.
- `GET /ent-api/catalog`: page, search, kind and tab; Jellyfin provider identifiers establish ownership, Seerr supplies discovery. Failed/incomplete library scan never means missing.
- `GET /ent-api/title/{id}`, `GET /ent-api/episodes/{id}`, `GET /ent-api/resume`: details, available episodes and resume.
- `POST /ent-api/watchlist`: persistent single-TV watchlist.
- `POST /ent-api/request`: explicit confirmation, verified catalog and library checks, request user, and recent deduplication. Fully missing series can request selected seasons. Partially owned series requests remain a manual Seerr step rather than guessing which seasons are missing.
- `GET /ent-api/albums`, `GET /ent-api/albums/{id}`, `GET /ent-api/photo/{id}`, `GET /ent-api/photo-video/{id}`: only allowlisted shared albums, rechecked for each asset.
- `GET /ent-api/stream/{id}`, `POST /ent-api/progress`: Jellyfin direct file stream with range forwarding and progress reports for the chosen user. No automatic transcode. Actual playback and progress behavior must be tested against the installed server and real hardware.
- `POST /ent-api/ask`, `POST /ent-api/voice`: optional cloud AI text with validated catalog candidate metadata and one-turn Realtime negotiation, bounded and rate limited.

API references: [Seerr discover movies](https://docs.seerr.dev/api/discover-movies/), [TV details](https://docs.seerr.dev/api/get-tv-details/), [request creation](https://docs.seerr.dev/api/create-new-request/), [Immich API](https://api.immich.app/), [Jellyfin API](https://api.jellyfin.org/), [OpenAI WebRTC](https://developers.openai.com/api/docs/guides/voice-webrtc), [Realtime turns](https://developers.openai.com/api/docs/guides/realtime-conversations). Test exact API behavior against selected versions before use.
