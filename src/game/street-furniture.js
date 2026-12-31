import {vec,rot,part,link,ID,TAU,MAT as M} from './common.js'
import {tube,bounds,boxed,panel,loft} from './bake.js'
import {FAR_IRON,POTTED} from './greens.js'

// Models of kerbside objects. Each stands on the pavement at its own origin, with
// the road toward -x, the building toward +x and the kerb along z. `parts` are drawn
// at street range, `detail` only close by. `hulls` replace the plain box when an
// object is mostly air. Masses are in tonnes. The metal finish goes by colour: pale
// neutral grey is bare alloy and thin dark parts rust, so small painted things use PLAIN.
const X90=rot(TAU/4),Y90=rot(0,TAU/4),Z90=rot(0,0,TAU/4)
const iron=0x2b3236,steel=0x8f979b,dark=0x1b2023,white=0xe6e4db,orange=0xdd6a1e
const pick=(rng,list)=>list[Math.floor(rng()*list.length)]
const model=(kind,w,h,d,mass,parts,detail=[],hulls)=>({kind,s:vec(w,h,d),mass,parts,detail,hulls})

// ---- baked shapes ----
// The few outlines that boxes and cylinders cannot make. One instance each.
function parasol(){
  const out=[],n=8,rim=[],low=[],peak=vec(0,.5,0)
  for(let i=0;i<n;i++){
    const a=(i+.5)/n*TAU
    rim.push(vec(Math.sin(a)*1.1,.1,Math.cos(a)*1.1))
    low.push(vec(Math.sin(a)*1.1,-.07,Math.cos(a)*1.1))
  }
  for(let i=0;i<n;i++){
    const k=(i+1)%n
    panel(out,[rim[i],rim[k],peak],true)
    panel(out,[low[i],low[k],rim[k],rim[i]],true)
  }
  return out
}
function bag(){
  // A tied sack: a slumped ball with folds that gather at the neck.
  const out=[]
  loft(out,8,12,(v,a)=>{
    const fold=1+.13*Math.sin(3*a+v*5)+.12*Math.sin(5*a-v*3)*v
    const r=v<.8?Math.pow(Math.sin(Math.PI*Math.min(1,v*.95+.12)),.62)*.5*fold:v<.95?.06:.17
    return vec(Math.sin(a)*r,v<.8?v*.92:.70+(v-.8)*.95,Math.cos(a)*r)
  })
  return out
}
function blossom(){
  // A flower head: florets of five petals spread over a dome.
  const out=[],n=11
  for(let i=0;i<n;i++){
    const y=1-.86*(i+.5)/n,a=i*2.39996,flat=Math.sqrt(1-y*y)
    const axis=vec(Math.sin(a)*flat,y,Math.cos(a)*flat),middle=axis.clone().multiply(vec(.32,.24,.32))
    const across=vec(1,0,0).cross(axis).normalize(),around=axis.clone().cross(across)
    const at=(turn,reach,lift)=>middle.clone().addScaledVector(across,Math.cos(turn)*reach)
      .addScaledVector(around,Math.sin(turn)*reach).addScaledVector(axis,lift)
    for(let k=0;k<5;k++){
      const t=k/5*TAU+i
      panel(out,[middle,at(t-.5,.14,.045),at(t,.21,.02),at(t+.5,.14,.045)],true)
    }
  }
  return out
}
// The same head from across the street: every floret is one square as large as
// its petals, a fifth of the triangles. From 30 m on it is two pixels wide.
function farBlossom(){
  const out=[],n=11
  for(let i=0;i<n;i++){
    const y=1-.86*(i+.5)/n,a=i*2.39996,flat=Math.sqrt(1-y*y)
    const axis=vec(Math.sin(a)*flat,y,Math.cos(a)*flat),middle=axis.clone().multiply(vec(.32,.24,.32)).addScaledVector(axis,.03)
    const across=vec(1,0,0).cross(axis).normalize(),around=axis.clone().cross(across)
    panel(out,[0,1,2,3].map(k=>middle.clone().addScaledVector(across,Math.cos(k*TAU/4+i)*.188).addScaledVector(around,Math.sin(k*TAU/4+i)*.188)),true)
  }
  return out
}
function grate(){
  // Cast-iron tree grate, 1.5 m square: a frame, three rings of slots and four webs.
  const out=[],top=.05
  const bar=(x0,z0,x1,z1)=>panel(out,[vec(x0,top,z1),vec(x1,top,z1),vec(x1,top,z0),vec(x0,top,z0)])
  const ring=(r,w)=>{bar(-r,-r,r,w-r);bar(-r,r-w,r,r);bar(-r,w-r,w-r,r-w);bar(r-w,w-r,r,r-w)}
  ring(.75,.09);ring(.60,.055);ring(.49,.055);ring(.38,.06)
  for(const s of [-1,1]){
    bar(-.05,Math.min(s*.34,s*.7),.05,Math.max(s*.34,s*.7))
    bar(Math.min(s*.34,s*.7),-.05,Math.max(s*.34,s*.7),.05)
    // The rim stands a little proud of the paving.
    panel(out,[vec(-.75*s,0,.75*s),vec(.75*s,0,.75*s),vec(.75*s,top,.75*s),vec(-.75*s,top,.75*s)])
    panel(out,[vec(.75*s,0,.75*s),vec(.75*s,0,-.75*s),vec(.75*s,top,-.75*s),vec(.75*s,top,.75*s)])
  }
  return out
}
const wheel=z=>Array.from({length:17},(_,i)=>vec(0,.34+Math.sin(i/16*TAU)*.32,z+Math.cos(i/16*TAU)*.32))
function bikeWheels(){
  const out=[]
  for(const z of [-.51,.51]){
    tube(out,wheel(z),Array(17).fill(.021),5)
    for(let i=0;i<5;i++){
      const a=i/5*Math.PI,s=Math.sin(a)*.31,c=Math.cos(a)*.31
      tube(out,[vec(0,.34-s,z-c),vec(0,.34+s,z+c)],[.004,.004],3)
    }
  }
  tube(out,[vec(-.07,.94,-.2),vec(.0,.95,-.2),vec(.07,.94,-.2)],[.03,.045,.03],5)
  tube(out,[vec(-.27,.98,.40),vec(-.1,1.0,.36),vec(.1,1.0,.36),vec(.27,.98,.40)],[.017,.015,.015,.017],5)
  return out
}
function bikeFrame(){
  const out=[],bar=(a,b,r=.017)=>tube(out,[vec(...a),vec(...b)],[r,r],5)
  const crank=[0,.31,-.05],seat=[0,.80,-.19],head=[0,.84,.34],rear=[0,.34,-.51]
  bar(crank,seat);bar(seat,head);bar(crank,head,.021);bar(crank,rear,.011);bar(seat,rear,.010)
  bar([0,1.0,.36],[0,.62,.40],.016);bar([0,.62,.40],[0,.34,.51],.013);bar(seat,[0,.94,-.21],.012)
  bar([-.09,.31,-.05],[.09,.31,-.05],.05)
  return out
}
let baked
export function furnitureShapes(){
  if(baked)return baked.shapes
  baked={shapes:{},boxes:{}}
  for(const [name,mesh] of Object.entries({parasol:parasol(),bag:bag(),grate:grate(),blossom:blossom(),farBlossom:farBlossom(),bikeWheels:bikeWheels(),bikeFrame:bikeFrame()})){
    baked.boxes[name]=bounds(mesh)
    baked.shapes[name]=boxed(mesh,baked.boxes[name])
  }
  return baked.shapes
}
// Place a baked shape by its own origin.
function shaped(name,x,y,z,color,mat,scale=1,q=ID){
  furnitureShapes()
  const {p,s}=baked.boxes[name],at=p.clone().multiplyScalar(scale).applyQuaternion(q)
  return part(x+at.x,y+at.y,z+at.z,s.x*scale,s.y*scale,s.z*scale,color,mat,q,name)
}
export const treeGrate=(x,y,z)=>[
  part(x,y+.012,z,1.42,.02,1.42,0x3a2f26,M.BARK),{...shaped('grate',x,y,z,0x3c4144,M.GRASS),param:FAR_IRON}]

