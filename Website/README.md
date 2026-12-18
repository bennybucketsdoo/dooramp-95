# Add Dooramp ’95 to a website

Give Claude **Dooramp95-website.zip** and the message below. The ZIP includes the complete game and can be shared without giving anyone access to the private repository.

## Message for Claude

> Add Dooramp ’95 to my existing website. Extract the attached ZIP and copy `dooramp-95.html` unchanged into the site's public static files. Add a Play Dooramp ’95 section using `embed.txt`. Match the site's styling around the game. Include the responsive CSS and the new-tab link. Keep the game at its original 4:3 ratio inside the frame and allow room around it for touch controls. Adjust both URLs if the site uses a subdirectory. Keep the existing homepage and navigation intact. Test Quick Game, keyboard focus and both phone orientations in preview.

## Files

- **dooramp-95.html** is the whole playable game. Only this file needs hosting. You can double-click it after extracting the ZIP to play it locally.
- **embed.txt** contains the HTML to paste into an existing page. For a component framework, translate the iframe attributes and styles to its syntax.
- **dooramp-95.png** is an optional preview image for a games page.
- **controls.txt** lists touch, keyboard and gamepad controls and scoring rules.
- **update-log.txt** has the short update announcement for your site.

## Installation

1. Serve the game as HTML at `/dooramp-95.html`. For sites with a public folder, the usual destination is `public/dooramp-95.html`. For a plain static site, put the file alongside your homepage.
2. Use a mobile viewport (`<meta name="viewport" content="width=device-width, initial-scale=1">`) in the site head. Add the snippet from `embed.txt` where you want the game. If your site uses a stylesheet, move the included CSS there. Both the iframe and link should point to the hosted HTML file. For a site under `/league/`, use `/league/dooramp-95.html` in both places.
3. In preview, open the direct link and try the embedded game. Click inside it, then press Enter twice for Quick Game. Press Esc to pause, F for fullscreen and Shift + Tab to leave the frame.
4. On a phone, turn sideways. Check that the movement pad and action buttons sit to either side of the court. In portrait the controls fit below the court. Try the new-tab link if your site puts the game in a narrow column.

The game needs JavaScript. Touch controls appear automatically on mobile. Player one can use left click to shoot, right click to redirect and middle click to bobble. Both players can assign mouse buttons in Options → Control mapping. The display scales to phone widths. If the site blocks controller access, keyboard play still works. Settings save locally when browser storage is available.

The game requires no server code, external libraries, original DOS files or GitHub login. If the site blocks inline scripts, use a separate static game page allowed by the site's policy. Keep the game in its own document so its styles and keyboard shortcuts stay inside the player.
