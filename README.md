# Sporecab

An original cavern-taxi lander for 1–4 players. Fly the Puffpod, land gently on pads,
ferry Sporelings where they want to go, and dodge spikes, acid, lasers, urchins and barnacle turrets.

- `npm run dev` to play locally, then `npm run build` for a static build (deploys to Vercel as-is)
- Local co-op: P1 arrows, P2 WASD, P3 IJL (gamepads also work). Extra players press thrust to join.
- Online co-op: click Online Co-op → Host, then share the 5-letter code (WebRTC via PeerJS).
- `npm run validate` checks levels; `node scripts/sim-test.mjs` runs rules tests.

All art is procedural canvas drawing, and the soundtrack is an original WebAudio composition (`src/audio.js`).
