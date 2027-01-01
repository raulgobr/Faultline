import {Matrix4} from 'three'
import {MAT as M,part,quat,rot,seeded,vec} from './common.js'
import {heightAt,STEP} from './terrain.js'

// What lies over the tunnels that lead out of the larger world. The one in the
// north runs into the hillside behind Fernhill: earth is banked against it, and
// further in the slope closes over it. The one in the east dives under the
// channel: a rampart of boulders in the water, with a tower that airs it. The one
// in the west still ends in the wall of the docks and needs nothing.
//
// Frame of a tunnel as in outer-roads.js: -Z points into the city. `box` is the
// shell itself: half its width, its height, and where it begins and ends.
const CONCRETE=0x8b8579,PALE=0xb1aa9b,TURF=0x66743f,LAWN=0x6f8248,GRAVEL=0x85827a,BUFF=0xb59a78,STEEL=0x4b5259
const ROCK=[0x7a766d,0x8a8478,0x6b6862]
const FALL=.66              // metres that a bank falls on every metre to its side
const solid=a=>{a.solid=true;return a}

// Grass from the roof down to the ground on both sides, held by stepped walls
// beside the way in.
function banks({half,high,from,to}){
  const out=[],run=high/FALL+1,slope=Math.atan(FALL),long=Math.hypot(run,run*FALL),thick=1.2
  for(const s of [-1,1]){
    const x=half+run*.5-Math.sin(slope)*thick*.5,y=high-run*FALL*.5-Math.cos(slope)*thick*.5
    out.push(solid(part(s*x,y,(from+to)*.5+.7,long,thick,to-from-1.4,LAWN,M.GRASS,rot(0,0,-s*slope))))
    const step=2.9
    for(let i=0;i*step<run;i++){
      const top=high-i*step*FALL+.55,at=s*(half+(i+.5)*step)
      out.push(solid(part(at,top*.5-.2,from+.6,step+.02,top+.4,1.2,CONCRETE,M.CONCRETE)),part(at,top+.09,from+.6,step+.16,.18,1.5,PALE,M.CONCRETE))
    }
  }
  return out
}
function rocks(rng,places){
  return places.map(([x,y,z,size])=>part(x,y,z,size,size*.8,size*.92,ROCK[Math.floor(rng()*3)],M.CONCRETE,rot(rng()*3,rng()*6,0),'rock'))
}

// --- the hillside in the north --------------------------------------------------

// The open country has a cutting for the shell, see terrain.js. Strips of turf
// close it wherever the ground beside it is higher than the roof. Each leans as
// the slope does, along the tunnel and from one side of the cutting to the other.
// The ground is lowered at every line of its grid that is less than CUT from the middle,
// see BORE in tools/terrain/finish.mjs.
// The hill itself begins at the next line, which is nearer on one side than on the other.
const CUT=15,BENT=.25,SHORT=.7
const wing=(x,s)=>s<0?Math.ceil((x+CUT)/STEP)*STEP-x+1:x-Math.floor((x-CUT)/STEP)*STEP+1
// Lies level in its own frame: `up` is the way up the hill, `side` to the right.
function leaning(up,side){
  const y=vec(-side,1,-up).normalize(),z=vec(0,up,1).normalize()
  return quat().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z),y,z))
}
// From `a` to `b` in one piece, or in several where the ground beside it bends: the grid
// of heights has a kink at every line, and the slope rises over the roof somewhere.
function pieces(rims,a,b){
  const m=(a+b)*.5,bent=rims.some(high=>Math.abs(high(m)-(high(a)+high(b))*.5)>BENT)
  return bent&&m-a>SHORT*.5?[...pieces(rims,a,m),...pieces(rims,m,b)]:[[a,b]]
}
function hillside({x,z},{high,to}){
  const out=[],rng=seeded(611),stones=[]
  const wings=[wing(x,-1),wing(x,1)]
  const sides=wings.map((wide,i)=>d=>Math.max(high-.3,heightAt(x-(i*2-1)*(wide+1),z-d)+.06))
  const lay=(from,until)=>{
    const long=until-from,rims=sides.map(rim=>[rim(from),rim(until)]),crest=[0,1].map(i=>(rims[0][i]+rims[1][i])*.5)
    if(Math.max(...rims.flat())<high+.2)return
    // Two halves, each from the middle to the ground at its own side.
    for(const [i,[low,top]] of rims.entries()){
      const s=i*2-1,wide=wings[i],up=(top-low+crest[1]-crest[0])*.5/long,side=s*(low+top-crest[0]-crest[1])*.5/wide,q=leaning(up,side)
      const middle=vec(s*wide*.5,(low+top+crest[0]+crest[1])*.25,from+long*.5).sub(vec(0,.5,0).applyQuaternion(q))
      out.push(solid(part(middle.x,middle.y,middle.z,Math.hypot(1,side)*wide+.3,1,Math.hypot(1,up)*long+.5,LAWN,M.GRASS,q)))
      if(rng()<long*.3){
        const t=rng()
        stones.push([s*(wide-.5+rng()*1.3),low+(top-low)*t-.1,from+t*long,.9+rng()*rng()*2.6])
      }
    }
  }
  for(let d=10+((z-10)%STEP+STEP)%STEP;d<to+8;d+=STEP)for(const piece of pieces(sides,d,d+STEP))lay(...piece)
  return [...out,...rocks(rng,stones)]
}

