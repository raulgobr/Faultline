import {Mesh,steps} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {TAU,bar,bend,border,bowl,box,disc,done,dome,pane,place,plate,rect,ring,row,spin,tubeMesh,turn,well} from './kit-core.mjs'
import {bolt,screw} from './kit-fasteners.mjs'

// Lamps look into a real bowl with a bulb or modules behind a clear cover.
// They are dark unless lit:true, because lamps that switch in the game stay
// separate glowing parts. All face +Z with the mounting plane at z=0.
const glow=lit=>lit?F.LAMP:F.CLEAR

// Round headlamp: bezel, bowl, bulb with shield, domed cover. r = outer radius, depth of the bowl.
export function headlamp({r=.09,depth=r*.62,lit=false,cover=true,bezel=F.CHROME,n=24,...o}={}){
  const q=r*.86,z=r*.2,parts=[
    [bezel,turn([[r,0],[r*1.02,r*.1],[r*.99,r*.22],[r*.93,r*.27],[q,r*.22],[q,r*.12]],n)],
    [F.REFLECTOR,bowl(q,depth,n,5,r*.13)],
    [glow(lit),dome(r*.1,r*.16,8,3,r*.13-depth*.72)],
    [F.CHROME,turn([[r*.13,0],[r*.12,r*.05],[r*.04,r*.09],[0,r*.09]],10).moved(0,0,r*.13-depth*.4)],
    [F.STEEL,bar([0,-r*.8,r*.04],[0,-r*.05,r*.13-depth*.36],r*.02,4,false)],
    [F.PLASTIC,turn([[q,r*.12],[q*.96,r*.16],[q*.93,r*.12]],n)]]
  if(cover)parts.push([F.CLEAR,dome(q,r*.16,n,4,z)])
  return done(parts,o)
}
// Rectangular LED headlamp. w, h, d = depth of the tub; modules = projectors in a row; strip = running light.
export function ledHeadlamp({w=.34,h=.12,d=.07,modules=3,strip=true,lit=false,corner=h*.28,cover=true,n=14,...o}={}){
  const outer=rect(w,h,corner,4),t=.007,inner=rect(w-t*2,h-t*2,corner*.8,4),z=.02
  const parts=[[F.PLASTIC,border(outer,inner,{z1:z,bevel:.002})],[F.GLOSS_BLACK,well(inner,{z,depth:d})]]
  const cell=(w-t*4)/modules,r=Math.min(cell*.42,h*.34),y=strip?h*.09:0
  const eye=[[F.CHROME,turn([[r*1.12,0],[r*1.12,r*.3],[r*1.03,r*.36],[r*.92,r*.28],[r*.9,r*.1]],n)],
    [F.REFLECTOR,bowl(r*.92,r*.5,n,3,r*.2)],[glow(lit),dome(r*.8,r*.34,n,3,r*.02)],
    [F.ALUMINIUM,turn([[r*1.2,-r*.3],[r*1.18,r*.02],[r*1.08,r*.02]],n)]]
  for(let i=0;i<modules;i++)parts.push(...place(eye,{at:[(i-(modules-1)/2)*cell,y,z-d*.55]}))
  // Fins between the modules, and the light guide below them.
  for(let i=1;i<modules;i++)parts.push([F.GLOSS_BLACK,box(.004,h*.72,d*.6,[(i-modules/2)*cell,y*.4,z-d*.62],.001)])
  if(strip){
    const s=-h/2+t+h*.13
    parts.push([glow(lit),box(w-corner*2,h*.05,.008,[0,s,z-d*.28],.002)],[F.CHROME,box(w-corner*1.8,h*.03,d*.4,[0,s-h*.05,z-d*.45],.001)])
  }
  if(cover)parts.push([F.CLEAR,pane(inner,{z:z-.001,inset:.014})])
  return done(parts,o)
}
// Tail lamp of ribbed lens blocks in a black tub. segments = [[finish, share], ...] from left to right.
export function tailLamp({w=.3,h=.13,d=.035,segments=[[F.RED_LENS,.5],[F.AMBER_LENS,.27],[F.CLEAR,.23]],ribs=Math.round(h/.012),corner=h*.18,screws=true,...o}={}){
  const t=.006,outer=rect(w,h,corner,3),inner=rect(w-t*2,h-t*2,corner*.7,3)
  const parts=[[F.RUBBER,border(rect(w+.008,h+.008,corner,3),inner,{z1:.006,bevel:.002})],[F.PLASTIC,border(outer,inner,{z1:d,bevel:.0025})],
    [F.GLOSS_BLACK,plate(inner,{z0:.001,z1:.004})]]
  let x=-w/2+t
  for(const [finish,share] of segments){
    const cell=share*(w-t*2),mid=x+cell/2,sw=cell-.004,sh=h-t*2-.004,step=sh/ribs
    // A reflector behind clear glass, ribs that catch the light on coloured glass.
    if(finish===F.CLEAR)parts.push([F.REFLECTOR,plate(rect(sw,sh,.003,1,mid),{z0:.004,z1:d*.45,bevel:.004})],[F.CLEAR,plate(rect(sw,sh,.003,1,mid),{z0:d*.6,z1:d*.96,bevel:.002})])
    else for(let i=0;i<ribs;i++)parts.push([finish,box(sw,step*.96,d*.55,[mid,-sh/2+step*(i+.5),d*.68],step*.32)])
    x+=cell
  }
  if(screws)for(const s of [-1,1])parts.push(...screw({r:.0035,at:[s*(w/2-t*2.2),-s*(h/2-t*2.2),d*.96]}))
  return done(parts,o)
}
// Small side marker: rubber base, ribbed lens, two screws.
export function markerLamp({w=.1,h=.038,d=.022,finish=F.AMBER_LENS,lit=false,...o}={}){
  const parts=[[F.RUBBER,plate(rect(w,h,h*.3),{z1:.006,bevel:.002})],[lit?F.LAMP:finish,plate(rect(w*.72,h*.8,h*.2),{z0:.005,z1:d,bevel:.005})]]
  for(const k of steps(-.28,.28,6))parts.push([finish,box(w*.02,h*.66,.003,[k*w,0,d],.001)])
  for(const s of [-1,1])parts.push(...screw({r:.004,at:[s*w*.43,0,.006]}))
  return done(parts,o)
}
// Square LED work lamp with cooling ribs in a bolted bracket. w, h = front; cells = [columns, rows].
export function workLamp({w=.11,h=.11,d=.045,cells=[3,3],lit=false,bracket=true,finish=F.BLACK,...o}={}){
  const z=bracket?.05:0,parts=[[finish,plate(rect(w,h,.012),{z0:z,z1:z+d*.6,bevel:.003,back:true})]]
  parts.push([finish,border(rect(w,h,.012),rect(w-.014,h-.014,.008),{z0:z+d*.6,z1:z+d,bevel:.002})])
  for(const x of steps(-w*.4,w*.4,7))parts.push([finish,box(.003,h*.82,.016,[x,0,z-.007],.001)])
  const [nx,ny]=cells,cw=(w-.018)/nx,ch=(h-.018)/ny,r=Math.min(cw,ch)*.45
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
    const at=[(i-(nx-1)/2)*cw,(j-(ny-1)/2)*ch,0]
    parts.push([F.REFLECTOR,bowl(r,r*.7,10,2,z+d*.62+r*.7).moved(...at)],[glow(lit),dome(r*.35,r*.25,6,2,z+d*.62).moved(...at)])
  }
  parts.push([F.CLEAR,plate(rect(w-.014,h-.014,.008),{z0:z+d*.85,z1:z+d*.93})])
  for(const s of [-1,1])for(const t of [-1,1])parts.push(...screw({r:.0032,drive:'hex',at:[s*(w/2-.009),t*(h/2-.009),z+d]}))
  if(bracket){
    const arm=[[-w/2-.006,0,z+d*.35],[-w/2-.006,0,.006],[w/2+.006,0,.006],[w/2+.006,0,z+d*.35]]
    parts.push([F.DARK_STEEL,tubeMesh(bend(arm,.015,3),.013,{n:4,flat:.28,normal:[1,0,0]})],...bolt({r:.011,at:[0,0,.01]}))
    for(const s of [-1,1])parts.push(...bolt({r:.009,at:[s*(w/2+.008),0,z+d*.3],out:[s,0,0]}))
  }
  return done(parts,o)
}
// Rotating beacon standing on y=0: base, fluted lens, cap. r, h; finish AMBER_LENS, BLUE or RED_LENS.
export function beacon({r=.06,h=.12,finish=F.AMBER_LENS,flutes=18,n=20,...o}={}){
  const wave=Array.from({length:flutes*2},(_,i)=>{const a=TAU*i/flutes/2,q=r*(i%2?.93:.87);return [q*Math.cos(a),q*Math.sin(a)]})
  const parts=[[F.PLASTIC,spin([[r*1.12,0],[r*1.12,h*.07],[r,h*.15],[r,h*.24],[r*.9,h*.26]],n)],
    [finish,plate(wave,{z0:h*.24,z1:h*.86,bevel:r*.08,crease:1.4}).turned(0,-Math.PI/2)],
    [finish,spin([[r*.84,h*.855],[r*.7,h*.95],[r*.4,h*.99],[0,h]],n)],
    [F.CHROME,spin([[r*.96,h*.24],[r*.99,h*.265],[r*.96,h*.29],[r*.9,h*.29]],n)]]
  for(const a of [0,2.09,4.19])parts.push(...screw({r:.004,at:[Math.sin(a)*r*1.0,h*.1,Math.cos(a)*r*1.0],out:[Math.sin(a),.6,Math.cos(a)]}))
  return done(parts,o)
}
// Lamp on a wall. kind 'bulkhead' (oval with cage), 'lantern' (glazed, on an arm), 'barn' (shade on a bent pipe), 'updown' (tube).
export function wallLamp({kind='bulkhead',size=1,lit=true,finish=F.BLACK,n=16,...o}={}){
  return done(place(lampKinds[kind](lit?F.LAMP:F.CREAM,finish,n),{scale:size}),o)
}
const lampKinds={
  bulkhead(light,finish,n){
    const egg=(w,h)=>Array.from({length:n},(_,i)=>[w*Math.cos(TAU*i/n),h*Math.sin(TAU*i/n)])
    const parts=[[finish,plate(egg(.075,.12),{z1:.03,bevel:.006})],[light,plate(egg(.058,.1),{z0:.03,z1:.062,bevel:.026})],
      [finish,border(egg(.066,.11),egg(.058,.1),{z0:.03,z1:.036,bevel:.002})]]
    for(const x of [-.026,.026])parts.push([finish,tubeMesh(bend([[x,-.1,.03],[x,-.082,.072],[x,.082,.072],[x,.1,.03]],.03,3),.0032,{n:5})])
    parts.push([finish,tubeMesh(bend([[-.066,0,.03],[-.05,0,.075],[.05,0,.075],[.066,0,.03]],.025,3),.0032,{n:5})])
    for(const s of [-1,1])parts.push(...screw({r:.005,at:[0,s*.105,.036]}))
    return parts
  },
  lantern(light,finish){
    const parts=[[finish,plate(rect(.09,.2,.02),{z1:.012,bevel:.003})],[finish,tubeMesh(bend([[0,.03,0],[0,.12,.05],[0,.12,.14],[0,.085,.14]],.04,4),.007,{n:8})]]
    const z=.14,square=(a,y0,b,y1)=>{
      const m=new Mesh(),k=[[-1,-1],[1,-1],[1,1],[-1,1]]
      k.forEach(([x,q],i)=>{
        const [u,v]=k[(i+1)%4],nx=(x+u)/2,nz=(q+v)/2,ny=(a-b)/(y1-y0),l=Math.hypot(1,ny),c=(s,t,y)=>[s*(y===y0?a:b),y,z+t*(y===y0?a:b),nx/l,ny/l,nz/l,0,0,0,0]
        m.quad(c(x,q,y0),c(u,v,y0),c(u,v,y1),c(x,q,y1))
      })
      return m
    }
    parts.push([F.CLEAR,square(.042,-.13,.062,.03)],[finish,square(.082,.03,.022,.085)],[finish,square(.082,.022,.082,.031)],[finish,box(.1,.012,.1,[0,-.135,z],.003)])
    parts.push([finish,spin([[.018,.08],[.014,.1],[.006,.11],[0,.115]],8).moved(0,0,z)],[light,spin([[.012,-.1],[.016,-.06],[.01,-.03],[0,-.02]],8).moved(0,0,z)],[F.WHITE,spin([[.011,-.128],[.011,-.1],[0,-.1]],8).moved(0,0,z)])
    for(const x of [-1,1])for(const q of [-1,1])parts.push([finish,bar([x*.044,-.13,z+q*.044],[x*.064,.03,z+q*.064],.0042,4)])
    for(const s of [-1,1])parts.push(...screw({r:.005,at:[0,s*.08,.012]}))
    return parts
  },
  barn(light,finish,n){
    const path=bend([[0,0,0],[0,0,.07],[0,.2,.12],[0,.2,.34],[0,.1,.34]],.09,5),m=n+8
    return [[finish,disc(.055,0,.014,n)],[finish,tubeMesh(path,.011,{n:8})],
      [finish,spin([[.17,-.05],[.172,-.045],[.15,.005],[.09,.04],[.045,.06],[.04,.105],[0,.112]],m).moved(0,0,.34)],
      [F.WHITE,spin([[.168,-.05],[.147,0],[.088,.036],[0,.05]],m,{inward:true}).moved(0,0,.34)],
      [light,spin([[0,-.046],[.026,-.036],[.034,-.01],[.02,.03]],10).moved(0,0,.34)],
      ...ring(screw({r:.005,at:[.04,0,.014]}),3)]
  },
  updown(light,finish,n){
    const tube=spin([[.045,-.11],[.047,-.107],[.047,.107],[.045,.11],[.038,.11],[.038,.09]],n).moved(0,0,.085)
    return [[finish,tube],[finish,plate(rect(.06,.13,.008),{z1:.012,bevel:.003})],[finish,box(.024,.05,.04,[0,0,.03],.003)],
      ...[-1,1].flatMap(s=>place([[light,disc(.037,.085,.09,n)],[F.CLEAR,disc(.04,.098,.101,n)]],{at:[0,0,.085],out:[0,s,0]}))]
  },
}
