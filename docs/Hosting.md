# Run an optional relay for Dooramp ’95 private rooms

The website and download default to **Internet**. PeerJS Cloud provides free signaling without an account. The host runs the match in their browser. WebRTC connects players directly and can reveal IP addresses to peers. Invite only trusted friends. A downloaded file shares a six-character code. A website host can also share a link to the current game path, such as `https://play.example.com/games/dooramp-95.html#room=ABCDEF&service=auto`.

Use the Node relay below if a network blocks direct connections or you want to run your own room service. For local play, see `Room server.txt` in the separate rooms ZIP. Deploy the client and server from the same build and update any separately hosted copies together.

## What happens if the host disconnects

Keep the game tabs active. During countdown or gameplay, a host disconnect pauses play while another connected browser takes over. The new host restores the latest shared match state and the players see a fresh countdown. The CPU fills in for the missing player.

- **Internet rooms** depend on a remaining browser registering the same room code through PeerJS. Use HTTPS, localhost or the downloaded game so the browser can verify rotating rejoin credentials. Recovery can fail if signaling is unavailable or no eligible browser remains.
- **Relay rooms** use the running Node process to choose a connected replacement and supply the saved state. The replacement runs the match in its browser. The relay stays at its original address and must stay online.

The **host ZIP** is for the person running the shared service. It contains the game page, a WebSocket relay that routes messages between browsers and an optional HTTPS proxy. A website ZIP alone contains just the game client. The host ZIP does not create a live site or include a domain.

Run **one relay process**. All players in a room must reach that same process. Rooms live in memory, so a restart, update or shutdown interrupts active matches. Disable automatic scaling and sleep while people play. Anyone who can reach the service can create rooms. Share room links privately.

## Start a dedicated site with Docker Compose

1. Choose a hostname such as `rooms.example.com` and point its DNS records at your server. This example assumes Docker with Compose is installed and the server can receive traffic on TCP ports 80 and 443. If an existing proxy already uses those ports, see the next section.
2. Extract the host ZIP into its own directory. Save a copy of `host.env.example` named `.env` there. Replace the example domain on **both** lines. Use only the hostname for `ROOM_HOST` and include `https://` for `ROOM_ORIGINS`.
3. From that directory, check the resolved configuration, start the services and inspect their status.

   ```sh
   docker compose config
   docker compose up -d --build
   docker compose ps
   ```

4. Open `https://rooms.example.com/health` at your own domain. Expect JSON with a `protocol` value matching the release. Open the root page at `https://rooms.example.com/` to play. Use the public HTTPS address when sharing invites. The addresses printed by Node inside the container are local.

The included Caddy proxy handles certificates and forwards both pages and WebSocket upgrades to the relay container. Only the proxy publishes ports. Keep its certificate volume across updates. Run `docker compose logs --tail=60` to inspect startup errors. Run `docker compose stop` after everyone finishes to stop both services.

## Use an existing hosting service

Deploy the extracted directory as **one container** using its Dockerfile. Set `ROOM_ORIGINS` as described below. The image runs Node as an unprivileged user. It uses the host's `PORT` variable, defaulting to `9595`. It includes all application libraries. The first build needs the base image available.

For a Node host without containers, use Node.js 22.18 or later and start the extracted bundle with `node server.cjs --lan --file dooramp-95.html`. The `--lan` flag listens on all IPv4 interfaces. Keep this port private behind the HTTPS proxy. Omit `--lan` when the proxy can use loopback on the same computer.

Configure the public hostname to forward the following paths to that instance.

| Path | Purpose |
| --- | --- |
| `/` and `/dooramp-95.html` | Serve the matching game at the root of the hostname. |
| `/health` | Check process health over HTTP. |
| `/rooms` | Accept secure WebSocket connections and forward the upgrade and original Origin header. |

Keep WebSocket connections open throughout matches. The standalone HTML includes its scripts inline. If the site sets a Content Security Policy, allow the game's embedded worker under `worker-src` with `blob:`. Include the relay's WebSocket origin, such as `wss://rooms.example.com`, under `connect-src`. Allow `wss://0.peerjs.com` there as well to support Internet mode.

## Choose which game clients can connect

`ROOM_ORIGINS` is a comma-separated list of exact browser origins. Include the scheme and any nonstandard port. Leave off paths and trailing slashes. The Compose example requires an explicit list. The Dockerfile alone defaults to a local test origin and downloaded games.

| Clients | Example setting |
| --- | --- |
| Game served at the relay address and downloaded HTML | `ROOM_ORIGINS=https://rooms.example.com,null` |
| Also allow a separately hosted game page | `ROOM_ORIGINS=https://rooms.example.com,https://play.example.com,null` |
| Web only | `ROOM_ORIGINS=https://rooms.example.com` |

Use the origin of the HTML running the game, including the iframe origin for an embed. Allowing `null` also admits other opaque browser origins, such as sandboxed frames. Omit it for a web-only setup. An origin check identifies the requesting web page and does not authenticate a player.

## Set a default relay for downloaded copies and other sites

The game served directly by Node automatically selects that relay unless a custom default was built in. Friends using downloaded HTML or a separate website can set **Online → Room Service** to the same relay address. Enter `auto` to switch back to Internet mode.

To give other copies a shared default relay, use the **source repository** with development dependencies installed. Replace the example hostname and run the following in order.

```sh
npm run build
node tools/standalone.mjs --relay https://rooms.example.com
node tools/package-website.mjs
npm run rooms:package
npm run rooms:host
```

The second command rebuilds the standalone HTML with a public relay origin. It accepts a plain HTTP or HTTPS address without credentials, a path, query or invite code. Use HTTPS for internet play. The remaining commands copy the configured game to `Play`, create the website archive and package the matching relay. An ordinary build omits the custom default. Repeat this sequence for each release.

## Verify with a friend

Open **Online → Host Game → Invite** at the public address. A link should look like `https://rooms.example.com/#room=ABCDEF`. Open it on another device on a different network. Confirm **Join Room**. Change **Match Settings → Overtime** as host and confirm the guest sees the new League duration. Ready up on both devices and start a Versus match. Check that both see the countdown and the same score.

Check the ping bars in the room and on court. Numbers show each browser's round trip to the relay in milliseconds. Try **My Settings** during play. The other player's controls, sound and display should stay unchanged.

To test recovery, disconnect the host browser during play while leaving the Node process up. Check that the remaining browser pauses, becomes host and resumes the same game after a countdown. A disconnected guest can use **Online → Rejoin Game** in the same tab if session storage is available. Choosing **Leave Match** gives up the spot.

In a downloaded copy configured for this relay, enter just the six-character code. Other builds can use the full invite link in **Join Room** or set **Online → Room Service** to the same HTTPS address first. If the page loads but joining fails, check the allowed origin, the WebSocket upgrade at `/rooms` and that both builds use the same protocol.
