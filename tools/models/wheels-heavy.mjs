import {FINISH as F} from '../../src/game/finishes.js'
import {lathe,mix} from '../../src/game/automotive-mesh.js'
import {TAU,along,circle,dished,bevels,walls,nutTop,stud,lug,asFace,asHub,laid} from './wheels-shared.mjs'
import {road,truckPair} from './wheels-tyres.mjs'

// Wheels of trucks and of the army at true size: 22.5 inch steel discs with ten
// studs on a circle of 335 mm. Every size here is in metres from the axle and
// from the middle of the tyre, the street side up.
const STUDS=10,CIRCLE=.1675
// The height of a profile of [radius, height] rows, from the outside in.
const heightOf=rows=>r=>{
  for(let i=1;i<rows.length;i++){
    const [a,y]=rows[i-1],[b,z]=rows[i]
    if(r>=b)return mix(z,y,Math.min(1,(r-b)/(a-b)))
  }
  return rows.at(-1)[1]
}
const flange=(r,y,finish=F.OWN)=>[[finish,lathe([[r+.0015,y-.009],[r-.002,y-.0008],[r-.016,y],[r-.023,y-.008],[r-.038,y-.032]],36)]]
function nuts(count,circle,y,size,{finish=F.STEEL,tall=1.7}={}){
  const out=[]
  for(let i=0;i<count;i++){
    const a=TAU*(i+.5)/count
    out.push([finish,stud(circle,a,[[size*1.22,y],[size*1.02,y+size*.3],[size,y+size*tall*.8],[size*.6,y+size*tall],[0,y+size*tall]],6)],
      [F.DARK_STEEL,stud(circle,a,[[size*.56,y+size*tall*.9],[size*.56,y+size*(tall+.75)],[0,y+size*(tall+.85)]],4)])
  }
  return out
}
// The pressed disc with its hand holes. Its edge reaches behind the rim.
function disc(profile,{holes=10,at:hole=.234,size=.024,deep=.02,finish=F.OWN,n=24,turn=0}){
  const height=heightOf(profile),out=[],cuts=along(holes,i=>circle(hole,TAU*(i+turn)/holes,size,9))
  out.push([finish,dished(profile[0][0],profile.at(-1)[0],height,cuts,{n,rows:profile.map(([r])=>r)})])
  for(const o of cuts)out.push([finish,bevels(o,height,.003)],[F.DARK_STEEL,walls(o,height,deep,{bevel:.003,draft:.001})])
  return out
}
const valve=(r,y,a)=>[[F.BRASS,stud(r,a,[[.0055,y-.05],[.0055,y],[.0045,y],[.0045,y+.012],[0,y+.013]],6)]]

// The front wheel: its disc bulges out to the edge of the rim.
const front=()=>[...flange(.3178,.119),
  ...disc([[.2835,.091],[.2795,.0862],[.268,.052],[.254,.05],[.214,.086],[.19,.0965],[.139,.0965]],{}),
  ...nuts(STUDS,CIRCLE,.0965,.0165),
  // Hub with an oil cap that has a window, held by six screws.
  [F.DARK_STEEL,lathe([[.1395,.09],[.134,.098],[.118,.103],[.112,.112],[.0905,.115]],20)],
  [F.ALUMINIUM,lathe([[.0905,.115],[.089,.1235],[.0655,.1235],[.0655,.1235],[.0635,.151],[.057,.157],[.03,.1585]],20)],
  [F.GLOSS_BLACK,lathe([[.03,.1585],[.026,.1565],[0,.1565]],14)],
  ...along(6,i=>[F.STEEL,stud(.0775,TAU*i/6,nutTop(.1235,.0075,.006),5)]),...valve(.262,.1,TAU*.05)]

// The outer wheel of a pair: a deep barrel, the disc at its end, and the axle
// that comes through. The inner wheel turns with it.
const pair=()=>[...flange(.3178,.119),
  [F.OWN,lathe([[.2798,.087],[.2745,.05],[.2665,-.1]],36)],
  ...disc([[.2698,-.1005],[.256,-.117],[.2,-.133],[.139,-.135]],{turn:.5}),
  ...nuts(STUDS,CIRCLE,-.134,.0165,{tall:1.9}),
  [F.DARK_STEEL,lathe([[.139,-.135],[.132,-.105],[.118,-.095],[.112,-.01],[.118,-.004],[.118,-.004],[.118,.012]],20)],
  [F.GREY,lathe([[.118,.012],[.114,.0165],[.062,.0195],[.057,.035],[.048,.04],[0,.042]],20)],
  ...along(10,i=>[F.STEEL,stud(.0935,TAU*(i+.5)/10,nutTop(.0165,.0082,.009),5)]),...valve(.262,.03,TAU*.3),
  ...truckPair(-.302)]

