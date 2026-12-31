import {businesses} from './labels.js'
import {vec,part,placed,rot,link,ID,TAU,seeded,seededChoice,PITCH,SIDE,MAT as M} from './common.js'

const iron=0x32383c, bronze=0x6a5945, stone=0xd1c2a4, asphalt=0x595852, lit=0xffdb94
const Y90=rot(0,Math.PI/2),X90=rot(Math.PI/2),Z90=rot(0,0,Math.PI/2),half=Math.PI/2
const cosmetic=a=>Object.assign(a,{cosmetic:true,detail:true})
const awnings=[0xa63429,0x345551,0x303a43,0x1e424c,0x6c2422,0x3c442f]
const masonry=[0x944f3b,0x774838,0xa57452,0x6f4738,0x844437,0xb49883]
const zinc=[0x9c9f9e,0x838c8b,0xa7a399,0x8e979e]
const boxes=[0x1d4c66,0x7c2f2a,0x2f5b46,0x243447,0x7a5220,0x4d2f55,0x1f5f5c]
const casing=[0x566268,0x777b79,0x6c7472,0x716c65]
const cedar=[0x946849,0x75513b,0x85644c,0x937760,0x775745]

// A lit box over the shop door, printed on both sides with the mark and the
// name of the business.
export function lightBox(x,y,z,shop){
  const out=[part(x,y-.043,z-.02,.134,1.47,1.29,0x282e37,M.METAL),
    cosmetic(part(x,y,z,.155,1.32,1.16,boxes[shop%boxes.length],M.GLOW))]
  for(const side of [-1,1]){
    const face=x+side*.081
    out.push(cosmetic(part(face,y+.18,z,.56,.008,.56,shop%2?0xf0d9a8:0xe9ede2,M.GLOW,Z90,shop%3?'drum':'box')),
      cosmetic(part(face+side*.004,y-.4,z,1.02,.2,.01,0xfff1d6,M.SIGN,rot(0,side*half),'box',shop)))
  }
  return out
}

// Additional blocks along the waterfront use an independent seed so the
// central district remains identical between runs and across city extensions.
export function waterfront(city,makeTower) {
  const rand=seeded(9128)
  const add=(x,z,w,d,n,style)=>{
    const b=makeTower(x,z,w,d,n,style,rand,city.towers.length)
    city.towers.push(b)
  }
  city.parks=[]
  for(let j=-SIDE;j<SIDE;j++)for(let i=-SIDE;i<SIDE;i++){
    if(i>=-3&&i<3&&j>=-3&&j<3)continue
    const x=(i+.5)*PITCH,z=(j+.5)*PITCH
    if((i===3&&(j===0||j===-1))||(j===3&&i===-2)){
      city.parks.push({x,z})
      continue
    }
    if(i===1&&j===-4){
      add(x,z,6,6,34,4)
    }else if(j===3||i===-4||i===3){
      // Narrow terraced addresses with party walls and different roof lines.
      const alongX=j===3
      for(const sign of [-1,1]){
        const levels=4+Math.floor(rand()*5)
        const offset=sign*8.15
        add(x+(alongX?offset:0),z+(alongX?0:offset),alongX?3:6,alongX?6:3,levels,2)
      }
    }else add(x,z,rand()>.42?6:5,6,7+Math.floor(rand()*14),rand()>.55?3:1)
  }
  for(const b of city.towers)address(b)
}

