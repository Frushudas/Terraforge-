TERRAFORGE — Master Game Development Specification V1.0

1. Project objective

Develop a genuinely enjoyable, long-term, single-player 2D mining, exploration, construction and industrial automation browser game called Terraforge.

The game takes inspiration from:

- Terraria — continuous side-view underground exploration and construction.
- Hydroneer — mining machinery, mineral processing, physical shops and industrial production.
- Roblox mining games — satisfying excavation and increasingly powerful mining vehicles.
- Factorio — interconnected machinery and industrial automation.

Terraforge must have its own identity. Do not copy copyrighted assets, interfaces or source code from these games.

This must be a real playable game, not a website containing buttons that increase numbers. It must not feel like Cookie Clicker, a generic idle game or an educational quiz disguised as a game.

The player should physically explore, excavate, construct, operate machinery, discover minerals and develop an industrial empire.

2. Critical development instructions

Do not repeat the mistake of attempting to build every system simultaneously.

Develop the game incrementally, establishing a reliable gameplay foundation before introducing additional complexity.

For every development stage:

1. Implement the necessary systems.
2. Run available tests.
3. Identify and fix errors.
4. Verify that previously working systems still function.
5. Continue only when the current foundation is sufficiently stable.

Do not replace working systems unnecessarily.

Do not create elaborate menus before the actual gameplay works.

Do not simulate functionality using decorative buttons, placeholder interfaces or fake statistics.

Do not claim features are functional unless they have been implemented and tested where possible.

Use modular, maintainable code that allows future updates without rebuilding the entire game.

If a feature cannot be implemented reliably, report the limitation rather than pretending it works.

3. Technical platform

Terraforge is a browser-based game.

Requirements:

- HTML5.
- JavaScript or TypeScript.
- Canvas-based 2D rendering or another suitable lightweight rendering architecture.
- Responsive interface.
- Desktop and mobile support.
- Safari compatibility, including iPad.
- GitHub Pages compatibility.
- No mandatory backend.
- No mandatory API subscriptions.
- No mandatory user account.
- No internet connection required after the necessary game files have been cached.

Implement Progressive Web App functionality where supported.

The player should be able to open the website in Safari and add Terraforge to the iPad home screen.

Cache all required local game assets for offline gameplay. Avoid relying on external CDN resources at runtime.

The project must be capable of being hosted at one permanent GitHub Pages URL.

Future updates must use the same website address.

Do not hardcode a specific GitHub username or repository path. Ensure the project also works when hosted in a GitHub Pages repository subdirectory.

Do not publish passwords, private information, API keys or credentials into the repository.

4. Fundamental game perspective

Use a continuous Terraria-style 2D side view.

Do not use:

- Top-down gameplay.
- Separate underground floors.
- Discrete mining levels connected exclusively by elevators.
- Menu-based mining.
- Card-based representations of the underground world.

The player must exist physically inside the world.

The underground must be continuously explorable, allowing excavation horizontally and vertically.

Players must be able to dig tunnels, shafts, chambers and large underground facilities wherever the terrain and their equipment permit.

The camera follows the player smoothly.

The world should feel extremely deep and expansive.

5. World generation

Create a procedurally generated world with a deterministic world seed.

Use chunk-based terrain generation and rendering to support large worlds without excessive memory consumption.

Only load, simulate and render world regions that require processing. Industrial machines outside the immediate visible area may use simplified background calculations during active gameplay.

The world includes:

- Surface terrain.
- Hills and open areas.
- Towns.
- Dirt.
- Sand.
- Soft stone.
- Hard stone.
- Mineral deposits.
- Deep geological regions.
- Natural underground caves.
- Rare underground discoveries.

Geological transitions should feel natural. Although materials may have depth-dependent generation rules, there must not be visible artificial divisions into separate mining floors.

The world should become progressively harder to excavate as depth increases.

Establish a very large but finite world depth so that the maximum reinforcement depth can be defined consistently.

Do not allocate the entire world as an enormous uncompressed tile array.

Store terrain modifications efficiently.

6. Player character

The player starts as an independent miner with basic equipment.

Implement:

- Walking.
- Running where appropriate.
- Jumping.
- Falling.
- Gravity.
- Terrain collisions.
- Ladder climbing.
- Equipment usage.
- Mining.
- Construction.
- Machinery interaction.
- Vehicle entry and exit.

