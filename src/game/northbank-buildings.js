import {vec,part,placed,rot,ID,TAU,MAT as M,H} from './common.js'
import {inscriptions} from './labels.js'
import {address} from './boroughs.js'
import {hall,hallRoof,wards} from './northbank-fronts.js'

const metal=0x323d43, ivory=0xede6d7, gold=0xe6b456, amber=0xffdb9c
const red=0xb52623, blue=0x166880
const half=TAU/4
const detail=a=>Object.assign(a,{cosmetic:true,detail:true,fadeTrim:1})
const paint=a=>Object.assign(a,{cosmetic:true})
export const lettering=(name,x,y,z,w,h,color=ivory)=>
  paint(part(x,y,z,w,h,.018,color,M.SIGN,ID,'box',inscriptions.indexOf(name)))

// Set the main sign out at the roofline so it remains visible from the
// bridge. Each letter panel, its support and cladding occupy a single bay.
function fascia(b,turn,words,color,medical=false){
  const across=turn?b.nz:b.nx, reach=(turn?b.w:b.d)*.5
  const q=rot(0,turn*half),base=vec(b.x,b.top,b.z)
  const start=Math.floor((across-words.length)/2)
  for(let i=medical?-1:0;i<words.length;i++){
    const width=i<0?2.45:5.18
    const x=(start+i+.5-across*.5)*b.dx+(i<0?1.31:0), z=reach-.19
    const local=[
      part(x,1.3,z,width,2.1,.38,color,M.METAL),
      part(x,2.36,z,width,.09,.43,metal,M.METAL)
    ]
    if(i===-1){
      for(const [w,h] of [[.5,1.53],[1.53,.5]])local.push(paint(part(x,1.29,z+.218,w,h,.047,ivory,M.GLOW)))
    }else{
      local.push(lettering(words[i],x,1.31,z+.211,Math.min(4.62,.73*words[i].length),1.01))
    }
    b.crown.push(...placed(local,base,q))
  }
}

// Keep the coping, replace the central mechanical plant with a clear pad.
// The painted surface is a flat, axis-aligned plate. The standard roof
// support code crops it together with the deck when floor tiles break.
function helipad(b){
  b.crown=b.crown.filter(a=>Math.abs(a.p.x-b.x)>b.w*.48||Math.abs(a.p.z-b.z)>b.d*.48)
  const roof=[
    paint(part(0,.019,0,20.72,.032,20.72,0x457a70,M.ROOF)),
    paint(part(0,.054,0,b.dx+.12,.019,1.37,ivory,M.MARK)),
    part(0,1.42,-12.79,5.08,2.84,3.98,0xb7bbb4,M.CONCRETE),
    part(0,2.9,-12.79,5.4,.15,4.3,metal,M.METAL),
    part(0,1.14,-10.73,2.11,2.27,.15,0x434d52,M.METAL),
    detail(part(0,2.47,-10.59,1.58,.11,.21,ivory,M.GLOW))
  ]
  for(const s of [-1,1]){
    roof.push(paint(part(s*3,.054,0,1.37,.019,8.48,ivory,M.MARK)))
    for(const z of [-1,1]){
      roof.push(Object.assign(part(s*12.69,.67,z*12.71,3.08,1.34,3.18,0x919894,M.LOUVER),{plain:true,holds:'chiller'}),
        Object.assign(detail(part(s*12.69,1.39,z*12.71,2.73,.12,2.73,metal,M.VENT,ID,'drum')),{plain:true}))
    }
  }
  for(let i=0;i<32;i++){
    const a=TAU*i/32, x=Math.sin(a),z=Math.cos(a)
    roof.push(paint(part(x*8.21,.055,z*8.21,1.64,.022,.49,gold,M.MARK,rot(0,a))))
    if(i%4===0)roof.push(paint(part(x*9.89,.111,z*9.89,.27,.15,.27,0x8befbf,M.GLOW,ID,'drum')))
  }
  for(const a of roof)if(a.fadeTrim)a.fadeTrim=2
  b.crown.push(...placed(roof,vec(b.x,b.top,b.z)))
}

