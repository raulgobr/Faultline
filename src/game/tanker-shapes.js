// The baked pieces of the flying boat that fights forest fires: middle and size of
// the box of each, in metres with the keel on y=0 and the nose along minus z.
// The modeller (tools/models/wildfire.mjs) and waterbomber.js both read them here.
export const TANKER={
  tankerHull:[[0,2.4,.2],[2.9,4.8,19.6]],       // hull, pylon of the wing and cabin
  tankerBand:[[0,2.4,.2],[2.9,3.4,19]],         // second colour on hull and belly
  tankerWingL:[[-7.4,4.9,-.3],[14.2,1.3,3.8]],
  tankerWingR:[[7.4,4.9,-.3],[14.2,1.3,3.8]],
  tankerEngine:[[0,0,0],[1.6,1.7,6.2]],         // around the middle of its cowling, both sides alike
  tankerFloat:[[0,0,0],[1.1,3.9,4]],            // float and strut, below the wing
  tankerTail:[[0,5.2,8.7],[8.4,3.1,2.8]],       // both fins and the plane between them
  tankerProp:[[0,0,0],[4.2,4.2,.7]],            // turns around its own z axis
  tankerBucket:[[0,0,0],[1.9,2.4,1.9]]          // hangs below a helicopter, its rim on y=1
}
// Where the pieces sit that are there twice.
export const ENGINE=[4.4,5.55,-2.1],FLOAT=[11.4,2.85,-.1],PROP=[4.4,5.55,-5.35]
