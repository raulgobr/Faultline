// The baked pieces of the large ships (tools/models/ships.mjs): in what frame each
// is drawn, and the room it takes up in the ship, from which its distance to the
// camera is measured. Everything lies in the frame of the ship, the bow at +X and
// the water line at y 0. The part that carries a piece sits at the origin of the
// ship and has the size `s`, so every corner is at its true place.
//   s     size of the part that carries it
//   from, to  opposite corners of its room
const freighter=[85,16,16],ferry=[43,30,12],piece=(s,from,to)=>({s,from,to})
export const CAST={
  freighterStern:piece(freighter,[-42.5,-3,-7],[-28,4.6,7]),
  freighterWaist:piece(freighter,[-28,-3,-7],[17,4.4,7]),
  freighterBow:piece(freighter,[17,-3,-7],[42.5,5.2,7]),
  freighterName:piece(freighter,[-42.6,1.5,-7],[31,5,7]),
  freighterNameWest:piece(freighter,[-42.6,1.5,-7],[31,5,7]),
  freighterDeck:piece(freighter,[-42.5,3.4,-7],[42.5,5,7]),
  freighterBowGear:piece(freighter,[31,3.6,-3.6],[41.5,8,3.6]),
  freighterSternGear:piece(freighter,[-42.7,3.5,-4],[-39,6.5,4]),
  freighterHouse1:piece(freighter,[-39.6,3.5,-6.4],[-28.1,6.2,6.4]),
  freighterHouse2:piece(freighter,[-39.8,6.2,-6.6],[-27.7,9,6.6]),
  freighterHouse3:piece(freighter,[-39.4,8.9,-6.2],[-28.1,11.7,6.2]),
  freighterHouse4:piece(freighter,[-39,11.6,-5.8],[-28.5,14.4,5.8]),
  freighterBridge:piece(freighter,[-35,14.4,-7.3],[-28.4,18,7.3]),
  freighterFunnel:piece(freighter,[-38.8,13.6,-1.8],[-35.3,20,1.8]),
  freighterBoat:piece(freighter,[-37.5,9,5.7],[-31.7,12,7.9]),
  freighterCrane:piece(freighter,[-1.3,4.75,-1.4],[4,17,2.7]),
  freighterHatchA:piece(freighter,[-26.3,3.4,-6.4],[16.1,5.1,6.4]),
  freighterHatchB:piece(freighter,[16,3.4,-5.1],[28.4,5.1,5.1]),
  shipStack1:piece([12.15,2.56,2.44]),shipStack2:piece([12.15,5.16,2.44]),shipStack3:piece([12.15,7.76,2.44]),
  // Between two others: only the ends and the roof of these can be seen.
  shipInner1:piece([12.15,2.56,2.44]),shipInner2:piece([12.15,5.16,2.44]),shipInner3:piece([12.15,7.76,2.44]),
  // For the ferry of tools/models/ships-ferry.mjs.
  ferryHull:piece(ferry,[-21.2,-.8,-5.4],[21.2,2.7,5.4]),
  ferryCars:piece(ferry,[-21,2.6,-5],[21,6.5,5]),
  ferrySaloon:piece(ferry,[-13,5.5,-4.9],[13,9.3,4.9]),
  ferryBridge:piece(ferry,[7.4,8.2,-3],[11.6,11.5,3]),
  ferryFunnel:piece(ferry,[-1.3,8.2,-1.1],[1.3,12.3,1.1])
}
