import {LANDS,NATURE,HILLS} from '../../src/game/world.js'
import {RESERVOIR,TERRACES,FIELDS} from '../../src/game/terrain.js'
import {fbm,mix,noise,ramp,ridged,smooth} from './noise.mjs'

// The composition of the north: where the mountains rise, where the water lies
// and where the ground has to stay level. Erosion does the rest.
export const DEEP=-9
// x, z, height, radius
const PEAKS=[
  [-72,-2062,420,330],[-620,-1900,318,360],[560,-2040,350,380],[1120,-1850,285,340],[-1190,-1740,260,350],
  [-1330,-2200,340,420],[60,-2380,380,420],[1290,-2250,340,400],[-820,-2330,320,380],
  [-470,-800,64,170],[-1250,-880,96,260],[1190,-860,78,240],[1280,-1300,150,260],[-1270,-1330,140,250],
  [540,-770,34,110],[-890,-1330,66,130],[1175,-1120,76,150],[-690,-1560,150,230],[-880,-1600,130,220],
  [390,-1760,170,240],[840,-1800,190,230],[330,-1190,42,120],[-640,-1240,60,150],[1120,-1560,120,220],
  // The hills around the basin, and the one above the tunnel.
  [632,-1520,84,120],[408,-1590,104,130],[408,-1395,62,86],[610,-1372,60,80],[56,-1196,34,78]
]
// Crests between two of them, with the share of the height that is left in the saddle.
const CRESTS=[[0,6,.82],[0,1,.55],[1,8,.74],[1,4,.6],[4,5,.75],[5,8,.68],[0,19,.6],[19,2,.7],[2,6,.66],[2,20,.7],[20,3,.8],[3,7,.75],[2,7,.62],[6,8,.6],
  [1,17,.8],[17,18,.75],[4,13,.7],[13,10,.6],[3,23,.75],[23,12,.75],[12,11,.6],[18,15,.6]]
// The main summit: sharp ridges run down from its top like the arms of a star, and
// the faces between them are hollow. One of them carries the observatory. For each
// the end, the height that is left there, and how fast the faces fall away from it.
const HORN={x:-72,z:-2062,high:540,arms:[[8,-1770,150,1.05],[-360,-1742,110,.95],[330,-1800,120,.95],[-560,-1925,235,1.1],[250,-2030,240,1.1],[60,-2380,300,1.05]]}
const LAKE={x:-430,z:-1370,rx:135,rz:175}
// Brooks down to the sea: points of the line and half its width.
export const BROOKS=[{line:[[-420,-1215],[-398,-1168],[-352,-1128],[-344,-1092],[-330,-1062]],half:11},
  {line:[[505,-1345],[520,-1290],[498,-1235],[478,-1180],[486,-1130],[456,-1096],[440,-1060]],half:7}]