// The glass and threshold stay on the same third bay used by evacuation
// and shop lighting. The doors on party walls open into narrow passages.
function doors(parts,style,modelled){
  const z=style===5?.78:style>=2?.55:.28,from=parts.length
  parts.push(part(0,1.49,z,3.23,2.98,.14,0x162632,M.GLASS,ID,'box',3),
    part(0,1.5,z+.091,.105,3,.086,metal,M.METAL))
  for(const s of [-1,1]){
    parts.push(detail(part(s*1.6,1.48,z+.08,.111,2.96,.14,metal,M.METAL)),
      detail(part(s*.17,1.25,z+.19,.064,.63,.1,ivory,M.METAL)))
  }
  if(modelled)for(const a of parts.slice(from))Object.assign(a,{plain:true,holds:'door'})
}

// A fruit display projects just past the glass. Its timber rack is part
// of the bay mesh, with a shallower, cosmetic top surface for the produce.
function produce(parts,index){
  const from=parts.length
  parts.push(part(.12,.405,1.11,3.47,.81,.94,0x593b2a,M.WOOD))
  const crops=[0xb23b21,0xc3ac52,0x658237,0xcb752c], lit=[0xd14f29,0xe6c85c,0x82a142,0xef9243]
  for(let i=0;i<3;i++)parts.push(detail(part(.12,.19+i*.206,1.59,3.48,.168,.049,0xae774b,M.WOOD)))
  for(let i=0;i<4;i++){
    const x=.12+(i-1.5)*.84, k=(i+index)%4
    parts.push(detail(part(x,.844,1.11,.8,.196,.79,crops[k],M.PLAIN,rot(.23))),
      detail(part(x,.84,1.562,.804,.25,.072,0xb8834c,M.WOOD)),
      detail(part(x,.84,1.617,.27,.125,.014,ivory,M.MARK)),
      detail(part(x-.411,.935,1.11,.05,.256,.92,0xb8834c,M.WOOD,rot(.23))))
    for(let n=0;n<9;n++){
      const step=Math.floor(n/3)-1, h=.213+(n+k)%3*.029
      parts.push(detail(part(x+(n%3-1)*.243,.991-step*.057,1.106+step*.247,.254,h,.254,
        n%3===k%3?lit[k]:crops[k],M.PLAIN,rot(n*.48,k),'glass')))
    }
  }
  for(const a of parts.slice(from))Object.assign(a,{plain:true,holds:'stall'})
}