// ---- models ----
const papers=[0xa93028,0x27528c,0xd69a24,0x2c6d47,0xd9d7cf,0x232a30]
export function newsBoxes(rng){
  const parts=[],detail=[],n=2+Math.floor(rng()*2.6),first=Math.floor(rng()*6)
  for(let i=0;i<n;i++){
    const z=(i-(n-1)/2)*.53,c=papers[(first+i*(1+n%2))%papers.length]
    parts.push(part(0,.83,z,.42,.62,.46,c,M.METAL,ID,'trim'),part(0,.27,z,.27,.5,.27,iron))
    detail.push(part(0,.035,z,.4,.05,.42,iron,M.METAL),part(.212,.9,z,.012,.33,.36,dark),
      part(.219,.86,z,.008,.21,.28,0xcfcbbd),part(.221,.93,z,.006,.045,.24,0x33383c),
      part(-.02,1.19,z,.2,.12,.22,c,M.METAL),part(.09,1.19,z,.015,.05,.07,steel,M.METAL))
  }
  return model('newsbox',.44,1.26,n*.53,.03*n,parts,detail)
}
export function mailbox(){
  const c=0x24425f,parts=[part(0,.70,0,.5,.72,.52,c,M.METAL),part(0,1.06,0,.5,.52,.5,c,M.METAL,X90,'drum')]
  const detail=[part(.252,1.06,0,.03,.045,.34,steel,M.METAL),part(.253,.76,0,.008,.17,.2,white),
    part(0,.94,0,.506,.014,.526,dark),part(.254,.5,0,.008,.3,.38,0x1f3a54,M.METAL)]
  for(const x of [-1,1])for(const z of [-1,1])parts.push(part(x*.2,.17,z*.21,.05,.36,.05,iron,M.METAL))
  return model('mailbox',.52,1.32,.54,.13,parts,detail)
}
export function meter(){
  const parts=[part(0,.56,0,.062,1.12,.062,0x6d767a,M.METAL,ID,'rod'),part(0,1.11,0,.07,.05,.32,0x8a9296,M.METAL)]
  const detail=[part(0,.02,0,.17,.04,.17,iron,M.METAL,ID,'drum')]
  for(const z of [-.13,.13]){
    parts.push(part(0,1.25,z,.105,.22,.15,0x8d9599,M.METAL,ID,'trim'),part(0,1.36,z,.105,.14,.15,0x3f484d,M.PLAIN,ID,'drum'))
    for(const s of [-1,1])detail.push(part(s*.054,1.38,z,.006,.06,.09,0x9fb6a6),part(s*.054,1.24,z,.006,.05,.04,steel,M.METAL))
  }
  return model('meter',.15,1.46,.4,.03,parts,detail)
}
export function payStation(){
  const c=0x3a464d,parts=[part(0,.71,0,.32,1.42,.29,c,M.METAL,ID,'trim'),part(0,1.62,0,.06,.38,.38,0x225c94,M.METAL)]
  const detail=[part(0,.03,0,.38,.06,.36,iron,M.METAL),part(0,1.84,0,.3,.025,.36,0x182430,M.METAL,rot(0,0,.24)),
    part(.163,1.17,0,.012,.15,.2,0x9dbab2),part(.163,.98,0,.012,.12,.15,steel,M.METAL),part(.163,.7,0,.012,.05,.16,dark)]
  // A plain white letter on both faces of the blue plate.
  for(const s of [-1,1])detail.push(part(s*.033,1.62,.055*s,.006,.25,.045,white),part(s*.032,1.68,-.01*s,.14,.008,.14,white,0,Z90,'drum'),
    part(s*.033,1.68,-.012*s,.07,.01,.07,0x225c94,0,Z90,'drum'))
  return model('meter',.34,1.86,.4,.11,parts,detail)
}
const post=(h,c=0x6c7579)=>[part(0,h*.5,0,.055,h,.055,c,M.METAL,ID,'rod')]
export function signPost(rng,variant){
  const h=variant===2?2.62:2.86,parts=post(h),detail=[part(0,.02,0,.16,.04,.16,iron,M.METAL,ID,'drum')]
  if(variant===0){
    // No entry: a red disc with a white bar, seen from both ways.
    parts.push(part(0,2.5,0,.72,.02,.72,white,M.METAL,X90,'drum'),part(0,2.5,0,.67,.028,.67,0xb1231c,M.METAL,X90,'drum'))
    parts.push(part(0,2.5,0,.48,.11,.036,white))
  }else if(variant===1){
    parts.push(part(0,2.55,0,.94,.32,.022,0x16191b,M.METAL),part(-.09,2.55,0,.58,.085,.03,white),
      part(.24,2.55,0,.16,.16,.029,white,0,rot(0,0,TAU/8)))
  }else if(variant===2){
    // Two parking plates parallel to the kerb.
    for(const [y,c] of [[2.34,0x2c7048],[1.84,0xa92d25]]){
      parts.push(part(0,y,0,.022,.46,.31,white,M.METAL),part(0,y+.155,0,.027,.12,.27,c))
      for(let i=0;i<3;i++)detail.push(part(0,y+.03-i*.075,0,.027,.022,.22-.04*i,0x4a5054))
    }
  }else{
    // Crossing ahead: a yellow diamond with a walking figure.
    parts.push(part(0,2.46,0,.56,.56,.02,0x1c1c1a,M.METAL,rot(0,0,TAU/8)),part(0,2.46,0,.52,.52,.027,0xe5ae1f,M.METAL,rot(0,0,TAU/8)))
    detail.push(part(0,2.62,0,.075,.036,.075,dark,0,X90,'drum'),part(0,2.5,0,.055,.17,.034,dark,0,rot(0,0,.12)),
      part(.045,2.36,0,.035,.18,.034,dark,0,rot(0,0,.36)),part(-.045,2.36,0,.035,.18,.034,dark,0,rot(0,0,-.36)))
  }
  return model('sign',.12,h,.12,.024,parts,detail)
}
export function bollard(){
  return model('bollard',.18,.98,.18,.07,[part(0,.45,0,.165,.9,.165,0x40494e,M.METAL,ID,'drum'),part(0,.9,0,.165,.15,.165,0x40494e,M.METAL,ID,'ball')],
    [part(0,.74,0,.172,.055,.172,0xd6d5cc,M.METAL,ID,'drum'),part(0,.02,0,.25,.04,.25,iron,M.METAL,ID,'drum')])
}
const shade=(color,k)=>[16,8,0].reduce((sum,bits)=>sum|Math.round((color>>bits&255)*k)<<bits,0)
const blooms=[0xc23b52,0xe0a92e,0xd9d3e0,0xc7602b]
// What grows together in a box, from one end to the other.
const mixtures=[['geranium','buxus'],['hydrangea','geranium'],['oat','lavender'],['lavender','geranium','buxus'],['geranium','oat','geranium','hydrangea']]
const PLANT_SIZE={buxus:[.56,.52],hydrangea:[.62,.58],oat:[.8,.8],lavender:[.6,.5],geranium:[.56,.44],trailing:[.3,.5]}
// A plant with its foot at x, y, z
export function shrub(name,x,y,z,color,turn=0,k=1,q=null){
  const [wide,high]=PLANT_SIZE[name]
  return part(x,y+high*k/2,z,wide*k,high*k,wide*k,color,M.GRASS,q??rot(0,turn),name,POTTED)
}
export function planter(rng,length=1.7){
  const stone=rng()<.5,c=stone?0xa8a093:0x474f4f,parts=[
    part(0,.29,0,.62,.58,length,c,stone?M.CONCRETE:M.METAL),part(0,.55,0,.69,.08,length+.08,stone?0xb8b0a2:0x565f5f,stone?M.CONCRETE:M.METAL)]
  const detail=[part(0,.592,0,.56,.02,length-.06,0x33271d),part(0,.614,0,.57,.04,length-.05,0x33271d,M.GRASS,ID,'potsoil',POTTED)],n=Math.round(length/.42),bloom=pick(rng,blooms),mixture=mixtures[Math.floor(length*37)%mixtures.length]
  for(let i=0;i<n;i++){
    const z=((i+.5)/n-.5)*length*.86,seed=.5+rng()*1.4
    const [off,high]=[rng(),rng()]
    pick(rng,blooms)
    parts.push(shrub(mixture[i%mixture.length],(off-.5)*.06,.595,z*1.13,mixture[i%mixture.length]==='lavender'?0x7a63b8:bloom,i*2.4+rng(),.98+.2*high+.06*(seed-1.2)))
    for(const s of [-1,1])if((i+(s>0))%2===0)parts.push(shrub('trailing',s*.29,.60,z+(off-.5)*.12,bloom,s>0?0:Math.PI,.9))
    // Three draws for two flower heads, so that everything placed after this
    // planter stays where it was.
    for(let k=0;k<4;k++){
      const draw=[rng(),rng(),rng()]
      for(const [u,v,w] of [draw,draw.map((d,j)=>d*(17+j*6)%1)]){
        const size=.075+.045*(u*7%1),x=(u-.5)*.44,along=(w-.5)*.34,top=vec(x,.8+v*.2,z+along)
        detail.push(link(vec(x*.35,.58,z+along*.35),top,.011,0x4f6b35),
          part(top.x,top.y,top.z,size,size*.62,size,w*5%1<.7?bloom:shade(bloom,.78),0,rot((v-.5)*.7,u*TAU,(w-.5)*.7),'blossom'))
      }
    }
  }
  return model('planter',.69,.62,length+.08,.42*length,parts,detail)
}
export function bags(rng){
  const parts=[],n=4+Math.floor(rng()*4)
  for(let i=0;i<n;i++){
    const upper=i>=Math.ceil(n*.7),z=upper?(i-n*.85)*.42:(i-(n*.7-1)/2)*.45,k=.50+rng()*.17
    parts.push(shaped('bag',(rng()-.5)*.24+(upper?.02:0),upper?.33:0,z,pick(rng,[0x15181b,0x1a1e21,0x202528,0x47616d]),M.METAL,k,rot((rng()-.5)*.3,rng()*TAU,(rng()-.5)*.3)))
  }
  const detail=[part(-.16,.36,n*.2+.1,.05,.72,.5,0x94744d,0,rot(.06,.25,.24)),part(-.2,.30,n*.2,.04,.6,.62,0x86683f,0,rot(-.05,.1,.27))]
  return model('bags',.72,.74,Math.max(1.2,n*.38),.006*n,parts,detail)
}
export function cafe(rng,color){
  const seat=pick(rng,[0x2e3a3d,0x7b4a2c,0x9c3b2c]),parts=[
    part(0,.735,0,.68,.03,.68,0xd8d2c4,M.METAL,ID,'drum'),part(0,1.15,0,.045,2.3,.045,0x9aa1a3,M.METAL,ID,'rod'),
    shaped('parasol',0,2.2,0,color,M.PLAIN,.94)]
  const detail=[part(0,.03,0,.46,.05,.46,iron,0,ID,'drum'),part(.13,.79,.1,.07,.09,.07,white,0,ID,'drum'),part(-.1,.79,-.13,.07,.09,.07,white,0,ID,'drum')]
  for(const s of [-1,1]){
    const z=s*.71
    parts.push(part(0,.45,z,.4,.045,.4,seat),part(0,.72,z+s*.19,.38,.34,.03,seat))
    for(const x of [-.17,.17])for(const u of [-.17,.17])detail.push(part(x,.22,z+u,.028,.45,.028,iron,0,ID,'rod'))
  }
  const hulls=[part(0,.38,0,.6,.76,.6),part(0,1.5,0,.09,1.5,.09),part(0,2.33,0,1.5,.12,1.5),part(0,.45,.78,.42,.9,.5),part(0,.45,-.78,.42,.9,.5)]
  return model('cafe',.72,2.6,1.98,.075,parts,detail,hulls)
}
export function vendor(rng,color){
  const parts=[part(0,.76,0,.86,.78,1.72,0xa9b0b2,M.METAL),part(0,1.17,0,.98,.05,1.84,0xc2c7c8,M.METAL),part(.02,1.36,-.42,.5,.34,.7,0x8f989b,M.METAL),
    part(0,1.7,.5,.045,1.1,.045,0x9aa1a3,M.METAL,ID,'rod'),shaped('parasol',0,2.24,.3,color,M.PLAIN,1.02),part(.434,.74,0,.014,.52,1.5,color,M.METAL)]
  const detail=[part(.445,.86,0,.012,.12,1.2,0xf1e3b8),part(0,.41,0,.8,.09,1.6,iron,M.METAL)]
  for(const x of [-.4,.4])for(const z of [-.55,.55])parts.push(part(x,.25,z,.5,.07,.5,dark,M.TIRE,Z90,'drum'))
  for(let i=0;i<4;i++)detail.push(part(.444,.64,(i-1.5)*.35,.012,.19,.26,[0xb8452c,0xd9a23a,0x5d7c3b,0x8a4a26][i]),
    part(.3,1.26,.12+i*.14,.075,.14,.075,[0xb52a20,0xe0b12c,0xe9e4d6,0x3f7a3a][i],0,ID,'drum'))
  const hulls=[part(0,.62,0,.9,1.14,1.8),part(0,1.7,.5,.09,1.1,.09),part(0,2.4,.3,1.6,.14,1.6)]
  return model('vendor',.98,2.74,1.84,.26,parts,detail,hulls)
}
export function barrier(lamp=false){
  const parts=[],detail=[]
  for(const z of [-.76,.76])for(const s of [-1,1])parts.push(link(vec(s*.25,0,z),vec(s*.025,1.04,z),.05,0xd8d6cc,M.PLAIN,'box'))
  for(const y of [.92,.55]){
    parts.push(part(0,y,0,.05,.21,1.84,white))
    for(let i=0;i<4;i++)parts.push(part(0,y,(i-1.5)*.46,.056,.213,.23,orange))
  }
  if(lamp)parts.push(part(0,1.13,.76,.13,.17,.13,0xffa62b,M.GLOW,ID,'drum'))
  detail.push(part(0,.22,0,.03,.04,1.5,iron,M.METAL))
  return model('barrier',.42,1.06,1.86,.03,parts,detail)
}
export function cone(){
  // The collar is a second, slightly larger cone with its own orange tip.
  const parts=[part(0,.36,0,.30,.68,.30,orange,0,ID,'cone'),part(0,.50,0,.193,.42,.193,white,0,ID,'cone'),part(0,.56,0,.146,.31,.146,orange,0,ID,'cone')]
  return model('cone',.36,.7,.36,.004,parts,[part(0,.018,0,.38,.036,.38,0xc55a18,0,ID,'trim')])
}
export function steamStack(){
  const parts=[part(0,.05,0,.74,.1,.74,iron,M.METAL,ID,'drum')]
  for(let i=0;i<5;i++)parts.push(part(0,.34+i*.48,0,.46,.48,.46,i%2?white:orange,M.PLAIN,ID,'drum'))
  return model('stack',.5,2.6,.5,.05,parts,[part(0,2.54,0,.40,.02,.40,0x0c0e0f,0,ID,'drum'),part(0,2.52,0,.5,.05,.5,iron,M.METAL,ID,'drum')])
}
export function cabinet(rng){
  const c=pick(rng,[0x6b756f,0x7d8380,0x55615a]),parts=[part(0,.75,0,.46,1.3,.8,c,M.METAL),part(0,.05,0,.56,.1,.9,0x9a968c,M.CONCRETE),part(0,1.42,0,.52,.05,.87,c,M.METAL)]
  const detail=[part(.232,.75,0,.006,1.2,.012,dark),part(.234,.8,.09,.02,.14,.03,steel,M.METAL)]
  for(const z of [-.2,.2])detail.push(part(.233,.32,z,.008,.2,.28,0x4a534e,M.LOUVER),part(.233,1.22,z,.008,.12,.28,0x4a534e,M.LOUVER))
  return model('cabinet',.52,1.45,.87,.17,parts,detail)
}
export function kiosk(rng){
  const [ground,sun,bar]=pick(rng,[[0x1d4c66,0xe9a13c,0xdfe6e2],[0x7c2f2a,0xf0d9a8,0xe8e2d2],[0x2f5b46,0xd7c04f,0xe9ede2]])
  const parts=[part(0,1.4,0,.84,2.72,.22,0x272d31,M.METAL,ID,'trim'),part(0,.05,0,.92,.1,.34,iron,M.METAL)],detail=[]
  for(const s of [-1,1]){
    parts.push(part(0,1.78,s*.113,.68,1.42,.01,ground,M.GLOW))
    detail.push(part(.05,1.98,s*.12,.38,.006,.38,sun,M.GLOW,X90,'drum'),part(-.05,1.42,s*.12,.44,.06,.006,bar,M.GLOW),
      part(-.1,1.3,s*.12,.34,.035,.006,bar,M.GLOW),part(0,.8,s*.113,.3,.2,.01,0x3b444a,M.METAL))
  }
  return model('kiosk',.84,2.78,.34,.34,parts,detail)
}
const paint=[0x8d2f28,0x2d5d86,0x3b7a5b,0x1f2427,0xc9c6bb,0xb8742a]
export function bikeRack(rng){
  const parts=[],detail=[]
  for(const z of [-.62,.62])parts.push(part(0,.40,z,.80,.82,1.05,0x596469,M.METAL,Y90,'ring'))
  for(const [i,z] of [-.52,.66].entries())if(rng()<.72){
    const q=rot(0,(i?Math.PI:0)+(rng()-.5)*.12,(i?-1:1)*-.07),x=i?.2:-.2
    parts.push(shaped('bikeWheels',x,.0,z,0x1c2022,M.PLAIN,1,q),shaped('bikeFrame',x,.0,z,pick(rng,paint),M.METAL,1,q))
  }
  return model('rack',.62,1.02,2.7,.045,parts,detail)
}