export const boxAway=(a,x,z)=>Math.hypot(Math.max(a.left-x,0,x-a.right),Math.max(a.top-z,0,z-a.bottom))
const slim=a=>a.right-a.left<30||a.bottom-a.top<30
const flats=LANDS.filter(a=>a.top<NATURE.bottom).map(a=>({...a,slim:slim(a)}))
// Metres to the nearest flat piece, and to the nearest road among them.
export function flatAway(x,z){
  let place=Infinity,road=Infinity
  for(const a of flats){
    const d=boxAway(a,x,z)
    if(a.slim)road=Math.min(road,d)
    else place=Math.min(place,d)
  }
  return {place,road,any:Math.min(place,road)}
}
function lineAway(line,x,z){
  let least=Infinity,along=0,run=0
  for(let i=1;i<line.length;i++){
    const [ax,az]=line[i-1],[bx,bz]=line[i],dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)
    const t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(len*len))),d=Math.hypot(x-ax-t*dx,z-az-t*dz)
    if(d<least){least=d;along=run+t*len}
    run+=len
  }
  return {away:least,along}
}
// Metres from the nearest water, below zero in it. Fernhill keeps its channel in
// the west and the east, and the hills begin right behind its northern edge.
export function ashore(x,z){
  const wave=fbm(x/150,z/150,4,41)*.9,small=fbm(x/38,z/38,3,43)
  const side=Math.abs(x)-1650,bays=side>0?ramp(0,1800,side)*420*fbm(x/1900,z/1900,3,311):0
  let s=-606-drawnBack(side)+34*wave+7*small+bays-z
  const dx=Math.max(HILLS.left-x,0,x-HILLS.right),dz=HILLS.top-z
  if(dz<0)s=Math.min(s,dx-54-10*wave-4*small)
  else if(dx>0)s=Math.min(s,Math.hypot(dx,dz)-(54+10*wave+4*small)*Math.min(1,dx/46))
  return Math.min(s,lakeAway(x,z),brookAway(x,z))
}
export function lakeAway(x,z){
  // Bays and headlands: the oval is pushed out of shape before it is measured.
  const bx=x+38*fbm(x/130,z/130,3,71),bz=z+44*fbm(x/130+7,z/130,3,72)
  const e=Math.hypot((bx-LAKE.x)/LAKE.rx,(bz-LAKE.z)/LAKE.rz)
  return (e-1)*LAKE.rx+6*fbm(x/30,z/30,3,44)
}
export function brookAway(x,z){
  let least=Infinity
  for(const {line,half} of BROOKS){
    const {away,along}=lineAway(line,x+7*noise(x/34,z/34,81),z+7*noise(x/34+9,z/34,82))
    least=Math.min(least,away-half*(.8+.35*noise(along/27,3.5,83)))
  }
  return least
}
function horn(x,z){
  let h=0
  for(const [ex,ez,low,steep] of HORN.arms){
    const dx=ex-HORN.x,dz=ez-HORN.z,len=Math.hypot(dx,dz),t=Math.min(1.25,Math.max(0,((x-HORN.x)*dx+(z-HORN.z)*dz)/(len*len)))
    const d=Math.hypot(x-HORN.x-t*dx,z-HORN.z-t*dz),step=9*Math.sin(t*len*.047)*Math.min(1,t*5)
    h=Math.max(h,low+(HORN.high-low)*Math.pow(Math.max(0,1-t),1.45)+step-steep*(Math.hypot(d,7)-7)*(1-.0011*Math.min(d,420)))
  }
  return h
}
// Low hills are round, high mountains have an edge.
function fall(d,r,high){
  const sharp=ramp(130,270,high)
  return (1-sharp)*Math.exp(-1.9*d*d/(r*r))+sharp*Math.exp(-1.62*(Math.hypot(d,15)-15)/r)
}
// How high the land wants to rise, before water has worked on it: peaks, the
// crests that join them, and spurs that run down from both.
export function rise(x,z){
  const wx=x+90*fbm(x/420,z/420,3,7)+26*fbm(x/120,z/120,2,17),wz=z+90*fbm(x/420+5,z/420,3,8)+26*fbm(x/120+5,z/120,2,18)
  let h=0
  for(const [px,pz,high,r] of PEAKS)h=soft(h,high*fall(Math.hypot(wx-px,wz-pz),r,high))
  for(const [a,b,left] of CRESTS){
    const p=PEAKS[a],q=PEAKS[b],dx=q[0]-p[0],dz=q[1]-p[1]
    const t=Math.min(1,Math.max(0,((wx-p[0])*dx+(wz-p[1])*dz)/(dx*dx+dz*dz)))
    const high=mix(p[2],q[2],t)*(1-(1-left)*4*t*(1-t)),r=mix(p[3],q[3],t)*.66
    h=soft(h,high*fall(Math.hypot(wx-p[0]-t*dx,wz-p[1]-t*dz),r,high))
  }
  const spurs=ridged(wx/520,wz/520,3,29,.55)
  // Only a little out of line, or the terrace would not lie on its ridge.
  const top=horn(x+.35*(wx-x),z+.35*(wz-z))
  return Math.max(h*(.72+.62*spurs)+16*spurs+10*fbm(x/230,z/230,3,31),top)
}
// The larger of two heights, with a rounded joint.
function soft(a,b){
  const k=36,d=Math.max(0,k-Math.abs(a-b))
  return Math.max(a,b)+d*d/(4*k)
}
// Beyond the grid the coast draws back to the north on both sides, and the range
// goes on behind it to the horizon, higher and higher.
const drawnBack=side=>side<=0?0:side*.5*ramp(0,1500,side)
export function riseFar(x,z){
  const s=ashore(x,z),chain=ridged(x/2600+3.1,z/1900,4,301),range=.5+.5*fbm(x/3400,z/2600,2,302)
  const hills=(24+130*ramp(-.3,.6,fbm(x/900,z/900,3,303)))*ramp(0,420,s)
  const high=(350+620*ramp(1500,7500,s))*(.22+1.0*chain)*(.6+.7*range)
  return mix(hills,high,ramp(700,2700,s))
}
export const outside=(x,z)=>Math.hypot(Math.max(NATURE.left-x,0,x-NATURE.right),Math.max(NATURE.top-z,0))

// The basin holds water up to its rim but for the gorge, where the wall stands.
export function basin(h,x,z){
  const {rx,rz,level,dam}=RESERVOIR
  const e=Math.hypot((x-RESERVOIR.x)/rx,(z-RESERVOIR.z)/rz)
  if(e<1.5){
    const bowl=2+46*smooth((e-.35)/.7),keep=smooth((e-1.08)/.36)
    h=bowl+(Math.max(h,level+8+5*fbm(x/50,z/50,2,91))-bowl)*keep
    if(e>1&&e<1.3)h=Math.max(h,level+9+4*fbm(x/40,z/40,2,92))
  }
  const gorge=smooth((Math.abs(x-dam.x)-20)/30)
  return z>dam.z-110&&z<dam.z+90?h*gorge+(1-gorge)*Math.min(h,1.5):h
}
// Where water stands or runs before the wall in the gorge is there.
export const inBasin=(x,z)=>Math.hypot((x-RESERVOIR.x)/RESERVOIR.rx,(z-RESERVOIR.z)/RESERVOIR.rz)<.86||
  Math.abs(x-RESERVOIR.dam.x)<16&&z>RESERVOIR.z&&z<RESERVOIR.dam.z+60
export const inField=(x,z,m=0)=>FIELDS.some(f=>x>f.left-m&&x<f.right+m&&z>f.top-m&&z<f.bottom+m)
export const fieldAway=(x,z)=>FIELDS.reduce((d,f)=>Math.min(d,boxAway(f,x,z)),Infinity)
export {TERRACES,RESERVOIR,NATURE}
