import {TAU} from '../../src/game/common.js'
import {steps} from '../../src/game/automotive-mesh.js'
import {F,at,bolts,box,brick,circle,cropped,disc,inset,pane,plate,ring,rolled,shifted,stand,tube,wall,weld} from './apc-tools.mjs'
import {aerial,away,badge,bag,bundle,digits,grabHandle,hinge,lever,periscope,window} from './apc-gear.mjs'

// The turret nobody sits in: a housing with leaning walls on a ring, cheeks of
// extra armour, sights with thick glass, smoke throwers and a cage behind. The
// gun is a model of its own around the pin on which it tilts.
export const AXIS=[0,2.239,-.511],PIN=[0,2.5664,-1.3237]
const FOOT=2.31,TOP=2.80
const foot=[[.36,-1.30],[.80,-.98],[.88,-.30],[.84,.30],[.50,.42]],crown=[[.33,-1.12],[.66,-.86],[.73,-.30],[.70,.22],[.44,.31]]
const mirrored=list=>[...list,...[...list].reverse().map(([x,z])=>[-x,z])]
const low=mirrored(foot),high=mirrored(crown)
// The wall between corner i and the next one.
function side(i){
  const j=(i+1)%low.length,a=[low[i][0],FOOT,low[i][1]],b=[low[j][0],FOOT,low[j][1]],c=[high[j][0],TOP,high[j][1]],d=[high[i][0],TOP,high[i][1]]
  const u=b.map((v,k)=>v-a[k]),v=d.map((x,k)=>x-a[k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  const middle=a.map((_,k)=>(a[k]+b[k]+c[k]+d[k])/4),out=n[0]*middle[0]+n[2]*(middle[2]-AXIS[2])<0?n.map(x=>-x):n
  const f=wall(middle,out),flat=[a,b,c,d].map(p=>[0,1].map(k=>[f.u,f.v][k].reduce((s,x,q)=>s+x*(p[q]-middle[q]),0)))
  return [f,flat]
}
const ccw=o=>o.reduce((t,[x,y],i)=>{const q=o[(i+1)%o.length];return t+x*q[1]-q[0]*y},0)<0?[...o].reverse():o

export function turret(m){
  const base=wall([0,2.236,AXIS[2]],[0,1,0],[0,0,-1])
  m.add(F.DARK_STEEL,stand(base,[[.74,0],[.74,.05]],40))
  m.add(F.OWN,stand(base,[[.80,.03],[.80,.075],[.78,.085],[.70,.085]],40))
  for(let i=0;i<low.length;i++){
    const [f,o]=side(i),flat=ccw(o)
    m.add(F.OWN,plate(f,inset(flat,.004),.014,{base:-.03,bevel:.006}))
    if(i===4||i===9)continue
    // Cheeks and sides carry a second skin on bolts, the back does not.
    const thick=i===0||i===8?.075:i===3||i===5?.03:.05,tile=inset(flat,.028)
    m.add(F.OWN,plate(f,tile,thick,{base:.012,bevel:.013}))
    if(m.fine)m.add(F.OWN,...bolts(f,inset(flat,.078).map(p=>[...p,thick]),.0125,.011))
  }
  // Floor of the overhang, and the roof with its welds.
  m.add(F.OWN,plate(wall([0,FOOT+.004,0],[0,-1,0],[0,0,-1]),low.map(([x,z])=>[-x,-z]),.004,{bevel:0,rim:0}))
  const t=wall([0,TOP,0],[0,1,0],[0,0,-1])
  m.add(F.OWN,plate(t,ccw(high.map(([x,z])=>[x,-z])),.016,{base:-.02,bevel:.007}))
  if(m.fine){
    const rim=high.map(([x,z])=>[x*1.0,TOP+.004,z])
    rim.forEach((p,i)=>{const q=rim[(i+1)%rim.length];m.add(F.OWN,weld([p,q],[(p[0]+q[0])/2,.5,(p[2]+q[2])/2-AXIS[2]],.010))})
    m.add(F.OWN,...bolts(t,[[-.2,.75,.016],[.2,.75,.016],[-.5,.1,.016],[.5,.1,.016],[-.3,-.2,.016],[.3,-.2,.016]],.0105,.01))
  }
  onTop(m,shifted(t,0,0,.016))
  smoke(m)
  behind(m)
  // Sight of the gunner beside the gun, behind its own armour.
  const g=wall([-.47,2.585,-1.165],[0,0,-1])
  m.add(F.OWN,plate(g,cropped(-.13,.13,-.14,.16,.025),.10,{base:-.20,bevel:.012,rim:.02}))
  window(m,shifted(g,0,.03,.10),.15,.13,{frame:.035,thick:.026})
  m.add(F.OWN,plate(shifted(g,0,.165,.05),box(-.13,.13,-.004,.018),.11,{base:-.1,bevel:.004,rim:.01}))
  // Ammunition runs through a chute of loose links into the breech.
  const path=[[.62,2.40,-.98],[.60,2.50,-1.14],[.50,2.60,-1.26],[.36,2.63,-1.32],[.25,2.60,-1.33]]
  m.add(F.DARK_STEEL,tube(path,.045,{n:8,bend:.12,k:4}))
  if(m.fine){
    const fine=steps(0,1,15).map(k=>{
      const x=k*(path.length-1),i=Math.min(path.length-2,Math.floor(x)),r=x-i
      return [path[i].map((v,q)=>v+(path[i+1][q]-v)*r),path[i+1].map((v,q)=>v-path[i][q])]
    })
    for(const [p,d] of fine)m.add(F.STEEL,plate(wall(p,d,[0,1,0]),cropped(-.036,.036,-.062,.062,.012),.010,{base:-.010,bevel:.003,rim:0}))
  }
  for(const s of [-1,1])digits(m,shifted(side(s>0?1:7)[0],0,-.02,.051),'47',.15)
  badge(m,shifted(side(2)[0],.0,.04,.0512),.075)
  badge(m,shifted(side(6)[0],.0,.04,.0512),.075)
}
function onTop(m,t){
  // Hatch with a ring of prisms.
  const c=shifted(t,-.30,.22),r=.215
  m.add(F.OWN,disc(c,r*1.45,.05,26,.012))
  for(let i=0;i<7;i++){
    const a=(i-3)*.62,p=rolled(c,-a)
    const g=away(shifted(p,0,r*1.12,.05),[0,1,0],[0,0,1])
    periscope(m,shifted(g,0,0,-.02),.13,.06,.055)
  }
  m.add(F.RUBBER,disc(shifted(c,0,0,.05),r*.98,.012,24,.002))
  m.add(F.OWN,stand(shifted(c,0,0,.062),[[r*.94,0],[r*.94,.028],[r*.88,.038],[r*.5,.046],[0,.05]],24))
  hinge(m,rolled(shifted(c,0,-r*1.12,.06),Math.PI/2),.16,.017,.055)
  if(m.fine){grabHandle(m,shifted(c,0,.06,.107),.13,.04,.0085);lever(m,shifted(c,-.05,-.06,.107),.11,.5)}
  // The sight that looks around, on a neck of its own.
  const s=shifted(t,.34,.52),n=20
  m.add(F.OWN,stand(s,[[.15,0],[.15,.02],[.105,.03],[.105,.075],[.125,.085],[.125,.10]],n))
  const head=away(shifted(s,0,0,.20),[0,1,0],[0,0,1])
  m.add(F.OWN,plate(head,cropped(-.13,.13,-.10,.115,.03),.13,{base:-.14,bevel:.014,rim:.02}),pane({...head,u:head.u.map(x=>-x),n:head.n.map(x=>-x),o:at(head,0,0,-.14)},cropped(-.13,.13,-.10,.115,.03)))
  m.add(F.GAP,pane(shifted(head,0,.005,.131),box(-.095,.095,-.065,.075)))
  m.add(F.WINDOW,pane(shifted(head,-.03,.005,.133),circle(.052,18)))
  m.add(F.GLOSS_BLACK,pane(shifted(head,.06,.03,.133),circle(.022,12)),pane(shifted(head,.06,-.025,.133),circle(.026,12)))
  if(m.fine){
    m.add(F.DARK_STEEL,stand(shifted(head,-.03,.005,.131),[[.062,0],[.062,.012],[.054,.014],[.052,.004]],18),...[.03,-.025].map((y,i)=>stand(shifted(head,.06,y,.131),[[.028+i*.004,0],[.028+i*.004,.01],[.022+i*.004,.011]],12)))
    m.add(F.OWN,...bolts(head,[[-.108,.09,.13],[.108,.09,.13],[-.108,-.078,.13],[.108,-.078,.13]],.007,.006))
    m.add(F.RUBBER,tube([at(s,.10,-.10,.02),at(s,.13,-.15,.05),at(s,.10,-.24,.012)],.012,{n:6,bend:.05}))
  }
  // Mast with a wind gauge, eyes for the crane.
  m.add(F.DARK_STEEL,tube([at(t,.50,-.14,0),at(t,.50,-.14,.24)],.011,{n:6}),disc(shifted(t,.50,-.14,.24),.028,.05,10),disc(shifted(t,.50,-.14,.30),.022,.012,10))
  if(m.fine)for(const [x,y] of [[-.55,.70],[.55,.72],[-.54,-.12],[.60,.04]])m.add(F.DARK_STEEL,tube([[x-.035,y,0],[x-.035,y,.05],[x+.035,y,.05],[x+.035,y,0]].map(p=>at(t,...p)),.0095,{n:6,bend:.03}))
  aerial(m,at(t,-.60,-.12),1.25,[-.06,.10])
}
// Four throwers a side on a bracket, pointing up and out.
function smoke(m){
  for(const s of [-1,1]){
    const f=wall([s*.90,2.56,-.62],[s,0,0])
    m.add(F.OWN,plate(f,box(-.24,.24,-.09,.06),.03,{base:-.06,bevel:.006}))
    for(let i=0;i<4;i++){
      const a=-.35+i*.30,d=[s*.62*Math.cos(a*.6),.62,-.55*Math.cos(a)-.25*(1-i*.4)],p=[s*.95,2.53,-.62-.165+i*.11]
      const g=wall(p,d,[0,1,0])
      m.add(F.OWN,stand(g,[[.030,-.03],[.044,-.02],[.044,.15],[.040,.155],[.036,.155]],14))
      m.add(F.RUBBER,stand(g,[[.038,.148],[.034,.158],[0,.160]],12))
      if(m.fine)m.add(F.DARK_STEEL,stand(g,[[.047,.02],[.047,.045]],12),tube([at(g,0,0,-.03),at(g,0,-.03,-.06),at(g,0,-.12,-.05)],.006,{n:4,bend:.03}))
    }
    if(m.fine)m.add(F.OWN,...bolts(f,[[-.2,.035,.03],[.2,.035,.03],[-.2,-.065,.03],[.2,-.065,.03]],.0095,.009))
  }
}
// A cage of tubes with boxes of ammunition, a bag and a rolled sheet.
function behind(m){
  const z0=.38,z1=.78,r=.0115,q=(x,y,z)=>[x,y,z]
  for(const [y,w] of [[2.40,.62],[2.56,.66],[2.72,.68]])m.add(F.OWN,tube([q(-w,y,z0-.08),q(-w,y,z1),q(w,y,z1),q(w,y,z0-.08)],r,{n:6,bend:.07,k:3,caps:false}))
  for(let i=0;i<=6;i++){const x=-.54+i*.18;m.add(F.OWN,tube([q(x,2.40,z0-.02),q(x,2.40,z1),q(x,2.72,z1+.004)],r*.8,{n:5,bend:.03,caps:false}))}
  const f=wall([0,2.41,z0+.05],[0,0,1])
  for(const [x,h] of [[-.44,.20],[-.25,.20]]){
    m.add(F.OLIVE,plate(shifted(f,x,0),box(-.085,.085,0,h),.26,{bevel:.007,rim:0}))
    m.add(F.YELLOW,pane(shifted(f,x,.10,.2605),box(-.05,.05,-.012,.012)))
    if(m.fine){
      grabHandle(m,away(shifted(f,x,h,.13),[0,1,0],[0,0,1]),.10,.03,.006,F.DARK_STEEL)
      m.add(F.DARK_STEEL,brick(shifted(f,x,h-.03,.264),[0,0,0],[.03,.05,.008]))
    }
  }
  bag(m,shifted(f,.12,.0),.44,.32,.28,5)
  bag(m,shifted(f,.48,.0),.27,.27,.26,9,F.CLOTH)
  bundle(m,shifted(f,-.05,.255,.10),1.05,.07,F.CANVAS,3)
}

export function gun(m){
  const f=wall(PIN,[0,0,-1])
  // Shield: a block with slanted cheeks that turns with the barrel.
  const plan=[[-.30,-.34],[-.30,.14],[-.19,.40],[.19,.40],[.30,.14],[.30,-.34]]
  const top=wall([0,PIN[1]+.235,PIN[2]],[0,1,0],[0,0,-1])
  m.add(F.OWN,plate(top,plan,0,{base:-.46,bevel:.014,rim:.03}))
  m.add(F.OWN,plate(wall([0,PIN[1]-.225,PIN[2]],[0,-1,0],[0,0,-1]),plan.map(([x,y])=>[-x,y]),0,{base:-.01,bevel:0,rim:0}))
  const face=shifted(f,0,0,.40)
  m.add(F.OWN,plate(face,cropped(-.175,.175,-.19,.19,.05),.028,{bevel:.009,rim:.03}))
  if(m.fine){
    m.add(F.OWN,...bolts(face,[[-.135,.14,.028],[.135,.14,.028],[-.135,-.14,.028],[.135,-.14,.028],[-.15,0,.028],[.15,0,.028]],.0125,.011))
    for(const s of [-1,1])m.add(F.OWN,...bolts(wall([s*.30,PIN[1],PIN[2]],[s,0,0]),[[-.06,.17,0],[.24,.17,0],[-.06,-.16,0],[.24,-.16,0]],.0115,.01))
    m.add(F.OWN,...bolts(top,[[-.2,.05,0],[.2,.05,0],[-.2,-.25,0],[.2,-.25,0]],.0105,.009))
    grabHandle(m,shifted(top,0,-.1),.2,.05,.009)
  }
  const n=28
  // Cradle with its springs, then the barrel in a sleeve held by clamps.
  m.add(F.RUBBER,stand(face,[[.165,.028],[.17,.05],[.150,.065],[.162,.08],[.142,.095],[.152,.11],[.125,.125]],n))
  const s0=.52,z=v=>v
  m.add(F.OWN,stand(f,[[.128,z(s0)],[.128,.70],[.118,.715],[.118,.715],[.075,.735]],n))
  if(m.fine){
    m.add(F.GAP,...Array.from({length:16},(_,i)=>{const a=TAU*(i>>1)/8+(i%2?TAU/16:0),d=[Math.cos(a),Math.sin(a),0];return pane(wall([d[0]*.1285,PIN[1]+d[1]*.1285,PIN[2]-(i%2?.595:.655)],d,[0,0,-1]),[[-.016,-.024],[.016,-.024],[.02,0],[.016,.024],[-.016,.024],[-.02,0]],.0006)}))
    for(const s of [-1,1])m.add(F.STEEL,tube([[s*.095,PIN[1]+.10,PIN[2]-.42],[s*.095,PIN[1]+.10,PIN[2]-.80]],.020,{n:10}),tube([[s*.095,PIN[1]+.10,PIN[2]-.79],[s*.095,PIN[1]+.10,PIN[2]-.83]],.027,{n:8}))
  }
  const cuff=(a,w,r)=>stand(f,[[r-.012,a],[r,a+.004],[r,a+w-.004],[r-.012,a+w]],n)
  m.add(F.DARK_STEEL,stand(f,[[.078,.715],[.070,1.0],[.064,1.02],[.056,1.60],[.052,2.0]],n))
  if(m.fine){
    m.add(F.OWN,cuff(.99,.035,.080),cuff(1.30,.03,.072),cuff(1.60,.03,.068))
    // Grooves that cool the barrel.
    m.add(F.BLACK,...Array.from({length:8},(_,i)=>{const a=TAU*i/8,d=[Math.cos(a),Math.sin(a)];return tube([[d[0]*.0565,PIN[1]+d[1]*.0565,PIN[2]-1.06],[d[0]*.0525,PIN[1]+d[1]*.0525,PIN[2]-1.58]],.0075,{n:4})}))
  }
  // Muzzle brake with two rows of windows.
  m.add(F.DARK_STEEL,stand(f,[[.052,1.97],[.074,1.985],[.080,2.0],[.080,2.045],[.066,2.055],[.066,2.055],[.066,2.10],[.082,2.11],[.082,2.145],[.066,2.155],[.066,2.20],[.082,2.21],[.080,2.29],[.068,2.312],[.068,2.312],[.032,2.314]],n))
  m.add(F.GAP,stand(f,[[.032,2.313],[.030,2.24],[0,2.235]],14))
  if(m.fine)for(const h of [2.078,2.178])for(let i=0;i<6;i++){
    const a=TAU*i/6+.3,d=[Math.cos(a),Math.sin(a),0]
    m.add(F.GAP,pane(wall([d[0]*.0672,PIN[1]+d[1]*.0672,PIN[2]-h],d,[0,0,-1]),box(-.022,.022,-.017,.017)))
  }
  // Machine gun beside it: jacket with holes, flash hider.
  const c=shifted(f,-.227,.03)
  m.add(F.DARK_STEEL,stand(c,[[.030,.38],[.030,.92],[.022,.935],[.014,.94],[.014,1.07],[.022,1.085],[.024,1.14],[.015,1.142],[.012,1.10]],14),stand(c,[[.055,.38],[.055,.47],[.045,.48],[.03,.48]],14))
  if(m.fine)m.add(F.GAP,...Array.from({length:24},(_,i)=>{const a=TAU*(i%4)/4+(Math.floor(i/4)%2?.78:0),d=[Math.cos(a),Math.sin(a),0],o=at(c,0,0,.54+Math.floor(i/4)*.065);return pane(wall([o[0]+d[0]*.0303,o[1]+d[1]*.0303,o[2]],d,[0,0,-1]),circle(.0095,6))}))
}
