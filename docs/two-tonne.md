# Two Tonne Tango

One small salvage firm against six giant hermit crabs. The desktop game at `/two-tonne` needs WebGL 2. Choose **Start a shift**, **Pot Luck**, then **Cast off**.

## First recovery

The gold hook is already within reach. Tap **Space** to attach, steer to one side and hold **J**. Keep the line tight while the crab winds up. Avoid the stripe by steering across it, then pull while the crab catches its breath. The work meter cannot pass 70% until you open the lock. Enzo’s radio message turns green when you do.

A hot rope turns red. Feed slack with **K**. Half a second of slack while a crab stalks you also provokes a charge. If a red line is about to snap, cut it. Work already completed is safe. Hook the new gold clasp after each release. Floating salvage repairs the hull and adds to your pay.

Once the building floats free, hook it again. The winch reels automatically. Steer beyond the marker so the building itself passes through the ring. Sweep the remaining rings and bring the building to the green pier.

## Controls

| Action | Keyboard | Standard pad in harbour water |
| --- | --- | --- |
| Steer toward a screen direction | WASD or arrows | Left stick |
| Hook or release all lines | Space | A |
| Reel / pay out | J / K | RT / LT |
| Brake | X | LB |
| Boost through danger | Shift | B |
| Switch a single hook | C | RB |
| Add or remove a second line | F | Y |
| Wrap or release a yellow buoy | Q | X |
| Pause | P or Esc | Start |

Press M to mute. Use the pointer for menus. A line passing close to a buoy shows a Q prompt. A wrapped line gets 60% extra leverage. Pull across a claw for more torque. Feeding slack cools both lines.

## Port files

| Job | Missing property | Lock |
| --- | --- | --- |
| Pot Luck | Hawker roof | Pull gold during a charge warning or recovery. |
| Grandstand | Stadium | Boost across a moving foam ring while connected. |
| Durianna | Concert hall | Pull using a buoy as a pulley. |
| Wheel Deal | Singapore Flyer | Keep two lines under pull through a spin. |
| Check Out | Sky park | Brake and reel two lines in recovery after the double charge. |
| The Landlord | Merlion | Watch the radio. The rule changes at every clasp. |

Day recoveries open the next port and that port’s night shift. Night adds a clasp, current, extra attacks and another survey gate. Clearing a night job unlocks a Rush course. In Rush, tow straight away through 8–13 markers. Red arrows show ferry movement. Hits on the tug or its cargo cost two seconds. Boost through a crossing to avoid the penalty. Missing the deadline loses the job.

A completed job earns one star. Beat the target time for another. Keep ropes intact, or avoid all ferry hits in Rush, for the third. The board records best times and stars separately. Each of the first three distinct clears adds a tug. All four engine, line, winch and hull upgrades transfer between tugs. Costs rise from 4 to 16 salvage per level.

## Implementation and checks

The local profile `two-tonne-salvage-v1` stores completed jobs, salvage, upgrades and rig. The mute switch uses the suffix `-mute`. Contracts restart from the dock. [Physics](../lib/two-tonne-game.ts) runs at 60 Hz. The [Three.js harbour](../lib/two-tonne-scene.ts) merges rigid geometry and animates the crew, claws, legs, boats and landmarks independently. [The overlay](../lib/two-tonne-overlay.ts) projects rope endpoints, warning arcs and survey circles from the same camera.

Run `npm run test:indie` for rig, progression, loss and all 18 bot checks. With the arcade running, `node tests/e2e/two-tonne.mjs` checks WebGL launch, towing, pause and a Rush fixture. Set `BASE_URL` for a custom port.
