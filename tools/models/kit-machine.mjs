import {cross,sheet,steps,unit} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {TAU,arc,bar,bend,border,box,circle,cup,curve,disc,done,dome,length,minus,oval,place,plate,plus,rect,ring,row,spin,tubeMesh,turn} from './kit-core.mjs'
import {bolt,screw} from './kit-fasteners.mjs'
import {flange,valveWheel} from './kit-pipes.mjs'

// Fittings of machines: cockpits, armour, ships, aircraft and industry.

// Dial on a panel. r radius, value 0 to 1 = where the needle points, ticks, light = white face with dark marks.
export function gauge({r=.04,value=.35,ticks=11,light=false,n=20,finish=F.BLACK,needle=F.ORANGE,...o}={}){
  const mark=light?F.BLACK:F.WHITE,from=-.75*Math.PI,span=1.5*Math.PI,parts=[
    [finish,turn([[r,0],[r,r*.16],[r*.95,r*.22],[r*.9,r*.22],[r*.87,r*.1]],n)],[light?F.WHITE:F.GAP,disc(r*.88,0,r*.08,n,0)]]
  for(let i=0;i<ticks;i++){
    const a=from+span*i/(ticks-1),l=i%5?r*.09:r*.17
    parts.push([mark,plate(rect(r*(i%5?.02:.036),l,0,0,0,r*.8-l/2),{z0:r*.08,z1:r*.09}).turned(2,-a)])
  }
  const a=from+span*value
  parts.push([needle,plate([[-r*.03,-r*.16],[r*.03,-r*.16],[r*.012,r*.68],[-r*.012,r*.68]],{z0:r*.11,z1:r*.13}).turned(2,-a)],[finish,disc(r*.1,r*.08,r*.17,10)])
  return done(parts,o)
}
// Row of controls on a plate: toggles, push buttons, lamps and knobs in turn. columns x rows, step = their distance.
export function switchPanel({columns=6,rows=2,step=.028,w=columns*step+.016,h=rows*step*1.25+.012,seed=0,finish=F.BLACK,...o}={}){
  const parts=[[finish,plate(rect(w,h,.004),{z1:.004,bevel:.001})]],colours=[F.RED,F.AMBER_LENS,F.GREEN,F.BLUE]
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    const x=(i-(columns-1)/2)*step,y=(j-(rows-1)/2)*step*1.25,kind=(i*7+j*5+seed*3+(i*j>>1))%5,at=[x,y,.004]
    if(kind<2)parts.push(...place([[F.STEEL,plate(circle(.0062,6),{z1:.0022,bevel:.0006})],[F.STEEL,tubeMesh([[0,0,.002],[0,(kind?1:-1)*.005,.014]],t=>.0016+t*.0011,{n:6,caps:'round'})],[F.WHITE,plate(rect(.012,.0022,0,0,0,.0105),{z1:.0003})]],{at}))
    else if(kind===2)parts.push(...place([[F.PLASTIC,border(rect(.017,.017,.002,1),rect(.0145,.0145,.001,1),{z1:.004,bevel:.0008})],[colours[(i+j+seed)%4],plate(rect(.014,.014,.002,1),{z1:.0055,bevel:.001})]],{at}))
    else if(kind===3)parts.push(...place([[F.STEEL,turn([[.005,0],[.0048,.002],[.0038,.0025]],10)],[colours[(i+j)%2],dome(.0037,.0032,8,2,.0018)]],{at}))
    else parts.push(...place([[F.PLASTIC,turn([[.0085,0],[.0075,.009],[.0068,.01],[0,.01]],14)],[F.WHITE,plate(rect(.0012,.006,0,0,0,.0035),{z0:.01,z1:.0103})]],{at,roll:-.9+i*.7}))
  }
  for(const x of [-1,1])for(const y of [-1,1])parts.push(...screw({r:.0024,at:[x*(w/2-.005),y*(h/2-.005),.004]}))
  return done(parts,o)
}
// Cabin air outlet. kind 'round' (r=.035) or 'rect' (w x h) with vanes and a knob.
export function airVent({kind='round',r=.035,w=.1,h=.055,rim=F.ALUMINIUM,n=20,finish=F.PLASTIC,...o}={}){
  if(kind==='round')return done([[rim,turn([[r,0],[r,r*.12],[r*.94,r*.18],[r*.87,r*.1]],n)],[finish,turn([[r*.88,-r*.7],[r*.88,r*.1]],n,{inward:true})],[F.GAP,disc(r*.88,-r*.7,-r*.69,n,0)],
    ...ring([[finish,box(r*.66,r*.05,r*.42,[r*.52,0,-r*.24],r*.012)]],9),[finish,turn([[r*.24,-r*.5],[r*.24,0],[r*.18,r*.08],[0,r*.1]],12)],[rim,disc(r*.1,r*.09,r*.12,10)]],o)
  const parts=[[rim,border(rect(w,h,h*.2,3),rect(w-.008,h-.008,h*.16,3),{z1:.005,bevel:.0015})],[F.GAP,plate(rect(w-.006,h-.006),{z0:-.021,z1:-.02})]]
  for(let i=0;i<4;i++)parts.push([finish,box(w-.008,.0025,.016,[0,h*(.32-i*.213),-.004],.0008)])
  for(let i=0;i<7;i++)parts.push([finish,box(.002,h-.008,.01,[w*(-.42+i*.14),0,-.015],0)])
  parts.push([finish,box(.012,.009,.014,[0,h*.107,.002],.002)])
  return done(parts,o)
}
// Hatch lid on a surface z=0. kind 'round' (r=.3, armour or tank) or 'square' (2r wide, deck or roof). dogs = clamps around the rim.
export function hatch({kind='round',r=.3,t=.03,dogs=kind==='round'?0:4,handle=true,n=28,finish=F.OWN,...o}={}){
  const shape=k=>kind==='round'?circle(r*k,n):rect(r*2*k,r*2*k,r*.22,4),parts=[
    [finish,plate(shape(1.09),{z1:t*.6,bevel:t*.2})],[F.RUBBER,plate(shape(1.02),{z0:t*.6,z1:t*.75})],[finish,plate(shape(1),{z0:t*.75,z1:t*1.75,bevel:t*.35})],[finish,plate(shape(.72),{z0:t*1.75,z1:t*1.95,bevel:t*.18})]]
  for(const s of [-1,1])parts.push([finish,box(r*.13,r*.34,t*1.5,[s*r*.3,r*1.06,t*1.3],t*.25)])
  parts.push([F.DARK_STEEL,bar([-r*.44,r*1.16,t*1.5],[r*.44,r*1.16,t*1.5],t*.42,10)])
  if(handle)parts.push([F.DARK_STEEL,tubeMesh(bend([[-r*.26,-r*.5,t*1.7],[-r*.26,-r*.5,t*3.1],[r*.26,-r*.5,t*3.1],[r*.26,-r*.5,t*1.7]],t*.7,3),t*.24,{n:7})])
  for(let i=0;i<dogs;i++){
    const a=TAU*(i+.5)/dogs,c=kind==='round'?r*1.03:r*1.2,at=[Math.cos(a)*c,Math.sin(a)*c,t*.6]
    parts.push(...place([[F.STEEL,disc(t*.42,0,t*1.6,8)],[F.STEEL,box(t*2.4,t*.7,t*.45,[-t*.8,0,t*1.45],t*.12)],[F.STEEL,bar([0,0,t*1.8],[t*.4,t*2.2,t*2],t*.2,6)]],{at,roll:a}))
  }
  return done(parts,o)
}
// Vision block on an armoured roof (y=0), looking along +Z. w, h, d outside.
export const periscope=({w=.2,h=.1,d=.13,finish=F.OWN,...o}={})=>done([[finish,box(w,h*.62,d*.9,[0,h*.31,-d*.05],.008)],[finish,box(w*1.04,h*.12,d,[0,h*.94,0],.006)],[finish,box(w,h*.4,d*.42,[0,h*.72,-d*.28],.006)],
  ...[-1,1].map(s=>[finish,box(w*.08,h*.4,d*.8,[s*w*.46,h*.72,-d*.05],.003)]),[F.WINDOW,box(w*.84,h*.3,.006,[0,h*.72,d*.24],.001)],[F.RUBBER,border(rect(w*.88,h*.34),rect(w*.8,h*.24),{z0:d*.24,z1:d*.29,bevel:.002}).moved(0,h*.72,0)],
  ...[-1,1].flatMap(s=>bolt({r:.007,finish,at:[s*w*.56,.004,0],out:[0,1,0]})),[finish,box(w*1.25,.008,d*.5,[0,.004,0],.002)]],o)
