import {sheet,steps} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {TAU,arc,ball,bar,bend,border,box,circle,curve,disc,done,dome,oval,pane,place,plate,rect,ring,row,spin,tubeMesh,turn} from './kit-core.mjs'
import {bolt,screw} from './kit-fasteners.mjs'

// Fittings of rooms, roofs and pavements.

// Radiator under a window: back at z=0, foot at y=0. w, h; kind 'panel' (convector) or 'column' (cast iron).
export function radiator({kind='panel',w=.9,h=.55,d=.1,n=8,finish=F.WHITE,...o}={}){
  const parts=[],y=.1
  if(kind==='column'){
    const step=.06,m=Math.round(w/step),rib=[]
    for(const z of [.03,.075,.12])rib.push([finish,tubeMesh([[0,y,z],[0,y+h-.05,z]],.016,{n:n-2,caps:false})])
    for(const q of [y+.03,y+h-.08])rib.push([finish,box(step*.98,.045,.13,[0,q,.075],.02)])
    parts.push(...row(rib,m,step,{centre:true}),...[-1,1].map(s=>[finish,box(.045,y,.12,[s*(m/2-.5)*step,y/2,.075],.012)]))
    d=.15
  }else{
    parts.push([finish,box(w,h,.02,[0,y+h/2,d],.008)],[finish,box(w,h,.014,[0,y+h/2,.035],.005)],[finish,box(w,.012,d,[0,y+h,d/2+.01],.003)],...[-1,1].map(s=>[finish,box(.01,h,d-.01,[s*w/2,y+h/2,d/2+.008],.003)]))
    const ribs=Math.round(w/.045)
    for(let i=0;i<ribs;i++)parts.push([finish,plate(oval(.026,h*.88,.5,10),{z1:.006,bevel:.005}).moved(-w/2+w*(i+.5)/ribs,y+h/2,d+.01)])
    for(let i=0;i<Math.round(w/.03);i++)parts.push([F.GAP,box(.012,.001,d*.6,[-w/2+.03*(i+.5),y+h+.0062,d*.55],0)])
  }
  // Valve with its turning head, pipes into the floor.
  parts.push(...place([[F.WHITE,turn([[.02,.02],[.024,.03],[.024,.075],[.019,.082],[0,.082]],14)],[F.CHROME,turn([[.012,-.02],[.012,.02],[.02,.02]],10)]],{at:[-w/2-.03,y+.05,d*.6],out:[0,1,0]}))
  for(const s of [-1,1])parts.push([F.COPPER,tubeMesh(bend([[s*w/2,y+.05,d*.6],[s*(w/2+.03),y+.05,d*.6],[s*(w/2+.03),0,d*.6]],.012,3),.0075,{n})])
  return done(parts,o)
}
// Wall plates of 8 cm. kind 'switch' (rocker), 'double' (two rockers), 'socket' (two blades and earth), 'data'.
export function wallPlate({kind='socket',w=.08,h=w*1.45,finish=F.WHITE,...o}={}){
  const parts=[[finish,plate(rect(w,h,w*.08,2),{z1:.006,bevel:.002})]]
  if(kind==='socket')for(const s of [-1,1])parts.push([finish,plate(oval(w*.44,w*.4,.5,14),{z0:.006,z1:.0075,bevel:.0008}).moved(0,s*h*.21,0)],...[-1,1].map(x=>[F.GAP,plate(rect(.002,.0085,0,0,x*.0065,s*h*.21+.004),{z0:.0075,z1:.0079})]),[F.GAP,plate(circle(.0027,8,0,s*h*.21-.008),{z0:.0075,z1:.0079})])
  else for(const x of kind==='double'?[-w*.21,w*.21]:[0])parts.push([F.GAP,plate(rect(w*.36,h*.5,0,0,x),{z0:.006,z1:.0063})],[finish,plate(rect(w*.34,h*.485,.001,1,x),{z0:.006,z1:.0095,bevel:.0015}).turned(0,-.06)])
  if(kind==='data')parts.push([F.GAP,plate(rect(.012,.009,0,0,0,.008),{z0:.0095,z1:.0105})])
  for(const s of [-1,1])parts.push(...screw({r:.0028,drive:'slot',finish,at:[0,kind==='socket'&&s>0?0:s*h*.42,.006]}))
  return done(parts,o)
}
// On the ceiling (origin above, hanging down -Y). kind 'smoke' (detector), 'sprinkler', 'speaker'.
export function ceilingUnit({kind='smoke',n=20,finish=F.WHITE,...o}={}){
  const parts={
    smoke:()=>[[finish,turn([[.055,0],[.054,.018],[.047,.024],[.044,.03]],n)],[F.GAP,turn([[.043,.026],[.043,.036]],n)],[finish,turn([[.046,.034],[.045,.042],[.03,.05],[0,.051]],n)],...ring([[finish,box(.003,.004,.012,[.044,0,.031],.0008)]],12),[F.RED_LENS,disc(.002,.049,.0525,6).moved(.022,0,0)]],
    sprinkler:()=>[[F.CHROME,turn([[.032,0],[.03,.004],[.014,.007]],n)],[F.BRASS,turn([[.009,.004],[.009,.02],[.006,.022]],8)],[F.RED,tubeMesh([[0,0,.02],[0,0,.04]],.0025,{n:6})],...[-1,1].map(s=>[F.BRASS,tubeMesh(bend([[s*.006,0,.02],[s*.013,0,.03],[s*.004,0,.046]],.008,3),.002,{n:5})]),[F.BRASS,disc(.004,.042,.05,8)],...ring([[F.BRASS,plate([[.003,-.002],[.015,-.0035],[.015,.0035],[.003,.002]],{z0:.05,z1:.0512,back:true})]],8)],
    speaker:()=>[[finish,turn([[.09,0],[.088,.006],[.078,.008]],n+6)],[F.GREY,dome(.078,.006,n,2,.003)],...[.02,.04,.06].flatMap(q=>ring([[F.GAP,disc(.0024,.0085-q*.03,.0091-q*.03,6,0).moved(q,0,0)]],Math.round(q*300)))],
  }[kind]()
  return done(place(parts,{out:[0,-1,0]}),o)
}
// Fluorescent or LED strip under a ceiling, along X, hanging down from y=0. l length, tubes = 1 or 2, guard = wire cage.
export function stripLight({l=1.2,tubes=2,guard=false,lit=true,n=8,finish=F.WHITE,...o}={}){
  const w=.055+tubes*.045,parts=[[finish,box(l,.05,w*.55,[0,-.025,0],.006)]]
  for(const s of [-1,1])parts.push(...place([[finish,plate([[0,0],[l,0],[l,.006],[0,.006]],{z0:0,z1:w*.36,back:true})]],{at:[-l/2,-.028,s*w*.27],pitch:s>0?.42:Math.PI-.42}))
  for(let i=0;i<tubes;i++){
    const z=(i-(tubes-1)/2)*.055
    parts.push([lit?F.LAMP:F.WHITE,bar([-l/2+.03,-.075,z],[l/2-.03,-.075,z],.013,n)],...[-1,1].flatMap(s=>[[F.ALUMINIUM,bar([s*(l/2-.05),-.075,z],[s*(l/2-.022),-.075,z],.0135,n)],[finish,box(.014,.05,.03,[s*(l/2-.015),-.066,z],.003)]]))
  }
  if(guard)for(const x of steps(-l*.44,l*.44,Math.round(l/.12)))parts.push([F.GALVANISED,tubeMesh(bend([[x,-.03,-w*.62],[x,-.11,-w*.55],[x,-.11,w*.55],[x,-.03,w*.62]],.03,3),.002,{n:4,caps:false})])
  if(guard)for(const z of [-w*.4,0,w*.4])parts.push([F.GALVANISED,bar([-l/2,-.111,z],[l/2,-.111,z],.002,4)])
  return done(parts,o)
}
// Fire hose reel on a wall (z=0), centred. r radius of the discs.
export function hoseReel({r=.27,n=28,finish=F.RED,...o}={}){
  const parts=[[F.DARK_STEEL,box(.1,.22,.05,[0,0,.025],.006)],[F.STEEL,bar([0,0,.03],[0,0,.24],.018,10)]]
  for(const z of [.07,.21])parts.push([finish,border(circle(r,n),circle(r*.42,n),{z0:z-.003,z1:z+.003,bevel:.0015,back:true})],[finish,tubeMesh(arc(r,0,TAU,n).slice(0,-1).map(([x,y])=>[x,y,z]),.006,{n:5,closed:true})],...ring([[finish,box(r*.44,.03,.008,[r*.22,0,z],.002)]],4))
  for(let i=0;i<5;i++)parts.push([F.RUBBER,tubeMesh(arc(r*.82-(i%2)*.012,0,TAU,n-6).slice(0,-1).map(([x,y])=>[x,y,.09+i*.025]),.0135,{n:6,closed:true})])
  parts.push([F.RUBBER,tubeMesh(curve([[-r*.82,0,.19],[-r*.86,-r*.6,.2],[-r*.7,-r*1.25,.19],[-r*.35,-r*1.45,.16]],6),.0135,{n:7})],...place([[F.BRASS,turn([[.018,0],[.018,.03],[.01,.05],[.0095,.12],[.014,.125],[.014,.14],[.006,.14]],12)]],{at:[-r*.35,-r*1.45,.16],out:[1,-.35,-.1]}),[F.BRASS,disc(.026,.238,.256,12)])
  return done(parts,o)
}
// Wall clock without lettering. r radius, hour and minute.
export function clock({r=.15,hour=10,minute=9,n=28,finish=F.DARK_STEEL,...o}={}){
  const hand=(a,l,w,z)=>[F.BLACK,plate([[-w,-l*.18],[w,-l*.18],[w*.5,l],[-w*.5,l]],{z0:z,z1:z+r*.012,bevel:r*.003}).turned(2,-a)]
  return done([[finish,turn([[r,0],[r,r*.2],[r*.96,r*.26],[r*.9,r*.25],[r*.88,r*.12]],n)],[F.WHITE,disc(r*.89,0,r*.1,n,0)],...Array.from({length:12},(_,i)=>[F.BLACK,plate(rect(r*(i%3?.02:.04),r*(i%3?.09:.15),0,0,0,r*.76),{z0:r*.1,z1:r*.106}).turned(2,-TAU*i/12)]),
    hand(TAU*(hour+minute/60)/12,r*.46,r*.03,r*.115),hand(TAU*minute/60,r*.7,r*.022,r*.135),[F.RED,disc(r*.035,r*.1,r*.165,10)]],o)
}
// Soil or vent pipe through a roof (y=0). kind 'pipe' (mesh cap), 'hood' (H-shaped cowl), 'chimney' (clay pot). r, h.
export function ventPipe({kind='pipe',r=kind==='chimney'?.11:.055,h=kind==='chimney'?.45:.7,n=16,finish=kind==='chimney'?F.TERRACOTTA:F.GALVANISED,...o}={}){
  if(kind==='chimney')return done([[F.CONCRETE,spin([[r*1.9,0],[r*1.7,.05],[r*1.15,.09]],n)],[finish,spin([[r*1.1,.05],[r*1.1,.09],[r*.98,.11],[r*.86,h*.8],[r*1.02,h*.84],[r*1.02,h*.9],[r*.92,h*.92],[r*.94,h],[r*.74,h],[r*.72,h*.8]],n)],[F.GAP,spin([[r*.76,h*.82],[0,h*.82]],n)]],o)
  const parts=[[F.DARK_STEEL,spin([[r*2.6,0],[r*2.5,.008],[r*1.3,.05],[r*1.05,.12]],n)],[finish,spin([[r,0],[r,h]],n)],[finish,spin([[r*1.02,.115],[r*1.12,.12],[r*1.12,.14],[r*1.02,.145]],n)]]
  if(kind==='pipe')parts.push([F.GAP,spin([[r*.96,h-.01],[0,h-.01]],n)],...ring([[finish,tubeMesh([[r,h-.02,0],[r*.98,h+r*.5,0],[r*.6,h+r*1.05,0],[0,h+r*1.25,0]],.002,{n:4,caps:false})]],8,{axis:[0,1,0]}),[finish,tubeMesh(arc(r*.98,0,TAU,n).slice(0,-1).map(([x,z])=>[x,h+r*.5,z]),.002,{n:4,closed:true})])
  else parts.push([finish,tubeMesh([[-r*2.6,h+r*.4,0],[r*2.6,h+r*.4,0]],r*.98,{n,caps:false})],...[-1,1].flatMap(s=>[[finish,tubeMesh([[s*r*2.6,h-r*2.2,0],[s*r*2.6,h+r*3,0]],r*1.05,{n,caps:false})],[F.GAP,spin([[r*1.0,0],[0,.001]],n).moved(s*r*2.6,h+r*2.6,0)],[F.GAP,spin([[0,0],[r,-.001]],n).moved(s*r*2.6,h-r*1.9,0)]]))
  return done(parts,o)
}
// Roof aerial for television on a mast (foot at y=0). l boom length, rods = number of elements, h mast.
export function yagi({l=1.1,rods=9,h=1.6,n=6,finish=F.ALUMINIUM,...o}={}){
  const y=h-.1,parts=[[F.GALVANISED,bar([0,0,0],[0,h,0],.019,10)],[finish,box(.02,.02,l,[0,y,l*.2],.003)],[F.BLACK,box(.06,.04,.08,[0,y-.03,-l*.12],.008)]]
  for(let i=0;i<rods;i++){const w=.5-.2*i/rods,z=-l*.18+l*.84*i/(rods-1);parts.push([finish,bar([-w/2,y+.014,z],[w/2,y+.014,z],.0045,n)],[F.BLACK,box(.022,.014,.018,[0,y+.012,z],.003)])}
  parts.push([finish,tubeMesh(bend([[-.17,y+.03,-l*.13],[-.17,y+.06,-l*.13],[.17,y+.06,-l*.13],[.17,y+.03,-l*.13]],.02,3),.006,{n})])
  for(const s of [-1,1])for(let k=0;k<4;k++)parts.push([finish,bar([-.24,y+s*(.05+k*.05),-l*.3-k*.02],[.24,y+s*(.05+k*.05),-l*.3-k*.02],.0035,4)])
  parts.push([F.DARK_STEEL,box(.06,.05,.07,[0,y,0],.006)],[F.RUBBER,tubeMesh(curve([[0,y-.05,-l*.12],[.025,y-.2,-.02],[.021,y-.6,.005],[.022,.05,.004]],5),.0035,{n:5})])
  return done(parts,o)
}
// Skylight on a flat roof (y=0). w, d; kind 'dome' (curved cover) or 'pitched' (glazed, ridge along X).
export function skylight({kind='dome',w=1,d=1,h=.35,finish=F.ALUMINIUM,...o}={}){
  const curb=.18,parts=[[F.ROOFING,plate(rect(w+.24,d+.24,.03),{z1:.02,bevel:.008}).turned(0,-Math.PI/2)],[F.ROOFING,box(w+.05,curb,d+.05,[0,curb/2,0],.02)],[finish,border(rect(w+.09,d+.09,.01),rect(w-.06,d-.06,.01),{z0:0,z1:.03,bevel:.006}).turned(0,-Math.PI/2).moved(0,curb,0)]]
  if(kind==='dome')parts.push([F.WINDOW,sheet(steps(-1,1,10),steps(-1,1,10),(u,v)=>[u*w*.48,curb+.03+h*.55*(Math.max(0,1-u**4)*Math.max(0,1-v**4))**.6,v*d*.48],{up:true,h:.01,k:.01})])
  else{
    const slope=Math.hypot(h,d/2),tilt=Math.atan2(h,d/2),bays=Math.max(2,Math.round(w/.5))
    for(const s of [-1,1]){
      const side=[[F.WINDOW,pane(rect(w,slope),{z:.012,inset:.08})]]
      for(let i=0;i<=bays;i++)side.push([finish,box(.04,slope,.03,[-w/2+w*i/bays,0,.02],.006)])
      parts.push(...place(side,{at:[0,curb+.03+h/2,s*d/4],yaw:s>0?0:Math.PI,pitch:-(Math.PI/2-tilt)}))
      parts.push(...place([[F.WINDOW,pane([[-d/2,0],[d/2,0],[0,h]],{z:.01,inset:.1})],[finish,border([[-d/2-.02,-.01],[d/2+.02,-.01],[0,h+.02]],[[-d/2+.07,.03],[d/2-.07,.03],[0,h-.05]],{z0:.008,z1:.026,bevel:.004})]],{at:[s*w/2,curb+.03,0],out:[s,0,0]}))
    }
    parts.push([finish,box(w+.05,.04,.09,[0,curb+.035+h,0],.012)])
  }
  for(const x of steps(-w*.42,w*.42,3))for(const s of [-1,1])parts.push(...screw({r:.006,at:[x,curb+.03,s*(d/2+.015)],out:[0,1,0]}))
  return done(parts,o)
}
// Roller shutter before a shop or gate, foot at the origin, back at z=0. w, h of the opening; open 0 to 1.
export function rollerShutter({w=2.4,h=2.5,open=0,slat=.077,box:casing=true,finish=F.GALVANISED,...o}={}){
  const parts=[],low=h*open,m=Math.max(1,Math.round((h-low)/slat)),step=(h-low)/m
  const profile=[[-.004,0],[.018,.12],[.026,.5],[.018,.86],[.002,.93],[.002,1]].map(([z,k])=>[z,k*step])
  for(let i=0;i<m;i++)parts.push([finish,sheet([-w/2,w/2],profile.map((_,k)=>k),(x,k)=>{const a=Math.max(0,Math.min(profile.length-1,k)),j=Math.min(profile.length-2,Math.floor(a)),t=a-j;return [x,low+i*step+profile[j][1]+(profile[j+1][1]-profile[j][1])*t,.03+profile[j][0]+(profile[j+1][0]-profile[j][0])*t]},{h:.1,k:.2})])
  parts.push([F.ALUMINIUM,box(w,.09,.03,[0,low+.03,.045],.006)],[F.RUBBER,box(w,.02,.024,[0,low-.012,.045],.004)],...[-1,1].map(s=>[F.DARK_STEEL,plate(rect(.13,.03,.012),{z0:.06,z1:.066,bevel:.002}).moved(s*w*.3,low+.03,0)]))
  for(const s of [-1,1])parts.push([finish,box(.07,h,.09,[s*(w/2+.025),h/2,.045],.006)],...row(bolt({r:.008,at:[s*(w/2+.035),h/2,.09]}),5,[0,h/5.5,0],{centre:true}))
  if(casing)parts.push([finish,box(w+.16,.3,.3,[0,h+.14,.15],.02)],...[-1,1].map(s=>[finish,box(.02,.31,.31,[s*(w/2+.08),h+.14,.15],.006)]))
  return done(parts,o)
}
// Arm for a hanging sign on a wall (z=0), pointing to +Z, scrolled below. l length; the sign hangs from two rings at y=-.09.
export const signBracket=({l=.8,n=7,finish=F.BLACK,...o}={})=>done([[finish,plate(rect(.05,.34,.012),{z1:.01,bevel:.003}).moved(0,-.08,0)],...[-.21,.05].flatMap(y=>bolt({r:.009,finish,at:[0,y,.01]})),[finish,tubeMesh([[0,0,.005],[0,0,l]],.012,{n})],[finish,ball(.022,10).moved(0,0,l+.015)],
  [finish,tubeMesh(curve([[0,-.22,.01],[0,-.2,l*.2],[0,-.1,l*.42],[0,-.012,l*.62]],5),.008,{n})],[finish,tubeMesh(steps(0,1,16).map(t=>{const a=t*TAU*1.25,q=.079*(1-t*.78);return [0,-.09+q*Math.cos(a)*1,l*.17+q*Math.sin(a)]}),.006,{n:5})],
  ...[.3,.86].map(k=>[finish,tubeMesh(arc(.026,0,TAU,12).slice(0,-1).map(([x,y])=>[0,-.034+y,l*k+x]),.0035,{n:5,closed:true})])],o)