Character movement must feel smooth and responsive.

Avoid abrupt grid-based teleportation.

The player must not become permanently trapped because of a collision bug or malformed terrain.

Provide a reasonable recovery mechanism for exceptional situations without allowing unrestricted teleportation to trivialize exploration.

7. PC controls

Suggested default keyboard and mouse controls:

- A/D: horizontal movement.
- W/S: climb ladders or perform relevant vertical movement.
- Space: jump.
- Hold left mouse button: mine targeted terrain.
- Right mouse button: place selected construction item when in building mode.
- E: interact with nearby objects, shops and machinery.
- Tab: inventory.
- Number keys: hotbar selection.
- Escape: pause or close the current menu.

Allow controls to be adjusted where practical.

Mouse targeting must be accurate.

Prevent accidental mining or construction while interacting with menus.

8. Mobile and tablet controls

Mobile controls must be implemented from the initial gameplay foundation, not added as an afterthought.

Provide:

- Virtual movement joystick or directional controls.
- Jump button.
- Mining button.
- Touch-based terrain targeting.
- Interaction button.
- Accessible hotbar.
- Inventory access.
- Separate construction mode.

Support simultaneous movement and mining through multitouch.

Allow targeting a block by touching or dragging on the world, then mining continuously with an appropriate control.

Test landscape gameplay layouts and ensure controls do not unnecessarily obscure the world.

Prevent browser scrolling, accidental zooming or text selection during gameplay.

Provide automatic control-mode detection and a manual PC/mobile control switch.

Touch controls should be sufficiently large and responsive for an iPad.

9. Mining mechanics

Mining must be satisfying and reasonably detailed.

Mining with a pickaxe must not instantly remove terrain.

Each material should have properties such as:

- Hardness.
- Mining time.
- Required equipment capability.
- Resource yield.
- Sale value.
- Geological distribution.

Holding the mining control gradually damages the targeted block.

Display progressive visual damage:

- Small initial cracks.
- Increasing cracks.
- Dust.
- Small debris particles.
- Final destruction effects.

The player should perform an animated mining action.

Mining sound effects should correspond to the material being excavated.

Collect resources into the player's inventory or an appropriate vehicle cargo system.

Prevent mining through solid obstacles or at unreasonable distances.

Mining equipment upgrades must make a noticeable difference in gameplay.

The game should have more detail than a generic block-clicking game, but should remain less complicated than Hydroneer.

Do not attempt to simulate every individual mineral particle using expensive realistic physics.

10. Initial mineral and terrain catalogue

Create an expandable material registry with stable identifiers.

Suggested starting materials:

- Dirt.
- Sand.
- Clay.
- Soft stone.
- Limestone.
- Coal.
- Copper.
- Iron.
- Silver.
- Gold.
- Granite.
- Quartz.
- Titanium.
- Platinum.
- Rare crystals.
- Exotic deep minerals.

These are initial gameplay materials, not a requirement for complete geological realism.

Different minerals should have recognizable appearances.

Rare minerals should generate in deposits or veins rather than appearing uniformly everywhere.

Hard materials require better mining equipment.

Use appropriate balancing to prevent the entire economy from becoming trivial immediately after the player discovers a valuable material.

11. Handheld mining equipment

Provide meaningful progression.

Initial proposed equipment:

1. Basic pickaxe.
2. Iron pickaxe.
3. Steel pickaxe.
4. Industrial pickaxe.
5. Advanced pickaxe.
6. Electric handheld drill.
7. Heavy-duty handheld drill.
8. Advanced geological drill.

Equipment may differ in:

- Mining speed.
- Maximum material hardness.
- Mining reach.
- Energy consumption where applicable.
- Excavation width.

Avoid progression consisting exclusively of increasingly large numerical multipliers.

Advanced equipment should unlock new practical capabilities.

12. Mining vehicles

Mining vehicles are a major feature of Terraforge.

Suggested initial progression:

1. Mini Muncher.
2. Muncher.
3. Heavy Muncher.
4. Industrial Excavator.
5. Deep Excavator.
6. Earthbreaker-class excavation vehicle.

Vehicles should become physically larger and more capable.

Vehicles may feature:

- Continuous excavation.
- Larger excavation areas.
- Increased cargo capacity.
- Improved movement.
- Different drill configurations.
- Improved lighting.
- Greater material hardness capability.
- Optional scanning equipment.

