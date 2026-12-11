# Terraforge

Terraforge is a single-player browser game about exploring and excavating a continuous underground world. The current build covers Stages 1 and 2. See the [development changelog](./CHANGELOG.md) for what is available and what is planned.

## Play locally

From the project directory, run `npm start` and open [localhost:3000](http://localhost:3000/). The server uses Python 3 and serves the game directly. Run the simulation tests with `npm test` using Node.js.

A Cloud workspace preview is available while its server is running. Publish the project to GitHub Pages when you need a persistent address.

| Action | Keyboard and mouse |
| --- | --- |
| Move | A/D or the left and right arrow keys |
| Climb a ladder | W/S or the up and down arrow keys |
| Sprint and jump | Shift and Space |
| Aim and mine | Point and hold the left mouse button |
| Inventory | Tab |
| Pause or close a panel | Esc |

On a tablet, drag across the world to aim. Hold Mine while using the movement buttons to dig on the move. Change input modes in Settings. Landscape leaves the most room for the playfield.

## Stage 2 playtest

Walk beside an exposed patch of ground and hold Mine on a nearby tile. Hold long enough for the crack to spread and the material to break. Check your pack for the recovered resource. The ladder at Rustwater reaches the first mineral seams. Nearby formations vary in hardness, so follow a softer seam when your field pick cannot work the rock.

## Save and move a world

Terraforge saves locally during play. Pause and choose **Export Save** to download `terraforge-save.json`. On another device or hosting address, pause and choose **Import Save** to load that file. **Restore Backup** is available in the pause menu for local recovery. [Save format and migrations](./SAVE_FORMAT.md)

## Host on GitHub Pages

Publish the repository root as the Pages source. All game URLs are relative, so the same files work at a site root or under a repository path. Publish later releases to the same Pages source to retain the website address and browser save location.

On iPad, open the HTTPS Pages site in Safari and use **Share → Add to Home Screen**. Visit once online so the service worker can cache the app. Further visits can run without a network connection. Browser storage holds the save on that device.

When releasing changes to cached files, update `VERSION` and the asset list in `sw.js` as needed. Close all open Terraforge tabs to activate the updated app shell on the next visit.
