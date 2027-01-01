// Everything on the wheels of the apron, in metres from the middle of the thing at
// the ground, its nose to -Z. The models in tools/models/ramp*.mjs are drawn in the
// same frame, so the game and the bake both read these tables.
//   size    width, height, length: the box of the baked body
//   wheels  x of the hubs, radius, width and the places of the axles
//   solid   boxes for the solver [y,z,width,height,length,share of the mass]
export const RAMP={
  towtug:{model:'apronTug',size:[1.56,1.9,3.04],wheels:{x:.62,r:.33,w:.26,z:[-.95,.95]},mass:2.6,
    solid:[[.62,0,1.46,.62,2.9,70],[1.3,.1,1.3,.76,1.2,10]]},
  bagcart:{model:'apronCart',size:[1.64,2.05,3.1],wheels:{x:.62,r:.2,w:.14,z:[-.85,.85]},mass:.8,
    solid:[[.44,0,1.5,.2,2.5,70],[1.28,0,1.5,1.5,2.5,30]]},
  dolly:{model:'apronDolly',size:[2.3,.62,3.5],wheels:{x:.8,r:.2,w:.16,z:[-1.05,1.05]},mass:.9,
    solid:[[.42,0,2.2,.3,2.6,100]]},
  beltloader:{model:'apronLoader',size:[1.9,1.95,4.4],wheels:{x:.76,r:.34,w:.26,z:[-1.5,1.5]},mass:3.4,
    solid:[[.66,-.2,1.8,.62,4.2,80],[1.4,-.2,1.6,.9,5.4,20]]},
  highloader:{model:'apronHigh',size:[3.1,1.3,8.8],wheels:{x:1.28,r:.42,w:.34,z:[-2.9,2.9]},mass:14,
    solid:[[.66,0,2.9,.7,8.4,90],[1.6,-3.4,2.9,1.2,1.6,10]]},
  fueller:{model:'apronFuel',size:[2.6,3.75,9.4],wheels:{x:1.02,r:.5,w:.36,z:[-2.9,1.6,2.8]},mass:15,
    solid:[[.95,0,2.4,.9,8.6,34],[2,-3.3,2.4,1.5,1.9,10,'cabin'],[2.1,.9,2.3,1.8,6,56]]},
  catering:{model:'apronCatering',size:[2.6,2.75,8.5],wheels:{x:1,r:.48,w:.34,z:[-2.7,2.5]},mass:7.4,
    solid:[[.85,0,2.3,.6,8.2,60],[1.75,-3.1,2.4,1.5,1.9,20,'cabin'],[2.1,1.1,2.4,2.1,5.6,20]]},
  service:{model:'apronService',size:[2.3,2.6,6.4],wheels:{x:.88,r:.42,w:.3,z:[-2.05,1.75]},mass:5.2,
    solid:[[.8,0,2.1,.6,6,45],[1.6,-2.1,2.1,1.4,1.9,20,'cabin'],[1.6,1,2.1,1.2,3.9,35]]},
  airstairs:{model:'apronStairs',size:[2.24,4.1,5.2],wheels:{x:.8,r:.3,w:.22,z:[-1.4,1.4]},mass:3,
    solid:[[.6,0,1.9,.5,4.4,75],[1.9,-1.4,1.6,2.1,1.9,25]]},
  pushback:{model:'apronPusher',size:[3.9,1.86,7.6],wheels:{x:1.5,r:.56,w:.5,z:[-2.4,2.2]},mass:26,
    solid:[[.72,-1.4,3.8,.9,4.6,80],[.7,2.2,3.8,.8,2.6,12],[1.5,-2.7,1.5,.7,1.5,8,'cabin']]},
  gpu:{model:'apronPower',size:[1.5,1.95,2.9],wheels:{x:.6,r:.24,w:.18,z:[-.9,.9]},mass:2.2,
    solid:[[.98,0,1.45,1.1,2.4,100]]},
  apronbus:{model:'apronBus',size:[3.1,3.2,13.4],wheels:{x:1.32,r:.48,w:.32,z:[-4.2,3.7]},mass:13,
    solid:[[.8,0,3,1,13,60],[2.1,0,3,1.8,13,40,'cabin']]},
  deicer:{model:'apronIce',size:[2.6,3.5,9.2],wheels:{x:1.02,r:.5,w:.36,z:[-2.9,1.5,2.75]},mass:14,
    solid:[[.95,0,2.4,.9,8.8,35],[1.95,-3.2,2.4,1.5,1.9,12,'cabin'],[2.1,1.2,2.4,1.6,5.4,53]]},
  crashtender:{model:'apronTender',size:[3.1,3.6,11.7],wheels:{x:1.24,r:.68,w:.46,z:[-3.75,2.3,3.95]},mass:31,
    solid:[[1.25,0,2.9,1.4,11.3,45],[2.55,-4.1,2.9,1.4,2.7,12,'cabin'],[2.6,1.5,2.9,1.6,7.6,43]]}
}
// Pieces that move on them or lie around them, each around its own hinge or middle:
// [place of the box, size of the box].
export const PIECES={
  apronBand:[[0,.12,0],[.96,.62,6.8]],          // hinge at the middle, climbs to -Z
  apronDeck:[[0,.02,0],[3,.42,5.3]],            // the lift of the container loader
  apronStage:[[0,.45,0],[3.3,1.35,2.3]],        // its front, with the desk
  apronGalley:[[0,1.16,.45],[2.56,2.42,4.9]],   // the box of the catering truck, floor at y=0
  apronPlatform:[[0,.52,-1.9],[2.4,1.3,3.95]],  // slides out of it to -Z, over the cab
  apronBoom:[[0,0,-2.6],[.34,.44,5.6]],         // the arm of the de-icer, hinge at 0, to -Z
  apronBasket:[[0,.62,0],[1.3,1.5,1.2]],
  apronCannon:[[0,.12,-1.3],[.62,.72,3.3]],     // roof monitor, hinge at 0, to -Z
  apronUld:[[0,.83,0],[2.04,1.66,1.56]],        // a container with a slanted side at +X
  apronBags:[[0,.5,0],[1.46,1.06,2.4]],         // a heap of cases on a cart
  apronSign:[[0,.27,0],[1.34,.56,.3]],          // the lit sign of the follow-me car
  apronBar:[[0,.07,0],[1.2,.16,.34]],           // lamps on a roof
  apronChock:[[0,.09,0],[.62,.2,.24]],
  apronHydrant:[[0,.5,0],[1.3,1.1,2]],          // the cart between hydrant and wing
  apronBogie:[[0,.9,0],[3.9,1.9,1.5]],          // the drive of a passenger bridge
  apronWand:[[0,.2,0],[.05,.44,.05]]
}
// The passenger bridges near the eye are those of the old terminal, see bridge* in
// areas/airport-rich.js. These stand in for them from afar. `apronTunnel` is one unit
// long, wide and high, the others are drawn like the models they replace.
export const DISTANT={apronTunnel:[[0,0,0],[1,1,1]],apronCab:[[0,4.4,0],[3.8,3.4,4]],apronPost:[[0,3.5,0],[4.1,7.1,4.1]]}