Vehicles must exist physically inside the world.

Players must be able to enter, control and exit their vehicles.

Critical vehicle excavation requirement

Do not implement mining vehicles as objects that repeatedly delete one entire block and then abruptly fall into the newly created space.

Vehicle excavation must feel smooth.

Use a continuous movement system with terrain collision checks, progressive excavation and visual interpolation where appropriate.

The vehicle should appear to grind or munch through the material while moving.

Include:

- Rotating excavation components.
- Moving tracks or wheels.
- Dust and debris.
- Appropriate sound effects.
- Progressive terrain removal.

Vehicles must support descending excavation as well as horizontal excavation where appropriate to their design.

Avoid implementing unnecessary full realistic vehicle suspension or complex rigid-body simulations.

Prioritize satisfying and reliable movement.

13. Surface towns and shops

The surface world contains towns that the player can physically travel to.

Towns should contain visible buildings and shops.

The player can approach and click or interact with a shop to open its purchasing interface.

Do not make every shop accessible from everywhere through an abstract global menu.

Suggested shops:

- General equipment store.
- Mining equipment store.
- Vehicle dealership.
- Construction supplier.
- Machinery supplier.
- Mineral trader.
- Technology supplier.

Shops should display available equipment, prices and relevant specifications.

More advanced shops may exist farther away or become accessible through progression.

Town layouts should be recognizable and visually distinct.

14. Economy

Use two separate currencies.

Credits

Credits are obtained through gameplay:

- Selling raw minerals.
- Selling processed minerals.
- Industrial production.
- Optional commercial contracts.

Credits are spent on:

- Equipment.
- Vehicles.
- Construction materials.
- Machinery.
- Storage.
- Lighting.
- Other industrial supplies.

Research Points

Research Points primarily come from external reading sessions.

Research Points unlock advanced technologies.

Research Points should not be automatically purchasable through ordinary mining income.

Maintain a meaningful distinction between industrial wealth and research progression.

Do not include real-money purchases, gambling, paid loot boxes or premium subscriptions.

15. Construction system

Use a hybrid construction system.

Individual blocks and infrastructure components can be placed manually.

Complex industrial equipment should be available as predefined machine objects.

Individual construction components may include:

- Building blocks.
- Walls.
- Floors.
- Platforms.
- Foundations.
- Ladders.
- Lights.
- Conveyors.
- Reinforcement components.

Predefined machines may occupy multiple tiles.

Display a placement preview before construction.

Validate placement against:

- Terrain collisions.
- Existing machinery.
- Available construction space.
- Required materials.
- Relevant placement restrictions.

Support removal and repositioning where appropriate.

Players must be able to construct factories on the surface and underground.

Do not restrict factories to predetermined plots or exclusively horizontal expansion.

The player can excavate downward, construct new underground factory rooms and connect them to existing infrastructure.

The exact visual grid and placement system may be refined during testing.

16. Industrial machinery

Create an expandable machine registry.

Proposed machinery includes:

Extraction

- Basic automatic miner.
- Improved automatic miner.
- Industrial automatic miner.
- Heavy automatic miner.
- Advanced geological miner.

Processing

- Basic crusher.
- Industrial crusher.
- Ore separator.
- Basic furnace.
- Electric furnace.
- Industrial furnace.
- Advanced refinery.
- Specialized mineral processor.

Transportation

- Standard conveyor.
- Fast conveyor.
- Industrial conveyor.
- Vertical conveyor.
- Conveyor junction.
- Conveyor splitter.
- Conveyor merger.
- Material sorter.
- Elevator.
- Cargo lift.

Storage

- Basic crate.
- Mineral container.
- Large container.
- Warehouse.
- Industrial storage system.

Energy

- Basic generator.
- Improved generator.
- Industrial generator.
- Battery.
- Industrial battery.
- Advanced power system.

Construction infrastructure

- Ladders.
- Platforms.
- Structural frames.
- Reinforced walls.
- Machine foundations.

Do not implement every advanced machine before the basic industrial system is functional.

Every machine must have a defined purpose.

17. Automated miners

Automatic miners can be placed on suitable terrain.

They extract resources during active gameplay.

Their output can be collected manually or connected to industrial processing infrastructure.

Different automatic miners may have different:

