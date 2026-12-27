# The Mending Hour

**Version 0.1** by Bihune Games

A quiet repair game for the browser. After dark, people in a small harbour town leave broken things at your door. Take them apart, clean them, put them back together, and decide which marks deserve to stay.

No libraries and no build step. Rendering is plain WebGL2; the objects, textures, sound and music are generated in code, and the studio logo is the only image in the game. A service worker (`sw.js`) makes it installable and playable offline.

## How it plays

1. Read the letter and take the piece to the bench.
2. Take it apart with the screwdriver. Some parts hold others down.
3. Brush off the dirt, then sand away the rust. The last crumbs fall off by themselves.
4. Under the dirt, every piece hides something its owner did not mention. Leave it, or let it go. The owner answers either way, and neither is wrong. You can change your mind until it is gone.
5. Paint what you like, or nothing.
6. Fasten everything back on, compare before and after, and give it back.

There is no clock, no money and no way to fail. This version has three pieces: a harbour lamp, an alarm clock and a tin boat.

## Controls

| Action | Mouse | Touch | Keyboard |
| --- | --- | --- | --- |
| Use a tool | Drag on the piece | Drag on the piece | |
| Turn the piece | Drag beside it, or right-drag | Drag beside it, or two fingers | Arrow keys |
| Closer, further | Wheel | Pinch | + / - |
| Pick up a loose part | Click it, or its name | Tap | Tab, Enter |
| Screwdriver, brush, sandpaper, paint | Buttons | Buttons | 1 to 4 |
| Tool size | Buttons | Buttons | [ / ] |
| Pause | II | II | Esc |

## How it is built

- `js/mesh.js` builds shapes and gives every texel a position in 3D, so strokes cross seams and corners.
- `js/items.js` holds the pieces: parts, what is fastened to what, hidden marks and letters. Add an object to `ITEMS` for a new piece, and a keepsake in `js/room.js`.
- `js/restore.js` holds the rules: tools, layers, assembly and saves. It does not touch the page, so it runs in the tests.
- `js/gl.js` draws; `js/main.js` ties it together.

Progress is saved in the browser. Add `?debug` to the address to reach the current job as `mending` in the console.

## Run locally

Run `play.bat`, or any web server in this folder (opening `index.html` directly will not work):

```
npx serve
```

When you add or remove files, update the list in `sw.js` and bump its cache version. The version on the title screen is `VERSION` in `js/main.js`.

## Tests

```
node --test
```

The tests rub every part of every piece clean from all sides, so they take about twenty seconds.
