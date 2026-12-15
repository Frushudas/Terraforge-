# Terraforge

Terraforge is a single-player browser game about exploring a continuous underground, mining minerals, and building a worksite that processes what you dig. [Development changelog](./CHANGELOG.md)

[Play Terraforge on GitHub Pages](https://frushudas.github.io/Terraforge-/)

Choose a saved world from the title screen or give a new world a name. Each world keeps its own terrain, gear, Credits, and research. A save from an earlier release appears as **Legacy World**. Use **Rename** to give it a name and **Pause → World Menu** to switch worlds.

## Play locally

Switch to the branch you want to test, then run `npm start` from the project directory and open [localhost:3000](http://localhost:3000/). The server uses Python 3 and serves the files in the current checkout. Run the simulation tests with `npm test` using Node.js.

A Cloud workspace preview is available while its server is running. Publish the project to GitHub Pages when you need a persistent address.

| Action | Keyboard and mouse |
| --- | --- |
| Move | A/D or the left and right arrow keys |
| Climb a ladder | W/S or the up and down arrow keys |
| Sprint and jump | Shift and Space |
| Aim and mine | Point and hold the left mouse button |
| Interact with a nearby shop, machine, or rig | E |
| Toggle Build mode | B |
| Apply the selected construction action | Right-click or right-drag |
| Rotate construction, toggle Replace, or toggle Remove | R, V, or X |
| Pulse the equipped mineral scanner | Q |
| Select a hotbar slot | 1–8 |
| Inventory | Tab |
| Pause or close a panel | Esc |

On a tablet, drag the joystick to move, climb, or steer. Hold **Mine** with a second finger to cut toward the joystick or facing direction. Tap the world to aim at a specific tile. Approach a storefront, machine, or rig and use the on-screen interaction control. Open **Build** to place structures or route cables. Change input modes in Settings.

## Mine and trade

Hold Mine on a reachable tile until it breaks. The ladder at Rustwater reaches copper and other shallow seams. Bring recovered samples to the **Ore Exchange** in Rustwater or **Junction Assay** in Highland Junction and sell them for Credits.

**Rustwater Supply** sells the iron pick for 40 Credits. **Highland Forge** also stocks the steel pick for 165 Credits. Upgraded picks work harder formations and speed up excavation. The wallet shows the full Credits balance, and the Upgrade Catalogue lists equipment costs and research separately.

## Build a worksite

Each world receives a starter kit of blocks, platforms, ladders, lamps, and a storage crate. Open the **Build** catalogue to choose a piece by category. Switch between **Place**, **Replace**, and **Remove**. Replace swaps a constructed foreground tile and returns the old kit. Right-drag on a computer or drag on the world with touch to build across adjacent tiles. A touch tap aims and the **Place** button applies the current action. Removing machinery requires confirmation.

**Frame & Rail** sells additional materials. Rotate vehicle ramps to match the slope, stack door panels and use **Interact** to open them, or place a background wall behind machinery. Protect underground rooms from earthquakes with bracing.

## Process minerals

Buy machinery from **Foundry Supply** in Rustwater, or visit **Mill Supply** in Highland Junction for advanced equipment. Place a Pebble miner over a vein and line up the machines in the direction of travel.

**Pebble → Conveyor → Jaw crusher → Batch furnace → Storage crate**

Put a coal generator near the basic machines and fuel it with **Load 1** or **Load stack**. Wire higher-tier equipment to power with the required cable grade. Use **Collect** at the crate to take the finished material and sell it at an ore exchange. Advanced refineries increase the value of fired goods.

**Pause → Factory Monitor** shows machine locations, power, and bottlenecks. The Ore Washer feeds the Industrial Smelter, and the Alloy Foundry combines ingredients such as copper and tin ingots into bronze. Load an Automatic Maintenance Station with spare bits and place it beside a miner.

Production pauses while the game is paused, hidden, or unfocused, and after two minutes without input. For optional production between sessions, enable **Settings → Offline factory production** in the current world. On reopening, it runs up to 10 minutes with stored fuel, inputs, and capacity.

## Drive a mining rig

Visit **Rig Works** in Rustwater to buy a mining rig. Use **Interact** next to one and select **Enter rig**. Steer while holding Mine to cut horizontally. Use Down with Mine to descend, or steer while descending on an articulated rig. Tunnel Borer cuts broad horizontal service tunnels. Laser Miner concentrates power on a single deposit.

The **Machine Parts Shop** sells batteries and replacement drill bits. Use **Fit bit** at the rig or automatic miner when its installed bit wears out. Moving a rig uses its battery and leaves its bit intact.

## Power equipment and lifts

- **Fit and charge batteries.** Buy cells at **Frame & Rail**. Fit a small cell to a handheld drill in Inventory, or fit a compatible vehicle pack while near a rig. Connect a charger to a fueled generator, open its controls, and choose **Charge**. The cell charges during active play and is available to fit when full.
- **Connect power.** Select a cable kit in Build mode and drag from one installed machine to another. Cable grades determine reach, depth, and load. A charger or lift must have a powered route of the required grade.
- **Travel by elevator.** Buy an early elevator at **Foundry Supply** and rail kits at **Frame & Rail**. Place at least two matching stations in a clear shaft, wire them, and choose **Extend rails** at a station. Call the car, steer onto the deck, and select a destination. Light cargo carries the entry rig. Larger and faster elevators are available at **Mill Supply** after research.

## Explore deeper

Buy brighter lamps and geological scanners at the **Survey Station** in western Rustwater. Use Q or tap **Scan** to pulse the equipped scanner. The markers give approximate locations and fade after the pulse. Each scanner needs time to recharge during play. Mounted radar requires a compatible deep rig.

**Highland Forge** sells advanced picks and powered drills for harder rock. Powered drills use removable cells. Heavy cutters can widen an excavation.

## Prepare for earthquakes

The world schedules earthquakes at deterministic intervals of 30–60 real days. Open **Pause → Geology** to see the next date and recent events. Overdue events apply when you open the world. The first earthquake in a legacy world introduces scattered ore deposits in exposed ground.

Buy bracing from **Frame & Rail** and reinforce important rooms in Build mode. The placement preview shows the cells the bracing can protect. Use stronger bracing as you go deeper. Permanent reinforcement is available within the upper quarter of the underground world.

After a quake, open **Pause → Recovery** and choose **Recover all** to return recovered equipment and materials to your pack.

## Research equipment

One completed chapter of any book earns 100 Research Points. Paste the chapter code into **Pause → Redeem Code**. Visit the **Research Center** east of Rig Works to unlock equipment licences. Each licence lists the seller and Credits price, and some late licences also require mineral samples. [Reading code generation](./READING_CODES.md)

Copper Resonance unlocks the Copper Echo for 50 RP and Iron Tracing unlocks the Iron Trace for 55 RP. Signal Calibration improves both. Ore Washing starts a processing route for 55 RP. Silo Dispatch and the Service Gantry add capabilities to your installed factory equipment.

The source registries list equipment, construction kits, power hardware, and research requirements. [Equipment](./js/equipment.js) · [Industrial kits](./js/industry.js) · [Power](./js/power.js) · [Research](./js/research.js)

## Save and move a world

Terraforge saves the current world locally during play. Choose **Pause → Save** to commit progress or **Export Save** to download that world as `terraforge-save.json`. Import from the title screen to keep it as a separate world. Use **Restore Backup** to restore the current world's backup. [Save format and migrations](./SAVE_FORMAT.md)

## Host on GitHub Pages

Publish the repository root as the Pages source. All game URLs are relative, so the same files work at a site root or under a repository path. Publish later releases to the same Pages source to retain the website address and browser save location.

On iPad, open the HTTPS Pages site in Safari and use **Share → Add to Home Screen**. Visit once online so the service worker can cache the app. Further visits can run without a network connection. Browser storage holds the save on that device. Physical iPad and Safari Home Screen verification is pending.

When releasing changes to cached files, update the version and maintain the asset list in `sw.js`. After visiting the updated site online, close all open Terraforge tabs or Home Screen windows and reopen the same address to activate the new app shell. The browser upgrades older saves when they load. [Save format and migrations](./SAVE_FORMAT.md)
