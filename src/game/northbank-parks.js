import {vec,part,placed,rot,link,seeded,ID,PITCH,TAU,MAT as M} from './common.js'
import {NORTH,northGrid} from './world.js'
import {lettering} from './northbank-buildings.js'
import {sail,corten} from './sculptures.js'

const steel=0x303d42, wood=0x8c5b3c, sand=0xc9b998, chalk=0xe6e1d3
const half=TAU/4, back=rot(0,Math.PI)
const amber=0xffd692

export function bench(prop,x,z,q=ID){
  const pieces=[],detail=[]
  for(const s of [-1,1]){
    pieces.push(part(s*.96,.24,0,.115,.48,.64,steel,M.METAL),
      part(s*.96,.64,-.26,.12,.65,.1,steel,M.METAL))
    detail.push(part(s*.97,.665,.026,.097,.083,.62,steel,M.METAL))
  }
  for(let i=0;i<4;i++)pieces.push(part(0,.485,(i-1.5)*.148,2.44,.073,.135,wood,M.WOOD))
  for(let i=0;i<3;i++)pieces.push(part(0,.625+.136*i,-.232,2.44,.119,.078,wood,M.WOOD))
  prop('bench',x,z,vec(2.46,.985,.66),pieces,q,detail)
}

function sign(prop,x,z,text,color=0x24584f,large=false){
  const width=large?8.21:3.37, h=large?2.36:1.55, y=h*.53
  const pieces=[
    part(0,y,0,width,h*.87,.42,color,M.METAL),
    part(0,.13,0,width+.21,.26,.61,sand,M.CONCRETE),
    part(0,h,0,width+.08,.084,.5,steel,M.METAL)
  ]
  for(const s of [-1,1])pieces.push(...placed([
    lettering(text,0,y+.045,.235,width*.85,h*(large?.39:.254)),
    part(0,.394, .222,width*.96,.064,.043,amber,M.METAL)
  ],vec(),s<0?back:ID))
  prop('sign',x,z,vec(width,h,.47),pieces).mass=large?2.26:.58
}

export function lantern(prop,x,z){
  prop('lantern',x,z,vec(.29,4.12,.29),[
    part(0,.3,0,.35,.6,.35,steel,M.METAL,ID,'drum'),
    part(0,1.98,0,.138,3.8,.138,steel,M.METAL,ID,'rod'),
    part(0,3.8,0,.44,.51,.44,amber,M.GLOW,ID,'drum'),
    part(0,4.11,0,.63,.1,.63,steel,M.METAL,ID,'drum')
  ]).mass=.108
}

// A bicycle secured to the rail moves with the rack if knocked loose.
// The frame and spokes belong to the existing close street-detail pass.
function cycleRack(prop,x,z,color){
  const rack=[
    part(0,.15,-.16,3.04,.096,.104,steel,M.METAL),
    part(0,.84,-.16,3.04,.083,.086,steel,M.METAL)
  ]
  const trim=[]
  for(let i=-2;i<=2;i++)rack.push(part(i*.718,.447,-.16,.093,.894,.085,steel,M.METAL))
  const hub=vec(.016,.365,.13), saddle=vec(-.186,.875,.13), fork=vec(.443,.849,.13)
  for(const s of [-1,1]){
    const axle=vec(s*.547,.355,.13)
    trim.push(link(axle,hub,.04,color,M.METAL),link(axle,s<0?saddle:fork,.038,color,M.METAL))
    // Thin chords keep the wheel open in both renderers.
    for(let i=0;i<14;i++){
      const a=i*TAU/14
      trim.push(part(axle.x+.327*Math.sin(a),axle.y+.327*Math.cos(a),axle.z,
        .156,.043,.045,0x1d2324,M.TIRE,rot(0,0,-a)))
    }
    for(let i=0;i<5;i++)trim.push(part(axle.x,axle.y,axle.z,.64,.009,.009,0x9ea5a4,M.METAL,rot(0,0,i*Math.PI/5)))
  }
  trim.push(link(hub,saddle,.053,color,M.METAL),link(hub,fork,.047,color,M.METAL),link(saddle,fork,.044,color,M.METAL),
    part(-.19,.942,.13,.243,.069,.094,steel,M.PLAIN),part(.43,.934,.13,.038,.216,.038,steel,M.METAL),
    part(.43,1.027,.13,.043,.039,.41,steel,M.METAL))
  prop('rack',x,z,vec(3.04,1.06,.53),rack,ID,trim).mass=.105
}