// Dress the existing rooftop plant in place. The trim travels with its roof
// bay without adding a separate rigid body or enlarging the collider.
function roofPlant(b){
  const {crown,top}=b
  const rand=seeded(5721+b.index*701)
  const frame=seededChoice(rand,zinc), paint=seededChoice(rand,casing)
  const add=(...args)=>crown.push(cosmetic(part(...args)))
  const [base,upper]=crown.filter(a=>a.mat===M.LOUVER&&a.s.x>3)
  if(!base||!upper)return
  const {x,z}=base.p
  const deck=upper.p.y+upper.s.y*.5
  const mast=crown.find(a=>a.shape==='rod'&&a.s.y>6&&a.q.w>.999)
  const guys=crown.filter(a=>a.shape==='rod'&&a.s.x<.05)
  const fans=crown.filter(a=>a.mat===M.VENT)

  // Folded metal corners and mullions break the intake into service bays.
  for(const a of [base,upper]){
    const {p,s}=a
    a.color=a===base?paint:frame
    for(const side of [-1,1]){
      for(const end of [-1,1]){
        add(p.x+side*(s.x*.5-.035),p.y,p.z+end*(s.z*.5-.035),.18,s.y,.18,frame,M.METAL)
      }
      if(s.z>6)add(p.x+side*s.x*.5,p.y,p.z,.12,s.y,.14,frame,M.METAL)
    }
  }
  // A low enclosure gets an inspection panel, a tall one a full service door.
  const h=Math.min(2.16,base.s.y-.15),front=z+base.s.z*.5
  const door=x+base.s.x*(rand()>.5?.19:-.19)
  add(door,top+h*.5,front+.04,1.35,h,.12,iron,M.METAL)
  add(door,top+h*.5-.012,front+.104,1.19,h-.13,.055,frame,M.METAL)
  add(door+.44,top+h*.48,front+.17,.18,.054,.096,iron,M.METAL)
  add(door,top+h*.74,front+.143,.29,.15,.025,0xd4ac62,M.MARK)
  add(door,top+.036,front+.61,1.72,.07,1.14,0x464848,M.MARK)

  for(const fan of fans){
    const {x:fx,y:fy,z:fz}=fan.p
    fan.color=0x383e42
    // Compressor plinth, short branch into the nearest pipe and a pair
    // of guard straps just above the existing circular fan grille.
    add(fx,top+.055,fz,2.25,.11,2.69,iron,M.CONCRETE)
    const feed=b.x+b.w*.2+.3, inlet=fx-1.18
    if(inlet>feed)add((inlet+feed)*.5,top+.34,fz,inlet-feed,.135,.135,frame,M.METAL)
    if(!b.residential)for(const sign of [-1,1]){
      add(fx,fy+.068,fz,1.94,.045,.059,frame,M.METAL,rot(0,sign*TAU/8))
    }
  }
  if(!mast)return
  add(x,deck+.08,z,.91,.16,.91,iron,M.METAL)
  crown.at(-1).mount=true
  add(x,deck+.26,z,.43,.42,.43,frame,M.METAL,ID,'drum')
  crown.at(-1).mount=true
  // Anchor each stay where it actually meets the upper or lower roof.
  for(const stay of guys){
    const slope=vec(0,1,0).applyQuaternion(stay.q)
    if(Math.abs(slope.y)<.01)continue
    const foot=stay.p.clone().addScaledVector(slope,(deck-stay.p.y)/slope.y)
    let width=.39
    if(Math.abs(foot.x-x)>upper.s.x*.5||Math.abs(foot.z-z)>upper.s.z*.5){
      foot.copy(stay.p).addScaledVector(slope,stay.s.y*.5)
      foot.y=top+base.s.y+.2
      // Narrow row houses use a projecting shoe fastened to the cap.
      const overhang=Math.max(0,Math.abs(foot.x-x)-base.s.x*.5)
      foot.x-=Math.sign(foot.x-x)*overhang*.5
      width+=overhang
    }
    add(foot.x,foot.y+.115,foot.z,width,.23,.39,iron,M.METAL)
    crown.at(-1).mount=true
  }
}

