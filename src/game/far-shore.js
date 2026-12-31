import {vec,rot,part,placed,seeded,seededChoice,clamp,ID,MAT as M} from './common.js'
import {tree,crownShape} from './flora.js'
import {EAST,HILLS,SOUTH,WEST,WORLD} from './world.js'
import {craneParts,powerStation,suspensionBridge,towerCrane,vessel} from './far-works.js'

// The city across the water. It is built once and never simulated. Whole
// blocks stand wall to wall, so the skyline closes up the way a real one does,
// and height gathers round a few business districts on each shore.
//
// The integer part of a far part's param picks how the facade is built (see
// materials/skyline.js), the fraction gives each lot its own bays and lamps.
export const FAR={GLASS:0,RIBBON:1,STONE:2,BRICK:3,FLATS:4,BRONZE:5,BLANK:6,COPPER:7,GROUND:8,CARGO:9,CABIN:10,BURNT:11,CRATE:12,BOX:13,SHEET:14,STEEL:15,PLATING:26,PAINTED:27,STACKED:28,FREIGHT:29}
const finishes=[
  [0x476879,0x354f60,0x49616c,0x41586b,0x5d8089,0x6d7f8a,0x2d4350,0x537f86],
  [0x9a9891,0xb9b4a8,0x727d84,0x89857d,0xc9c4b6,0x5f6468,0xa58f78],
  [0xd6c4a4,0xab9b82,0xb7ac9a,0xc0ad90,0xcfc5b2,0x9f8f78,0xbfb8aa],
  [0x8b5642,0x755347,0x9b6b51,0x7a4436,0x64443a,0xa98a6c,0xbba88d,0x5d4a43,0x94644c],
  [0xa69f94,0x8d8982,0x94897c,0xc0b5a6,0xb39c86,0x9c705b,0xcfcabf],
  [0x586e7b,0x4a4038,0x476875,0x3a3d40,0x54483c,0x33434d]
]
const ROOFS=[0x5b5a58,0x74777b,0x8f8b84,0x4a4b4d],COPPER=[0x6f9c8c,0x7fa695,0x66857d,0x5f6f70,0x5d5048]
const PLANT=[0x6f7475,0x8b8a84,0x56595b,0xa09c92,0x3d4347],STEEL=0x4b5259,DARK=0x3a3d3e,TANK=0x6f5743
// Which ways of building a district prefers, by height.
const mixes={
  downtown:{low:[3,3,3,2,2,4,1],mid:[2,2,3,1,4,5,2],high:[2,2,2,0,0,1,5,5]},
  glass:{low:[3,3,4,1,2],mid:[4,4,1,0,3,2],high:[0,0,0,4,5,1,2]},
  uptown:{low:[2,3,3,2,4,3],mid:[2,2,3,3,4,1],high:[2,2,3,0,4,5]},
  port:{low:[3,3,3,3,1,4],mid:[3,3,4,1,2],high:[4,0,3,1,2]}
}
// The city goes on behind the edge of the world on all four sides, in the order
// north, west, south, east. `base` is that edge, measured from the middle of the
// island, `from` and `to` how far the side reaches along it. Where a shore of
// the game lies in front (`joined`) the first houses stand right behind its
// wall. Elsewhere there are quays and water. `river` stays open. A core is:
// place along the side, depth behind the edge, radius, height of its towers.
const shores=[
  {base:-WORLD.top,from:-1300,to:1300,joined:[HILLS.left,HILLS.right],mix:'uptown',sectors:4,
    cores:[[-560,170,170,165],[640,190,150,190],[150,330,150,90],[1010,220,200,150],[-1050,240,190,140]]},
  {base:-WORLD.left,from:-WORLD.bottom,to:-WORLD.top,joined:[-WEST.bottom,-WEST.top],mix:'glass',sectors:3,river:[780,1010],
    cores:[[-300,170,130,190],[260,230,160,225],[-690,190,120,120],[620,260,120,110]]},
  {base:WORLD.bottom,from:-1230,to:1230,joined:[-SOUTH.right,-SOUTH.left],mix:'downtown',sectors:4,
    cores:[[560,190,150,235],[-520,210,140,195],[60,430,180,120],[1000,230,180,150],[-1000,230,190,140]]},
  {base:WORLD.right,from:WORLD.top,to:WORLD.bottom,joined:[EAST.top,EAST.bottom],mix:'port',sectors:3,
    cores:[[-300,250,150,170],[240,210,150,205],[-620,240,130,120],[690,220,120,130]]}
]
// Metres behind the edge: the first houses, the middle of a row and of the next
// one, the quay where there is water, and the end of the houses.
const FIRST=40,PITCH=66,QUAY=34,DEEP=640
// A tunnel runs under the first row of houses. Half of the width that it needs.
const BORE=14
const LOW=30,HIGH=74

