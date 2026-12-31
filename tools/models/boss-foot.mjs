import {Body,F,Mesh,TAU,X,Y,Z,between,face,hollow,lathe,oblong,on,onto,sides,slab} from './boss-kit.mjs'
import {bolt,boltRing,bolts,box,curve,drum,hazard,label,plate,ram,ring,rod,rolled,spring,tube,web} from './boss-things.mjs'

// The foot, round its ankle: a pad of five metres on rubber lugs, three claws, and the
// cup that carries the leg on four sprung legs of its own. People look at it from
// across the pavement, so it has the most to show for its size.
const SOLE=-1.25,TOES=[.42,-.42,Math.PI],R=2.5
const nearToe=(a,by)=>TOES.some(t=>Math.abs(Math.atan2(Math.sin(a-t),Math.cos(a-t)))<by)
const turn=(m,a)=>m.turned(1,a)
const out=(a,r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r]

function pad(b){
  const n=b.fine?32:14
  // The rim, a chamfer, the cone and the flange of the cup.
  b.add(F.OWN,lathe([[R-.05,-1.06],[R-.05,-.8],[R-.05,-.8],[R-.22,-.64],[R-.22,-.64],[1.52,-.5],[1.52,-.5],[1.52,-.4],[1.52,-.4],[1.12,-.36]],n))
  b.add(F.DARK_STEEL,lathe([[1.12,-.38],[1.12,-.16],[1.12,-.16],[1.02,-.1],[1.02,-.1],[.78,-.1],[.78,-.1],[.74,-.4]],b.fine?16:8))
  b.add(F.RUBBER,lathe([[0,SOLE+.1],[R-.1,SOLE+.1],[R-.1,SOLE+.1],[R-.1,-1.05]],n).map(v=>{if(v[1]<SOLE+.11&&v[4]>0)v[4]=-1}))
  // Lugs all round and a star of cleats below: it is seen from there as well.
  const lugs=new Mesh(),many=b.fine?24:10
  for(let i=0;i<many;i++){
    const a=TAU*(i+.5)/many
    if(nearToe(a,.24))continue
    lugs.add(turn(box([0,SOLE+.12,R-.13],[b.fine?.42:.95,.24,.34]),a))
  }
  if(b.fine)for(let i=0;i<10;i++)lugs.add(turn(box([0,SOLE+.06,1.35],[.3,.12,1.3]),TAU*i/10))
  b.add(F.TYRE,lugs)
  // Bars of warning paint round the rim, between the claws.
  for(const [from,to] of [[.42+.26,Math.PI-.27],[-Math.PI+.27,-.42-.26]]){
    const wide=(to-from)*(R-.05)
    hazard(b,face([0,-.93,0],X,Y),wide,.24,b.fine?.28:.7,.006,m=>turn(rolled(b.fine?fold(m,.7):fold(m,1.4),R-.05),(from+to)*.5))
  }
  if(!b.fine)return
  const ribs=new Mesh(),gusset=onto(web([[1.12,-.38],[2.24,-.62],[2.24,-.56],[1.62,-.2],[1.12,-.12]],.035),face([0,0,0],Z,Y))
  for(let i=0;i<14;i++){
    const a=TAU*(i+.5)/14
    if(!nearToe(a,.18)&&Math.abs(Math.sin(a))<.97)ribs.add(turn(gusset,a))
  }
  b.add(F.OWN,ribs)
  boltRing(b,face([0,-.4,0],X,[0,0,-1]),1.36,20,.04)
  boltRing(b,face([0,-.13,0],X,[0,0,-1]),1.06,12,.026,{finish:F.STEEL})
  // Rough patches to climb on, and drains that have stained the rim.
  for(const a of [1.05,-1.05,2.1,-2.1]){
    const m=lathe([[1.62,-.462],[2.18,-.59]],4,{from:-.12,to:.12})
    b.add(F.BLACK,turn(m,a))
    for(let k=0;k<3;k++)b.add(F.STEEL,turn(box([0,-.505-k*.044,1.76+k*.18],[.36,.014,.04]),a))
  }
  for(const a of [.95,-.95,2.45,-2.45])b.add(F.STEEL,turn(ring([0,-.72,R-.02],.09,.024,7,3),a),turn(box([0,-.66,R-.05],[.1,.06,.08]),a))
  on(b,face(out(1.32,R-.045,-.93),[Math.cos(1.32),0,-Math.sin(1.32)],Y),k=>label(k,face([0,.0,.01],X,Y),.34,.2))
}
// Long quads have to follow the round of the rim.
function fold(mesh,step){
  const m=new Mesh(mesh.v.slice())
  for(let again=0;again<5;again++){
    const v=m.v,next=[]
    let cut=false
    for(let i=0;i<v.length;i+=3){
      const t=[v[i],v[i+1],v[i+2]],l=t.map((p,k)=>Math.abs(p[0]-t[(k+1)%3][0])),k=l.indexOf(Math.max(...l))
      if(l[k]<step){next.push(...t);continue}
      const [p,q,r]=[t[k],t[(k+1)%3],t[(k+2)%3]],mid=p.slice(0,10).map((x,j)=>(x+q[j])*.5)
      next.push(p,mid,r,mid,q,r)
      cut=true
    }
    m.v=next
    if(!cut)break
  }
  return m
}

