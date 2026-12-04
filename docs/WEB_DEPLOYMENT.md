# Getting the web client live

Everything in code is done. What's left is the ZimaOS/Cloudflare Tunnel deploy, which only the account owner can do. Updated 2026-11-13, when accounts, cloud sync and Party mode were removed: the web client is local-only, and each browser keeps its own characters.

## What's already done

- Web build works: [metro.config.js](../metro.config.js) adds `.wasm` asset support and dev-server COOP/COEP headers (`expo-sqlite` on web runs on WebAssembly SQLite, which needs `SharedArrayBuffer`, which needs cross-origin isolation). [src/features/characters/portraitStorage.ts](../src/features/characters/portraitStorage.ts) has a web branch since `expo-file-system` has no web implementation.
- Deploy files for a self-hosted ZimaOS + Cloudflare Tunnel setup exist: [Caddyfile](../Caddyfile), [Dockerfile](../Dockerfile), [docker-compose.yml](../docker-compose.yml).

None of this has been tested on a real deploy yet — do that as you work through the steps below.

## 1. Test locally

```
npx expo start --web
```

Open it in a browser, create a character, reload the page, and confirm the character is still there.

Known gap: the dev server's COOP/COEP headers (from `metro.config.js`) only attach to bundle/asset requests, not the `/` document itself in this Expo CLI version — so `expo-sqlite`'s WASM build may not get a fully cross-origin-isolated page locally. Symptom: writes made in a tight sequence right after a page load (e.g. onboarding's starting-equipment inserts, right after the character row itself) silently don't persist, even though the first write (the character) appears to work. This doesn't affect the production Caddy deploy (step 3), which sets the headers on every response.

Workaround for local web testing: run the dev-server-in-front-of-a-dev-server proxy in [scripts/web-coi-proxy.js](../scripts/web-coi-proxy.js), which stamps the COOP/COEP headers on every response (document included) and forwards Fast Refresh's WebSocket upgrade too.

```
npx expo start --web            # note the port it prints, e.g. 8081
npm run web:coi-proxy           # defaults to proxying :19006 -> :8081; pass proxyPort targetPort to override
```

Then open `http://localhost:19006` in the browser — not the Metro port directly.

## 2. Build the production bundle

```
npx expo export --platform web
```

This writes static files to `dist/`. The `Dockerfile` does this step automatically as part of the image build — you don't need to run it by hand unless you're debugging the export itself.

## 3. Deploy on the ZimaOS box

1. Copy the repo (or at least `Dockerfile`, `Caddyfile`, `docker-compose.yml`, and the full source) onto the ZimaOS box.
2. Create a `.env` next to `docker-compose.yml` **on the box** with:
   ```
   CLOUDFLARE_TUNNEL_TOKEN=<your tunnel token>
   ```
   (Get this from the Cloudflare Zero Trust dashboard → Networks → Tunnels → create or select a tunnel → "Install connector.")
3. Run:
   ```
   docker compose up -d --build
   ```
4. In the Cloudflare Zero Trust dashboard, add a **public hostname** for the tunnel pointing at `http://web:80` (the `web` service's name inside the compose network, port 80 — that's what Caddy listens on).

## 4. Verify

- `curl -I https://<your-domain>/` from anywhere and confirm both headers are present:
  ```
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: credentialless
  ```
  This is the thing local dev can't confirm (see step 1's gap) — it's the real check that `expo-sqlite` will work on the live site.
- Open the site, create a character with a portrait, reload, and confirm both are still there.

## If something's hosted differently later

If you ever move off ZimaOS/Cloudflare Tunnel (a managed static host, a different VPS, etc.), the only things that need to move are the two COOP/COEP headers and the SPA fallback rule — whatever serves `dist/` needs both. The app code is host-independent.