- Extraction rates.
- Material capabilities.
- Storage capacities.
- Energy requirements.
- Operating depth limits.

Automatic miners must not function as unexplained buttons that generate Credits.

They should produce actual mineral resources.

Display working machinery through appropriate animations.

Automated mining should complement active exploration, not eliminate its purpose.

18. Factory connections

Support meaningful connections between machinery.

Example production chain:

Automatic miner → Conveyor → Crusher → Furnace → Storage

Players should be able to process resources to increase their usefulness or sale value.

Show materials visually moving through the production chain.

Use lightweight internal production calculations rather than expensive physics simulations for every transported resource.

Support production bottlenecks.

For example:

- A full storage container can stop incoming production.
- A slow furnace may limit the output of a fast miner.
- An insufficient energy supply may prevent machinery from operating.

Factories should become visually impressive as they expand.

The player should see machines moving, materials traveling and industrial systems operating.

19. No AFK or offline production

This is a confirmed design requirement.

Terraforge must not have idle-game progression.

Do not generate resources, Credits, Research Points or factory output while the game is closed.

Do not award resources for time spent offline.

Do not calculate production from the difference between the current timestamp and the last played timestamp.

Pause productive simulation when the game is explicitly paused or when the player leaves or hides the game.

Avoid accumulating a large amount of simulation time when the browser suspends the application.

When the player returns, resume from their saved state without granting unattended earnings.

Automatic machinery remains functional during normal active gameplay.

Offline gameplay without internet access is supported. Offline progression while the game is not being played is prohibited.

20. Lighting and darkness

Underground darkness is a major exploration mechanic.

The world should gradually become darker with increasing depth.

The player starts with limited lighting.

Possible lighting upgrades:

- Torch.
- Basic headlamp.
- Improved headlamp.
- Portable lamp.
- Permanent work light.
- Industrial floodlight.
- Advanced deep-exploration lighting.
- Vehicle-mounted lighting.

Lights should illuminate the surrounding world rather than simply changing a numerical statistic.

Use efficient 2D lighting effects.

Deep underground exploration should become difficult without appropriate lighting equipment.

Avoid rendering the entire world completely visible by default.

21. Geological scanners and radar

Advanced detection equipment should be expensive.

The player must initially explore using limited information.

Proposed progression:

1. Basic mineral detector.
2. Portable geological scanner.
3. Advanced mineral scanner.
4. Vehicle-mounted geological radar.
5. Deep geological radar.

Different scanning equipment may reveal:

- Nearby mineral deposits.
- Mineral categories.
- Hidden cavities.
- Approximate underground structures.
- Geological information.

Radar must not be a cheap starting upgrade.

Advanced radar should require substantial Credits and Research Points.

Do not allow scanning technology to eliminate all exploration uncertainty.

22. Earthquakes and geological regeneration

Earthquakes are a defining long-term mechanic.

Generate randomized earthquake intervals of approximately one to two real-world months.

Earthquakes regenerate unreinforced underground terrain and mineral deposits.

Previously excavated, unprotected regions may refill with newly generated geological material.

This ensures underground resources do not become permanently exhausted.

Use a deterministic regeneration system that can be saved and reproduced correctly.

Do not generate a completely new world on every game launch.

Schedule the next earthquake and preserve that schedule in the save file.

When the game is reopened after an earthquake date has passed, process the geological event appropriately.

Calendar-based geological events are allowed even though offline production is prohibited.

For initial implementation, prioritize underground terrain regeneration over complex physical earthquake simulations.

The surface towns and essential world infrastructure should remain stable.

23. Reinforcement

Players can protect selected underground areas from earthquake regeneration.

Reinforcement becomes progressively more difficult and expensive with increasing depth.

Suggested progression:

- Basic dirt reinforcement.
- Soft stone reinforcement.
- Improved structural reinforcement.
- Hard rock reinforcement.
- Advanced geological stabilization.

Deeper reinforcement requires substantial Research Points.

Permanent reinforcement must never be possible below the upper 25% of the world's total underground depth.

The lower 75% remains vulnerable to geological re

> The supplied Part 1 ends mid-sentence above. Part 2 restates Section 23 in full.

# TERRAFORGE — Master Specification, Part 2 of 2

Continue the previous specification. Append the following requirements to TERRAFORGE_SPEC.md without removing any previous requirements.