// Steel towing rope with spliced eyes. path, or from..to; r half thickness.
export function towCable({path,from=[0,0,0],to=[1.2,0,0],drop=0,r=.013,eyes=true,finish=F.STEEL,...o}={}){
  const line=path?curve(path,7):steps(0,1,drop?14:2).map(t=>[from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t-drop*4*t*(1-t),from[2]+(to[2]-from[2])*t]),parts=[[finish,tubeMesh(line,r,{n:8})]]
  // Two thin strands wound around the core read as a laid rope.
  const total=line.slice(1).reduce((s,p,i)=>s+length(minus(p,line[i])),0),turns=total/(r*9)
  for(const phase of [0,Math.PI]){
    const m=Math.min(240,Math.round(turns*6)),wound=steps(0,1,m).map(t=>{
      const q=t*(line.length-1),i=Math.min(line.length-2,Math.floor(q)),d=unit(...minus(line[i+1],line[i])),p=plus(line[i],minus(line[i+1],line[i]),q-i)
      const x=unit(...cross(d,Math.abs(d[1])<.9?[0,1,0]:[1,0,0])),y=cross(d,x),a=t*turns*TAU+phase
      return plus(plus(p,x,Math.cos(a)*r*.72),y,Math.sin(a)*r*.72)
    })
    parts.push([finish,tubeMesh(wound,r*.42,{n:4,caps:false})])
  }
  if(eyes)for(const [a,b] of [[line[0],line[1]],[line[line.length-1],line[line.length-2]]]){
    const eye=arc(r*3,.35,TAU-.35,14).map(([x,y])=>[0,y,x-r*3.4])
    parts.push(...place([[F.DARK_STEEL,turn([[r*1.1,-r],[r*1.75,-r*.6],[r*1.75,r*4],[r*1.2,r*5]],10)],[finish,tubeMesh([[0,0,0],...eye.slice().reverse(),[0,0,0]].slice(1,-1),r*.95,{n:7})]],{at:a,out:unit(...minus(b,a))}))
  }
  return done(parts,o)
}
// Hand tool lying along X, head at +X, resting on z=0. kind 'shovel' | 'axe' | 'pick' | 'crowbar' | 'hammer'. l length; straps = two holders.
export function tool({kind='shovel',l={shovel:1.1,axe:.85,pick:.9,crowbar:.9,hammer:.8}[kind],straps=false,finish=F.DARK_STEEL,...o}={}){
  const r=.016,z=.022,parts=[]
  if(kind==='crowbar')parts.push([finish,tubeMesh(bend([[-l/2,0,z*.5],[-l/2+.04,0,z],[l/2-.08,0,z],[l/2,0,z],[l/2,.07,z],[l/2-.05,.1,z]],.035,4),.011,{n:6,caps:'round'})])
  else parts.push([F.WOOD,tubeMesh(steps(0,1,8).map(t=>[-l/2+l*t*(kind==='shovel'?.74:.98),0,z]),t=>r*(kind==='axe'?1+.25*Math.sin(t*5):1),{n:8,caps:'round',flat:kind==='shovel'?1:.72})])
  if(kind==='shovel')parts.push([finish,sheet(steps(0,1,6),steps(-1,1,6),(u,v)=>{const w=.115*(u<.12?.75+u*2:1-Math.max(0,u-.55)**2*2.9);return [l*.2+l*.3*u,v*w,z-.012+.03*v*v*(1-u*.7)]},{h:.01,k:.01,flip:false})],
    [finish,sheet(steps(0,1,6),steps(-1,1,6),(u,v)=>{const w=.115*(u<.12?.75+u*2:1-Math.max(0,u-.55)**2*2.9);return [l*.2+l*.3*u,v*w,z-.014+.03*v*v*(1-u*.7)]},{h:.01,k:.01,flip:true})],
    [finish,tubeMesh([[l*.1,0,z],[l*.24,0,z]],t=>r*(1.15+t*.2),{n:8})],[F.WOOD,bar([-l/2,-.055,z],[-l/2,.055,z],r*.9,8,'round')])
  if(kind==='axe')parts.push([finish,plate([[l*.41,.05],[l*.4,-.05],[l*.385,-.125],[l*.43,-.14],[l*.49,-.13],[l*.475,-.05],[l*.475,.05]],{z0:z-.012,z1:z+.012,bevel:.009,back:true})])
  if(kind==='pick')parts.push([finish,tubeMesh(steps(-1,1,12).map(t=>[l*.46-.07*t*t,t*.3,z]),t=>.021-.015*Math.abs(t*2-1),{n:6,caps:'round'})])
  if(kind==='hammer')parts.push([finish,box(.07,.17,.065,[l*.455,0,z+.012],.01)])
  if(straps)for(const x of [-.3,.02])parts.push([F.DARK_STEEL,tubeMesh(bend([[x*l,-.04,.003],[x*l,-.021,.004],[x*l,-.021,z+r+.004],[x*l,.021,z+r+.004],[x*l,.021,.004],[x*l,.04,.003]],.01,3),.011,{n:4,flat:.3,normal:[0,0,1]})],...[-1,1].flatMap(s=>bolt({r:.005,at:[x*l,s*.033,.006]})))
  return done(parts,o)
}

