// The baked pieces of the landing craft and of the motor boat, for whoever puts
// them together and for tools/models/landing.mjs, which makes them: the middle
// and the size of the box around each. Pieces that repeat along the ship have
// their middle at x 0, the others stand where they belong.
export const PIECES={
  landerSide:[0,1.4,4.62,2.74,2.3,.5],landerFender:[0,1.4,4.62,2.74,2.3,.5],
  landerBay:[0,3.85,4.25,2.8625,2.5,.9],landerLocker:[0,3.85,4.25,2.8625,2.5,.9],
  landerDeck:[0,2.62,0,2.8875,.08,7.9],
  landerBow:[11.4,4.4,4.15,5.9,3.8,1.2],landerBowPort:[11.4,4.4,-4.15,5.9,3.8,1.2],
  landerStern:[-15.3,2.2,0,.5,3.6,9],landerRamp:[2.55,-.12,0,5.6,.7,7.6],
  landerHouse:[-12,3.6,0,6.6,2.3,8.9],landerBridge:[-11.3,5.85,1.9,4.7,2.5,4.9],
  landerGunner:[0,.93,0,.5,1.86,.6],landerHand:[0,.93,0,.5,1.86,.6],
  // The hull of the motor boat, one box for what is above the water and one below.
  motorboatKeel:[0,-.18,0,8.2,.64,2.6],motorboatSide:[0,.63,0,8.2,.98,2.6],motorboatDeck:[0,.63,0,8.2,.98,2.6],
  motorboatForedeck:[2.1,1.02,0,2.7,.34,1.6],motorboatHelm:[.42,1.12,0,.8,.52,1.9],motorboatScreen:[0,0,0,.07,.62,1.86],
  motorboatSeat:[-.75,1.08,0,.62,.42,.62],motorboatBench:[-2.75,1.08,0,.7,.42,1.9],motorboatArch:[-2.17,1.55,0,.5,1.3,2.1],
  motorboatCowl:[-4.3,1.02,0,.62,.62,.44],motorboatLeg:[-4.42,.4,0,.3,.9,.2],
  landerRoof:[-11.4,8.9,1.9,4.6,3.6,4.5],landerGun:[-10,7.95,3.1,2.4,1.7,1.1],landerEngine:[-12,5.75,0,6.4,2.3,8.7]
}