// A sidewalk shed comes in bays. Each is its own object, hung from the line of kerb
// posts, so that a blast can take one out and walkers keep the middle of the pavement.
export const SHED={bay:3.5,deck:4.15}
export function shedBay(rng,color,first,last){
  const {bay,deck}=SHED,c=0x5f6a70,parts=[],detail=[],posts=[],half=bay*.5,mid=deck*.5-.1
  for(const z of last?[-half+.06,half-.06]:[-half+.06])for(const x of [0,deck-.2])posts.push(part(x,1.42,z,.09,2.84,.09,c,M.METAL))
  const floor=part(mid,2.97,0,deck+.1,.07,bay,0x86704f,M.WOOD),screen=part(-.09,3.5,0,.045,1.02,bay,color)
  parts.push(...posts,floor,screen,part(mid,2.85,-half+.06,deck,.17,.08,c,M.METAL))
  for(const x of [0,deck-.2])parts.push(part(x,2.7,0,.08,.15,bay,c,M.METAL))
  if(first)parts.push(part(mid,3.5,-half+.03,deck,1.02,.045,color))
  if(last)parts.push(part(mid,3.5,half-.03,deck,1.02,.045,color),part(mid,2.85,half-.06,deck,.17,.08,c,M.METAL))
  detail.push(part(-.12,4.0,0,.07,.05,bay,white,M.PLAIN),part(-.12,3.04,0,.07,.05,bay,white,M.PLAIN),part(mid,2.83,0,deck,.12,.06,0x7a6546,M.WOOD),
    part(mid,2.8,.0,.16,.09,.34,0xffe2b0,M.GLOW),link(vec(deck-.2,.25,-half+.1),vec(deck-.2,2.6,half-.1),.04,c,M.METAL),
    link(vec(deck-.2,2.6,-half+.1),vec(deck-.2,.25,half-.1),.04,c,M.METAL))
  for(const a of posts)detail.push(part(a.p.x,.02,a.p.z,.22,.04,.22,0x7d6748,M.WOOD))
  return model('shed',.3,4.02,bay,.55,parts,detail,[...posts,part(mid,2.93,0,deck+.1,.24,bay),screen])
}