// Parts of one building, around its own centre.
class Building{
  constructor(rng,family){
    this.rng=rng
    this.family=family
    this.tint=seededChoice(rng,finishes[family])
    this.seed=family+.015+rng()*.97
    this.plant=rng()<.4?this.tint:seededChoice(rng,PLANT)
    this.parts=[]
  }
  mass(x,y,z,w,h,d){this.parts.push(part(x,y+h*.5,z,w,h,d,this.tint,M.FAR,ID,'box',this.seed))}
  // Plant, tanks and trim. The software renderer leaves these out.
  trim(x,y,z,w,h,d,color=this.plant,shape='box',style=FAR.BLANK){
    this.parts.push({...part(x,y+h*.5,z,w,h,d,color,M.FAR,ID,shape,style+.5),fine:true})
  }
  mast(x,y,z,h){
    this.trim(x,y,z,.7,h*.6,.7,STEEL)
    this.trim(x,y+h*.6,z,.35,h*.4,.35,STEEL)
    this.parts.push({...part(x,y+h+.3,z,.8,.8,.8,0xff4a2c,M.GLOW),fine:true})
  }
  // The wooden water tank of every older roof.
  tank(x,y,z){
    const r=2.7+this.rng()*.9
    this.trim(x,y,z,r*.8,2.6,r*.8,DARK)
    this.trim(x,y+2.6,z,r,3.5,r,TANK,'drum')
    this.trim(x,y+6.1,z,r*1.12,1.2,r*1.12,DARK,'cone')
  }
  bulkhead(x,y,z,w,d,h=2.8){this.trim(x,y,z,w,h,d,this.rng()<.5?this.tint:seededChoice(this.rng,ROOFS))}
}