function hedge(city,x,y,z,width,count){
  const spacing=width/count
  for(let i=0;i<count;i++){
    const seed=.5+Math.abs(Math.sin(x+i*1.35))*2.29
    const color=i%3===0?0x808340:0x51673e
    city.fixed.push(part(x+spacing*(i+.5-count*.5),y+.08,z,spacing*1.36,.74+seed*.12,
      .88/(spacing*1.36),color,M.TREE,rot(-1.39,i%2?Math.PI:0,(seed-1.6)*.14),'leaf',seed))
  }
}

// Broad planted seats break up the paved aprons of the school and library.
// Their load-bearing bases use the same static collision as the older plazas.
export function forecourt(city,x,z,{kind,nz},prop){
  if(kind==='market')cycleRack(prop,x+5.88,z+18.89,0xb85f35)
  if(kind==='hospital')sign(prop,x-10.23,z+18.68,'HOSPITAL',0x19566a)
  if(kind!=='civic'&&kind!=='clinic')return
  cycleRack(prop,x-4.85,z+19.08,0x36819c)
  // Keep the planted seats back from the main pedestrian route. Only
  // the lower-depth buildings have a forecourt beyond their entrance.
  if(nz>5)return
  for(const s of [-1,1]){
    const px=x+s*10.4,pz=z+15.37
    city.fixed.push(
      part(px,.411,pz,4.42,.402,1.54,sand,M.CONCRETE),
      part(px,.641,pz-.26,4.08,.099,.694,0x5b4b37,M.BARK),
      part(px,.669,pz+.468,4.29,.115,.643,wood,M.WOOD)
    )
    hedge(city,px,.671,pz-.261,3.93,5)
  }
}

// Two long reflecting pools frame a paved walk through linden groves.
// The low retaining plinths also supply the solid surface below the water.
export function gardens(city,x,z,prop,plant){
  city.landmarks.push({name:'Linden Gardens',kind:'park',x,z,w:41,d:41})
  const rng=seeded(109374)
  for(const s of [-1,1]){
    const px=x+s*8.01
    city.fixed.push(
      part(px,.356,z,12.41,.295,5.7,sand,M.CONCRETE),
      part(px,.52,z,11.8,.041,5.01,0x356365,M.GLASS)
    )
    // Sails of rusted steel, taller towards the outside, each turned a little
    // further than the last.
    for(let i=0;i<3;i++){
      const height=2.2+i*.71
      const blade=prop('sculpture',px+s*(i-1)*2.35,z+(i-1)*.62,vec(.31,height,height*.4),[sail(height,corten)],rot(0,(.5+i*.34)*s))
      blade.p.y+=.288
    }
    for(const t of [-1,1]){
      city.fixed.push(part(x+9*s,.238,z+t*11.01,14.4,.046,11.08,0x78844c,M.GRASS))
      // Lower specimens on the central path keep the pools in view.
      for(const [u,v,h] of [[4.39,9.12,.64],[12.63,8.35,1.08],[8.49,12.76,.83],[13.62,13.07,.72]]){
        plant(x+s*(u+rng()*.86),z+t*(v+rng()*.86),h+rng()*.19)
      }
      bench(prop,px,z+t*5.04,t>0?back:ID)
      lantern(prop,x+2.17*s,z+t*4.86)
      // Planting beds edge the lawns without occupying the walking path.
      hedge(city,x+s*8.98,.259,z+t*15.5,12.31,7)
    }
  }
  sign(prop,x-6.49,z+18.96,'LINDEN GARDENS')
  cycleRack(prop,x+9.21,z+18.91,0xa44b25)
}

export function basket(prop,x,z,q){
  const rim=0xc64e23, base=[
    part(0,1.8,0,.178,3.6,.178,steel,M.METAL),
    part(0,3.56,1.39,.14,.14,2.84,steel,M.METAL),
    part(0,3.47,2.79,1.84,1.12,.09,0xbbd1ce,M.GLASS),
    part(0,.86,0,.345,1.72,.38,0x273b4d),
    part(0,3.05,2.934,.17,.057,.228,rim,M.METAL)
  ]
  const detail=[link(vec(0,2.41,0),vec(0,3.54,1.43),.083,steel,M.METAL)]
  for(const s of [-1,1])detail.push(
    part(s*.291,3.28,2.85,.04,.48,.027,chalk),
    part(0,3.28+s*.22,2.85,.613,.04,.027,chalk)
  )
  for(let i=0;i<10;i++){
    const a=TAU*i/10, u=Math.sin(a),v=Math.cos(a)
    detail.push(part(.23*u,3.05,3.211+.23*v,.155,.029,.03,rim,M.METAL,rot(0,a)),
      link(vec(.23*u,3.035,3.211+.23*v),vec(.16*u,2.69,3.211+.16*v),.014,chalk))
  }
  const o=prop('basket',x,z,vec(.35,4.04,.38),base,q,detail)
  o.hulls=o.parts.slice(0,4)
  o.mass=.199
}