function waterTank(b) {
  const x=b.x-b.w*.27,z=b.z-b.d*.254,y=b.top
  const tank=[], cylinder=(dy,d,h,c,m=M.METAL)=>part(x,y+dy,z,d,h,d,c,m,ID,'barrel')
  for(let i=0;i<4;i++){
    const q=rot(0,i*half)
    const p0=vec(-1.22,0,-1.22).applyQuaternion(q).add(vec(x,y,z))
    const p1=vec(-1.22,2.38,-1.22).applyQuaternion(q).add(vec(x,y,z))
    const p2=vec(1.22,2.38,-1.22).applyQuaternion(q).add(vec(x,y,z))
    tank.push({...link(p0,p1,.16,iron,M.METAL),pillar:true},cosmetic(link(p0,p2,.084,iron,M.METAL)))
  }
  const wood=cedar[b.index%cedar.length]
  tank.push(cylinder(2.42,4.35,.24,iron),cylinder(4.79,4.14,4.58,wood,M.WOOD))
  // Hoops are closer near the foot of the tank where water pressure is higher.
  for(let i=0;i<8;i++)tank.push(cosmetic(cylinder(2.67+i*(.398+i*.03),4.2,.073,iron)))
  tank.push(part(x,y+7.61,z,4.8,1.15,4.8,casing[b.index%casing.length],M.METAL,ID,'cone'))
  tank.push(cosmetic(part(x+.74,y+1.17,z-.48,.21,2.34,.21,0x635444,M.METAL,ID,'rod')))
  for(const dy of [.13,2.21])tank.push(cosmetic(part(x+.74,y+dy,z-.48,.34,.145,.34,iron,M.METAL,ID,'drum')))
  for(let i=0;i<2;i++)tank.push(cosmetic(part(x-.28+.56*i,y+3.69,z+2.18,.075,7.44,.075,iron)))
  for(let i=0;i<15;i++)tank.push(cosmetic(part(x,y+.27+i*.47,z+2.18,.6,.046,.066,iron)))
  // The barrel, cone, valve, ladder and hoops all leave with the tank.
  for(const a of tank)a.tankAssembly=true
  b.crown.push(...tank)
}

// Setback crowns deliberately belong to the roof, so their mass of visual
// detail travels with a sheared top and attached beams can be shot away.
function spire(b,steps,mast){
  const blocks=[]
  const {w,d,x,z}=b
  let y=b.top
  for(let i=0;i<steps;i++){
    const f=.84-i*(.62/steps), a=w*f,c=d*f
    const h=(i===steps-1?6:i%2?10:13)
    blocks.push(part(x,y+h/2,z,a,h,c,0xc0ad91,M.DECO))
    blocks.push(part(x,y+h-.23,z,a+.57,.46,c+.57,0xa29783,M.CONCRETE))
    for(const sign of [-1,1]){
      const faces=[ID,Y90]
      for(const q of faces){
        const halfDepth=(q===ID?c:a)/2
        const halfWidth=(q===ID?a:c)/2
        for(let l=-2;l<=2;l++){
          const uprights=placed([
            part(l*halfWidth*.355,h*.53,halfDepth*sign,.44,h*1.04,.71,i>1?bronze:stone,M.CONCRETE),
            cosmetic(part(l*halfWidth*.355,h*.81,(halfDepth+.375)*sign,.185,h*.32,.05,lit,M.GLOW)),
          ],vec(x,y,z),q)
          uprights[0].pillar=true
          blocks.push(...uprights)
        }
      }
    }
    y+=h
  }
  if(mast){
    for(let i=0;i<4;i++){
      const width=5.8-i*1.29
      blocks.push(part(x,y+2.35,z,width,4.7,width,i%2?0xa38e66:0xa0927e,M.LOUVER,ID,'drum'))
      blocks.push(cosmetic(part(x,y+4.66,z,width+.2,.095,width+.2,lit,M.GLOW,ID,'drum')))
      y+=4.7
    }
    blocks.push(part(x,y+9.35,z,.51,18.7,.51,iron,M.METAL,ID,'rod'))
    blocks.push(cosmetic(part(x,y+18.74,z,.67,.67,.67,0xff361b,M.GLOW,ID,'ball')))
  }
  b.crown=b.crown.filter(a=>Math.abs(a.p.x-x)>w*.45||Math.abs(a.p.z-z)>d*.45).concat(blocks)
  b.landmark=true
}

