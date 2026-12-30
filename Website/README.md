# Add Dooramp ’95 to a website

Give Claude **Dooramp95-website.zip** and the message below. The ZIP includes the complete game and can be shared without giving anyone access to the private repository.

## Message for Claude

> Add Dooramp ’95 to my existing website. Extract the attached ZIP and copy `dooramp-95.html` unchanged into the site's public static files. Add a Play Dooramp ’95 section using `embed.txt`. Match the site's styling around the game. Include the responsive CSS and the new-tab link. Keep the game at its original 4:3 ratio inside the frame and allow room around it for touch controls. Adjust both URLs if the site uses a subdirectory. Keep the existing homepage and navigation intact. Test Quick Game, keyboard focus and both phone orientations in preview.

## Files

- **dooramp-95.html** contains the whole game, including the browser host for private matches. Double-click it after extracting the ZIP to play locally.
- **embed.txt** contains the HTML to paste into an existing page. For a component framework, translate the iframe attributes and styles to its syntax.
- **dooramp-95.png** is an optional preview image for a games page.
- **controls.txt** lists touch, keyboard and gamepad controls and scoring rules.
- **update-log.txt** has the short update announcement for your site.

## Installation

1. Serve the game as HTML at `/dooramp-95.html`. For sites with a public folder, the usual destination is `public/dooramp-95.html`. For a plain static site, put the file alongside your homepage.
2. Use a mobile viewport (`<meta name="viewport" content="width=device-width, initial-scale=1">`) in the site head. Add the snippet from `embed.txt` where you want the game. If your site uses a stylesheet, move the included CSS there. Both the iframe and link should point to the hosted HTML file. For a site under `/league/`, use `/league/dooramp-95.html` in both places.
3. In preview, open the direct link and try the embedded game. Click inside it, then press Enter twice for Quick Game. Press Esc to pause, F for fullscreen and Shift + Tab to leave the frame.
4. On a phone, turn sideways. Check that the movement pad and action buttons sit to either side of the court. In portrait the controls fit below the court. Try the new-tab link if your site puts the game in a narrow column.

The game needs JavaScript. Touch controls appear automatically on mobile. Move with WASD. Right-click to pass, steal or block. Space works for the same actions. With a CPU teammate, control follows the catch automatically. Tap E once, even in midair, for a knee pop. Your player lands, plants briefly, pops the rebound off the knee, catches it and resumes bouncing. Hold left-click for a one or a ground kick for three, or hold Q for a two. Release in green. Configure the keyboard, mouse or gamepad in Options → Control mapping. Quick Game lets you play solo or watch CPU vs CPU. Friends join private rooms in Online, one person per device. The display scales to phone widths. If the site blocks controller access, keyboard play still works. Settings save locally when browser storage is available.

The standalone HTML includes its scripts inline. If the site blocks inline scripts, use a separate static game page allowed by the site's policy. Keep the game in its own document so its styles and keyboard shortcuts stay inside the player. Offline modes work without a connection.

## Private rooms in v2.0 Beta 2

**Internet** is the default for the static website and download. PeerJS Cloud helps browsers find each other for free without an account. The host runs the match in an embedded worker. Players connect directly over WebRTC and may see one another's IP addresses. Share invites only with trusted friends. Use matching game builds on every device and a matching relay if you run one.

Choose **Online → Host Game → Invite**. A website host can share the six-character code or a link to the game page. For example, a game under `/league/` can share `https://play.example.com/league/dooramp-95.html#room=ABCDEF&service=auto`. Serve that HTML path directly so guests can open the link outside the iframe. A host who opened the downloaded file shares just the code. Friends can enter it in **Online → Join Room** on either build.

If the site sets a Content Security Policy, allow `blob:` under `worker-src` and `wss://0.peerjs.com` under `connect-src` for Internet rooms.

Serve the game over HTTPS so participating browsers can verify rejoin credentials during a host change. For local testing use localhost or the downloaded HTML. Keep the game tab open. If the host disconnects during the countdown or match, play pauses while another browser tries to claim the same code through PeerJS. The replacement host continues from the latest shared state and the CPU covers the missing player. Recovery needs another connected browser and access to signaling. A disconnected guest can choose **Online → Rejoin Game** in the same tab if session storage is available. Choosing **Leave Match** releases the spot.

To check a deployment, compare the ping bars in the lobby and on court. They show round-trip delay to the host or relay in milliseconds. Have the host change **Match Settings → Overtime** under League rules and confirm the room shows the new duration. Each player can open **My Settings** in the lobby or match menu to adjust their own controls, sound and display. The match keeps running.

If a network blocks direct connections, use the optional Node relay described in the separate host ZIP's `Hosting.md`. The game served by that relay selects it automatically. Other copies can enter the relay address in **Online → Room Service** or paste its full invite link into **Join Room**. Allow the relay's secure WebSocket origin under `connect-src` and the game page's origin in the relay settings. Enter `auto` under **Room Service** to return to Internet mode.

The relay can transfer hosting to another player while the service stays up. Restarting the service ends the rooms it manages.
