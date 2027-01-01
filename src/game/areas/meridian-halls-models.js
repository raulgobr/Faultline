import {ID,MAT as M,part,vec} from '../common.js'

// The baked shapes of the public buildings of Meridian, see tools/models/meridian-halls.mjs.
// Each has a box here, middle and size in metres, in the frame in which it was modelled.
// The baking tool reads the same list, so the two cannot drift apart. A model may reach
// beyond its box.
export const BOX={
  // Opera, in the frame of a petal of the fan
  mhPetalA:[[0,14,18],[6.2,9,20]],mhPetalB:[[0,14,34.5],[9,9,13]],mhPetalC:[[0,20,47.5],[12,17,13]],
  mhStrut:[[0,8,43.6],[4,16,9]],mhGlass:[[0,9,40.5],[7.8,18,.7]],mhGlassDoor:[[0,9,40.5],[7.8,18,.7]],
  mhDrum:[[0,6.6,28],[5.4,13.2,.6]],mhDrumDoor:[[0,6.6,28],[5.4,13.2,.6]],
  mhStalls:[[0,2.6,19],[5,5.2,17]],mhFoyer:[[0,0,25],[10,.06,42]],mhGallery:[[0,5,30],[6,1.6,4]],
  mhCopper:[[0,4,0],[6,8,.4]],mhProscenium:[[0,5.4,0],[19,10.8,1]],mhCurtain:[[0,4.4,0],[4.6,8.8,.8]],
  mhValance:[[0,0,0],[14.6,2.4,.7]],mhChandelier:[[0,-1.6,0],[5,3.6,5]],mhPiano:[[0,.7,0],[1.6,1.4,2.6]],
  mhStair:[[0,3,5.4],[3.3,6.4,11]],mhScene:[[0,4,-.4],[17,8,1]],mhHills:[[0,2.3,0],[14.8,4.6,.4]],mhCloak:[[0,2.4,0],[9.6,4.8,2.6]],mhTable:[[0,.6,0],[.8,1.3,.8]],
  // Arena, in the frame of a bay
  mhLower:[[0,3,21.6],[8,6,9]],mhUpper:[[0,10,33],[12,8,11]],mhFrame:[[0,8,35.5],[.7,16.5,14.5]],mhRing:[[0,17,41],[13,1.3,3]],
  mhDomeA:[[0,22,34],[13,11,14]],mhDomeB:[[0,30,20],[17,8,16]],mhDomeHub:[[0,32.4,0],[26,6,26]],
  mhBlades:[[0,8.5,43.4],[13.8,17,3]],mhBladesDoor:[[0,8.5,43.4],[13.8,17,3]],mhBoard:[[0,-4.2,0],[8,8,8]],mhBasket:[[0,2,-1],[1.9,4,3]],
  // Galleria, in the frame of a bay with the shops of one side towards +z
  mhShopWear:[[0,2.25,12.3],[9.3,4.5,10.6]],mhShopBooks:[[0,2.25,12.3],[9.3,4.5,10.6]],mhShopCafe:[[0,2.25,12.3],[9.3,4.5,10.6]],mhShopGifts:[[0,2.25,12.3],[9.3,4.5,10.6]],
  mhWalk:[[0,5,5.7],[9.3,2.4,2.8]],mhSideLow:[[0,2.5,20.9],[9.3,5,.6]],mhSideUp:[[0,8.2,14],[9.3,6.4,14.6]],mhVault:[[0,14.5,0],[9.3,8,14.4]],
  mhFront:[[0,10,0],[1.4,20.4,42]],mhSpan:[[0,5,0],[3.5,2.2,8.8]],mhMover:[[4.7,3,0],[9.4,6,3]],mhMosaic:[[0,0,0],[9.3,.04,14]],mhFountain:[[0,2,0],[6.1,4,6.1]],mhPalm:[[0,1.7,0],[3,3.4,3]],
  // Squares and park
  mhLake:[[0,0,0],[42,.05,42]],mhBank:[[0,.4,0],[46,1.2,46]],mhWays:[[0,.03,0],[88,.06,88]],mhArch:[[0,.9,0],[10,2.4,2.4]],mhClimber:[[0,2.7,0],[6.4,5.4,6.4]],
  mhSlide:[[0,2.4,0],[5.6,4.8,4]],mhSwing:[[0,1.3,0],[5.6,2.7,2.1]],mhStem:[[0,3.6,0],[2.2,7.2,2.2]],mhCanopy:[[0,9,0],[14.2,3.6,14.2]],mhBand:[[0,7.2,0],[15.4,15,3]],mhJet:[[0,1.5,0],[.8,3,.8]],mhFlag:[[1.5,5,0],[3.6,10.4,.7]],
  // Museum
  mhWall:[[0,6.5,-.2],[10,13,.7]],mhStrip:[[0,13.2,0],[8,3.4,32]],mhTube:[[0,2.65,0],[16.4,5.9,8]],mhTubeEnd:[[0,2.6,0],[15.6,5.2,.2]],mhLining:[[0,2.62,0],[15.7,5.3,8]],
  mhSkull:[[0,0,1.8],[2.6,1.4,5.6]],mhJaw:[[0,-.9,2.3],[3.2,.8,5]],mhRibs:[[0,-.6,0],[3.1,2.9,3.1]],mhTail:[[0,0,0],[1.2,1.2,3.2]],mhFin:[[1.3,-.4,-.1],[2.8,1.1,1.4]],
  mhPlane:[[0,0,-.9],[10,2.9,7.4]],mhArt0:[[0,0,0],[2.56,1.76,.08]],mhArt1:[[0,0,0],[2.56,1.76,.08]],mhArt2:[[0,0,0],[1.66,2.26,.08]],mhArt3:[[0,0,0],[2.56,1.76,.08]],
  // Market hall and station
  mhTile:[[0,6.9,0],[12.4,4.4,12]],mhColumn:[[0,2.6,0],[3.6,5.2,3.6]],mhGable:[[0,6.8,0],[12,4.2,.4]],mhFish:[[0,1,0],[3.1,2,1.1]],mhTrack:[[0,.18,0],[12,.36,3.8]],
  mhCase:[[0,1,0],[2,2,1.1]],mhRings:[[0,2,0],[2.2,4,2]],mhCairn:[[0,2,0],[2,4,2]],mhFolded:[[0,2,0],[2.2,4,2]],mhWalker:[[0,1.7,0],[2,3.4,2.4]]
}
// The same frame without its panes, for what a blast or a fall has shaken.
export const BARE={mhDomeA:'mhDomeABare',mhDomeB:'mhDomeBBare',mhDomeHub:'mhDomeHubBare',mhGlass:'mhGlassBare',mhGlassDoor:'mhGlassDoorBare',mhVault:'mhVaultBare',mhFront:'mhFrontBare',
  mhStrip:'mhStripBare',mhTubeEnd:'mhTubeEndBare',mhGable:'mhGableBare'}
export const boxOf=name=>{const [p,s]=BOX[name];return {p,s}}
// The part that shows a model at a place, turned by q and stretched by k.
export function piece(name,color=0xffffff,{at=null,q=ID,k=null,mat=M.PLAIN,param=0}={}){
  const [p,s]=BOX[name],a=part(p[0],p[1],p[2],s[0],s[1],s[2],color,mat,q,name,param)
  if(k){a.p.multiply(vec(...k));a.s.multiply(vec(...k))}
  if(q!==ID)a.p.applyQuaternion(q)
  if(at)a.p.add(at)
  return a
}