export function fireEscape(f){
  const items=[]
  const rail=(a,b,w=.048)=>items.push(cosmetic(link(a,b,w,iron,M.METAL)))
  items.push(part(0,-1.36,.98,4.48,.105,1.6,iron,M.LOUVER))
  for(let i=-4;i<=4;i++)rail(vec(i*.53,-1.32,1.76),vec(i*.53,-.34,1.76))
  for(const y of [-.89,-.34])rail(vec(-2.2,y,1.76),vec(2.2,y,1.76),.08)
  const s=f%2?1:-1
  for(const z of [.54,1.15])rail(vec(-s*2,-1.3,z),vec(s*2,2.7,z),.091)
  rail(vec(-s*2,-.34,1.22),vec(s*2,3.66,1.22),.066)
  rail(vec(0,.7,1.22),vec(0,1.66,1.22))
  for(let i=0;i<11;i++){
    const rise=(i+.5)*4/11
    items.push(cosmetic(part((rise-2)*s,rise-1.3,.84,.376,.06,.67,0x464849,M.METAL)))
  }
  for(const i of [-1,1]){
    rail(vec(i*2,-1.38,1.74),vec(i*2,-2.16,.22),.07)
    rail(vec(i*2,-.34,1.74),vec(i*2,-.34,.22),.07)
  }
  return items
}

export function address(b,residential){
  const rand=seeded(b.index*99991+64)
  const brick=residential??(b.levels<=10&&(b.index>=35||b.index%3!==0))
  b.residential=brick
  const color=seededChoice(rand,masonry)
  const canopy=seededChoice(rand,awnings)
  const tall=b.levels>23 && b.index%4===0
  b.startHeight=b.top
  b.floorsAtStart=b.levels
  for(const row of b.rows){
    for(const tile of row.tiles) {
      if(!tile.wall)continue
      const panes=tile.parts.filter(a=>a.mat>=M.FACADE&&a.mat<M.ROOF)
      for(const pane of panes){
        const f=row.f
        let dec=[]
        const front=pane.q.w===1
        const idx=front?tile.i:tile.j
        if(brick){
          pane.param+=64
          pane.color=color
          const c=0xc6b498
          if(f>0){
            dec.push(cosmetic(part(0,-1.39,.245,4.4,.155,.39,c,M.CONCRETE)))
            dec.push(cosmetic(part(0,1.55,.231,4.46,.18,.39,c,M.CONCRETE)))
            if(front&&idx===Math.floor(b.nx/2))dec.push(...fireEscape(f))
            else if(rand()<.21)dec.push(cosmetic(part(1.18,-.984,.398,.83,.44,.55,0xd1c5b3,M.LOUVER)))
          }
          if(f===b.levels-1)dec.push(part(0,2,.34,5.25,.33,.68,0x453e38,M.METAL))
        }else if(tall && f>1 && idx%2===0){
          const spine=part(-2.29,0,.285,.28,4,.6,0xc0b29c,M.CONCRETE)
          spine.pillar=true
          dec.push(spine)
        }
        if(residential===undefined&&f===0&&panes.length===1 && (brick||b.index%3===0) && idx!==2){
          dec.push(part(0,1.34,.94,4.96,.12,1.67,canopy,M.PLAIN,rot(.19)))
          dec.push(cosmetic(part(0,1.12,1.72,4.96,.41,.074,canopy)))
          dec.push(cosmetic(part(0,1.119,1.77,1.97,.25,.043,0xf2e5ce,M.SIGN,ID,'box',(b.index+idx)%12)))
          dec.push(cosmetic(part(0,1.08,.82,4.36,.051,.08,0xffc885,M.GLOW)))
        }
        if(residential===undefined&&f===0 && (b.index+idx)%4===0 && panes.length===1){
          const sign=dec.concat(tile.parts).find(a=>a.mat===M.SIGN)
          dec.push(...lightBox(1.95,.403,.85,sign?.param??(b.index+idx)%businesses.length))
        }
        for(const a of dec)if(a.cosmetic&&a.mat!==M.SIGN)a.fadeTrim=1
        if(dec.length)tile.parts.push(...placed(dec,pane.p,pane.q))
      }
    }
  }
  if(b.levels>=30)spire(b,b.levels>31?4:3,true)
  else if(b.levels>=22 && b.index%3===1)spire(b,2,false)
  else{
    roofPlant(b)
    if(brick||residential===undefined&&b.index%5===3)waterTank(b)
  }
  // Keep the silhouette, the feet of each tank, and every mast shoe.
  // Thin hardware recedes before the skyline batch replaces the roof.
  for(const a of b.crown){
    if(a.mount||a.pillar||a.mat===M.GLOW||Math.max(a.s.x,a.s.y,a.s.z)>2.25)continue
    a.fadeTrim=2
  }
}

