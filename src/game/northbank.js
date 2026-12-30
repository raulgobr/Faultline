import {vec,part,placed,rot,link,seeded,ID,PITCH,TAU,MAT as M} from './common.js'
import {NORTH,northGrid} from './world.js'
import {inscriptions,northAvenues,northStreets} from './labels.js'
import {dressBuilding,lettering} from './northbank-buildings.js'
import {gardens,courts,promenade,forecourt} from './northbank-parks.js'

const pi2=TAU/4, turn=rot(0,pi2), flat=rot(pi2)
const paving=0xbcb7aa, paint=0xe0ded2, iron=0x323d42
const startX=northGrid.left*PITCH, startZ=northGrid.bottom*PITCH
const cols=northGrid.right-northGrid.left,rows=northGrid.bottom-northGrid.top
const bridge=PITCH, halfRoad=7.5, walk=PITCH-2*halfRoad

// Each address specifies a use, its real structural footprint in bays and
// a finish. Adjacent shop houses get separate foundations and load paths.
const site=(kind,name,nx,nz,h,style,color,tint,extra)=>({kind,name,nx,nz,h,style,color,tint,...extra})
const houses=(a,h,b,k,depth=5)=>[
  site('housing',a,3,depth,h,2,[0x793d2d,0x346052,0x394857][h%3]),
  site('housing',b,3,depth,k,2,[0x704237,0x4c593f,0x9e532f][k%3])
]
// Rows run inland from the esplanade. Bridge Avenue splits the third
// and fourth columns, with the medical campus on the west side.
const blocks=[
  [
    houses('BAKERY',6,'BOOKS',4),
    site('clinic','PHARMACY',5,5,4,0,0x307562,0x648786),
    site('hospital','NORTHBANK GENERAL',6,6,10,1,0x175e82,0x7595a2,{entry:'EMERGENCY',helipad:true}),
    site('market','QUAY MARKET',6,5,2,0,0x376949,0x597269),
    houses('CAFE',5,'FLOWERS',7),
    site('hotel','FERRY HOUSE',5,6,8,3,0x824734,0x68777c)
  ],[
    site('civic','LINDEN SCHOOL',6,4,3,2,0x3e545d,0xbd9070),
    gardens,
    site('clinic','IMAGING',5,5,5,0,0x165773,0x487284),
    houses('PHARMACY',7,'CAFE',4),
    houses('CYCLE',4,'DELI',6),
    site('hospital','UNION HOSPITAL',6,5,6,0,0x166663,0x7d979b,{entry:'URGENT CARE'})
  ],[
    houses('FLOWERS',5,'GROCER',4,6),
    site('office','STUDIO',5,5,7,5,0x4a5353,0x5d706b),
    site('cinema','PALACE',6,5,3,2,0x862d27,0xd3bfa4),
    site('civic','PUBLIC LIBRARY',5,5,4,2,0x334a60,0xe5cfad),
    courts,
    site('housing','BOOKS',6,5,8,2,0x5b4633)
  ],[
    site('market','HARBOR FOODS',5,5,2,1,0x943d2c,0x697679),
    houses('BAKERY',4,'CYCLE',5),
    site('civic','CIVIC HALL',6,6,6,4,0x314654,0xdac6a5),
    site('hotel','HOTEL',5,5,9,3,0x47535c,0x4b616e),
    houses('DELI',4,'STUDIO',6,4),
    houses('ORCHARD ROW',5,'BOOKS',4)
  ]
]