21. Geological scanners and radar

Detection equipment must be expensive and require meaningful progression.

Equipment progression:

- Basic mineral detector.
- Portable geological scanner.
- Advanced mineral scanner.
- Vehicle-mounted radar.
- Deep geological radar.

Different devices reveal minerals, hidden caves and geological formations at different ranges.

Advanced radar requires substantial Credits and Research Points. Exploration must remain meaningful even with advanced equipment.

22. Earthquakes

Earthquakes occur at randomized intervals of approximately 30–60 real-world days.

Unreinforced underground terrain regenerates with new geological formations and mineral deposits.

Previously excavated tunnels may refill.

Protected areas remain intact.

Preserve surface towns and essential infrastructure.

Save earthquake schedules and regeneration history permanently.

Process overdue earthquakes when reopening the game, but do not grant offline production.

Use efficient deterministic terrain regeneration rather than complex physical collapse simulations.

23. Reinforcement

Players can permanently protect selected underground areas.

Reinforcement progression:

- Dirt reinforcement.
- Soft stone reinforcement.
- Improved structural reinforcement.
- Hard rock reinforcement.
- Advanced geological stabilization.

Deeper reinforcement requires increasingly expensive research.

The maximum possible reinforcement depth is 25% of the total underground world depth.

The lower 75% must always remain vulnerable to geological regeneration.

Provide a clear visualization of protected areas.

Initially, recover machinery affected by earthquakes into a recovery inventory instead of permanently destroying it. This rule may change in future updates.

Prevent terrain regeneration from trapping the player.

24. World events

Use an expandable event architecture.

Future events may include unusual mineral discoveries, market fluctuations, temporary machinery failures and commercial opportunities.

Earthquakes are the primary V1 event.

25. Reading reward codes

Support reading rewards from ANY book, not exclusively CRYPTOS.

Reading sessions take place outside the game.

After completing a reading session, the player receives a short code granting Research Points.

Create a separate, permanently accessible Redeem Code section.

Requirements:

- Accept typed or pasted codes.
- Validate codes offline.
- Grant the appropriate Research Points.
- Prevent accidental duplicate redemption.
- Preserve redeemed-code history across updates and save transfers.
- Support newly generated codes without changing the game's source code.

Document the exact code-generation algorithm, including examples, so ChatGPT can generate compatible reward codes during future reading sessions.

Do not require a paid API or external server.

Do not pretend that offline client-side validation is completely cheat-proof.

Do not interrupt gameplay with educational quizzes.

26. Research tree

Create meaningful technology branches using Research Points.

Mining:

- Improved handheld equipment.
- Advanced drills.
- Heavy excavation.
- Deep excavation.

Industry:

- Automatic miners.
- Improved crushers.
- Industrial furnaces.
- Advanced refining.

Transportation:

- Faster conveyors.
- Sorting systems.
- Vertical conveyors.
- Industrial elevators.

Exploration:

- Improved lighting.
- Mineral detectors.
- Geological scanners.
- Advanced radar.

Geological engineering:

- Dirt reinforcement.
- Soft stone reinforcement.
- Hard rock reinforcement.
- Advanced stabilization.

Energy:

- Improved generators.
- Batteries.
- Industrial power systems.
- Energy efficiency.

Use technology prerequisites where appropriate.

Research should unlock useful capabilities rather than meaningless percentage bonuses.

27. Inventory

Support:

- Stackable minerals.
- Equipment.
- Construction materials.
- Machinery.
- Vehicles.
- Hotbar.
- Storage transfers.

Use permanent item identifiers that remain stable across updates.

Validate all purchases, transfers and placement operations.

Prevent negative quantities, accidental item duplication and item loss.

Support desktop and mobile inventory controls.

28. Visual quality

The game must look like an actual independent 2D mining sandbox, not a generic website.

Use original pixel art or coherent stylized 2D graphics.

Include:

- Distinct terrain textures.
- Recognizable mineral deposits.
- Atmospheric underground environments.
- Detailed machinery.
- Surface towns.
- Smooth camera movement.
- Particle effects.
- Progressive darkness.
- Functional lighting.

The actual playable world must occupy most of the screen.

Temporary prototype graphics are acceptable during development but should be improved before release.

29. Animations

Character animations:

- Idle.
- Walking.
- Jumping.
- Falling.
- Climbing.
- Pickaxe mining.
- Drill mining.
- Construction.

Vehicle animations:

- Moving tracks or wheels.
- Rotating excavation components.
- Smooth excavation movement.
- Dust and debris.

Industrial animations:

- Operating automatic miners.
- Moving conveyors.
- Transported materials.
- Operating crushers.
- Active furnaces.

Mining vehicles must not visibly teleport or repeatedly fall through newly deleted blocks.

30. Audio

Include appropriate optional sound effects for mining, walking, vehicles, machinery, construction and geological events.

Use original or appropriately licensed sounds.

Provide volume controls.

Essential gameplay must remain understandable without sound.

31. Interface

Keep all interface text concise.

Use functional labels:

- Continue
- New World
- Inventory
- Research
- Upgrade Catalogue
- Redeem Code
- Save
- Export Save
- Import Save
- Settings

Avoid excessive explanations, unnecessary narration, theatrical messages and patronizing tutorial text.

Do not announce every ordinary mining or movement action.

Communicate gameplay primarily through graphics, animations, sounds and icons.

32. Upgrade catalogue

Include a permanent catalogue containing all implemented equipment and technologies.

Categories:

- Pickaxes.
- Handheld drills.
- Mining vehicles.
- Automatic miners.
- Crushers.
- Furnaces.
- Refineries.
- Conveyors.
- Transportation.
- Storage.
- Energy.
- Construction.
- Reinforcement.
- Lighting.
- Radar.

Show prices, research requirements, specifications, ownership and unlock status.

Never present an unimplemented item as a functioning purchasable feature.

33. Save architecture — CRITICAL

Implement the save system during foundation development.

Never store player progress directly inside the game's source code.

Use IndexedDB or another suitable browser storage technology for large persistent saves.

Support:

- Automatic saves.
- Manual saves.
- Export.
- Import.
- Backup.
- Validation.
- Versioned save schemas.
- Save migration.

The player must never need to restart simply because a new version of Terraforge is published.

34. Complete save contents

Preserve:

- Save format version.
- Game version.
- World generation version.
- World seed.
- Generated and modified terrain.
- Excavated tunnels.
- Player position.
- Credits.
- Research Points.
- Inventory.
- Equipment.
- Vehicles and their positions.
- Vehicle cargo.
- Buildings.
- Machinery.
- Storage contents.
- Conveyor connections.
- Production configurations.
- Reinforced terrain.
- Unlocked research.
- Redeemed reading codes.
- Earthquake history and schedule.
- Relevant world events.
- Settings and controls.

Use efficient terrain serialization.

Saving and loading must reproduce the player's world accurately.

35. Future updates and save transfers

Allow the player to export a complete portable save file named terraforge-save.json.

Allow importing that save into newer game versions and onto other devices.

When introducing a new save schema:

1. Validate the existing save.
2. Create a backup.
3. Migrate the save.
4. Validate the migrated data.
5. Preserve the original backup if migration fails.

Never silently reset progress.

Maintain stable identifiers for existing materials, machines, equipment and technologies.

Preserve previously generated terrain across world-generation updates.

Automatic cross-device synchronization is not required for V1.

Manual export/import is required.

36. GitHub Pages

Terraforge must use one permanent website URL for all future updates.

Prepare the project for GitHub Pages deployment.

Use relative asset paths compatible with repository subdirectories.

Support PWA installation on iPad through Safari.

Include:

- Web app manifest.
- Application icons.
- Service worker.
- Offline caching.
- Version-controlled cache management.

All necessary assets must be available offline after caching.

Do not interrupt active gameplay with a disruptive application update.

Allow saving before reloading into a new version.

Preserve browser save data during updates.

Document deployment procedures in README.md.

Do not claim the game has been published if repository permissions or deployment configuration are unavailable.

37. Performance

Optimize for ordinary PCs, phones and iPads.

Use:

- Chunk-based rendering.
- Viewport culling.
- Efficient terrain storage.
- Limited particles.
- Simplified industrial simulations.
- Efficient collision detection.
- Stable simulation time steps.

Do not render the entire world simultaneously.

Do not calculate individual realistic physics for thousands of conveyor items.

Prevent browser suspension from causing large simulation jumps.

38. Development stages

Implement the following stages sequentially.

Stage 1 — Foundation