function frontage(b,tile,pane,site){
  const {name,kind,color,party}=site
  const normal=vec(0,0,1).applyQuaternion(pane.q)
  const side=Math.abs(normal.x)>.5, front=normal.z>.5
  const idx=side?tile.j:tile.i, count=side?b.nz:b.nx
  const entry=idx===Math.min(2,count-1), end=idx===0||idx===count-1
  const main=front||side&&Math.round(normal.x)===(party?-party:b.x<56?1:-1)
  const housing=kind==='housing', medical=kind==='hospital'
  const grocery=kind==='market', civic=kind==='civic'
  const skin=[]
  if(entry)doors(skin,b.style,grocery)
  const attach=()=>tile.parts.push(...placed(skin,vec(pane.p.x,b.base,pane.p.z),pane.q))
  // A home has no shop front.
  if(kind==='home'||side&&party===Math.round(normal.x))return attach()
  if(!main&&!entry){
    if(!end&&idx===1&&grocery)skin.push(part(0,1.58,.39,4.22,3.13,.34,0x626568,M.LOUVER))
    return attach()
  }

  const colorBand=medical&&front?red:color
  const fasciaText=medical?(front?site.entry:'HOSPITAL'):name
  const wide=(medical||civic)&&main
  const striped=(housing||grocery)&&!entry
  const project=wide?2.96:striped?1.76:main?2.04:1.04
  if(!entry&&(!main||end&&!grocery&&!housing))return
  if(striped){
    const pitch=rot(.29)
    skin.push(part(0,3.43,.95,5.13,.13,1.7,color,M.PLAIN,pitch,grocery?'marketAwning':'box'))
    if(!grocery)for(let i=-2;i<=2;i++)skin.push(detail(part(i*.99,3.51,.95,.15,.037,1.7,ivory,M.PLAIN,pitch)))
  }else{
    skin.push(part(0,3.28,project*.5,5.15,.22,project,wide?ivory:metal,M.METAL))
  }
  // A market hall shows its awnings, only its name stands on a board.
  if(!striped||housing)skin.push(Object.assign(part(0,3.5,project,5.16,.85,.176,colorBand,M.METAL),medical&&main&&{holds:'canopy'}),
    detail(part(0,3.091,project,5.18,.047,.212,striped?ivory:metal,M.METAL)))
  skin.push(detail(part(0,striped&&!housing?2.86:3.127,project-.32,3.91,.067,.11,amber,M.GLOW)))
  if(entry&&main)skin.push(Object.assign(lettering(fasciaText,0,3.505,project+.11,Math.min(4.51,.43*fasciaText.length),.608),{holds:'name'}))
  if(!main)return attach()
  if(medical&&!entry){
    skin.push(detail(part(0,3.52,project+.1,3.14,.073,.041,ivory,M.GLOW)))
  }
  if(civic&&!entry){
    skin.push(part(.11,1.58,2.51,.41,3.16,.41,ivory,M.CONCRETE,ID,'drum'),
      detail(part(.11,.18,2.51,.62,.36,.62,metal,M.METAL)))
  }
  if(grocery&&!entry&&front&&!end)produce(skin,idx)
  if(grocery&&idx===0)skin.push(lettering('FRESH',0,2.86,1.93,.74,.17,gold))
  if(entry&&housing){
    const bracket=part(-1.81,2.52,1.16,.11,1.08,1.26,color,M.METAL)
    skin.push(bracket)
    for(const s of [-1,1])skin.push(detail(part(-1.81+s*.064,2.53,1.16,.83,.5,.014,ivory,M.SIGN,
      rot(0,s*half),'box',inscriptions.indexOf(name))))
  }
  attach()
}

// Painted stair-tower cladding wraps the medical blocks. Mount one return
// per storey, leaving the central portion of each window visible.
function medicalCorner(b,row,t,pane,color){
  const n=vec(0,0,1).applyQuaternion(pane.q),side=Math.abs(n.x)>.5
  const east=(side?t.j:t.i)>0,s=(east?1:-1)*Math.round(side?-n.x:n.z)
  const marker=!east||side&&n.x>0
  const frame=[part(s*(marker?1.54:2.08),0,.55,marker?1.94:.8,H,.464,marker?color:ivory,M.METAL),
    detail(part(s*(marker?.58:1.67),0,.79,.112,H,.109,ivory,M.METAL))]
  if(marker&&row.f===b.levels-2){
    for(const [w,h] of [[.441,1.42],[1.42,.441]])frame.push(paint(part(s*1.54,0,.817,w,h,.051,ivory,M.GLOW)))
  }
  t.parts.push(...placed(frame,pane.p,pane.q))
}

export function dressBuilding(b,site){
  const {name,kind,color}=site
  b.neighborhood='Northbank'
  b.use=kind
  b.name=name
  address(b,kind==='housing')
  if(site.tint)b.shade=site.tint
  // Fronts and roofs of their own up close, see northbank-fronts.js.
  if(kind==='market'||kind==='hospital')Object.assign(b,{closeKind:kind,trim:color,bays:b.rows.map(()=>kind)})
  for(const row of b.rows)for(const t of row.tiles)if(t.wall){
    const panels=t.parts.filter(a=>a.mat>=M.FACADE&&a.mat<M.ROOF)
    for(const a of panels){
      if(site.tint)a.color=site.tint
      if(row.f===0)frontage(b,t,a,site)
      else if(kind==='hospital'&&panels.length===2)medicalCorner(b,row,t,a,color)
    }
    if(kind==='market')hall(t,row,b)
    if(kind==='hospital')wards(t,row,b)
  }
  if(kind==='market')hallRoof(b)
  if(site.helipad)helipad(b)
  if(kind==='hospital'){
    fascia(b,0,name.split(' '),blue,true)
    fascia(b,b.x<56?1:-1,['HOSPITAL'],color,true)
  }else if(kind==='market'||kind==='civic'||name==='PALACE'){
    fascia(b,0,name.split(' '),color)
  }
}