// Litter bin on a pavement (y=0). kind 'slats' (timber around a tin), 'hood' (post box shape with opening), 'wheelie' (two wheels, lid).
export function bin({kind='slats',h={slats:.85,hood:1.05,wheelie:1.05}[kind],r=.24,n=20,finish={slats:F.WOOD,hood:F.GREEN,wheelie:F.GREEN}[kind],...o}={}){
  if(kind==='wheelie'){
    const w=.56,d=.62,f=(u,v)=>{const k=.78+.22*v,p=t=>Math.sign(t)*Math.abs(t)**.22;return [w*.5*k*p(Math.cos(u)),.05+(h-.15)*v,d*.5*k*p(Math.sin(u))]}
    const parts=[[finish,sheet(steps(0,TAU,28),steps(0,1,4),f,{flip:true,h:.01})],[finish,box(w*1.06,.035,d*1.04,[0,h-.105,.01],.012)],[finish,box(w*1.04,.05,d*1.06,[0,h-.06,.02],.022)],[finish,box(w*.7,.05,.03,[0,h-.07,d*.55],.01)],[F.GAP,plate(rect(w*.7,d*.7),{z1:.001}).turned(0,Math.PI/2).moved(0,.052,0)]]
    for(const s of [-1,1])parts.push(...place([[F.RUBBER,turn([[.06,-.022],[.095,-.022],[.1,-.014],[.1,.014],[.095,.022],[.06,.022]],20)],[F.GREY,turn([[.062,.016],[.05,.02],[.03,.012],[.02,.026],[0,.026]],14)]],{at:[s*w*.45,.1,-d*.42],out:[s,0,0]}))
    parts.push([finish,tubeMesh(bend([[-w*.4,h-.09,-d*.5],[-w*.4,h-.06,-d*.62],[w*.4,h-.06,-d*.62],[w*.4,h-.09,-d*.5]],.03,3),.015,{n:8})])
    return done(parts,o)
  }
  if(kind==='hood')return done([[finish,spin([[r*1.05,0],[r*1.05,.05],[r,.06],[r,h*.72]],n)],[finish,spin([[r*1.04,h*.72],[r*1.04,h*.745],[r*.98,h*.75]],n)],...[0,1].flatMap(k=>place([[finish,spin([[r*.98,h*.74],[r*.98,h*.86]],6,{from:-.55,to:.55})]],{yaw:Math.PI/2+k*Math.PI})),[F.GAP,spin([[r*.6,h*.74],[r*.6,h*.88]],14)],
    [finish,spin([[r*.98,h*.86],[r*1.05,h*.865],[r*1.05,h*.885],[r*.9,h*.95],[r*.5,h*.99],[0,h]],n)],[F.STEEL,disc(.012,0,.008,10).moved(r*.5,h*.4,r*.87)]],o)
  const parts=[[F.DARK_STEEL,spin([[r*.9,.04],[r*.9,h*.94]],n)],[F.GAP,spin([[r*.88,h*.7],[0,h*.7]],n)],[F.DARK_STEEL,spin([[r*.88,h*.7],[r*.88,h*.94]],n,{inward:true})]],m=18
  parts.push(...ring([[finish,box(TAU*r/m*.8,h*.86,.022,[0,h*.48,r],.005)]],m,{axis:[0,1,0]}))
  for(const y of [h*.12,h*.86])parts.push([F.DARK_STEEL,spin([[r*1.05,y-.014],[r*1.07,y-.012],[r*1.07,y+.012],[r*1.05,y+.014]],n+4)])
  parts.push([F.DARK_STEEL,spin([[r*.86,h*.93],[r*1.06,h*.93],[r*1.08,h*.95],[r*1.04,h*.975],[r*.84,h*.975],[r*.82,h*.93]],n+4)],...ring([[F.DARK_STEEL,box(.03,.05,.03,[0,.025,r*.8],.004)]],4,{axis:[0,1,0]}))
  return done(parts,o)
}
// Street bench facing +Z, foot at y=0, centred. l length; timber slats on cast ends.
export function bench({l=1.7,slats=5,arms=true,finish=F.WOOD,metal=F.DARK_STEEL,...o}={}){
  const parts=[],ends=l>2?[-l*.42,0,l*.42]:[-l*.4,l*.4]
  for(let i=0;i<slats;i++){
    parts.push([finish,box(l,.028,.07,[0,.44+Math.sin(i/(slats-1)*Math.PI)*-.012,.2-i*.085],.008)])
    if(i<4)parts.push(...place([[finish,box(l,.07,.026,[0,0,0],.008)]],{at:[0,.53+i*.09,-.215-i*.026],pitch:-.28}))
  }
  for(const x of ends){
    parts.push([metal,tubeMesh(curve([[x,0,.25],[x,.12,.2],[x,.3,.22],[x,.415,.2]],4),.017,{n:6})],[metal,tubeMesh(curve([[x,0,-.3],[x,.14,-.22],[x,.36,-.16],[x,.5,-.23],[x,.9,-.345]],4),.017,{n:6})],[metal,box(.03,.03,.42,[x,.41,.02],.006)])
    if(arms)parts.push([metal,tubeMesh(curve([[x,.42,.2],[x,.56,.23],[x,.64,.17],[x,.65,0],[x,.64,-.25]],4),.014,{n:6})],[finish,box(.05,.022,.36,[x,.665,-.02],.008)])
    for(const z of [.25,-.3])parts.push([metal,box(.05,.012,.08,[x,.006,z],.003)],...bolt({r:.007,washer:false,at:[x,.012,z+.024],out:[0,1,0]}))
    for(let i=0;i<slats;i++)parts.push(...screw({r:.005,drive:'none',at:[x,.454+Math.sin(i/(slats-1)*Math.PI)*-.012,.2-i*.085],out:[0,1,0]}))
  }
  return done(parts,o)
}
// Cast cover in a pavement (y=0). kind 'manhole' (round, r=.32), 'gully' (square grating), 'valve' (small, r=.09).
export function cover({kind='manhole',r={manhole:.32,gully:.22,valve:.09}[kind],n=30,finish=F.DARK_STEEL,...o}={}){
  const parts=[],up=list=>place(list,{out:[0,1,0]}),h=.012
  if(kind==='gully'){
    parts.push([finish,border(rect(r*2.3,r*2.3,.02),rect(r*1.86,r*1.86,.01),{z1:h,bevel:.004})],[F.GAP,plate(rect(r*1.9,r*1.9),{z0:-.021,z1:-.02})])
    for(let i=0;i<9;i++)parts.push([finish,box(.018,r*1.86,.03,[(i-4)*r*.21,0,h-.016],.004)])
    parts.push([finish,box(r*1.86,.02,.028,[0,0,h-.018],.004)])
    return done(up(parts),o)
  }
  parts.push([finish,border(circle(r*1.12,n),circle(r*1.015,n),{z1:h,bevel:.003})],[F.GAP,plate(circle(r*1.02,n),{z1:.003})],[finish,plate(circle(r,n),{z0:.003,z1:h*.8,bevel:.003})])
  // Raised studs in rings, two lifting slots.
  for(const [q,m] of kind==='valve'?[[.55,8]]:[[.2,6],[.42,12],[.64,18],[.86,24]])parts.push(...ring([[finish,plate(rect(r*.11,r*.085),{z0:h*.8,z1:h*1.12,bevel:.0015}).moved(r*q,0,0)]],m))
  for(const s of [-1,1])parts.push([F.GAP,plate(oval(r*.05,r*.13,.8,8),{z0:h*.8,z1:h*.86}).moved(s*r*.75,0,0)])
  return done(up(parts),o)
}