// Flush access panel with its gap and quarter-turn screws. w x h; r = corner; louvre = cooling gills in it.
export function accessPanel({w=.3,h=.2,r=.02,screws=.09,gills=0,finish=F.OWN,...o}={}){
  const parts=[[F.GAP,border(rect(w+.005,h+.005,r,3),rect(w-.003,h-.003,r,3),{z1:.0005})],[finish,plate(rect(w,h,r,3),{z1:.0016,bevel:.0012})]],fix=screw({r:.0045,drive:'slot'})
  const nx=Math.max(1,Math.round((w-.03)/screws)),ny=Math.max(1,Math.round((h-.03)/screws))
  for(let i=0;i<=nx;i++)for(const s of [-1,1])parts.push(...place(fix,{at:[(i/nx-.5)*(w-.03),s*(h/2-.015),.0008],roll:i*1.3+s}))
  for(let i=1;i<ny;i++)for(const s of [-1,1])parts.push(...place(fix,{at:[s*(w/2-.015),(i/ny-.5)*(h-.03),.0008],roll:i*.9+s}))
  for(let i=0;i<gills;i++){
    const y=((i+.5)/gills-.5)*h*.62
    parts.push([F.GAP,plate(rect(w*.6,.006),{z0:.0016,z1:.0022}).moved(0,y-.006,0)],[finish,tubeMesh([[-w*.3,y+.001,.002],[w*.3,y+.001,.002]],.006,{n:6,caps:'round',flat:.9})])
  }
  return done(parts,o)
}
// Pitot tube on a strut, pointing to -Z (flight direction). l length; heated tip in steel.
export const pitot=({l=.26,h=.09,finish=F.OWN,...o}={})=>done([[finish,sheet(steps(0,TAU,12),[0,1],(u,v)=>[.0085*(1-v*.35)*Math.sin(u),h*v,.035*(1-v*.4)*Math.cos(u)-v*l*.12])],[F.STEEL,tubeMesh([[0,h,l*.22],[0,h,l*.1],[0,h,-l*.55],[0,h,-l*.78]],t=>t<.2?.006:t>.9?.0065:.0105,{n:10})],[F.GAP,disc(.0042,0,.0012,8).turned(1,Math.PI).moved(0,h,-l*.78)],[finish,plate(oval(.034,.09,1,16),{z1:.003,bevel:.001}).turned(0,-Math.PI/2)]],o)
// Blade aerial of aircraft and command vehicles, on y=0, leading edge to -Z. h height.
export const bladeAerial=({h=.24,l=h*.62,t=h*.075,finish=F.WHITE,...o}={})=>done([[finish,sheet(steps(0,TAU,14),steps(0,1,5),(u,v)=>{const k=1-.45*v-(v>.8?(v-.8)**2*4:0);return [t*.5*k*Math.sin(u),h*v,l*(.5*k*Math.cos(u)+.24*v)]})],[finish,plate(oval(t*1.0,l*.52,1,14),{z1:.001}).turned(0,-Math.PI/2).moved(0,h*.998,l*.24)],
  [F.PLASTIC,plate(oval(t*2.4,l*1.25,.9,18),{z1:.006,bevel:.002}).turned(0,-Math.PI/2)],...[[-1,-1],[1,-1],[-1,1],[1,1]].flatMap(([a,b])=>screw({r:.004,at:[a*t*.75,.006,b*l*.4],out:[0,1,0]}))],o)