- Project architecture.
- Continuous side-view world.
- Terrain generation.
- Character movement.
- Gravity and collision detection.
- Camera.
- PC controls.
- Mobile controls.
- Save architecture.

Stage 2 — Mining

- Block targeting.
- Material hardness.
- Mining duration.
- Progressive cracking.
- Mining animations.
- Terrain destruction.
- Mineral collection.
- Inventory.

Stage 3 — Towns and economy

- Surface towns.
- Physical shops.
- Credits.
- Selling minerals.
- Purchasing equipment.

Stage 4 — Construction

- Block placement.
- Platforms.
- Ladders.
- Lighting.
- Machinery placement.
- Underground construction.

Stage 5 — Industrial production

- Automatic miners.
- Conveyors.
- Storage.
- Crushers.
- Furnaces.
- Production chains.

NO AFK PROGRESSION. Production must stop when the player closes, pauses or hides the game. Offline gameplay is supported, but offline earnings are prohibited.

Stage 6 — Vehicles

- First Muncher-style vehicle.
- Entry and exit.
- Responsive controls.
- Smooth excavation.
- Vehicle cargo.
- Animations.
- Additional vehicles after the first works reliably.

Stage 7 — Deep exploration

- Increasing darkness.
- Harder geological regions.
- Rare resources.
- Lighting upgrades.
- Scanners and radar.

Stage 8 — Geological regeneration

- Earthquakes.
- Reinforcement.
- Terrain regeneration.
- Maximum reinforcement depth of 25%.
- Safe equipment recovery.
- Persistent event schedules.

Stage 9 — Reading and research

- Research Points.
- Research tree.
- Code redemption.
- Upgrade catalogue.
- Documented external reward code generation.

Stage 10 — Release

- Offline functionality.
- PWA installation.
- Save migrations.
- Import/export.
- Safari compatibility.
- GitHub Pages deployment.
- Graphics polish.
- Performance.
- Balancing.
- Testing.

Do not proceed to a later stage if a critical dependency remains broken.

39. Testing

Test every implemented system.

Required tests include:

- Movement and collisions.
- Mining.
- Construction.
- Purchases.
- Inventory.
- Vehicles.
- Machinery.
- Mobile controls.
- Save and reload.
- Export and import.
- Save migration.
- Duplicate code rejection.
- Earthquake regeneration.
- Reinforcement preservation.
- No offline earnings.
- Offline gameplay.
- GitHub Pages compatibility.

Use automated tests and browser testing where available.

Do not claim actual iPad hardware compatibility has been verified unless it has genuinely been tested.

40. Documentation

Maintain:

- TERRAFORGE_SPEC.md.
- README.md.
- Changelog.
- Development progress.
- Known bugs.
- Save schema documentation.
- Migration instructions.
- Equipment registry.
- Research definitions.
- Reward code generation instructions.
- Deployment instructions.

Keep the code modular and maintainable.

41. Final instructions

Combine both specification parts into one permanent project document.

The game is named TERRAFORGE.

Inspect the repository and establish the project architecture.

Begin with Stage 1 ONLY.

Implement and test the foundation before beginning Stage 2.

Do not attempt to rush all ten stages into a single task.

Prioritize real, playable functionality over decorative interfaces.

At the end of Stage 1, report:

- Implemented features.
- Tests performed.
- Known limitations.
- Remaining problems.
- Instructions for launching and testing the game.

Do not automatically proceed to Stage 2 until the user has tested and approved the Stage 1 foundation.

## Current-stage clarification

> Uh, yeah, this is stage two. Like the one stage just now, you can really start coding

## Industrial Expansion and named worlds

The title screen lists independently saved worlds. Players can name, select, rename, and import worlds. Existing saves and backups remain available in a legacy slot. Research history, inventories, and Credits belong to each world.

One completed chapter earns 100 RP. Early equipment licences generally cost about 50 RP, and advanced tiers cost progressively more. Automation and surveying have independent research paths. Equipment licences identify a physical seller and require a separate Credits purchase.

Players can build and replace structures by dragging, take powered elevators in vehicles, gather scattered deposits, replace worn drill bits, and operate specialized vehicles and automated machinery. Factories support processing, alloy production, maintenance, storage dispatch, and monitoring. Offline factory production is an opt-in setting with a ten-minute cap and requires the world's existing supplies and power.
