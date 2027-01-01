import {F,SIDES,TAU,facing,k,model,rod,sheet,steps} from './terminal-kit.mjs'
import {HALL,archAt} from '../../src/game/areas/meridian-halls-market-plan.js'

// The market hall and the tracks of the station, see meridian-halls-market.js and
// meridian-halls-station.js.
const {wide:W,long:L,spring:SPRING}=HALL
// ---- a section of a vault: boards on ribs of timber, glazed tiles in diamonds of colour ----
const TILES=[F.ORANGE,F.YELLOW,F.CREAM,F.GREEN,F.BLUE]
function vault(){
  const m=model(),w=W/2,n=18,l=18,xs=steps(-w,w,n),cell=Array.from({length:TILES.length},()=>[])
  for(let i=0;i<n;i++)for(let j=0;j<l;j++){
    const z0=-L/2+j*L/l,wave=Math.abs(i-8.5)+Math.abs(j-8.5)
    cell[Math.floor(wave/1.8)%5].push([xs[i],xs[i+1],z0,z0+L/l])
  }
  cell.forEach((list,c)=>{for(const [x0,x1,z0,z1] of list)m.put(TILES[c],facing(sheet([x0,x1],[z0,z1],(x,z)=>[x,archAt(x)+.16,z]),[(x0+x1)/24,1,0]))})
  m.put(F.WOOD,facing(sheet(xs,[-L/2,L/2],(x,z)=>[x,archAt(x),z]),[0,-1,0]))
  // Joints of the boards, and the gutter that two vaults share
  for(const x of xs)m.put(F.GAP,facing(sheet([x-.02,x+.02],[-L/2,L/2],(a,z)=>[a,archAt(x)-.006,z]),[0,-1,0]))
  for(const s of SIDES)m.slab(F.DARK_STEEL,s*w-.2,s*w+.2,archAt(w)-.12,archAt(w)+.24,-L/2,L/2,0);for(const s of SIDES)m.put(F.DARK_STEEL,facing(sheet(xs,[0,1],(x,t)=>[x,archAt(x)+.16*t,s*L/2]),[0,0,s]))
  for(const z of [-L/2+.2,-L/6,L/6,L/2-.2]){
    for(const d of [0,-.3])m.put(F.WOOD,facing(sheet(xs,[-.11,.11],(x,t)=>[x,archAt(x)-.02+d,z+t]),[0,d?-1:1,0]))
    for(const s of SIDES)m.put(F.WOOD,facing(sheet(xs,[0,1],(x,t)=>[x,archAt(x)-.02-.3*t,z+s*.11]),[0,0,s]))
    m.put(F.DARK_STEEL,rod([-W/2,SPRING+.1,z],[W/2,SPRING+.1,z],.025,5,false),rod([0,SPRING+.1,z],[0,archAt(0)-.3,z],.018,4,false))
  }
  return m
}
// ---- a column with four arms, timber on a foot of stone ----
function column(){
  const m=model(),y=SPRING
  m.slab(F.STONE,-.36,.36,0,.9,-.36,.36,.05);m.slab(F.WOOD,-.2,.2,.9,y,-.2,.2,.04);m.slab(F.WOOD,-.34,.34,y-.3,y,-.34,.34,.03)
  for(const h of [1,y-1.9])m.slab(F.DARK_STEEL,-.23,.23,h,h+.1,-.23,.23,.01)
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])m.put(F.WOOD,k.tubeMesh(steps(0,1,5).map(t=>{const r=.16+1.5*t*t;return [dx*r,y-1.75+1.7*t,dz*r]}),.1,{n:6}))
  return m
}
// ---- the glazed end of a vault, a fan of timber; the sign and the doors are below ----
function gable(){
  const m=model(),w=W/2,n=12,low=SPRING-.3,xs=steps(-w,w,n)
  for(const e of SIDES)m.put(F.CLEAR,facing(sheet(xs,[0,1],(x,t)=>[x,low+(archAt(x)-.3-low)*t,e*.012]),[0,0,e]))
  m.slab(F.WOOD,-w,w,low-.3,low,-.16,.16,.02)
  for(let i=1;i<8;i++){const a=i/8*Math.PI,x=Math.cos(a)*(w-.3);m.put(F.WOOD,rod([Math.cos(a)*1.3,low+Math.sin(a)*1.1,0],[x,archAt(x)-.34,0],.06,5,false))}
  m.put(F.WOOD,k.tubeMesh(steps(0,Math.PI,10).map(a=>[Math.cos(a)*1.3,low+Math.sin(a)*1.1,0]),.06,{n:5,caps:false}))
  return m
}
// ---- a counter of ice with the catch of the night ----
function fishes(){
  const m=model(),w=1.5,scales=[F.ALUMINIUM,F.STEEL,F.GALVANISED,F.ORANGE]
  m.slab(F.TILE,-w,w,0,.8,-.45,.45,.02);m.crate(F.BLUE,-w-.01,w+.01,.3,.42,-.46,.46);m.put(F.ALUMINIUM,facing(sheet([-w,w],[-.5,.5],(x,z)=>[x,.9+z*-.16,z]),[0,1,0]))
  for(const s of SIDES)m.slab(F.ALUMINIUM,s*w-.03,s*w+.03,.74,1.06,-.5,.5,.005);m.slab(F.ALUMINIUM,-w,w,.74,.9,.47,.53,.005)
  for(let i=0;i<46;i++){const x=-w+.1+(i*.618%1)*(2*w-.2),z=-.42+(i*.377%1)*.84;m.put(F.CERAMIC,k.pod([x,.91-z*.16,z],[.24,.07,.18],.7,5,3))}
  for(let i=0;i<20;i++){
    const x=-w+.2+(i%10)*.29,z=i<10?-.2:.22,f=scales[(i>>1)%4],y=.97-z*.16
    m.put(f,k.pod([x,y,z],[.09,.07,.36],1,8,6));m.put(f,k.plate([[x-.06,z+.24],[x,z+.15],[x+.06,z+.24]].map(([a,b])=>[a,-b]),{z0:0,z1:.012,back:true}).turned(0,-Math.PI/2).moved(0,y,0))
    m.put(F.BLACK,k.ball([x+.03,y+.022,z-.12],.011,5))
  }
  m.put(F.BRASS,rod([-w+.1,1.02,-.4],[-w+.1,2,-.4],.02,6));m.slab(F.BLACK,-w+.1,-w+.9,1.55,1.95,-.42,-.4,.003)
  for(let i=0;i<4;i++)m.crate(F.CREAM,-w+.18,-w+.5+.07*(i*3%4),1.62+i*.08,1.64+i*.08,-.399,-.396)
  return m
}
// ---- twelve metres of track along x: gravel, sleepers, rails ----
function track(){
  const m=model(),l=6
  m.put(F.GRAVEL,facing(sheet([-l,l],[-1.9,-1.45,1.45,1.9],(x,z)=>[x,Math.abs(z)>1.5?.02:.15,z]),[0,1,0]))
  for(let i=0;i<18;i++){const x=-l+(i+.5)*2*l/18;m.crate(F.CONCRETE,x-.13,x+.13,.1,.21,-1.25,1.25,'y-')}
  for(const s of SIDES){m.crate(F.STEEL,-l,l,.33,.36,s*.7175-.036,s*.7175+.036,'y-x-x+');m.crate(F.RUSTY,-l,l,.21,.33,s*.7175-.02,s*.7175+.02,'y-y+x-x+');m.crate(F.RUSTY,-l,l,.21,.23,s*.7175-.07,s*.7175+.07,'y-x-x+')}
  return m
}
export const market=[['mhTile',vault],['mhColumn',column],['mhGable',gable],['mhFish',fishes],['mhTrack',track,{shade:false}]]