function streets(city,prop,streetLamp,streetSign){
  const {left,right,top,bottom}=NORTH, w=right-left,d=bottom-top
  const fixed=city.fixed, segment=[]
  const box=(...a)=>fixed.push(part(...a))
  const sidewalk=(x,z,width,depth)=>box(x,.095,z,width,.25,depth,paving,M.PAVING)
  box((left+right)*.5,-2.04,(top+bottom)*.5,w,4,d,0x706b61,M.CONCRETE)
  box((left+right)*.5,-.04,(top+bottom)*.5,w,.08,d,0x626368,M.ROAD)
  const rim=startX-left-halfRoad
  sidewalk((right+left)*.5,top+rim*.5,w,rim)
  for(const x of [left+rim*.5,right-rim*.5])sidewalk(x,(top+rim+startZ+halfRoad)*.5,rim,startZ+halfRoad-top-rim)
  for(const s of [-1,1]){
    segment.push(part(.14*s,.013,0,.08,.019,34.6,0xe6b14b,M.MARK),
      part(6.88*s,.014,0,.11,.015,34,paint,M.MARK),
      part(3.43*s,.015,-s*16.76,6.42,.016,.41,paint,M.MARK))
    for(let i=-2;i<=2;i++)segment.push(part(3.52*s,.015,i*6.8,.14,.017,3.8,paint,M.MARK))
    for(let i=-5;i<=5;i++)segment.push(part(i*1.22,.02,s*18.95,.67,.019,2.63,paint,M.MARK))
  }
  segment.push(part(-1.73,.019,-6.38,.86,.036,.86,0x35393b,M.VENT,ID,'drum'))
  for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
    const x=startX+i*PITCH,z=startZ-j*PITCH
    if(i<cols)fixed.push(...placed(segment,vec(x+PITCH*.5,0,z),turn))
    if(j<rows)fixed.push(...placed(segment,vec(x,0,z-PITCH*.5)))
    // Omit approaches that would point to open water at an edge.
    const live=[i>0,j>0||x===bridge,i<cols,j<rows]
    for(let k=0;k<4;k++)if(live[k]){
      const q=rot(0,k*pi2),p=vec(8.42,0,9.81).applyQuaternion(q)
      const trim=[], light=streetLamp((i+j+k)%2===0,trim)
      if(k%2){
        streetSign(trim,inscriptions.indexOf(northStreets[j]),true)
        streetSign(trim,inscriptions.indexOf(northAvenues[i]),false)
      }
      prop('lamp',x+p.x,z+p.z,vec(.46,8,.46),light,q,trim)
    }
    if(i===cols||j===rows)continue
    const cx=x+PITCH*.5,cz=z-PITCH*.5
    sidewalk(cx,cz,walk,walk)
    for(let k=0;k<4;k++){
      const curb=[
        part(-20.32,.19,0,.35,.137,40.86,0xc0bbb2,M.CONCRETE),
        part(-20.59,.025,0,.145,.041,40.89,0x343737),
        part(-20.87,.023,7,.35,.93,.025,0x353c3e,M.LOUVER,flat),
        part(-20.52,.118,7,.03,.127,.98,0x191c1e)
      ]
      for(const s of [-1,1])curb.push(part(-19.89,.239,s*18.95,.51,2.24,.043,0xba854b,M.LOUVER,flat))
      fixed.push(...placed(curb,vec(cx,0,cz),rot(0,k*pi2)))
    }
  }
  // The waterfront strip has no street through it except Bridge Avenue.
  // Match the final expansion joint and continue both lanes to Tide St.
  const cross=startZ+9.05, end=bottom-.65, lineStart=startZ+11.7
  const len=end-lineStart
  box(bridge,.06,bottom-.325,15,.12,.65,0x4b5051,M.METAL)
  for(const s of [-1,1]){
    box(bridge+s*.14,.013,(lineStart+end)/2,.08,.02,len,0xffca7c,M.MARK)
    box(bridge+s*6.92,.013,(lineStart+end)/2,.11,.02,len,paint,M.MARK)
    box(bridge+s*7.69,.184,(bottom+startZ+halfRoad)/2,.36,.15,bottom-startZ-halfRoad,0xb7b2a7,M.CONCRETE)
    for(let n=0;n<4;n++)box(bridge+s*3.59,.016,bottom-4.12-n*7.5,.16,.022,5.1,paint,M.MARK)
  }
  box(bridge+3.43,.017,lineStart,6.51,.02,.43,paint,M.MARK)
  for(let n=-5;n<=5;n++)box(bridge+n*1.22,.02,cross,.67,.019,2.63,paint,M.MARK)
}

function stop(prop,x,z,side){
  const q=side<0?rot(0,Math.PI):ID
  const shell=[
    part(0,.27,-.11,3.49,.54,.69,0x72604a,M.WOOD),
    part(0,1.28,-.43,3.88,2.37,.092,0x607a8a,M.GLASS),
    part(0,2.54,0,4.32,.17,1.61,iron,M.METAL),
    part(0,2.421,0,3.91,.067,.11,0xf6d8a4,M.GLOW),
    part(1.34,1.43,-.35,.93,1.65,.079,0xd4caae,M.PLAIN)
  ]
  for(const s of [-1,1])shell.push(part(s*1.88,1.26,-.46,.13,2.52,.13,iron,M.METAL))
  const detail=[lettering('NORTHBANK',0,2.54,.826,1.53,.145)]
  for(let i=0;i<6;i++)detail.push(part(1.34,1.89-i*.194,-.302,.74,.071,.02,i<1?0x2a6674:iron))
  prop('shelter',x,z,vec(4.32,2.625,1.61),shell,q,detail)
}