export function courts(city,x,z,prop,plant){
  city.landmarks.push({name:'Ferry Courts',kind:'park',x,z,w:41,d:41})
  const cx=x+3.1
  // One regulation-sized painted court with two keys and end screens.
  const line=(u,v,w,d,a=0)=>city.fixed.push(part(cx+u,.294,z+v,w,.022,d,chalk,M.MARK,rot(0,a)))
  const arc=(v,r,start,end,n)=>{
    const step=(end-start)/n
    for(let i=0;i<n;i++){
      const a=start+(i+.5)*step
      line(r*Math.sin(a),v+r*Math.cos(a),r*Math.abs(step)+.023,.095,a)
    }
  }
  city.fixed.push(part(cx,.236,z,20.18,.026,33.22,0x43736b,M.MARK),
    part(cx,.252,z,15,.013,28,0x425968,M.MARK))
  line(0,0,15,.097)
  arc(0,1.82,0,TAU,18)
  for(const s of [-1,1]){
    line(7.5*s,0,.111,28)
    line(0,14*s,15,.11)
    city.fixed.push(part(cx,.262,z+11.1*s,4.89,.01,5.8,0xa36147,M.MARK))
    for(const end of [-1,1])line(end*2.445,11.1*s,.1,5.8)
    line(0,8.2*s,4.895,.11)
    arc(8.2*s,1.81,0,TAU,18)
    arc(12.41*s,6.6,half,half+2*half*s,23)
    for(const end of [-1,1])line(end*6.6,s*13.21,.097,1.61)
    basket(prop,cx,z+15.61*s,s>0?back:ID)
    const fence=[]
    for(let i=-5;i<=5;i++)fence.push(part(i*1.73,1.4,0,.081,2.8,.082,steel,M.METAL))
    for(let i=0;i<4;i++)fence.push(part(0,.48+i*.75,0,17.4,.055,.055,steel,M.METAL))
    prop('fence',cx,z+16.31*s,vec(17.39,2.8,.089),fence).mass=.36
    city.fixed.push(part(x-12.31,.24,z+s*8.74,6.89,.047,14.71,0x6e8248,M.GRASS))
    for(let i=0;i<3;i++)plant(x-13.31+(i%2),z+s*(3.46+i*5),.92+i*.12)
    for(const f of [-1,1])bench(prop,x-8.08,z+s*(7.19+f*2.43),rot(0,half))
    lantern(prop,x+14.49,z+13*s)
    for(let n=0;n<2;n++){
      const px=x+14.09+n*1.12,pz=z+s*6.02, h=.36+n*.33
      city.fixed.push(part(px,.22+h*.5,pz,1.115,h,8.35,0xaaa799,M.CONCRETE))
      for(let slat=0;slat<3;slat++)city.fixed.push(part(px-.37+slat*.19,.262+h,pz,.171,.084,8.28,wood,M.WOOD))
    }
  }
  sign(prop,x-12.62,z+18.91,'FERRY COURTS',0x384f60)
  cycleRack(prop,x+15.36,z,0xd78c31)
}

function pergola(prop,x,z){
  const posts=[]
  for(const s of [-1,1])for(const t of [-1,1])posts.push(part(4.37*s,1.58,2.19*t,.28,3.16,.28,steel,M.METAL))
  for(const t of [-1,1])posts.push(part(0,3.1,t*2.19,9.85,.27,.39,steel,M.METAL))
  for(let i=-7;i<=7;i++)posts.push(part(i*.667,3.39,0,.29,.26,5.51,wood,M.WOOD))
  const shade=prop('shelter',x,z,vec(9.85,3.51,5.51),posts)
  // Retain a walk-through space between structural supports.
  shade.hulls=[...shade.parts.slice(0,4),part(0,1.562,0,9.85,.388,5.51,wood)]
  shade.mass=1.42
  for(const s of [-1,1])bench(prop,x+2.28*s,z-1.74)
}