function lowHouse(b,w,h,d){
  const {rng,family}=b
  b.mass(0,-.2,0,w,h+.2,d)
  b.bulkhead((rng()-.5)*w*.5,h,(rng()-.5)*d*.4,Math.min(4.5,w*.4),3.2)
  if(h>13&&family>1&&rng()<.34)b.tank((rng()-.5)*w*.45,h,(rng()-.5)*d*.5)
  else if(rng()<.35)b.trim((rng()-.5)*w*.6,h,(rng()-.5)*d*.6,w*.24,1.7,d*.2,0x9aa0a1)
}
function midHouse(b,w,h,d){
  const {rng,family}=b,stepped=family===FAR.STONE||family===FAR.BRICK
  let top=stepped?h*(.62+.2*rng()):h
  b.mass(0,-.2,0,w,top+.2,d)
  while(top<h-3){
    w*=.72+.16*rng()
    d*=.7+.16*rng()
    const rise=top+Math.max(6,(h-top)*(.5+.5*rng())),next=h-rise<4?h:rise
    b.mass(0,top,0,w,next-top,d)
    top=next
  }
  b.bulkhead(w*.12,top,0,w*.42,d*.4,3+rng()*3)
  if(stepped&&rng()<.7)b.tank(-w*.26,top,d*.18*(rng()<.5?1:-1))
}
// Zoning-law setbacks up to a crown.
function stoneTower(b,w,h,d){
  const {rng}=b,tiers=2+Math.floor(rng()*3)
  let y=0,tall=h*(.28+.16*rng())
  b.mass(0,-.2,0,w,tall+.2,d)
  y=tall
  for(let i=0;i<tiers;i++){
    w=Math.max(Math.min(w,13),w*(.70+.15*rng()))
    d=Math.max(Math.min(d,13),d*(.70+.15*rng()))
    tall=i===tiers-1?h-y:(h-y)*(.42+.26*rng())
    b.mass(0,y,0,w,tall,d)
    y+=tall
  }
  const crown=rng(),color=seededChoice(rng,COPPER)
  if(crown<.38){
    // A steep hipped roof in three sheets, never wider than a real one.
    const c=Math.min(w,22),r=Math.min(d,22)
    b.trim(0,y,0,c*.96,c*.5,r*.96,color,'cabin',FAR.COPPER)
    b.trim(0,y+c*.5,0,c*.72,c*.42,r*.56,color,'cabin',FAR.COPPER)
    b.trim(0,y+c*.92,0,c*.38,c*.4,r*.26,color,'cabin',FAR.COPPER)
    if(h>170)b.mast(0,y+c*1.3,0,20+rng()*14)
  }else if(crown<.62){
    b.mass(0,y,0,w*.66,9,d*.66)
    b.trim(0,y+9,0,w*.5,7,d*.5,b.tint)
    b.trim(0,y+16,0,w*.36,11,w*.36,color,'cone',FAR.COPPER)
    if(rng()<.4)b.mast(0,y+26,0,12+rng()*16)
  }else if(crown<.76){
    b.trim(0,y,0,w*.74,5,w*.74,b.tint,'drum')
    b.trim(0,y+5-w*.3,0,w*.68,w*.6,w*.68,color,'ball',FAR.COPPER)
  }else{
    b.trim(0,y,0,w*.6,6,d*.6)
    for(const s of [-1,1])b.trim(s*w*.42,y,0,w*.1,4,d*.9,b.tint)
    b.tank(0,y+6,0)
  }
}
function glassTower(b,w,h,d){
  const {rng}=b,podium=11+rng()*13
  b.mass(0,-.2,0,w,podium+.2,d)
  const sw=w*(.62+.2*rng()),sd=d*(.6+.22*rng()),x=(w-sw)*(rng()-.5)*.8,z=(d-sd)*(rng()-.5)*.8
  if(rng()<.62){
    // Two interlocking slabs of unequal height.
    const cut=h*(.72+.2*rng()),side=rng()<.5?1:-1
    b.mass(x-side*sw*.23,podium,z,sw*.54,h-podium,sd)
    b.mass(x+side*sw*.26,podium,z+sd*.06,sw*.48,cut-podium,sd*.86)
    b.trim(x+side*sw*.26,cut,z,sw*.34,4,sd*.6)
    b.trim(x-side*sw*.23,h,z,sw*.40,5,sd*.74)
    if(rng()<.16)b.mast(x-side*sw*.23,h+5,z,18+rng()*24)
  }else{
    b.mass(x,podium,z,sw,h-podium,sd)
    // An open screen hides the cooling towers.
    const rise=4+rng()*7
    for(const s of [-1,1]){
      b.trim(x+s*sw*.49,h,z,.5,rise,sd,b.tint)
      b.trim(x,h,z+s*sd*.49,sw,rise,.5,b.tint)
    }
    b.trim(x,h,z,sw*.6,rise*.8,sd*.55)
    if(rng()<.18)b.mast(x,h+rise*.8,z,26+rng()*22)
  }
}
function slabTower(b,w,h,d){
  const {rng}=b,thin=.5+.2*rng(),wide=rng()<.5
  const sw=wide?w*.94:w*thin,sd=wide?d*thin:d*.94
  if(rng()<.5)b.mass(0,-.2,0,w,6+rng()*8,d)
  b.mass(0,-.2,0,sw,h+.2,sd)
  b.trim(0,h,0,sw*(.45+.3*rng()),5+rng()*4,sd*.62)
  if(rng()<.45)b.trim(sw*.2,h+5,sd*.1,3.6,3.4,3.6,0xa3a8a8,'drum')
  if(rng()<.15)b.mast(-sw*.2,h+6,0,12+rng()*20)
}
function flatsTower(b,w,h,d){
  const {rng}=b,sw=w*(.6+.18*rng()),sd=d*(.62+.2*rng())
  b.mass(0,-.2,0,w,4.5+rng()*9,d)
  b.mass(0,-.2,0,sw,h+.2,sd)
  if(rng()<.55)b.mass(sw*.36,-.2,sd*.24,sw*.46,h*(.8+.14*rng()),sd*.74)
  b.trim(0,h,0,sw*.5,5.5,sd*.5,b.tint)
  if(rng()<.4)b.tank(0,h+5.5,0)
}
const towers=[glassTower,slabTower,stoneTower,midHouse,flatsTower,slabTower]

export function building(rng,mix,w,h,d){
  const b=new Building(rng,seededChoice(rng,mixes[mix][h<LOW?'low':h<HIGH?'mid':'high']))
  const make=h<LOW?lowHouse:h<HIGH&&b.family>1?midHouse:towers[b.family]
  make(b,w,h,d)
  return b.parts
}

function heightAt(cores,x,depth){
  let h=15
  for(const [cx,cz,r,peak] of cores)h+=peak*Math.exp(-((x-cx)**2+(depth-cz)**2)/(r*r))
  return h
}
// A distant tree: a trunk and the crown mesh that the game uses far away.
function shoreTree(rng,x,y,z,name){
  const [wood,crown]=tree(rng,.86+.4*rng(),name)
  crown.p.add(vec(x,y,z))
  return [
    {...part(x,y+2.2,z,wood.girth,4.4,wood.girth,wood.color,M.BARK,ID,'rod'),fine:true},
    {...crown,shape:crownShape(crown.shape,2),fine:true}
  ]
}