// Keep the first three clusters as a self-contained distant silhouette.
// Nearer trees have an open, irregular lower crown and four smaller forks
// at the ends of the branches. No new shapes or collision bodies are needed.
function streetTree(parts,s,rng){
  const leaves=parts.filter(a=>a.mat===M.TREE)
  const trunk=parts[0], fork=vec(0,trunk.s.y*.5,0).applyQuaternion(trunk.q).add(trunk.p)
  const width=.68+rng()*.16, height=.71+rng()*.17
  for(const [i,a] of leaves.entries()){
    a.s.x*=i<3?width:.7
    const h=a.s.y
    a.s.y*=i<2?.11+height:i===2?height:.68
    a.s.z*=.91
    // The fallback draws only the first canopy over the lower trunk.
    // Preserve the junction at its bottom even as the silhouette varies.
    if(i<2)a.p.y+=(a.s.y-h)*.5
    else if(i===2)a.p.y+=s*.31
    else{
      a.p.x*=1.34
      a.p.z*=1.34
      a.p.y+=s*.51
    }
  }
  const angle=rng()*TAU
  for(let i=0;i<4;i++){
    const a=angle+i*pi2+rng()*.57,r=(1.34+rng()*.71)*s
    const outer=vec(Math.sin(a)*r,(4.28+rng()*2.58)*s,Math.cos(a)*r)
    const spread=(1.75+rng()*.79)*s
    parts.push(link(fork,outer,.076*s,0x806956,M.BARK),
      part(outer.x,outer.y,outer.z,spread,spread*(.64+rng()*.33),.78,
        leaves[0].color,M.TREE,rot(-.36,a,rng()-.5),'leaf',rng()*4))
  }
  return parts
}

export function northbank(city,makeTower,tree,streetLamp,streetSign){
  const rng=seeded(700129),trees=seeded(711500),foliage=seeded(307006)
  const prop=(kind,x,z,s,parts,q=ID,detail)=>{
    const offset=vec(0,-s.y*.5,0)
    const o={kind,p:vec(x,.22+s.y*.5,z),q,s,parts:placed(parts,offset)}
    if(detail)o.streetDetail=placed(detail,offset)
    city.props.push(o)
    return o
  }
  const plant=(x,z,scale,well=false)=>{
    if(well)city.fixed.push(part(x,.239,z,1.51,.045,1.51,0x4b5148,M.VENT))
    prop('tree',x,z,vec(.54,5.5*scale,.54),streetTree(tree(trees,scale),scale,foliage))
  }
  streets(city,prop,streetLamp,streetSign)
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=startX+(i+.5)*PITCH,z=startZ-(j+.5)*PITCH,block=blocks[j][i]
    if(typeof block==='function'){
      city.parks.push({x,z})
      block(city,x,z,prop,plant)
      continue
    }
    const paired=Array.isArray(block)
    for(const [n,lot] of (paired?block:[block]).entries()){
      const party=paired?1-2*n:0
      const b=makeTower(x-party*8.74,z,lot.nx,lot.nz,lot.h,lot.style,rng,city.towers.length,true)
      dressBuilding(b,{...lot,party})
      city.towers.push(b)
      const {kind,name}=lot
      if(kind==='hospital'||kind==='market'||name==='PUBLIC LIBRARY'||name==='ORCHARD ROW'){
        const title=name.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase())
        city.landmarks.push({name:title,kind,x,z,w:paired?33.08:b.w,d:b.d,tower:b})
      }
    }
    // Leave the third bay of every face open for doors and evacuees.
    for(const s of [-1,1]){
      plant(x+s*(11+trees()*2),z+s*18.91,.79+trees()*.39,true)
      if(!paired||i%2===0)plant(x-s*18.83,z+s*(9+trees()*3),.68+trees()*.37,true)
    }
    if(block.kind==='hospital'||block.kind==='market'||block.name==='PUBLIC LIBRARY')stop(prop,x+5.9,z-18.76,-1)
    if(!paired)forecourt(city,x,z,block,prop)
  }
  promenade(city,prop,plant)
}
