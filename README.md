# Faultline · Alpha v0.16.0

**[Download Faultline.html · 84.0 MB](https://github.com/raulgobr/Faultline/releases/download/v0.16.0/Faultline.html)** · [30-second trailer of 0.12.0](https://github.com/raulgobr/Faultline/releases/download/v0.12.0/Faultline-v0.12.0-Trailer.mp4) · [Controls](#controls) · [Weapons](#weapons-and-powers) · [Troubleshooting](#graphics-saves-and-recovery) · [Build from source](#development)

Faultline is a first-person destruction sandbox set in Breakwater City. Fly between towers, cut through their supports and follow the falling floors into the next building. Burn the refinery, and half as many tanks come after you. Take out all four bridges, and the army has to come by boat. Around the city lie an airport with planes that come and go, forests that catch fire, mountain villages, a dam and a nuclear power station.

## How to play

1. **Download [Faultline.html](https://github.com/raulgobr/Faultline/releases/download/v0.16.0/Faultline.html)** or choose it under **Assets** on the [release page](https://github.com/raulgobr/Faultline/releases/tag/v0.16.0). This one file contains the entire game and works offline.
2. **Open the downloaded file** in a recent desktop version of Chrome or Firefox. Double-click it in Downloads or drag it into a browser window. A keyboard, mouse and hardware acceleration give the best experience.
3. **Choose Play sandbox** for a city with no time limit. You start hovering above the plaza with **1 · Impulse** equipped. Aim at the orange ring low on the tower to your right and **left-click** twice. The tower falls across the street onto the next one. Press **T** to watch in slow motion, and **T** again to return to full speed.

[![An Impulse blast tears through a glass tower in Breakwater City. Download the 30-second gameplay trailer.](reports/preview-0.12.0.jpg)](https://github.com/raulgobr/Faultline/releases/download/v0.12.0/Faultline-v0.12.0-Trailer.mp4)

### Your first minute

| Try this | How |
| --- | --- |
| Fly over the city | Move with **WASD**, aim with the **mouse**, hold **Shift** to boost, **Space** to rise and **C** to descend. Press **L** if you lose mouse control. |
| Get away with it | Once the first star appears, what you earn goes into the **haul** under the stars. It is yours when the last star is gone. So get out of sight, behind buildings or in the dust. If they see you, press **V**: it makes you invisible for 8 seconds. Fly around a corner or two and press **V** again. The stars only fade once you are back. |
| Make a crater | Press **4**, aim at the street and **left-click**. Use **1–0** or the mouse wheel to change tools. |
| Fly a helicopter | Press **M**. Open **Vehicles & landmarks** and choose **Helicopter · Fort Calder** under **Vehicles to drive**. Select **Street → Reappear**, press **Z** to board and hold **Space** while the rotor spins up. |
| Ride up the mountain | Press **M**, choose **Highmoor** and double-click the street in front of the cable car. Walk into a cabin and it takes you to the summit. Run over the end of the glider ramp there to sail back down. |
| Drive a tank | Follow the same map steps with **Battle tank · Fort Calder**. Press **Z** to board, **WASD** to drive and **left-click** to fire. **Z** gets you out. |
| Change the rules | Press **U** to trigger a tornado, flood or earthquake. For uninterrupted demolition, set **Police stars → None** before the first star appears. Later it costs half of your haul. Choose **Back to normal** to restore the default rules. |
| Reset or pause | **R** returns you to the plaza with all the damage intact. While the police see you it needs a full [charge](#getting-away). **Esc** opens the pause menu. Choose **Controls** for help or **Restart** for a fresh city. |

For a challenge, choose **Missions** or try to beat your best score in a two-minute **Time attack**. **Settings → Pursuit → Difficulty** offers Easy, Medium and Hard. Easy is the default.

[More things to try](#first-flight) · [Vehicles](#vehicle-controls) · [Aircraft](#aircraft-controls) · [Districts and bridges](#districts-bridges-and-terrain) · [Pursuit and scoring](#pursuit-and-scoring)

## What is new in 0.16.0

The hunt lives on the same lines as the city. Three places feed it, and what you destroy there is missing from everything that comes after you, for the rest of the run. Weapons, vehicles and missions are those of 0.15.0.

| What | How it works |
| --- | --- |
| Three hearts of the hunt | **Fort Calder** commands it, **Cinder Point** gives it fuel and **Dynamo Flats** the power for its cameras. Destroy one and it stays dead until you restart. Without the fort no tank and no helicopter comes. [What each of them costs the hunt](#what-the-hunt-lives-on). |
| One line of news | News, hints and the names of the districts stand in one place in the upper middle, one at a time. The news says what happened and what follows from it, such as **Cinder Point burns · Half as many tanks come, and late**. News stands until you have had time to read it. Only a danger or the answer to a key interrupts it. |
| Vanishing has a price | While somebody sees you, **V** hides you for 8 seconds at most. A jump on the map takes the whole charge, and so does **R**, the way back to the plaza. A small bar under the stars shows it. It fills up again in 40 seconds. Out of their sight all of this is free, and without stars there is no limit. |
| Day, night and weather | They change by themselves. In the dark and in a thunderstorm they see you from about half as far, and in the storm no helicopter takes off. **G** holds the light that you like. **Changes by itself** is the sixth choice. |
| Water and power | At Brightwater Pier the big wheel runs out and the coaster stops when the power fails, and they go on when it is back. The people in the gondolas wave for help, and one of the two fire engines of the city is tied up there for about three minutes, until its crew has brought them down. A car that ends up in a flooded crater stalls for good. Trucks and tanks drive on. |
| Less on the screen | Five places for messages are one now. The reports **House on fire**, **Track broken**, **Train derailed** and **Petrol station destroyed** are gone, because you can see all that. |

<details>
<summary>Earlier releases</summary>

## What was new in 0.15.0

Something to lose. While you have stars, the points that you earn go into your **haul**. It is yours only when the last star is gone. The city, the tools and the keys are those of 0.14.0.

| What | How it works |
| --- | --- |
| The first target | One tower is marked with a ring when a run begins, and one sentence says what to do. Two shots at the ring bring it down. |
| The haul | It stands under the stars. Each further star raises its factor by 0.25, from ×1 at one star to ×2.5 at seven, for everything in it. Get out of sight until the last star is gone, and it is safe. If your armor breaks, half of it is lost. What was safe before stays safe. |
| Stars with a reason | Each star says why it came, and the next one takes at least 20 to 40 seconds. While they search for you, the same place tells how long you still have to stay out of sight. |
| Pay for a plan | A building brought down with demolition charges pays three times as much as in 0.14.0, and twice that if no other building loses a floor. In a chain the second building pays double and every further one triple. Meteor and gravity well pay about half of what they did. |
| Less on the screen | The countdown to the next star and the row of keys are gone, and only **Time attack** still shows the damage number. The pause page shows what is safe in this run and what is not, and the title page how the last run went. |

## What was new in 0.14.0

The world is almost four times as large. The city has an international airport in the south and a new town in the east, and behind Fernhill the roads climb through farmland and forest into the mountains. Press **M** to go anywhere. The controls are those of 0.13.0.

| What | Where | What to try |
| --- | --- | --- |
| Airport | **Breakwater International**, southeast | Airliners land, taxi to their gates, are unloaded and refuelled, and take off again. Ground crews, baggage trains and fire engines work between them. South of the terminal lie two runways of 1.8 km. Bring something down on one and it closes. |
| Freight and fuel | **Cargo City**, southwest | Freight halls, hangars and a fuel farm. Once its tanks burn, the fire runs across the apron to the parked planes. |
| New town | **Meridian**, east | Glass towers around a park, with an opera, a museum and an arena. Walk into the glass lift of **The Needle** to ride up. Its mast carries radar and police radio. Without it both are dead for a minute. |
| Mountains | **Highmoor**, north | A village with a square, a church, an ice rink and a ski jump. Step into a cable car for the ride to **Highmoor Summit**, almost 400 m up. Run over the end of the glider ramp there to sail back down: **W** is faster, **S** slower, **Space** lets go. |
| Forest fires | Anywhere in the open country | Blasts, burning wrecks and lightning set grass, crops and trees on fire, and the wind carries it on. Rangers, fire crews and a flying boat fight it. Villages in its way can burn. |
| Reactor | **Dynamo Flats**, northeast | Destroy its pumps or cooling towers and the core overheats. When it melts down you have 25 seconds to get 400 m away. The blast tears down what stands around it, and your armor does not recover inside the zone it leaves. |
| Dam | **Stillwater Dam**, above Goldfield | Keep hitting the wall until it cracks. Seconds later the lake comes down the valley. |
| Sawmill, farms and quarry | **Pinewood**, **Goldfield**, **Greyrock Quarry** | A mill at work and log piles that roll. Barns, silos and pastures. Blasting, an excavator and belts in the pit. The crate beside the explosives store holds six more demolition charges. |
| Vehicles | Quarry, farms and airport | Haul truck, bulldozer, tractor, harvester, and the tugs, loaders, buses and fire tenders of the airport. **Z** gets you in. A fire tender sprays foam with the left mouse button. |
| Hiding | Everywhere | In the dark, in smoke and mist and under trees police and army see you from less far. Shots and lamps give you away. |
| Animals | Woods, pastures, streets and the bay | Deer, boars, foxes, hares, wolves and bears. Cows, sheep, goats, horses, hens, dogs and cats. Birds, ducks and dolphins. They run from noise, fire and you. |
| Map and radar | **M** | The whole world with hills, contour lines, woods, roads and footpaths. Airliners, forest fires, burnt land and the danger circle of the reactor are on it while they last. |

## What was new in 0.13.0

Things near you are drawn in far more detail. Rules, weapons and controls are those of 0.12.0.

| What | Where | New from close by |
| --- | --- | --- |
| Cars | Any street | Gaps between the panels, seals, window frames, mirrors, handles and roof rails. Lamps with bowls and lenses, grilles, plates, wipers and exhausts. Dashboards, seats, belts, and drivers with their hands on a wheel that turns. Tires with tread, six kinds of rims, and brakes. |
| Trucks and taxis | Any street | Cabs with doors, steps, mirrors and grilles. They carry a container, a parcel body, or boards and pipes under straps. The fuel tanker has hatches, a walkway, a ladder and a cabinet with couplings and a hose reel. Taxis have a roof sign and lettering. |
| Fire engines, ambulances, police cars | At a fire, beside the injured, on patrol | Fire engine with pump panel, roller shutters, hose bed and an aerial ladder in three sections. Ambulance with lockers, side door, steps and lamps. A furnished room behind its rear doors, a folding stretcher and the bag of the medics. Light bar and markings of the police car. |
| Tanks, armored carriers, army trucks | Fort Calder | Tank tracks of single links, road wheels, hatches, sights, and tools and crates strapped to the hull. Carrier with hatches, smoke throwers, exhaust and stowed gear. Army truck with a riveted cab, a laced canvas and a squad on its benches. |
| Helicopters | Fort Calder | Cabin with its crew, instruments, door guns, landing gear and the head of the rotor. |
| Jets | Fort Calder, and six stars | Two sprayed tones, panel lines, rivets, soot and heat tints. Cockpit with seat and pilot, landing gear, engine nozzle and weapons. |
| Aircraft and hangars | Breakwater Field | Airliners with doors, framed windows, engines, wheels and flaps. Small planes with cabins, a cargo plane with an open hold, and hangars with trusses, workbenches and shelves. The hall, the gallery and the tower of the terminal. |
| Ships and boats | South quay, Fort Calder and the harbor | Container ship with ribbed containers, deck houses, lifeboats and winches. Ferries with plating, rails, ladders and doors. The cutter with plates, weld seams, anchor and deck gear. Landing craft with ribbed walls, winches and a wheelhouse. Sightseeing boat with a saloon and a sun deck. Tug with fenders, towing winch and a stone barge on its line. Motorboat. |
| Elevated railway | The loop over 6 Av, 28 St, 2 Av and Pine St | Riveted girders, laced columns, sleepers and a walkway. Cars with framed walls and doors. Seats inside the cars, wheels and brakes below. Stations with canopies on iron columns, benches, stairs and a ticket booth. |
| Goliath | Seven stars, or press **U** | Rungs, hoses, bolts and lamps on every part. |
| People | Any pavement | Faces, hair, hands, clothes and shoes, and the gear of police, soldiers, firefighters and medics. Rifles, shotguns, pistols and fire hoses in the hands of the crews. Photographed skin, eyes with lashes, strands of hair, buttons, pockets and bags. |
| Trees and gardens | Linden Gardens, Fernhill | Trees that branch down to twigs with single leaves. Blades of grass that move in the wind. Hedges, shrubs, flower beds and vegetables with single leaves, and fallen leaves. |
| Fronts of buildings | Any street | Brick, limestone and decorated fronts with windows set back in the wall, sills and mouldings. Glass towers with frames, vents and shades. Sills, ledges, stains and blinds, also from further away. Old brick, sandstone, granite and stucco from photographs. Fire escapes, balconies, air conditioners, rain pipes and flags. |
| Shops and entrances | Street level | Shop fronts with goods in the window and a room behind. Doors with handles, canopies and lobbies. |
| Roofs | Press **M** and choose **Roof** | Water tanks made of staves and hoops, and cornices. Parapets, plant rooms, ducts and skylights. |
| Rooms | Any front door | Doors, stairs, lifts, lamps, curtains, blinds, radiators and sprinklers. Desks with keyboards and screens, chairs, sofas and beds. |
| Districts | Press **M** | Fort Calder: halls with trusses and sliding doors, watchtowers, barracks, tents and camouflage nets. Ironside Docks: cranes with cabs, stairs and cable reels, containers with ribs and locking gear, sheds, trailers and forklifts. Cinder Point: pipe racks, tanks with stairs, gas spheres. Dynamo Flats: transformers, breakers, insulators, pylons and ladders. Lantern Quarter: market hall, church, bandstand and fountain, stalls, lanterns and casks. Brightwater Pier: gondolas, stalls and rides. Fernhill: timber houses with siding, windows, porches and shingles, brick villas, the church, and gardens with sheds, swings and fences. Northbank: hospitals with wards and canopies, market halls with stalls. Petrol stations: pumps with hoses and nozzles, a price board and a shop with shelves and coolers. |

To see it, choose **Play sandbox**, hold **C** to come down, press **F** to walk and go close. The detailed models appear within 24 m with **Quality** on High, 16 m on Medium and 10 m on Low. On High, fronts of towers have theirs within 45 m, things in your room within 12 m and people within 9 m. They need WebGL 2. The simple CPU renderer keeps the plain shapes.

## What was new in 0.12.0

- **Press X to pick the most dangerous target again.** Incoming missiles take priority, including ones behind you. Hold **X** to keep tracking a target. If a missile appears while you are tracking another enemy, release and press **X** again.
- **Choose a difficulty** in Settings on the title or pause menu. Easy keeps the previous pursuit balance. Medium and Hard send backup faster and allow more [active pursuers](#pursuit-and-scoring). Your setting is saved in this browser.
- **Start a flight at Fort Calder.** Press **M**, select a **Helicopter** under **Vehicles to drive**, choose **Street** and click **Reappear**. Press **Z** to board and hold **Space** to lift off. The six helipads have room for the rotors. The fort also has the fighter jets, tanks, armored carriers, army trucks and armed cutter.
- **Rendering and restarts.** Cars outside the view need less work between physics steps. Rain behind solid surfaces takes fewer shader calculations. Restarting clears more references to vehicles, buildings, lighting and debris from the previous city.

## What was new in 0.11.1

Traffic returns after a flood. Stranded cars get towed out of sight, and drivers gradually return over the next two to three minutes. The tow crews leave wrecks, cars you have driven and anything you are holding or grappling in place.

To try it, choose **Play sandbox**, press **U**, set **Traffic** to **Normal** and choose **Flood wave**. Hold **Space** to watch from above. After the water drains, look up and down the street to see the traffic build back up. Wreckage and damaged bridges can still block individual roads.

## What was new in 0.11.0

- **Missions.** Press **O**, choose one, and it takes you to the right place. A card on the right shows what to do. Medals pay points.
- **Upgrades.** Whatever you destroy earns points. Press **I** to spend them. You keep what you buy.
- **Demolition charges** on **0**. Click a column, then another one. Step back and press **Y**. Hold **Y** to set them all off at once.
- **Fly a helicopter or a jet.** Stand beside one and press **Z**.
- **Eight new districts** around the old city: an army base, a container port, a refinery, a power station, an old town, a fairground, an airport and a suburb. See [all districts](#districts-bridges-and-terrain).
- **Night and thunderstorm.** Press **G** to change the light.
- **Fire climbs** from floor to floor until a burnt-out tower falls.
- **Disasters.** Press **U** for an earthquake, a tornado or a flood wave.
- **The sandbox page** on **U** also sets the stars, the traffic and the gravity.
- **Streets react.** Hydrants burst, gas lines blow up and whole blocks go dark.
- **An elevated train** that derails when its track breaks.
- **A seventh star.** Something very big comes for you.
- **Music** that rises with the stars, and **gamepads**.

## What was new in 0.10.1

- **X stays on its target.** Hold **X** and it locks the most dangerous enemy in clear sight. It stays there until that enemy is gone, then takes the next most dangerous one. A lamp post or a passing car no longer costs you the lock.
- **X leads properly.** The crosshair keeps up with whatever crosses the view, and it allows for the turn of a jet, so F-16s can be shot down.
- **X works from vehicles.** From a tank or a ship it used to point over the target.
- **The gun of the coast guard cutter** hits what you aim at while the ship is moving.

## What was new in 0.10.0

- **Drive what you find.** Stand beside a tank, a car or a ship and press **Z**, and press it again to get out. A tank flattens cars and breaks through walls. A panel shows the condition, the speed and whether the gun is loaded. All of it can be destroyed too, with you inside or not.
- **Walk into the buildings.** Front doors open by themselves, and broken windows and holes in the front are ways in as well. Stairs lead from floor to floor, past furnished rooms, and out onto the roof.
- **See through the dust.** **N** puts on a mask that finds people, vehicles and fires in dust and smoke.
- **A pump shotgun** on **9**. The closer the target, the worse the damage.
- **Petrol stations** burn and blow up when you hit them.
- **The army comes in trucks** at five stars, with soldiers who carry assault rifles. **Ambulances** bring paramedics who treat the injured and take them along.
- **Nobody appears out of nowhere.** The harbour roads end in tunnels on the far shores. Police, army and the cars that replace lost ones come from there, over the bridges. When no road is left, the army comes over the water in landing craft. You can sink those with everything on board.
- **People look, move and fall like people.**

### Where to find it

| What | Where | How |
| --- | --- | --- |
| Tanks | Fort Calder parade ground and motor pool | **Z** beside it. A lost one is replaced after a while. |
| Ships | Fort Calder east quay for the armed cutter. South quay for the container ship and motorboat | **Z** from the quay takes the helm. |
| Cars | Any street, parked or moving | **Z** beside it. Whoever sits in it gets out. |
| Police cars, fire engines, army trucks, ambulances | Where their crew has left them | **Z** beside it. **E** switches the siren on, and traffic makes way. An army truck only has a horn. |
| Petrol stations | One on the south quay, one on the east quay, one on the Northbank promenade | Shoot a pump from a distance. |
| Rooms and roofs | Any front door, broken window or hole in a front | Walk in and follow the stairs up. |
| All of it at a glance | The map | **M**. Vehicles that wait for you are blue squares, petrol stations yellow. |

## What was new in 0.9.0 and 0.8.0

- People run from smoke, two F-16s join at six stars, and boats can be sunk.
- Photographed skies and surfaces with soft shadows and reflections. Press **G** to change the lighting.
- Emergency crews with a job to do, and sound that depends on distance and weight.

</details>

**Upgrading?** Finish your current run before reloading. The city resets on reload. Reopen `Faultline.html` and check for **v0.16.0** on the menu. The [previous release](https://github.com/raulgobr/Faultline/releases/tag/v0.14.0) has the 0.14.0 game, and the [0.11.1 release](https://github.com/raulgobr/Faultline/releases/tag/v0.11.1) an [archive of earlier builds](https://github.com/raulgobr/Faultline/releases/download/v0.11.1/Faultline-archive.zip).

## First flight

1. **Try a chain collapse.** Shoot twice at the orange ring on the tower to your right. The tower falls across the street and takes the next one with it. Press **T** while it falls to watch in slow motion, **T** again to restore normal speed and **B** to see the damage. Then the first patrol comes. From now on your points go into the [haul](#pursuit-and-scoring). Get out of sight to keep it, or stay and earn more.
2. **Burn the refinery, then fight.** Press **M**, choose **Cinder Point** and **Air**, then **Reappear**. Press **4** and throw meteors at the large tanks. One lights the next, and a card counts them. When 25 of the 41 are gone, a line says that Cinder Point burns. Press **R** to get back to the plaza and bring buildings down until you have five stars. Half as many tanks come as before, and late. In another run start at **Fort Calder**. Three things stand in a row along its west side: the red and white radio mast, the white radar ball and the search radar with its turning dish. Once all three are down, no tank and no helicopter comes at all.
3. **Follow the traffic.** Press **M** and select **Northbank** in the bridge row. Choose **Air**, then **Reappear**. Fly along the deck toward the waterfront. Try **2** on a cable anchorage or **1** on the road between the towers. Watch the deck flex, cars brake and unsupported sections drop into the harbor.
4. **Explore on foot.** On the map, use **Vehicles & landmarks** to select **Linden Gardens** or **Ferry Courts**. Choose **Street** and reappear. Equip the chainsaw with **7**, approach a tree until the reticle brackets close and hold the attack button against the trunk.
5. **Compare two meteor strikes.** Press **Space** to rise, then **4**. Aim at the metal crown of a building and follow the lead meteor's marker. After cooldown, aim at a clear stretch of road. The roof sheds damaged parts while the street develops a crater you can enter. Hold **Space** to fly out.
6. **Take a tank.** Press **M**, choose **Battle tank** at Fort Calder and reappear beside it at street level. Press **Z** to get in. **W** and **S** drive, **A** and **D** steer, and the gun fires where you look. **E** works the machine gun. **Z** lets you out.
7. **Ram a bridge with a ship.** The container ship lies at the south quay and is on the map as well. Press **Z** to take the helm, sail round the west corner of the island and head for West Harbor Bridge at full speed. The deck is only two metres above the water, so nothing fits under it and something has to give. Ships need time to turn, so line up early. **Space** sounds the horn.
8. **Walk up a building.** Go up to a front door and it slides open. Take the stairs, look around the rooms and step out onto the roof. When the building comes down with you in it, it carries you along and lets you out on the rubble.
9. **Blow up a petrol station.** The yellow marks on the map show them. Shoot a pump from a distance. The cars at the pumps go up as well.
10. **Put on the mask.** Bring a tower down, stay in the dust and press **N**.
11. **Take a tower down with charges.** Press **0** and click a few columns on one side of the ground floor. The card on the right says which way it will fall. Step back and press **Y**.
12. **Close the airport.** Press **M**, choose **The Runways**, pick **Air** and reappear between the two runways. An airliner starts about once a minute, and the next one is already on its way in. Drop a meteor strike on the pavement. Everybody now uses the other runway until yours is cleared and mended.
13. **Start a forest fire.** Reappear at the edge of a wood near **Pinewood** and throw a meteor into the trees. Rise and watch which way the wind carries the fire. A helicopter with a bucket and a flying boat come to put it out.
14. **Melt down the reactor.** At **Dynamo Flats**, tear down the cooling towers or the pumps. A card shows how much cooling is left and then counts down 25 seconds. Hold **Shift** and get at least 400 m away. A large blast right at one of the domes starts the countdown at once.
15. **Break the dam.** Press **M** and pick **Stillwater Dam** under **Vehicles & landmarks**. Hit the wall until the card says that it is cracking, then rise and watch the lake run down the valley.
16. **Set off an avalanche.** On **Highmoor Summit** a bank of snow hangs over the western edge. Hit it with an Impulse bolt, step back and watch it run down to the village.
17. **Play a mission.** Press **O**, pick one and start it. The card shows what is left to do and the time.
18. **Get back to the plaza.** Press **R** to return to the opening viewpoint with the damage still in place. In plain sight of the police it may have to wait for the charge, and a line tells you the seconds. Behind a building it works at once. To restore the city, pause and choose **Restart**.

## Controls

| Action | Keyboard and mouse |
| --- | --- |
| Move and boost | WASD and Shift |
| Aim | Mouse or arrow keys |
| Fire, strike or throw a held object | Left click or Enter |
| Equip a weapon or power | 1–0, or mouse wheel |
| Set off the charges | Y, one after the other. Hold it for all at once |
| Missions, upgrades, sandbox | O, I, U. The same key or Esc goes back to the game |
| Grab a vehicle, loose object or building panel, then throw it | Right click or E, then repeat |
| Pull yourself toward a surface | Hold Q |
| Launch or rise | Space |
| Descend in flight | C, including C + W |
| Toggle flight | F |
| Return to the plaza. While somebody sees you, with a full charge only | R |
| Get in or out of a vehicle | Z |
| Put the mask on or take it off | N |
| Vanish or reappear. While somebody sees you, for 8 seconds at most | V |
| Open or dismiss the teleport map | M |
| Move the map marker | Click, arrows for 1 m or Shift + arrows for 10 m |
| Reappear at the marker | Reappear button, Enter on the map or double-click |
| Lock the most dangerous enemy | Tap X to pick the highest threat again. Hold X to keep tracking |
| Toggle quarter-speed simulation | T |
| Show or hide run stats | B |
| Change the light: daylight, golden hour, after rain, night, thunderstorm, or one that changes by itself | G |
| Show or hide the frame-time panel | J |
| Save a PNG without the HUD during play | K or the camera button |
| Save a PNG without the HUD or weapon | Shift + K |
| Hide or show the display. The weapon stays | H |
| Recapture the mouse | L or click the game |
| Pause or resume | Esc or P |

### Vehicle controls

| In a vehicle | Keyboard and mouse |
| --- | --- |
| Drive and steer | WASD |
| Full speed | Shift. In a car it also lets the rear slide |
| Look and aim | Mouse |
| Fire | Left click. A tank, an armored carrier and the coast guard cutter have a gun of their own. Anywhere else you fire your ranged weapons. Blades stay stowed |
| Machine gun of a tank | E |
| Horn of a car. Siren of a police car, fire engine or ambulance, on and off | E |
| Handbrake of a car, horn of a ship | Space |
| Get out | Z |

When a vehicle is shot to pieces, you are thrown clear.

Almost everything with wheels can be driven. New places to look:

| Vehicle | Where |
| --- | --- |
| Haul truck and bulldozer | Greyrock Quarry, in the pit |
| Tractors and harvester | Goldfield, in the fields and beside the barns |
| Loaded hay truck | Goldfield, beside the straw stack. A spark or a shot sets its bales on fire. They burn for a minute and light whatever you drive it into. Get out in time: halfway the tank goes up |
| Baggage tractor, aircraft fueller, apron bus, push-back tug and more | At the gates of Breakwater International, while an airliner stands there |
| Airfield fire tender | In front of the fire station at Breakwater Field |
| Timber harvester | At the edge of the wood above the sawmill in Pinewood. It saws off every tree that its head reaches |
| School bus | Near the shops of Pinewood |
| Snow groomer | Beside the ski jump in Highmoor |
| City bus, box truck, log truck, dump truck, hay truck and camper | On the roads to Meridian, Pinewood, Highmoor, Goldfield and the quarry |

In the airfield fire tender the left mouse button works the foam cannon.

### Aircraft controls

| In the air | Helicopter | Jet |
| --- | --- | --- |
| Move | W and S forward and back, A and D sideways | W more speed, S less speed and brake, A and D roll |
| Steer | Mouse turns the nose | Mouse |
| Up and down | Space and C | Space takes off from 225 km/h |
| Faster | Shift | Shift |
| Left click | Rockets | Cannon, and a missile once the enemy in the crosshair is locked |
| E | Nose gun | Bombs |
| Flares against missiles | F | F |
| Aim at the most dangerous enemy | Hold X | Hold X |
| Get out, also in the air | Z | Z |

The **hang glider** on Highmoor Summit needs no key. Run over the end of its ramp, and it flies where you look. **W** makes it faster, **S** slower, and **Space** lets go. Wind that rises along a slope and the hot air over a fire carry it.

Helicopters wait at Fort Calder, at the mountain rescue in Highmoor and beside the business jets in Cargo City. The two fighter jets are at Fort Calder and point east over the water. Hold **W** and **Shift**, then press **Space** at 225 km/h. To land, hold **S** and come in low over one of the two runways south of the airport. Below 70 m the wheels come out once you are slow enough, and a mark shows the start of the nearest runway. If you get out in the air, you glide down, and Space lets you fly on.

### Gamepad and touch

| Gamepad | |
| --- | --- |
| Move, push for full speed | Left stick |
| Look, push to lock on | Right stick |
| Fire | RT |
| Grab, or second gun of a vehicle | LT |
| Up and down | A and B |
| Get in or out | X |
| Next tool, hold for the tool wheel | Y |
| Tool back or forward | LB and RB |
| Flares in an aircraft | LB or RB |
| Slow motion, charges, mask, lighting | Cross up, down, left, right |
| Map and pause | Back and Start |

Press any button once and the game finds the gamepad. The prompts then name its buttons.

On touchscreens, drag on the left to move and the right to aim. Tap a slot to equip it. The large button fires, swings, saws or throws according to what you're holding. Tap the map, stats or pause button for those views. The mask has its own button, and a steering wheel appears when a vehicle is in reach. Landscape gives the widest view.

Use **C** to descend. Browsers can reserve **Ctrl + W** for closing the tab. Faultline requests protection for W during fullscreen play and a close warning during a run. Browser and system settings determine whether those protections work.

## Weapons and powers

| Key | Equipment | How to use it |
| --- | --- | --- |
| 1 | Impulse | Fire explosive bolts. Aim low on a tower to take support away from more floors. |
| 2 | Arc cutter | Tap for a local cut. Hold on the opening to hit the next exposed support. |
| 3 | Gravity well | Pull loose objects and parts of nearby structures inward over several pulses before the final blast. |
| 4 | Meteor strike | Call down six rocks. The marker predicts where the first one will hit. **Intercept** means something lies in its path. |
| 5 | 50 mm machine gun | Use short bursts to chip a column or damage a vehicle. Heat widens the sight and an overheated barrel needs time to cool. |
| 6 | Katana | Slash across the target within 2.25 m. Hold to alternate cuts from right and left. |
| 7 | Chainsaw | Tap for one cut or hold to keep sawing within 1.8 m. Keep contact to cut through a tree. |
| 8 | Axe | Swing down from overhead within 2 m. Repeated blows can fell a tree or dent a car. |
| 9 | Pump shotgun | Nine heavy pellets per shell. Get close: within 7 m they hit with full strength, and past 70 m they do nothing. |
| 0 | Demolition charges | Click a column to stick a charge on it. The card on the right says which way the building will fall. **Y** sets them off. |

**The boats in the harbour** can be hit with everything that reaches them. A ferry takes two or three Impulse bolts or about 25 machine-gun rounds, the small launch about 9 rounds. First come holes and torn deckhouses, then fire, then the engine stops, and in the end the hull lists and goes under. A meteor breaks a ferry in two. Survivors swim to life rafts. The boat counts as destroyed when it starts to sink. Some minutes later another one takes over its route.

The melee brackets close when a target is within reach. Keep moving with a walking target until contact, especially during the slower axe swing. A flash confirms contact. The swing stops at the first person or solid surface it strikes. Metal, wood, glass and concrete give different feedback. Use the ranged tools for structural damage to buildings and bridges.

A grabbed object follows the aim point with its own inertia. Watch for **Pulling in**, **Throw clear** or **Throw blocked** before releasing it. A wheel or corner can catch a nearby wall. Grapples follow moving surfaces and release when the attachment breaks.

## Districts, bridges and terrain

| District | Where | What is there |
| --- | --- | --- |
| Breakwater | In the middle | The island with the towers, the plaza and the south quay |
| Northbank | North of the island | Promenade, hospitals, markets and apartments |
| Fort Calder | Northwest | Army base, helipads, airstrip, motor pool and east quay. Its search radar, radar dome and radio mast command the hunt |
| Ironside Docks | West | Container port with cranes |
| Cinder Point | Southwest | Refinery. Its tanks burn and blow up, and the army drives on what is in them |
| Dynamo Flats | Northeast | Power station with reactors. Without it the city goes dark, and the cameras of the hunt with it |
| Lantern Quarter | East | Old town |
| Brightwater Pier | Southeast | Fairground with a big wheel, and a stadium |
| Meridian | Far east, over two causeways | New town with glass towers, opera, museum and arena |
| Breakwater Field | South | The old terminal, with small planes and hangars |
| Breakwater International | South, east of the old terminal | New terminal with two piers and twelve gates |
| Cargo City | South, west of the old terminal | Freight halls, hangars, control tower and fuel farm |
| The Runways | Far south | Two runways and the taxiways between them |
| Fernhill | North, behind Northbank | Houses and gardens |
| Pinewood | Northwest, in the forest | Timber town with a sawmill, cabins and a camp |
| Highmoor | Far north, below the summit | Mountain village with the cable car |
| Goldfield | Northeast | Farms with barns, silos and pastures |
| Greyrock Quarry | Far northeast | Quarry with a cement works |

Between them lies open country with **Highmoor Summit**, **Larch Lake**, **Stillwater Reservoir** and its dam, and two lookouts, **Pinewood Lookout** and **Crag Tower**.

The central island has 79 destructible buildings. Northbank adds 30 more across 24 blocks, with a waterfront promenade, two hospitals, markets, apartments, a library and parks. The city starts with 800 pedestrians in central Breakwater and 240 in Northbank. The skyline and the mountains on the horizon are scenery.

The city simulates traffic in detail near you. Drivers on distant streets wait until you approach, so you can travel across the whole city without simulating every vehicle at once. The map shows where a crossing has lost support.

**Northbank Bridge** links the island to Northbank. **West Harbor Bridge**, **East Harbor Bridge** and **South Harbor Bridge** carry traffic to the outer districts. All four crossings have walkable decks, individual roadway sections, cable stays, anchors and supporting piers. A hit can tear out part of a lane while adjacent lanes remain. Losing enough support can make the deck sag, twist and fail in sequence. Drivers brake for queues, wrecks and holes. Cars that lose wheel support carry their momentum into the fall.

**M** opens a live map of the whole world. Hills are shaded and have contour lines. Woods, lakes, snow and fields have their own colors, and the runways carry their numbers. The buttons beside it lead to an **Overview** and to every district. Turn the wheel to zoom, drag to look around and click where you want to go: a street, the summit, a runway. Where nobody can stand, such as in a lake or inside a house, it picks the nearest clear spot and says so.

Use a bridge button to inspect gaps and the **Open**, **Damaged** or **Closed** status. A red cross marks where a road ends. Landmark labels track damage. The map also shows petrol stations, vehicles that are free to drive (blue squares, the ships at the quay among them), airliners, cable cars, fires, burnt forest, fire crews, ambulances, police (diamonds), army (triangles), landing craft and ground rubble. The three places that feed the hunt have a red mark each, and below their names stands what they give it. The ring around a mark empties with what you destroy there, and a line through it says that the place is dead. The legend beside it explains what is in the picture at that moment. The radar in the corner shows the same around you, and animals close by as well.

Choose **Street** for a road, intact deck or accessible crater floor, **Roof** for a surviving roof, or **Air** to set an altitude. Check the proposed landing before confirming. The game searches for a clear spot and can switch to flight over gaps or water. If the surface changes just as you confirm, check the revised landing and press **Reappear** again. If somebody saw you when you opened the map, the jump needs a [full charge](#pursuit-and-scoring), and the button counts the seconds until it works.

Rooftop masts, collars and machinery can intercept a meteor high above the occupied floors. Impact damage travels into their roof supports. Street impacts change the visible ground and its collision surface together. Repeated strikes can widen and deepen the same crater. Foundations and shorelines limit excavation. Vehicles, pedestrians and loose debris respond to the altered terrain. A crater that breaks a water main fills up. A car in it stalls and its driver gets out. Yours stutters first and has five seconds to get back to dry ground.

## Pursuit and scoring

**Your haul.** Without stars every point is safe at once. From the first star on, what you earn goes into the haul, which stands under the stars with its factor: ×1.00 at one star and 0.25 more for each further one. The highest star of the hunt counts for everything in the haul, also while the stars fade. The haul is safe when the last star is gone. Half of it is lost when your armor breaks. The same happens when you restart, leave, start a mission or change **Police stars** on the sandbox page while you are hunted. Only safe points can buy upgrades. Stars that you set on the sandbox page never fade, and some missions set stars too. With such stars there is no haul, and every point is safe at once. Rewards of missions are always safe.

**What pays.** Damage is worth points, and a plan makes more of them:

| What you do | What it pays |
| --- | --- |
| Bring a building down with demolition charges | More than three times as much for the same damage. Twice that if it is down to a low stump and only buildings with your charges in them have lost a floor. |
| Let a building fall on others | The second one double, the third and every further one three times as much. |
| Meteor strike, gravity well | Half for the same damage. They need no plan. |
| Keep hitting, each time within 3.5 seconds (**Series** on the screen) | ×1.5 from the second hit, ×2 from the fourth, ×2.5 from the sixth, ×3 from the eighth. A small thing like a street lamp is a quarter of a hit. A building counts once, and a whole collapse is one hit. |
| Bring a building down with the arc cutter or the machine gun | At least ×3.3 or ×3.6, even without a series, because it takes so long. |

The same tower of 14 floors brings about 1,350 points with Impulse, 1,900 with the arc cutter, 1,600 with the machine gun, 1,900 with meteors and 1,650 with the gravity well. With charges it brings 2,450 if no other building loses a floor, and 1,225 if one does. The prices above and the series are already in these numbers: many hits make a long series, charges make none.

**Time attack** has none of this, no haul and no marked tower. **V** and the map are free there, and the light does not change by itself. Every third hit in a row raises the multiplier by one, up to **×8**.

A **chain collapse** follows the physical cause of the damage. A slab or a smaller piece of masonry can break a neighboring building even after the series has ended. The screen shows how many buildings the chain has and what the last one pays, for example **Chain of 3 buildings · triple pay**. **B** shows your largest chain alongside the run totals.

Under **Settings → Pursuit → Difficulty**, choose the maximum number of active pursuers at six stars. This includes reinforcements already on the way, including those on landing craft. Parked vehicles waiting for you at the base are separate.

| Difficulty | F-16s | Tanks | Police cars | Minimum time between successful dispatches |
| --- | ---: | ---: | ---: | ---: |
| Easy (default) | 2 | 3 | 2 | 1.04 s |
| Medium | 3 | 4 | 3 | 0.91 s |
| Hard | 4 | 5 | 4 | 0.80 s |

Switching difficulty while paused applies when you resume. Surplus active units withdraw. Crews already on a landing craft can finish unloading. Each level keeps the same star requirements, armor and reduced accuracy of distant ground fire. The first call still sends a single patrol. At seven stars, fewer new reinforcements are needed alongside Goliath.

The first patrol is sent 15 seconds of game time after the first report, or after as little as 5 if you tear down a lot at once. Separate collapses, lost floors, closed bridges, destroyed vehicles and casualties determine the response. Losing seven floors each from three buildings draws a stronger response than losing 21 floors from one. Firing into empty space alone can earn only one star. Under the stars you read why the latest one came.

| Stars | After the star before | Factor of the haul | Response |
| --- | --- | ---: | --- |
| 1 | 5–15 seconds from the first report | ×1.00 | Patrol |
| 2 | 20–30 seconds | ×1.25 | Police backup |
| 3 | 25–42 seconds | ×1.50 | Helicopter and armored support |
| 4 | 30–45 seconds | ×1.75 | Tanks |
| 5 | 35–51 seconds | ×2.00 | Army trucks with soldiers, and more air support |
| 6 | 40–60 seconds | ×2.25 | F-16s with guided missiles, up to the selected limit |
| 7 | After a lot more damage | ×2.50 | One huge walking machine |

**Tear down a lot of the city and the stars come faster.** From the third fallen building on every wait gets shorter, down to the first number in the table. So somebody who tears down everything in sight has six stars after not quite three minutes.

These intervals apply once enough damage has been reported. Patrol officers engage at short range and low altitude. Helicopters and military units can engage higher and farther away. Turrets must turn toward you before firing. A damaged helicopter can trail smoke, shed its rotor and fall. Fire engines respond to fires independently. Your armor recovers after a break in incoming hits. When it runs out, you are stopped: half of the haul is lost, the stars are gone, and you start again above the plaza.

**The F-16s** come in from more than a kilometre away, fire up to two missiles each on the way, pass low overhead and turn around for the next run. A missile follows you while it sees you. The HUD shows **Missile incoming**, a marker shows where it is, and beeps get faster as it comes closer. Break its view with a building, vanish with **V**, or shoot it down. Press **X** when the warning sounds and hold it to follow the missile. If several are in clear sight, the one expected to reach you soonest comes first. A direct hit costs about 8% armor. What it hits instead of you takes real damage, and that damage gives you no points and no stars. A jet that is shot down trails smoke and crashes into whatever is below. It brings about 84 points at six stars, and more in a series of hits.

### What the hunt lives on

Three places of the old city feed the hunt. What dies there stays dead for the rest of the run. Only the first police car always comes.

| Place | Dead when | What the hunt loses |
| --- | --- | --- |
| **Fort Calder**, command | The search radar with its turning dish, the white radar dome and the radio mast are all down. | All tanks and all helicopters. Every star lasts 10 seconds longer before the next one, and the search for you no longer widens. |
| **Cinder Point**, fuel | 25 of its 41 tanks are gone. | Half of the tanks, half of the armored carriers and trucks, and all jets but one. On Easy that leaves no tank at four stars and one at five and six. What still comes drives slower. Two minutes later the petrol stations are dry and no longer blow up. |
| **Dynamo Flats**, power | Three of the four large transformers in its switchyard, two of its three turbine halls or both reactors are gone. | Its cameras. In streets without power they lose you one and a half times as fast, by day as well. |

Whoever is in the street or in the air at that moment goes on. When a star comes and its usual unit is missing, the line under the stars says why, for example **No tanks: Fort Calder is down**.

More that is missing later:

- Tanks, trucks, helicopters and jets that you blow up where they stand at Fort Calder are missing from the attacks for the rest of the run. Once its two jets are gone, none comes on Easy any more, and the mission **Two aces** cannot start in this run.
- One dark block is enough to be lost sooner. A street cabinet feeds the block where it stands, some of them also the one across the street. Break it, and it is dark there for four minutes.
- The radar dome of the fort and the control tower of the airport guide the aircraft. Without one of the two they come 20 seconds later and have to get closer to find you, without both 40 seconds later and closer still.
- For a minute after the television mast in Fernhill has fallen, the search for you does not widen.
- Meridian, Pinewood, Highmoor and the airport have police, fire or rescue stations of their own. One that is torn down sends nobody any more, and help has to come from the tunnels.
- A large transformer that blows up within 25 m of Goliath stops it for six seconds, with its cooling vents open. The boxes at street corners are too small for that.
- A **Gravity well** pulls police cars, trucks and helicopters along.

### Getting away

**V** and **M** make you disappear, and your stars stay. While somebody sees you, this costs a **charge**. A full one hides you for 8 seconds, and then they see you again. The bar under the stars shows what is left, and the rim of the screen turns orange for the last two seconds. The charge fills up again in 40 seconds.

- **A jump on the map** needs a full charge and takes all of it. Until then the button says **Ready in 23 s**. The same goes for **R**, back to the plaza, and a line tells you the seconds. Pressing **V** first and opening the map after that does not make it cheaper. When the charge runs out behind the open map, they see you there as well.
- **If nobody sees you** at the moment when you press **V** or **R** or open the map, it costs nothing, and you may stay invisible as long as you like. The button says **Reappear · free**. So get behind a building first. Right after you come back they have not found you again yet. For these three seconds it counts whether anybody could see you: in front of a tank you pay, behind a wall you do not.
- **Without stars** there is no charge and no limit.

Vanishing releases held objects and grapples. Pursuers search around your last known location, then widen their search after you return. They can spot you again or trace your gunfire. A melee hit on a person or response unit also gives away your position. Staying quiet and out of sight lowers the wanted level. The first star goes about 20 seconds after they have lost sight of you, or 38 seconds after you reappear from **V** or **M**. Each further star goes 9 seconds later. While you are invisible, the stars stand still. The line under the stars counts down to the moment when the haul is safe.

**Night, rain and smoke hide you.** In the dark between the lamps they see you from a little more than half as far, in a street without power from about a third. Mist, rain, smoke and trees overhead help as well. A fire close by, your own shots and the lamps of your vehicle give you away. In a thunderstorm no helicopter takes off. Evening comes after about five minutes of a run and night two and a half minutes later, see [Lighting](#graphics-saves-and-recovery).

**Smoke empties the streets.** People on the pavement who can see a fire, an explosion or the dust of a collapse are frightened, up to about 180 m away. Buildings hide it from them. They run until it is out of sight and calm down after that. Police cars and fire engines still get through: drivers and pedestrians make way for a siren.

### Enemies and targets

Red and orange rings mark enemies. Gold marks the current focus. **X** locks the most dangerous enemy in clear sight, also one behind you.

- **The order** starts with incoming missiles, Goliath and nearby armed F-16s, followed by armored carriers, tanks, helicopters, army trucks with soldiers on board, soldiers, officers and patrol cars. It follows what each of them really costs you: a carrier brings three soldiers, who run once it is destroyed, and a tank fires seldom. In a vehicle tanks come before carriers, because one shell does far more to it than light rounds. Whoever is too far away to hit you counts for less. Among equals the closest comes first, and rather one that is in front of you, firing or already damaged.
- **The lock holds** until the target is destroyed, starts to fall, flies out of reach or stays out of sight for a second and a half. Then the next one gets its turn. Nothing that turns up in the meantime takes the lock away, unless the target is harmless, like an empty vehicle.
- **Release X** to aim freely. Every new press checks all directions for the most dangerous threat, even immediately after the previous press.
- X skips withdrawing units and missiles that have passed you. Empty vehicles and falling aircraft are a last resort. Walls, other people and rubble can block a lock. If a parked car hides somebody up to the chest, X aims at what shows above it.

**Run stats** also appear on pause and at the end of Time attack. Each vehicle counts once, including secondary wrecks. A building counts at its first collapse and later failures add only newly lost floors. A bridge counts once when no driving route remains across it. Evacuations and fatalities are tracked separately. Fatalities give no points.

**The lower part of B shows current conditions.** Injured counts people still recovering from a nonfatal strike, including those walking again. Trapped counts drivers waiting for a safe way out of a damaged vehicle. Displaced counts residents with missing floor support whose fate remains unknown. These counts give no points and stay out of lifetime totals. A driver or resident counts as evacuated once on reaching a safe sidewalk. Someone evacuated earlier can die later in the same run.

Hits use the detailed pose. A glancing hit can cause a stagger, an interrupted stride or a kneel before the person gets up and moves away. The contact region, tool and earlier injuries affect the outcome. These are game rules. A direct hit to the torso or head still registers immediately as fatal. A driver may leave a stopped vehicle, be trapped or die. Emergency units can remain parked after their crews stand down.

## Graphics, saves and recovery

- **Lighting.** The light changes by itself. A run begins in clear daylight. After five minutes comes the golden hour, then night, a morning after rain and the next day, one after the other within about fourteen minutes. In more than half of these rounds a thunderstorm moves in for two minutes. Each change takes 45 seconds. To hold one of the five looks, choose it under **Settings → Lighting** or on the sandbox page (**U**), or press **G** until it comes. **Changes by itself** lets the time go on from where it stood. The game remembers your choice when browser storage is available. A look other than daylight that you had chosen in an older version stays. WebGL 2 enables the full lighting effects.
- **Frame times.** Press **J** to see the lighting look, rendering resolution and quality in use. Every two seconds the panel shows FPS, the longest frame, how many frames took more than 100 ms, and how long simulation and drawing took.
- **Slow frames.** A desktop browser with WebGL 2 and hardware acceleration gives the full lighting, reflections, shadows and smoke. Keep **Quality** on **Auto**, which lowers the resolution first and the effects second. You can also choose **Medium** or **Low**. Both also draw the detailed models only from closer by. **Render scale** sets the resolution and **Sharpen image** turns the final sharpening on or off. **Settings** also controls field of view, look sensitivity, enemy markers, audio and the FPS display.
- **Compatibility graphics.** If WebGL 2 is unavailable, the game starts with simpler CPU graphics at Low detail and muted audio. Use the speaker button to enable sound. Press **G** to change the sky and colors in this mode. If the graphics context fails during play, the game tries to switch renderers while keeping the run alive.
- **Lost mouse aim.** Press **L** after a screenshot or focus change to request capture without firing. Ordinary cursor movement and the arrow keys still work without capture.
- **Stuck or falling.** Use **Space** to launch, **R** to return to the plaza, or **M** to select a clear arrival. While police or army see you, **R** and a jump on the map wait for a full [charge](#getting-away). Falling through a broken span engages flight over the water. Release **C** before descending again.
- **Run interrupted.** If a message appears, record the displayed version and error. Close it and start a fresh run. If the portable file is missing or damaged, download [a fresh copy](https://github.com/raulgobr/Faultline/releases/download/v0.16.0/Faultline.html).
- **Saved records.** Restarting, reloading or returning to the main menu ends the current city. All-time totals, settings and the Time attack best use local browser storage when permitted. A different browser, profile or file location can show different records. Private browsing and clearing site data can remove saved records.

## How the simulation works

A bridge tracks connected roadway cells, cable attachments and supports. An isolated lane can fall away while the far lane stays open. Cars become free rigid bodies before a severed joint sinks through their chassis. The short rotation around a broken pier uses a simplified hinge. Detached pieces use rigid-body physics.

Buildings come down in stages. A tower breaks at the storey that has lost its support. The part above leans, shatters and crushes the storeys below, one bay at a time, for as long as its weight is more than the columns can carry. Sometimes a stump with open floors stays behind. Facades break away, and the pieces that land stay on the ground as rubble. A falling section can scrape or lodge against a neighbour and start another collapse. Smaller slabs, vehicles and wrecks use rigid-body physics. Collision shapes are simplified, so the exact outline of a fall is an approximation.

The pieces that land leave solid rubble you can climb, grapple onto or use for cover. A roof pile leaves the route underneath open until its support fails. The simulation merges nearby deposits, caps the number of piles and recycles loose debris to stay within its budget. Small details such as exposed rebar and glass are decorative.

Move sideways past a window to see the desks shift against the back wall. Nearby rooms have floors, ceilings, walls and distinct lighting. A breach can release furniture and residents. Evacuees check doors and landing space, with timed travel through the stairs. The game limits how many residents enter active play at once. Closed-room figures and drivers visible through windshields have no separate collision bodies. Active people can be struck by weapons, moving rubble, vehicles and falling floors.

The renderer skips geometry hidden behind intact walls and opens those sightlines as walls break. Things near you are drawn with [detailed models made in advance](src/render/README.md#baked-models). They change only the picture: what you can hit and break is the same as from afar. The room renderer draws up to 390 visible indoor figures on High, 263 on Medium, 148 on Low and 106 in compatibility mode. Simulation and drawing costs are measured separately so a physics spike need not reduce resolution.

## Development

Use Node.js 22.12 or later and npm in this folder. Install the locked dependencies and launch the development server.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. The development entry point is `index.html`. Run `npm run build` to write the static site to `dist/` and rebuild `Faultline.html` in this folder. The portable build puts the scripts, pictures, fonts and notices into one file, then replaces the previous file once assembly succeeds. Use `npm run preview` to serve the built site locally.

### Verification

Start with the checks closest to the change. For example, the following commands test first-person poses, ferry traffic and repeated hits on a column.

```sh
npm test -- test/melee-models.test.js
npm test -- test/quay-traffic.test.js
npm test -- --test-name-pattern=R028 test/column-impact.test.js
```

For a broader check, run each command separately. The simulation scripts run without a browser and leave saved results untouched.

| Command | What it checks |
| --- | --- |
| `npm test` | Runs test files one at a time with a limit of 1.5 GB of JavaScript memory per process. |
| `npm run replay` | Replays two Impulse shots over 890 steps and checks fragment motion and neighboring impacts against `scripts/replay-baseline.json`. `npm run replay -- --record` stores a new baseline. |
| `npm run check:collapse` | Tries several aim directions and burst lengths in fresh cities without responders, crowds or effects. |
| `npm run check:walkers` | Follows the street population in both districts for a minute. Checks walking distance and survival, vehicle motion and traffic on each bridge. |
| `npm run stress` | Simulates five minutes of damage in the two core districts. Checks that all four bridges close and score once each, tests craters, debris and crowds, and reaches six stars. Use `npm run stress -- --long` for 15 simulated minutes. |
| `node --max-old-space-size=512 --expose-gc tools/sim/restart.mjs` | Loads Dynamo Flats, draws one frame and closes the city while keeping the renderer alive. Reports heap use and any tracked objects still held after four collections. Pass a checkout directory to compare an older build in a separate process. |
| `npm run audit` | Validates the findings and rebuilds `reports/Faultline-audit.html` from the saved frames, templates and measurements in `audit/`. Rebuilding does not remeasure anything. |

See the [0.16.0 test results](SESSION_NOTES.md#results-of-0160) and their [recorded measurements](reports/Faultline-0.16.0.json) for the strength of the hunt, stars, points, frame rates and gameplay checks. See the [0.15.0 results](SESSION_NOTES.md#results-of-0150) with their [recorded measurements](reports/Faultline-0.15.0.json), the [0.14.0 results](SESSION_NOTES.md#results-of-0140) with their [recorded measurements](reports/Faultline-0.14.0.json) and the [0.13.0 results](SESSION_NOTES.md#results-of-0130) with their [recorded measurements](reports/Faultline-0.13.0.json) to compare. The [0.7.5 realism results](reports/Faultline-Realism-Results.md) describe the earlier [audit evidence](audit/realism-075/README.md). For the interactive report or to run `npm run audit` in a fresh clone, extract [Faultline-reports.zip](https://github.com/raulgobr/Faultline/releases/download/v0.11.1/Faultline-reports.zip) into the project folder first. It contains the saved images and video used by the audit.

### Folders

The [0.16.0 release](https://github.com/raulgobr/Faultline/releases/tag/v0.16.0) has the offline game and its [SHA-256 checksum](https://github.com/raulgobr/Faultline/releases/download/v0.16.0/SHA256SUMS.txt). The [0.14.0 release](https://github.com/raulgobr/Faultline/releases/tag/v0.14.0) has the previous game and the [0.13.0 release](https://github.com/raulgobr/Faultline/releases/tag/v0.13.0) the one before. 0.15.0 and 0.15.1 had no release of their own. What they brought is part of 0.16.0.

The [0.12.0 release](https://github.com/raulgobr/Faultline/releases/tag/v0.12.0) has that game, the trailer and a [media pack with ten screenshots](https://github.com/raulgobr/Faultline/releases/download/v0.12.0/Faultline-v0.12.0-Reddit.zip). Extract the media pack into `reports/` to restore the promotional files.

The [0.11.1 release](https://github.com/raulgobr/Faultline/releases/tag/v0.11.1) has that game and three optional ZIP files. To restore the older files in a fresh clone, save the games of these releases as `archive/v0.14.0/Faultline.html`, `archive/v0.13.0/Faultline.html`, `archive/v0.12.0/Faultline.html` and `archive/v0.11.1/Faultline.html` and extract the ZIP files into the project folder. `Faultline-archive.zip` contains earlier games, `Faultline-reports.zip` contains reports and audit evidence, and `Faultline-captures.zip` contains early screenshots and graphics tests.

| Name | What is in it |
| --- | --- |
| `Faultline.html` | The game. `Faultline-City.html` is a shortcut to it. |
| `archive/` | Every older version, playable. `older-builds/` holds the two files from before the version numbers, `test-screenshots/` the pictures of early checks. |
| `reports/` | Audits, comparisons and results, with pictures and the video in `media/`. |
| `src/`, `public/`, `index.html` | The game's code, pictures, sounds and fonts. |
| `src/assets/models/` | The detailed models for close views, one file per subject. A script writes them, nobody edits them by hand. |
| `tools/models/` | The code those models are made from. It is not part of the game. |
| `tools/terrain/` | The code that shapes the mountains. It writes the files `src/game/terrain-*.js` with data in them. |
| `test/`, `tools/`, `scripts/` | Tests, measuring tools and the build. |
| `audit/` | Measurements behind the reports. |
| `dist/`, `node_modules/` | Made by `npm`. Nothing in there is edited by hand. |

### Tools

Each tool lives in `tools/`. Browser tools start a headless browser on the graphics card; run one at a time.

- `tools/gpu`: GPU captures of scenes and render pass timings in headless Chrome. `node tools/gpu/run.mjs city --out=tools/gpu/out/city --look=day --quality=high`. Scene groups: showroom, damage, units, city, tower, dust, blast, ground, crater, settled, meteor, finish, parks, cars, and since 0.14.0 highmoor, goldfield, pinewood, meridian, halls, quarryPit, runways, flights, ramp, concourse, cargo, country, forest, undergrowth, wildfire, animals, livestock, birds, sealife, cableway, reservoir, meltdown, cloud. `tools/gpu/scenes.mjs` lists all of them. `--areas=highmoor` builds that district only and loads much faster. Add `--bench` or `--passes` for timings.
- `tools/gpu/model.mjs`: shows one baked model by itself from five sides. `SHAPE=turfA node tools/gpu/run.mjs model --only=model-front,model-near --out=<folder>`. `MAT`, `COLOR` and `PARAM` set the material number, the colour and the parameter of the part. `FAR=2` steps back, `AT=.8` looks higher. Several names with commas stand in a row. `tools/gpu/studio.mjs` does the same for a freshly baked file and stays open between pictures. Its head explains the options.
- `tools/models`: the detailed models. `node tools/models/bake.mjs <set>` runs `tools/models/<set>.mjs`, prints the triangles of each model and writes `src/assets/models/<set>.bin`. `--dry` only prints. `kit.mjs` has small pieces for all of them, such as bolts, hinges, lamps, hoses and grilles, and lists them at its head. See [Baked models](src/render/README.md#baked-models).
- `tools/terrain`: the shape of the open country. `node tools/terrain/bake.mjs` works out the hills, the lake and what grows where, then `slopes.mjs` lays one hill back behind its field and `trails.mjs` adds the footpaths and streams. `--look=<folder>` also writes pictures of the land from above.
- `tools/sim`: CPU cost of the simulation and of drawing, with no browser. `node --max-old-space-size=512 tools/sim/bench.mjs idle,tower,barrage`. Also `tools/sim/draw.mjs` (`--against=<folder>` compares another checkout) and `tools/sim/crowd-build.mjs` (`--root=<folder>`).
- `tools/sky`: measures the photographed sky module on the graphics card. `node tools/sky/run.mjs --browser=chrome --look=day,gold,rain --shots`.
- `tools/audio`: renders the sound mixer offline and writes a WAV, a spectrogram and numbers for each scene. `node tools/audio/run.mjs mayhem,siren-street --out=<folder>`. Use `--list` to see every scene.
- `tools/gpu/map.mjs`: draws the map and the radar with the real districts and says how long each picture took. `node tools/gpu/map.mjs --areas=all --shots=overview,airfield,radar:0:60:1064 --out=<folder>`.
- `tools/hud`: draws the HUD, the map and the menus in many states and window sizes, and lists panels that cover each other. `node tools/hud/run.mjs --out=<folder> --size=1366x768,1879x922`. Add a **t** to a size for a touchscreen.
- `tools/people`: builds the models of the people in `src/assets/`.
- `tools/shell`: opens the portable file the way a player does and reports time to menu, time to first frame and long frames. `node tools/shell/run.mjs Faultline.html --browser=firefox --wait`. Needs `playwright-core`.
- `tools/e2e` plays the portable file with real keys and mouse in Firefox and Chrome. Run `node tools/e2e/play.mjs Faultline.html --browser=both --seconds=45`. Compare two saved results with `node tools/e2e/compare.mjs old.json new.json`. For this release, `node tools/e2e/tour.mjs Faultline.html --browser=firefox --only=lines,fuel,hide,sky,quiet --strict` checks the places that feed the hunt, the charge, the change of light and the line of news. Omit `--only=…` for the whole tour. `node tools/e2e/rate.mjs old.html new.html --browser=firefox` compares the frame rate of two builds in turns. `node tools/e2e/places.mjs game.html` measures one picture at fixed places of all districts, `node tools/e2e/strain.mjs game.html --only=quake,boss` during the big events.
- `tools/art`: rebuilds the pictures. `python3 tools/art/build-sky.py <folder>` for the skies, `python3 -I tools/art/build-pbr.py <folder> --fetch` for the surfaces, `python3 -I tools/art/canopy.py <folder> public/art/canopy.webp` for the trees, `tools/art/build-needles.py` for the twigs of the forest. See [ARTWORK.md](ARTWORK.md).

### Source guide

- `src/main.js` runs the game loop, menus, input, the frame and the FPS panel.
- `src/startup.js` builds a city in small steps behind the menu, so the page keeps responding, and draws the opening view before play starts.
- `src/graphics.js` owns the canvas and the WebGL context, loads the pictures, and switches to the CPU renderer when WebGL is missing or lost.
- `src/faults.js` skips a frame that throws an error, and ends the run only when errors keep coming.
- `src/capture.js` saves screenshots as PNG files, with or without the HUD.
- `src/ui.js`, `src/map.js`, `src/stats.js`, the style sheets and `index.html` hold the menus, HUD, map, settings and reports. `src/hud-craft.js` and `src/hud-air.js` have the prompts and the panel for vehicles, `src/hud-haul.js` the haul, the line under the stars and the points on the pause and title page, `src/hud-cards.js` the cards on the right, `src/hud-news.js` the one line for news, hints, answers to keys and the names of the districts, `src/hud-cloak.js` the charge for vanishing, `src/hud-marks.js` the marks on places, `src/hud-keys.js` the names of the keys, `src/hud-room.js` knows where the words of the HUD are, `src/console.js` is the frame of the pages Missions, Upgrades and Sandbox, `src/help.js` has the page with all controls, `src/guide.js` decides when a hint is due.
- The map has files of its own. `src/map.js` shows the opened map and the radar. `src/map-sheets.js` keeps what stands still as pictures and repaints only the pieces that have changed. `src/map-paint.js`, `src/map-relief.js`, `src/map-country.js`, `src/map-lines.js` and `src/map-airfield.js` paint those pictures. `src/map-layers.js` and `src/map-live.js` draw what moves, `src/map-marks.js` the symbols, `src/map-hearts.js` the three places that feed the hunt, `src/map-names.js` the names and `src/map-legend.js` the legend. `src/map-places.js` lists where one can travel to.
- `src/assets/people.bin` and `people.json` hold the models of the people, `src/assets/models/*.bin` the detailed models of everything else.
- `src/render/` is the deferred renderer. Its passes, module shape and shader rules are in [src/render/README.md](src/render/README.md). `src/render/materials/` has one file per family of surfaces.
- `src/game/` holds the simulation and the rules. Its files are grouped by name:
  - Loop and player: `clock.js`, `performance.js`, `viewport.js`, `input.js`, `player.js`, `flight.js`, `navigation.js`, `settings.js`, `looks.js` (the five lights), `daytime.js` (how one turns into the next), `cloak.js` (the charge for vanishing), `next-run.js` (the city that waits behind the menu), `progress.js`, `card.js`.
  - Systems: `systems.js` lists everything that goes on beside the crowd and the police, such as fire, trains, air traffic or the reactor, and says what such a system may offer.
  - City: `arena.js` with `arena-tools.js` (the tools of the player) and `arena-blast.js` (blasts and cuts), `district.js`, `boroughs.js`, `northbank*.js`, `harbor.js`, `boats.js` (courses and hulls), `boat-damage.js`, `hull-mesh.js`, `fleet-motion.js`, `fleet-view.js`, `flotsam.js`, `flora*.js` (how trees grow and what is drawn of them), `street-props.js`, `street-plan.js`, `street-furniture.js`, `sculptures.js`, `road-course.js`, `signals.js`, `world.js`, `interior.js`, `vessels.js` (ships at the quay), `ship-*.js` (how a large ship is drawn), `ferry-model.js`, `launch-model.js`, `tug-model.js` and `barge-model.js` (boats on the rivers), `station-*.js` (stations of the elevated railway), `roof-looks.js` and `roof-things.js` (what is drawn on a roof), `outer-roads.js` and `tunnel-cover.js` (the tunnels), `far-*.js`.
  - Open country: `world.js` (which places are flat, where streets leave them and where one may go), `terrain.js` with `terrain-data.js` and `terrain-file.js` (heights and what grows there), `terrain-far.js` (mountains on the horizon), `flat-seam.js` (the ground under towns), `terrain-contact.js` and `footing-*.js` (feet, wheels and wreckage on a slope, loose boulders), `country-cover*.js` (grass, crops, bushes, stones), `country-places.js` (names of sights).
  - Forest and fire: `forest*.js` (which trees stand where, how they break and burn, what is drawn of them), `wildfire*.js` (fire in the open country and those who fight it), `waterbomber.js`, `firecopter.js`, `timber-fire.js` (burning timber houses).
  - Animals: `wildlife*.js` (deer, boars, foxes, hares, wolves, bears), `livestock*.js` (farm animals and pets), `birds*.js`, `sealife*.js` (ducks, swans, dolphins, fish, seals, a whale).
  - Airport: `airfield-plan.js` (runways, taxiways and stands, used by everybody), `airfield.js` (whether a runway is clear, its lamps), `airtraffic*.js` (landings, taxiing and departures), `airliner-*.js` (the aircraft), `ramp*.js` (work at the stands and the fire brigade of the airport).
  - Power station, dam and cable cars: `reactor*.js` (cooling, meltdown, blast and the zone after it), `reservoir*.js` (the wall, the lake and the wave), `cableway*.js` (line, cabins, summit and hang glider).
  - Districts: `areas/` has a family of files for each of the outer districts, `areas/index.js` lists them. `areas/kit.js` has what a builder of a district may use. `areas/ways*.js` and `areas/shore.js` build roads, causeways and banks. `areas/*-models.js` say where the baked models of a district belong.
  - Destruction: `structure.js`, `collapse.js`, `front.js`, `crush-front.js`, `block.js`, `snap.js`, `crumple.js`, `footing.js`, `spoil.js`, `debris.js`, `burial.js`, `physics.js`, `solver.js`, `column-impact.js`, `masonry.js`, `tower-parts.js`, `bearings.js`, `crush.js`, `fracture-detail.js`, `section-contact.js`, `pile-contact.js`, `roof-support.js`, `held-impact.js`, `meteor-roof.js`, `craters.js`, `crater-mesh.js`, `ruins.js`, `ruin-model.js`, `wreckage.js`, `rubble-impact.js`.
  - Bridges: `bridge-*.js`.
  - Driving: `pilot.js` (getting in and out, controls, hits), `pilot-tank.js`, `pilot-boat.js`, `pilot-car.js` (one file per family), `pilot-tools.js` and `lens-room.js` (the camera behind a vehicle), `tank-*.js`, `wheel-drive.js`, `car-road.js`, `car-show.js`, `boat-handling.js`, `boat-contact.js`, `boat-crew.js`, `deck-gun.js`, `garage.js` and `army-post.js` (tanks that wait for you).
  - Inside buildings: `floor-plan.js` (rooms, doors and stairs of a tower), `indoors.js`, `openings.js`, `stairs.js`, `indoor-*.js` (damage inside), `window-holes.js` (ways in through a broken front), `wall-tear.js`, `ride.js` (falling along with a building), `tenants.js` and `tenant-hit.js` (who sits in the rooms), `furnish*.js`, `furniture*.js`, `room-*.js`.
  - Petrol stations: `petrol.js`, `petrol-lots.js` (where they stand), `petrol-model.js`.
  - Vehicles: `automotive*.js`, `traffic*.js`, `quay-traffic.js`, `junctions.js`, `obstacles.js`, `driving.js`, `guided-cars.js`, `car-*.js` (doors, panels, explosions), `driver-alarm.js`, `player-traffic.js`, `newcomers.js` (cars that replace lost ones), `siren-lane.js`, `shove.js`, `street-graph.js`, `route-legs.js`, `transit.js`, `wheel-hull.js`, `movers.js`, `fleet*.js`, `automotive-country.js` (lorries, buses, tractors and campers), `district-traffic.js` (which cars belong to which district), `farm-machines.js`, `helicopter-*.js`, `rail-shapes.js` (the baked pieces of the railway), `truck-*.js` (what the tanker and the trucks share), `cabin-*.js` (the inside of cars and who drives them).
  - People: `crowd*.js` (simulation, routing, mood, reactions, crews, bodies, outfits; `crowd-exodus.js` knows the way out of a place in danger), `smoke-sight.js` (who sees which smoke), `wardrobe.js`, `walker.js`, `person-contact.js`, `street-population.js`, `occupants.js`, `drivers.js`, `evacuation.js`, `ragdoll.js`, `fall*.js`, `struggle.js`, `wounded.js`, `blood.js` (how people fall).
  - Weapons: `device.js`, `autocannon.js`, `melee*.js`, `grapple.js`, `gun.js`, `targets.js` (rings and the lock of X), `threat.js` (who is how dangerous), `sighting.js`, `head-mesh.js`, `body-mesh.js`, `weapon-mesh.js`, `shotgun*.js`, `wall-bite.js`, `mask.js`.
  - Pursuit: `difficulty.js` (dispatch intervals and unit limits), `response.js` (stars and units), `star-reasons.js` (why a star came), `response-fire.js`, `response-losses.js`, `response-withdraw.js`, `arrivals.js` (the way into the city), `landing-*.js` and `slipway.js` (boats that bring vehicles), `army-*.js`, `soldier*.js`, `ambulance.js`, `medic*.js`, `sortie.js` (how the F-16s fly), `missiles.js`, `fighter-*.js` (their models), `unit-wrecks.js`, `dispatch.js`, `corridor.js`, `spawn-sight.js`, `crew-duty.js`, `hazards.js`, `fire-access.js`, `fire-avoidance.js`, `outcomes.js`, `stations.js` (police, fire and rescue stations of the new districts), `lifelines.js` (the three places that feed the hunt, and the table of what is missing without them), `command.js` (what the control tower of the airport and the television mast are worth to it), `visibility.js` (how well the player can be seen).
  - Points: `score.js` (damage, series and chains), `pay.js` (all prices), `haul.js` (what is safe and what can be lost), `charges-clean.js` (whether a demolition hurt another building), `first-target.js` (the marked tower), `upgrades.js` and `career.js` (what was bought and what is saved).
  - Effects and sound: `effects*.js`, `audio*.js`, `dust-feed.js`, `labels.js`.
  - Drawing support: `render-scene.js`, `batches.js` and `resident-batch.js` prepare the lists of objects the renderer draws. `static-sectors.js` holds what never moves in pieces that are only drawn when they are in view, `afar.js` leaves only the large parts of what is far away, `ground-cells.js` only the road markings around the player, and `land-casters.js` packs the shadows of the whole land. `pile-queue.js` spreads the models of growing rubble piles over several pictures. `occlusion.js` and `shadow-projection.js` leave out what cannot be seen. `motion.js` and `tracks.js` tell the temporal filter where moving bodies were a picture ago. `ground-light.js` and `history-map.js` mark the ground. `software*.js` are the CPU fallback: `software.js` rasterizes, `software-solids.js`, `software-city.js` and `software-sprites.js` draw shapes, towers and effects, `software-materials.js` bakes the textures.
  - Close views: `close-ups.js` (which shapes have a detailed twin), `finishes.js` (the numbers of the surfaces a baked model can name), `model-file.js` (the file format), `close-bays.js` and `close-facades.js` (detailed windows and walls on the towers near the player), `close-towers.js` and `masonry-bays.js` (which models the glass and the brick towers use), `front-fittings.js` (fire escapes, balconies, air conditioners), `portal.js` (street doors), `shop-bays.js` (shops with goods and a room behind), `room-close.js` (furniture near the player), `greens.js` and `meadow.js` (grass, hedges and flower beds).
  - Shared: `common.js` (math, shapes and material numbers), `geometry.js`, `sculpt.js`, `bake.js` (meshes made at the start).

The [0.12.0 trailer](https://github.com/raulgobr/Faultline/releases/download/v0.12.0/Faultline-v0.12.0-Trailer.mp4) uses in-engine footage with the HUD hidden, staged camera angles and a separate mix of the game's music and sound effects. The earlier preview, made before 0.8.0, is in `reports/media/` after extracting the reports archive.

[Artwork sources, prompts and licences](ARTWORK.md) cover the original images, the photographed skies and the surface photographs. Sound effects are synthesized locally by the `audio*.js` files. Third-party notices for Three.js, Rapier, Ubuntu Sans and Ubuntu Sans Mono are in `dist/NOTICES.txt` and embedded in the portable file.