// The army runs on wide single tyres. A bolted ring locks the tyre to the rim,
// planet gears sit in the hub, and a pipe brings air to the valve.
function rough(){
  const out=[...flange(.3488,.142)]
  for(let i=0;i<16;i++)out.push([F.DARK_STEEL,stud(.3385,TAU*(i+.5)/16,[[.0078,.141],[.0066,.1495],[0,.15]],5)])
  out.push([F.OWN,lathe([[.3108,.11],[.3035,.055]],36)])
  out.push(...disc([[.3068,.0545],[.292,.035],[.265,.031],[.222,.05],[.139,.052]],{holes:8,at:.262,size:.0225}))
  out.push(...nuts(STUDS,CIRCLE,.052,.0165))
  out.push([F.OWN,lathe([[.143,.052],[.142,.074],[.128,.08],[.128,.08],[.123,.129],[.114,.14],[.0905,.144],[.0905,.144],[.088,.138],[.052,.138]],22)])
  for(let i=0;i<10;i++)out.push([F.STEEL,stud(.1035,TAU*(i+.5)/10,nutTop(.141,.0082,.0095),5)])
  out.push([F.OWN,lathe([[.052,.138],[.05,.155],[.016,.156],[.016,.156],[.0145,.168],[0,.169]],16)])
  // Air: a union on the hub, a pipe out to the rim, the valve with its guard.
  const a=TAU*.0625
  out.push([F.DARK_STEEL,lug(.19,a,.0985,[.24,.009,.009],.003)],[F.DARK_STEEL,lug(.078,a,.158,[.06,.009,.009],.003)],[F.DARK_STEEL,lug(.108,a,.13,[.009,.062,.009],.003)],
    [F.BRASS,stud(.302,a,[[.011,.075],[.011,.112],[.007,.116],[0,.117]],6)],[F.OWN,lug(.316,a,.118,[.012,.045,.05],.004)])
  return out
}

// Drum, backplate and axle end behind the disc. They stand still, and are the
// same above and below the axle, because both sides share them.
const drum=()=>[[F.GAP,lathe([[.27,-.146],[0,-.146]],18)],
  [F.RUSTY,lathe([[.2075,-.32],[.2075,-.165],[.2,-.157]],22)],[F.DARK_STEEL,lathe([[.2135,-.262],[.2135,-.25],[.2075,-.249]],22)],
  [F.DARK_STEEL,lathe([[0,-.33],[.07,-.33],[.2075,-.32]],18)],[F.DARK_STEEL,lathe([[.06,-.42],[.066,-.33]],14)]]

export const truckTyre=()=>laid(road({R:.51,W:.27,n:36,depth:.014,slope:.12,gap:.1,
  ribs:[[0,.0265],[.0385,.0665,.055,.5]],
  skin:[[.5095,.0785],[.5075,.108],[.5005,.121],[.486,.1285]],
  floor:[[.496,.0775],[.4945,.1],[.4895,.115],[.4853,.1284]],
  side:[[.486,.1285],[.4695,.1312],[.4665,.134],[.4605,.134],[.4575,.1322],[.42,.1348],[.356,.1262],[.351,.1285],[.342,.1275],[.333,.1215],[.29,.108]],
  back:[[.486,.1285],[.42,.1348],[.29,.108]],
  size:[.41,.017],words:[[.6,[5,15,0,31,9,13,0,7,11,0,22,30]],[.6+TAU/2,[5,15,0,31,9,13,0,7,11,0,22,30]],[2.2,[13,21,7,0,3,28]],[-.95,[27,14,9,0,22,5]]]}),asHub)
export const heavies={steel:()=>laid(front(),asFace),twin:()=>laid(pair(),asFace),army:()=>laid(rough(),asFace)}
export const truckBrakes=()=>laid(drum(),asHub)