// Position light: streamlined clear or coloured body on z=0, long axis along Y. l length; finish = RED_LENS, GREEN, CLEAR ...
export const navLight=({l=.09,w=l*.42,finish=F.RED_LENS,metal=F.ALUMINIUM,...o}={})=>done([[metal,plate(oval(w*1.35,l*1.25,1,20),{z1:l*.035,bevel:l*.015})],[finish,cup(w,l,w*.75,{e:1,p:2,n:18,rings:4,inward:false}).turned(1,Math.PI).moved(0,0,l*.03)],...[-1,1].flatMap(s=>screw({r:l*.035,at:[0,s*l*.55,l*.035]}))],o)

// Ship's porthole on a wall z=0. r glass radius, dogs = wing nuts, brass or painted.
export function porthole({r=.17,dogs=4,storm=false,n=26,finish=F.BRASS,glass=F.WINDOW,...o}={}){
  const parts=[[finish,turn([[r*1.42,0],[r*1.42,r*.07],[r*1.36,r*.12],[r*1.2,r*.12],[r*1.16,r*.26],[r*1.08,r*.3],[r*1.0,r*.26],[r*.97,r*.12]],n)],[glass,turn([[r,r*.13],[r*.8,r*.13],[0,r*.13]],n)],...ring(bolt({r:r*.06,washer:false,finish,at:[r*1.31,0,r*.12]}),12)]
  for(let i=0;i<dogs;i++)parts.push(...place([[finish,disc(r*.08,r*.1,r*.42,8)],[finish,plate(oval(r*.34,r*.09,.8,10),{z0:r*.34,z1:r*.42,bevel:r*.02,back:true})]],{at:[Math.cos(TAU*(i+.5)/dogs)*r*1.2,Math.sin(TAU*(i+.5)/dogs)*r*1.2,0],roll:i*.8}))
  parts.push([finish,box(r*.5,r*.16,r*.24,[0,r*1.3,r*.18],r*.04)],[finish,bar([-r*.32,r*1.3,r*.32],[r*.32,r*1.3,r*.32],r*.045,8)])
  return done(parts,o)
}
// Cowl ventilator on a deck (y=0), mouth to +Z. r pipe, h height.
export function ventCowl({r=.14,h=.75,n=20,finish=F.WHITE,mouth=F.RED,...o}={}){
  const path=[[0,0,0],[0,h*.5,0],...steps(0,Math.PI/2,6).map(a=>[0,h*.5+h*.28*Math.sin(a),h*.28*(1-Math.cos(a))]),[0,h*.78,h*.42]],size=t=>r*(1+.75*Math.max(0,t-.5)**1.3*2.2),end=r*(1+.75*.5**1.3*2.2)
  return done([[finish,tubeMesh(path,size,{n,caps:false})],[mouth,tubeMesh(path.slice(3).reverse(),t=>size(1-t*.62)*.96,{n,caps:false}).reversed()],[F.GAP,disc(r*.98,0,.002,n,0).moved(0,h*.68,h*.05)],
    [finish,tubeMesh(arc(end,0,TAU,n).slice(0,-1).map(([x,y])=>[x,h*.78+y,h*.42]),r*.055,{n:6,closed:true})],[finish,spin([[r*1.5,0],[r*1.5,.012],[r*1.08,.018],[r*1.08,h*.1],[r,h*.11]],n)],...ring(bolt({r:.009,at:[r*1.32,.012,0],out:[0,1,0]}),6,{axis:[0,1,0]}),
    ...[-1,1].map(s=>[finish,tubeMesh(bend([[s*r*.9,h*.3,-.01],[s*r*1.35,h*.3,-.01],[s*r*1.35,h*.42,-.01],[s*r*.9,h*.42,-.01]],.02,3),.007,{n:6})])],o)
}
// Radar scanner: bar on a turning pedestal, standing on y=0. w width of the bar.
export const radar=({w=1.3,finish=F.WHITE,...o}={})=>{
  const k=w/1.3
  return done([[finish,spin([[.17,0],[.17,.02],[.13,.03],[.12,.16],[.15,.2],[.15,.26],[.1,.3],[.05,.31],[.05,.36]].map(([a,b])=>[a*k,b*k]),20)],[finish,box(w,.1*k,.13*k,[0,.41*k,0],.03*k)],[F.BLACK,box(w*.96,.055*k,.004,[0,.41*k,.066*k],.001)],
    [F.RUBBER,tubeMesh(curve([[.14*k,.08*k,-.02],[.24*k,.05*k,-.04],[.27*k,0,-.05]],4),.011*k,{n:6})],...ring(bolt({r:.01*k,at:[.15*k,.02*k,0],out:[0,1,0]}),6,{axis:[0,1,0]})],o)
}
// Life raft canister in its cradle on a deck (y=0), along X. l length.
export function raftCanister({l=1.25,r=l*.24,n=24,finish=F.WHITE,...o}={}){
  const y=r+.09,body=turn([[0,-l/2],[r*.55,-l/2+.01],[r*.9,-l/2+.06],[r,-l/2+.15],[r,l/2-.15],[r*.9,l/2-.06],[r*.55,l/2-.01],[0,l/2]],n),parts=place([[finish,body],...[-.27,0,.27].map(z=>[finish,turn([[r,z*l-.03],[r*1.025,z*l-.02],[r*1.025,z*l+.02],[r,z*l+.03]],n)])],{at:[0,y,0],out:[1,0,0]})
  parts.push([F.RUBBER,box(l*.94,.012,r*2.035,[0,y,0],.003)])
  for(const x of [-l*.2,l*.2]){
    parts.push([F.GALVANISED,box(.05,.06,r*1.9,[x,.03,0],.006)],...[-1,1].map(s=>[F.GALVANISED,box(.05,r*.7,.02,[x,r*.36+.03,s*r*.92],.004)]),[F.ORANGE,tubeMesh(steps(-.35,Math.PI+.35,16).map(a=>[x,y+r*1.012*Math.sin(a),r*1.012*Math.cos(a)]),.024,{n:4,flat:.16,normal:[0,-.34,.94]})],[F.STEEL,box(.06,.05,.02,[x,y+r*.35,r*.98],.004)])
  }
  return done(parts,o)
}
// Gate valve in a pipe along X, hand wheel up. r pipe radius.
export function gateValve({r=.08,finish=F.BLUE,wheel=F.RED,n=16,...o}={}){
  const parts=[]
  for(const s of [-1,1])parts.push(...flange({r,n,bolts:8,finish,rear:true,at:[s*r*1.9,0,0],out:[-s,0,0]}))
  parts.push(...place([[finish,turn([[r*1.05,-r*1.6],[r*1.15,-r*.8],[r*1.35,-r*.3],[r*1.35,r*.3],[r*1.15,r*.8],[r*1.05,r*1.6]],n)]],{out:[1,0,0]}))
  parts.push([finish,spin([[r*.95,0],[r*.95,r*1.5],[r*1.25,r*1.55],[r*1.25,r*1.95],[r*.85,r*2],[r*.6,r*2.6],[r*.35,r*2.7],[r*.35,r*3.3]],n)],...ring(bolt({r:r*.13,at:[r*1.1,r*1.95,0],out:[0,1,0]}),6,{axis:[0,1,0]}),[F.STEEL,bar([0,r*3.2,0],[0,r*4.7,0],r*.13,8)])
  parts.push(...valveWheel({r:r*1.35,body:false,finish:wheel,at:[0,r*3.7,0],out:[0,1,0]}))
  return done(parts,o)
}
// Porcelain insulator standing on y=0. h height, r radius of the sheds, sheds = number.
export function insulator({h=.4,r=.075,sheds=6,n=20,finish=F.TERRACOTTA,...o}={}){
  const profile=[[r*.5,h*.08]]
  for(let i=0;i<sheds;i++){const y=h*(.1+.78*i/sheds),s=h*.78/sheds;profile.push([r*.48,y+s*.05],[r*.96,y+s*.18],[r,y+s*.28],[r*.55,y+s*.72],[r*.48,y+s*.95])}
  return done([[finish,spin(profile,n)],[F.GALVANISED,spin([[r*.8,0],[r*.8,h*.05],[r*.62,h*.07],[r*.62,h*.1],[r*.5,h*.1]],n)],[F.GALVANISED,spin([[r*.5,h*.87],[r*.6,h*.88],[r*.6,h*.94],[r*.3,h*.96],[r*.3,h],[0,h]],n)]],o)
}
// Bank of cooling fins on a wall z=0 (transformers, engines). w, h, d; fins = number, headers = pipes above and below.
export function coolingFins({w=.8,h=1,d=.25,fins=Math.round(w/.05),headers=true,finish=F.GREY,...o}={}){
  const parts=[],fin=[[finish,box(.012,h,d,[0,0,d/2+.05],.004)]]
  parts.push(...row(fin,fins,(w-.02)/(fins-1),{centre:true}))
  if(headers)for(const s of [-1,1])parts.push([finish,bar([-w/2-.03,s*h*.44,d*.5+.05],[w/2+.03,s*h*.44,d*.5+.05],.032,12)],...[-w*.35,w*.35].map(x=>[finish,bar([x,s*h*.44,0],[x,s*h*.44,d*.5+.05],.028,10,false)]))
  return done(parts,o)
}