const inside=(x,[a,b],margin=0)=>x>a-margin&&x<b+margin
function shoreBlocks(put,shore,rng,{road,clear}){
  const {base,from,to,joined,river,cores,mix}=shore
  let z=base+FIRST,pitch=PITCH,wide=78
  for(let row=0;z<base+DEEP;row++){
    const deep=pitch-15
    for(let i=Math.ceil((from+wide*.5)/wide);i*wide<=to-wide*.5;i++){
      let x=i*wide+(row%2)*9,span=wide-16
      const front=inside(x,joined,-wide*.3)
      // The first row stands only where there is no water in front of it.
      if(row===0&&!front)continue
      if(river&&inside(x,river,wide*.5+8))continue
      if(clear.some(([a,b,c])=>x>a&&x<b&&row<c))continue
      if(road!==null&&row===0&&Math.abs(x-road)<span*.5+BORE){
        // What is left of the block on its own side of the tunnel.
        const s=x<road?-1:1,outer=x+s*span*.5
        span=Math.abs(outer-road)-BORE
        if(span<16)continue
        x=outer-s*span*.5
      }
      const target=heightAt(cores,x,z-base),near=row<(front?3:4)&&(front||Math.abs(x)<900)
      put([part(x,-.02,z,span+5,.3,deep+5,0x8f8b84,M.FAR,ID,'box',FAR.GROUND+.5)],z)
      if(near&&target<60&&rng()<.055){
        // A square with trees in place of houses.
        put([part(x,.14,z,span,.1,deep,0x66743f,M.FAR,ID,'box',FAR.GROUND+.2)],z)
        for(let n=0;n<11;n++)put(shoreTree(rng,x+(rng()-.5)*span*.9,.2,z+(rng()-.5)*deep*.86),z)
        continue
      }
      // Two files of lots, back to back. Far rows show only their tops.
      const files=near||target>LOW?2:1
      for(let f=0;f<files;f++){
        const fd=deep/files,fz=z+(f-(files-1)*.5)*fd
        // Roofs around set how much sky the street sees. Below zero: the
        // side towards the water stands free.
        const canyon=(row===(front?0:1)&&f===0?-1:1)*Math.max(12,target*.62)
        for(let left=-span*.5;left<span*.5-6;){
          const h=Math.min(target*1.22,Math.max(9,target*(.42+.95*Math.pow(rng(),1.35))))
          const lot=(h>HIGH?25+rng()*17:h>LOW?17+rng()*14:8+rng()*13)*(near?1:1.35)
          const w=span*.5-left-lot<9?span*.5-left:lot
          const rise=h<LOW?Math.round(h/3.2)*3.2+1:h,tower=h>HIGH
          const parts=building(rng,mix,w*(tower?.93:.998),rise,Math.min(fd*(tower?.94:.99),tower?w*1.35:99))
          const turned=tower&&rng()<.3?(rng()-.5)*.9:0
          const seen=near?parts:parts.filter(a=>!a.fine||a.s.y>(tower?4:9))
          for(const a of seen)a.canyon=canyon
          put(placed(seen,vec(x+left+w*.5,0,fz),rot(0,turned)),fz)
          left+=w
        }
      }
    }
    z+=pitch
    if(row>4){pitch*=1.12;wide*=1.1}
  }
}