function picnic(prop,x,z,color){
  const pieces=[
    part(0,1.45,0,.086,2.9,.086,steel,M.METAL,ID,'rod'),
    part(0,.751,0,1.51,.115,1.51,wood,M.WOOD,ID,'drum'),
    part(0,2.619,0,3.55,.563,3.55,color,M.PLAIN,ID,'cone')
  ]
  const detail=[]
  for(let i=0;i<8;i++){
    const a=TAU*i/8,dx=Math.sin(a),dz=Math.cos(a)
    detail.push(link(vec(0,2.908,0),vec(dx*1.77,2.344,dz*1.77),.047,chalk,M.METAL))
    if(i%2)continue
    pieces.push(part(dx*1.02,.46,dz*1.02,.93,.093,.355,wood,M.WOOD,rot(0,a)),
      part(dx*1.02,.219,dz*1.02,.184,.441,.241,steel,M.METAL,rot(0,a)))
  }
  const o=prop('picnic',x,z,vec(2.42,2.93,2.42),pieces,ID,detail)
  o.hulls=[...o.parts.slice(0,2),part(0,.919,0,3.49,.117,3.49,color),...o.parts.slice(3)]
  o.mass=.169
}

export function promenade(city,prop,plant){
  // The park is split by the bridge arrival. Both quays share a cycle
  // track, a boardwalk and a low stone coping facing the shipping channel.
  const {left,right,bottom}=NORTH, start=northGrid.bottom*PITCH+7.5
  const rng=seeded(53709)
  for(const [a,b] of [[left,PITCH-7.5],[PITCH+7.5,right]]){
    const x=(a+b)*.5,w=b-a
    city.fixed.push(
      part(x,.095,(start+bottom)*.5,w,.25,bottom-start,0xbaa995,M.PAVING),
      part(x,.384,bottom-.55,w,.518,1.09,0x999381,M.CONCRETE),
      part(x,.673,bottom-.55,w,.085,1.096,0xc0b29c,M.METAL),
      part(x,1.349,bottom-.426,w,.106,.113,steel,M.METAL),
      part(x,.984,bottom-.426,w,.053,.066,steel,M.METAL),
      part(x,.241,bottom-4.39,w-.98,.043,6.6,0x957356,M.WOOD),
      part(x,.237,bottom-9.61,w-.99,.031,3.16,0x89594b,M.MARK)
    )
    for(let i=0;i<=35;i++)city.fixed.push(part(a+.36+i*(w-.72)/35,1.011,bottom-.426,.136,.688,.122,steel,M.METAL))
    for(let i=0;i<21;i++)city.fixed.push(part(a+5+i*8.1,.263,bottom-9.61,3.16,.019,.1,chalk,M.MARK))
    for(let i=0;i<6;i++){
      const px=a+12+i*28.8
      lantern(prop,px,bottom-2.37)
      bench(prop,px+5.88,bottom-6.64)
      if(i%2===0)bench(prop,px+9.1,bottom-6.64)
    }
    for(let i=0;i<3;i++){
      const cx=a+30+PITCH*i
      const broad=i===(x<PITCH?0:2)
      const px=cx+(broad?0:i%2?7:-7)
      city.fixed.push(part(px,.237,-484.69,broad?42:27.6,.04,13.87,0x78874c,M.GRASS))
      for(let n=0;n<(broad?9:6);n++){
        const dx=(n%3-1)*(broad?14:9)+rng()*2-1
        plant(px+dx,-489.41+Math.floor(n/3)*(broad?4.25:8.1)+rng()*1.26,.83+rng()*.58)
      }
      if(!broad)pergola(prop,cx+(i%2?-15:15),-484.18)
    }
  }
  for(const [x,z,color] of [[-65.4,-485,0xa6543d],[-10.16,-482,0xd7b571],[121.5,-486,0x34716a],[177.4,-483,0xb44f3c]]){
    picnic(prop,x,z,color)
  }
  sign(prop,PITCH-16,-475.74,'NORTHBANK',0x1b5466,true)
  sign(prop,PITCH+16,-475.74,'TIDEWALK PARK',0x28594e,true)
  city.landmarks.push({name:'Tidewalk Park',kind:'park',x:131,z:-479,w:132,d:30})
}