// --- the rampart in the channel --------------------------------------------------

const BROAD=44
function rampart({from,to,high}){
  const start=-6,end=to+10,middle=(start+end)*.5,long=end-start,out=[],rng=seeded(977),stones=[]
  out.push(part(0,-2.45,middle,BROAD,4.7,long,CONCRETE,M.CONCRETE),part(0,-.04,middle,BROAD-.8,.14,long-.8,GRAVEL,M.PAVING))
  for(let z=start+2;z<end+2;z+=4.3)for(const s of [-1,1])for(const [side,y,size] of [[.8,-1.4,3.2],[3,-3,3.7]])
    stones.push([s*(BROAD*.5+side+rng()*.7),y+rng()*.6,z+rng()*1.6,size*(.8+.45*rng())])
  for(let x=-BROAD*.5+2;x<BROAD*.5;x+=4.3)for(const [side,y,size] of [[.8,-1.4,3.2],[3,-3,3.7]])
    stones.push([x+rng()*1.6,y+rng()*.6,end+side+rng()*.7,size*(.8+.45*rng())])
  // Lights for the ships, green and red.
  for(const s of [-1,1]){
    out.push(part(s*(BROAD*.5-1.4),2.3,end-1.4,.34,4.6,.34,STEEL,M.METAL,undefined,'drum'),
      part(s*(BROAD*.5-1.4),4.9,end-1.4,.7,.7,.7,s<0?0x35ff8a:0xff3a24,M.GLOW,undefined,'drum'))
  }
  return [...out,...tower(to+2.6),...rocks(rng,stones)]
}
// Clean air in, exhaust out: louvres on every side below the roof.
function tower(z){
  const wide=13,deep=8.4,tall=19,out=[]
  out.push(solid(part(0,tall*.5,z,wide,tall,deep,BUFF,M.BRICK)),part(0,.9,z,wide+.5,1.8,deep+.5,CONCRETE,M.CONCRETE),
    part(0,tall+.25,z,wide+.8,.7,deep+.8,PALE,M.CONCRETE),part(0,tall-6.9,z,wide+.4,.4,deep+.4,PALE,M.CONCRETE))
  for(const s of [-1,1]){
    for(let i=-1;i<2;i++)out.push(part(i*3.9,tall-3.6,z+s*deep*.5,2.9,5.2,.24,0x3d4347,M.VENT))
    out.push(part(s*wide*.5,tall-3.6,z,.24,5.2,deep*.62,0x3d4347,M.VENT),part(s*3,tall+1.4,z,3.8,1.7,3.8,STEEL,M.METAL,undefined,'drum'))
  }
  out.push(part(0,1.4,z+deep*.5+.02,1.5,2.6,.2,0x2f4a41,M.METAL),part(0,tall+4.2,z,.22,7,.22,STEEL,M.METAL,undefined,'drum'),
    part(0,tall+7.9,z,.8,.8,.8,0xff3a24,M.GLOW,undefined,'ball'))
  return out
}

export function tunnelCover(gate,shell){
  if(gate.k===1)return []
  return [...banks(shell),...gate.k?rampart(shell):hillside(gate,shell)]
}