function claw(b){
  const c=new Body(b.fine),body=[[1.98,.62,-.56],[2.4,.72,-.47],[2.95,.68,-.66],[3.28,.58,-.9]]
  c.add(F.OWN,hollow(body.map(([z,w,y])=>[[-w+.1,y,z],[w-.1,y,z],[w,y-.12,z],[w,SOLE+.14,z],[-w,SOLE+.14,z],[-w,y-.12,z]])))
  // The point of it is bare steel, ground bright by the streets.
  c.add(F.STEEL,hollow([[3.2,.6,-.84],[3.42,.54,-1],[3.62,.4,-1.19]].map(([z,w,y])=>[[-w,y,z],[w,y,z],[w+.02,SOLE+.02,z+.01],[-w-.02,SOLE+.02,z+.01]])))
  c.add(F.TYRE,...(c.fine?[2.2,2.52,2.84,3.14]:[2.66]).map(z=>box([0,SOLE+.075,z],[1.3-(z-2.2)*.12,.15,c.fine?.2:1.1])))
  const top=face([0,-.565,2.68],X,[0,.19,-.55])
  if(c.fine)plate(c,top,oblong(1.06,.62,.12),{thick:.07,bevel:.025,pitch:.42,inset:.08,r:.029,gap:.03})
  else c.add(F.OWN,onto(box([0,0,.03],[1.06,.62,.08]),top))
  if(c.fine){
    for(const s of sides){
      c.add(F.DARK_STEEL,box([s*.7,-.66,1.93],[.14,.5,.46]),rod([s*.76,-.72,1.95],[s*.9,-.72,1.95],.17,8))
      plate(c,face([s*.7,-.86,2.62],[-s*.06,0,-s],Y),oblong(.86,.4,.08),{thick:.04,bevel:.015,pitch:0,gap:.025})
      c.add(F.STEEL,onto(bolt(0,0,0,.05),face([s*.6,-1.03,3.4],[0,0,-s],Y)),rod([s*.9,-.72,1.95],[s*.96,-.72,1.95],.09,7))
    }
    ram(c,[0,-.36,1.36],[0,-.4,2.34],.12,{share:.6,hoses:false})
  }else c.add(F.DARK_STEEL,box([0,-.42,1.9],[.6,.22,.8]))
  for(const a of TOES)b.put(c,m=>turn(m,a))
}

function cup(b){
  // Two cheeks with the pin of the ankle, held upright by four sprung struts.
  const cheek=[[-.82,-.5],[.82,-.5],[.72,.05],[.4,.52],[-.4,.52],[-.72,.05]]
  b.both(k=>{
    k.add(F.OWN,onto(slab(cheek,.16,{bevel:.04,from:-.14,closed:true}),face([.99,0,0],[0,0,-1],Y)))
    k.add(F.DARK_STEEL,drum([.78,.05,0],[1.29,.05,0],.36,k.fine?16:8,.04))
    if(!k.fine)return
    k.add(F.STEEL,rod([1.28,.05,0],[1.36,.05,0],.2,12))
    boltRing(k,face([1.29,.05,0],[0,0,-1],Y),.28,7,.03,{finish:F.STEEL})
    on(k,face([.99,0,0],[0,0,-1],Y),c=>bolts(c,cheek,.16,{pitch:.5,inset:.09,r:.029}))
    k.add(F.BRASS,rod([1.35,.05,0],[1.41,.05,0],.022,6))
    label(k,face([1.151,-.33,.42],[0,0,-1],Y),.24,.16,F.RED)
  })
  // The boot round the ball.
  const folds=b.fine?3:1,rows=[]
  for(let i=0;i<=folds*2;i++)rows.push([(i&1?.9:.98)-.2*i/(folds*2),-.1+.4*i/(folds*2)])
  b.add(F.RUBBER,lathe(rows,b.fine?14:7))
  for(const a of [.86,-.86,Math.PI-.86,Math.PI+.86]){
    const low=out(a,1.86,-.5),high=[Math.sign(Math.sin(a))*1.02,.36,Math.sign(Math.cos(a))*.6],t=k=>between(low,high,k)
    b.add(F.DARK_STEEL,rod(t(0),t(.55),b.fine?.12:.17,b.fine?7:4,b.fine))
    if(!b.fine)continue
    b.add(F.CHROME,rod(t(.5),t(.95),.066,7,false))
    b.add(F.YELLOW,spring(t(.14),t(.86),.185,.038,4,3,7))
    b.add(F.DARK_STEEL,rod(t(.09),t(.14),.24,8),rod(t(.86),t(.91),.24,8),box(low,[.34,.2,.34]),box(high,[.24,.24,.26]))
  }
  if(!b.fine)return
  // Lines from the leg to the claws.
  for(const [a,b1] of [[.2,.42],[-.2,-.42],[Math.PI-.2,Math.PI]])for(const d of [-.05,.05]){
    b.add(F.RUBBER,tube(curve([out(a+d,1.0,-.12),out(a+d,1.2,-.02),out((a+b1)/2+d,1.42,-.18),out(b1+d*2,1.56,-.3),out(b1+d*2,1.72,-.33)],2),.036,4))
  }
}
export function foot(fine){
  const b=new Body(fine)
  pad(b)
  claw(b)
  cup(b)
  return b
}