// Bulkheads, promenades and finger piers along the open water. Vessels lie
// alongside. Nothing reaches over the edge of the world.
function quays(put,shore,rng,{k,clear}){
  const {base,from,to,joined,river}=shore
  const box=(x,y,z,w,h,d,c,style=FAR.BLANK)=>put([part(x,y,z,w,h,d,c,M.FAR,ID,'box',style+rng()*.9)],z)
  for(let i=Math.floor(from/79);i*79<to;i++){
    const x=i*79
    if(inside(x,joined,-34)||river&&inside(x,river,20))continue
    const front=base+QUAY+rng()*12
    box(x,-2.46,(front+base+DEEP*.12)*.5,79,5,base+DEEP*.12-front,0x7d776d)
    const working=clear.some(([a,b])=>x>a&&x<b)
    if(!working){
      put([part(x,.06,front+7,77,.1,9,0x9c7f63,M.FAR,ID,'box',FAR.GROUND+.5)],front)
      for(let n=0;n<7;n++)put(shoreTree(rng,x-33+n*11+(rng()-.5)*3,0,front+14+rng()*5,i%2?'plane':'linden'),front)
    }
    const slip=x+(i%2?24:-25),len=22+8*rng()
    if(inside(slip,joined,20)||river&&inside(slip,river,30))continue
    box(slip,-2.3,front-len*.5,14,3.4,len+1,0x8a7c69)
    if((i+k)%3===0){
      put([{...part(slip,3,front-len*.45,11,6,len*.72,0x7c5a48,M.FAR,ID,'box',FAR.BRICK+rng()*.9)}],front-len)
      put([{...part(slip,6.9,front-len*.45,11.6,1.8,len*.74,0x6a7074,M.FAR,ID,'cabin',FAR.COPPER+.5),fine:true}],front-len)
    }
    const side=rng()<.5?1:-1
    if(rng()<.75)put(vessel(rng,slip+side*13,front-len*.3,rot(0,Math.PI/2+(rng()-.5)*.06)),front-len)
  }
}

// The land itself, and wooded ridges far behind the last houses that close the
// horizon also for somebody in the air.
const LAND=0x3f4143,WOODS=[0x55624f,0x5b6855,0x4f5c4b]
function country(put,shore,rng){
  const {base,from,to,joined,river}=shore,far=2300,ground=FAR.GROUND+.8
  const plate=(a,b,near,end)=>put([part((a+b)*.5,-2.6,(near+end)*.5,b-a,5,end-near,LAND,M.FAR,ID,'box',ground)],9999)
  const behind=base+DEEP*.12
  for(const [a,b] of river?[[from,river[0]],[river[1],to]]:[[from,to]])plate(a,b,behind,base+far*(river?.7:1))
  plate(...joined,base,behind+1)
  // Broad domes that overlap make a rolling line. The further, the higher.
  for(let row=0;row<3;row++)for(let x=from-600;x<to+600;x+=230+rng()*210){
    const h=(58+62*rng())*(1+row*.5),z=base+DEEP+300+row*330+rng()*120
    put([part(x,-7,z,560+rng()*520,h,300+rng()*160,seededChoice(rng,WOODS),M.FAR,ID,'ball',FAR.GROUND+.2)],z)
  }
}

// All parts behind side k in world space. `sector` groups them for drawing.
export function farShore(k,road){
  const shore=shores[k],rng=seeded(319013+7919*k),parts=[],{base,from,to,sectors}=shore
  const put=(list,depth)=>{
    for(const a of list){
      a.sector=k*4+clamp(Math.floor((a.p.x-from)/(to-from)*sectors),0,sectors-1)
      a.depth=depth
      parts.push(a)
    }
  }
  // A working port and a power station stand at the open water.
  const clear=k===1?[[570,770,2]]:k===3?[[-1010,-880,2]]:[],front=base+QUAY+12
  country(put,shore,rng)
  quays(put,shore,rng,{k,clear})
  shoreBlocks(put,shore,rng,{road:k===2?null:road,clear})
  if(k===1){
    for(let i=0;i<3;i++)put(craneParts(596+i*66+rng()*14,front+22,rng,14),front)
    for(let i=0;i<18;i++){
      const h=2.6*(1+Math.floor(rng()*4)),x=580+(i%9)*22,z=front+62+Math.floor(i/9)*30
      put([part(x,h*.5,z,12.2+6*(rng()<.6),h,12.2,0x8a8f90,M.FAR,ID,'box',FAR.CARGO+rng()*.9)],z)
    }
    // The way out to the sea, and the bridge across it.
    put(placed(suspensionBridge(vec(0,0,-125),vec(0,0,125)),vec(895,0,base+150),rot(0,Math.PI/2)),base+150)
  }
  if(k===3)put(powerStation(-945,front+40,rng),front+40)
  const [cx,cz,r]=shore.cores[0]
  put(towerCrane(cx-r*.8,base+cz-26,62,rng),base+cz)
  // Drawn from the water inland, so the front hides what stands behind it.
  parts.sort((a,b)=>a.depth-b.depth)
  // The frame of this module counts depth away from the player's island.
  const out=placed(parts.map(a=>({...a,p:vec(a.p.x,a.p.y,-a.p.z),q:a.q===ID?ID:mirrored(a.q)})),vec(),rot(0,k*Math.PI/2))
  return out
}
// Depth is mirrored into -Z. A turn about the vertical changes its sense.
const mirrored=q=>{const o=q.clone();o.x*=-1;o.y*=-1;return o}