export function park(city,tree,rng){
  for(const {x,z} of city.parks){
    for(const sx of [-1,1])for(const sz of [-1,1]){
      city.fixed.push(part(x+sx*9.15,.237,z+sz*9.15,15.1,.04,15.1,0x70834a,M.GRASS))
      for(let n=0;n<6;n++){
        const s=.84+rng()*.91
        const p=vec(x+sx*(2.5+rng()*12.1),.23+2.75*s,z+sz*(2.5+rng()*12.1))
        city.props.push({kind:'tree',p,s:vec(.59,5.5*s,.59),q:ID,parts:placed(tree(rng,s),vec(0,-2.75*s,0))})
      }
    }
    city.fixed.push(part(x,.4,z,9.3,.51,9.3,stone,M.CONCRETE,ID,'drum'))
    city.fixed.push(part(x,.642,z,8.48,.116,8.48,0x336d78,M.GLASS,ID,'barrel'))
    city.fixed.push(part(x,1.5,z,1.77,2.28,1.77,0x74948c,M.METAL,ID,'drum'))
    city.fixed.push(part(x,2.44,z,3.8,.29,3.8,0x74948c,M.METAL,ID,'barrel'))
  }
}

export function furniture(city) {
  const rand=seeded(8421)
  for(let i=-SIDE;i<SIDE;i++)for(let j=-SIDE;j<SIDE;j++){
    const x=(i+.5)*PITCH,z=(j+.5)*PITCH
    const turn=(i+2*j+12)%4, q=rot(0,turn*half)
    const add=(kind,dx,dz,s,parts)=>{
      const p=vec(dx,.225+s.y*.5,dz).applyQuaternion(q).add(vec(x,0,z))
      city.props.push({kind,p,q,s,parts:placed(parts,vec(0,-s.y*.5,0))})
    }
    if(rand()>.15){
      const parts=[]
      for(let a=-2;a<=2;a++)parts.push(part(a*.13,.5,0,.12,.064,2.82,0x735139,M.WOOD))
      for(let a=0;a<3;a++)parts.push(part(.315,.667+a*.122,0,.079,.102,2.82,0x795442,M.WOOD))
      for(const side of [-1,1]){
        parts.push(part(0,.239,side*1.12,.66,.47,.12,iron,M.METAL))
        parts.push(part(.28,.674,side*1.12,.12,.7,.095,iron,M.METAL))
        parts.push(part(0,.72,side*1.12,.62,.076,.086,iron,M.METAL))
      }
      add('bench',-17.45,-4.76,vec(.77,1.02,2.82),parts)
    }
    const red=rand()>.17?0xa5352c:0xc79531
    add('hydrant',-20.2,12.88,vec(.43,.88,.43),[
      part(0,.38,0,.284,.75,.284,red,M.METAL,ID,'drum'),
      part(0,.07,0,.38,.14,.38,iron,M.METAL,ID,'drum'),
      part(0,.71,0,.355,.071,.355,red,M.METAL,ID,'drum'),
      part(0,.731,0,.32,.27,.32,red,M.METAL,ID,'ball'),
      part(0,.538,0,.152,.52,.152,red,M.METAL,X90,'drum'),
      part(0,.54,.27,.156,.06,.156,iron,M.METAL,X90,'rod')
    ])
    if((i*3+j)%5===0){
      const parts=[part(0,.18,0,.84,.36,3.69,0x5d6164,M.METAL),part(.35,1.25,0,.084,2.25,3.8,0x5a6e79,M.GLASS),
        part(0,2.46,0,1.66,.22,4.23,iron,M.METAL),part(0,2.329,0,1.28,.05,3.77,0xffdcaf,M.GLOW)]
      for(const sign of [-1,1])parts.push(part(.29,1.21,sign*1.93,.18,2.42,.19,iron,M.METAL))
      parts.push(part(.064,1.34,1.87,1.25,1.95,.071,0x186c85,M.METAL))
      parts.push(part(.064,1.6,1.94,1.04,.33,.054,0xf4dbc6,M.SIGN,ID,'box',i<0?2:6))
      add('shelter',-18,5.48,vec(1.63,2.56,4.2),parts)
    }
  }
}
