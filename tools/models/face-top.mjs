import {FINISH as F} from '../../src/game/finishes.js'
import {bar} from '../../src/game/automotive-mesh.js'
import {Bag,aim,knob,slab,oblong,loft,sweep,steps,mix,unit} from './face-kit.mjs'

// Everything on the glass and above it: wipers, washer jets, the third brake
// light, the aerial, mirror glass and the bright line below the windows.

// A wiper from its pin on the cowl to the tip of the blade. at(x,v,lift) is a
// point on the pane, x to the side and v up the glass.
function wiper(bag,at,{pin,blade:[x0,x1],v0=.062,rise=.03}){
  const v=t=>v0+rise*Math.sin(Math.PI*t),run=(lift,a=0,b=1,n=10)=>steps(a,b,n).map(t=>at(mix(x0,x1,t),v(t),lift))
  bag.put(F.RUBBER,sweep(run(-.001),[[-.0032,0,-1,0],[-.0012,.009,-1,0],[.0012,.009,1,0],[.0032,0,1,0]],{caps:true}))
  // The sprung beam: a flat black profile with a small wing, capped at its ends.
  bag.put(F.BLACK,sweep(run(.008),[[-.0072,0,-1,0],[-.0072,.0028,-.7,.7],[-.001,.0062,-.2,.98],[.0072,.0085,.5,.86],[.0072,0,1,0]],{caps:true}))
  for(const t of [.006,.994]){
    const p=at(mix(x0,x1,t),v(t),.0135)
    bag.put(F.BLACK,aim(slab(oblong(.024,.0165,.004,2),.0135,.003),p,[p[3],p[4],p[5]]))
  }
  const mid=.47,joint=at(mix(x0,x1,mid),v(mid),.026),foot=at(pin[0],pin[1],.004),side=Math.sign(joint[0]-foot[0])||1
  bag.put(F.PLASTIC,aim(slab(oblong(.058,.0185,.005,2),.018,.003),joint,[joint[3],joint[4],joint[5]]))
  // The arm: a cast elbow with its nut under a cap, then a pressed strip.
  const knee=at(mix(foot[0],joint[0],.24),mix(pin[1],v(mid),.2),.034),up=[foot[3],foot[4],foot[5]]
  const lifted=(p,d)=>[...p.slice(0,3).map((x,k)=>x+p[3+k]*d),...p.slice(3)]
  bag.put(F.BLACK,sweep([lifted(foot,.014),knee],[[-.0135,-.004,-1,0],[-.012,.006,-.6,.8],[-.005,.0095,-.1,1],[.005,.0095,.1,1],[.012,.006,.6,.8],[.0135,-.004,1,0]],{caps:true}))
  bag.put(F.BLACK,sweep([lifted(knee,-.002),at(mix(knee[0],joint[0],.5),mix(pin[1],v(mid),.62),.036),lifted(joint,.002)],
    [[-.0062,0,-1,0],[-.005,.0042,-.5,.86],[.005,.0042,.5,.86],[.0062,0,1,0]],{caps:true}))
  bag.put(F.STEEL,aim(knob([[.0055,-.0165],[.0055,.0165]],8).turned(0,Math.PI/2),lifted(knee,.003),up,[side,0,0]))
  bag.put(F.BLACK,aim(knob([[.0165,-.004],[.0165,.016],[.013,.0225],[0,.0245]],12),foot,up))
}
function washers(bag,at,xs){
  for(const x of xs){
    const p=at(x,-.03,.002)
    bag.put(F.BLACK,aim(slab(oblong(.03,.02,.006,3),.006,.002,.001).moved(0,0,.0055),p,[p[3],p[4],p[5]]))
    for(const s of [-1,1])bag.put(F.CHROME,aim(knob([[.0022,-.002],[.0022,.001],[0,.0016]],8).moved(s*.0065,.002,.0066),p,[p[3],p[4],p[5]]))
  }
}
// Shark fin with a rubber foot.
function aerial(bag,[x,y,z],slope,size=1){
  const ring=(h,m=0)=>steps(0,1,18).slice(0,-1).map(t=>{
    const a=t*Math.PI*2,l=(.078*(1-h)**.62+m)*size,w=(.0185*(1-h*.8)+m)*size
    return [w*Math.cos(a),h*.056*size,l*Math.sin(a)*(Math.sin(a)<0?1.15:1)+h*.046*size]
  })
  const put=(finish,mesh)=>bag.put(finish,mesh.turned(0,slope).moved(x,y,z))
  put(F.RUBBER,loft([ring(0,.004).map(p=>[p[0],-.012,p[2]]),ring(0,.004).map(p=>[p[0],.0015,p[2]]),ring(0,.0005).map(p=>[p[0],.003,p[2]])]))
  put(F.GLOSS_BLACK,loft([0,.08,.32,.6,.84,.985].map(h=>ring(h))))
}
function whip(bag,[x,y,z]){
  bag.put(F.RUBBER,aim(knob([[.024,-.006],[.021,.012],[.009,.028],[.006,.05]],14),[x,y,z],[0,1,.35],[0,0,-1]))
  bag.put(F.BLACK,aim(knob([[.0032,.04],[.0022,.42],[0,.424]],8),[x,y,z],[0,1,.35],[0,0,-1]))
}
// The third brake light: a red strip in a black housing at the top of the
// rear window, or over the doors of the van.
function highStop(bag,at,w,h=.02){
  const loop=(m,lift)=>oblong(w-m*2,h-m*2,.006,3).reverse().map(([x,y])=>at(x,y,lift).slice(0,3))
  bag.put(F.GLOSS_BLACK,loft([loop(-.005,-.002),loop(-.005,.004),loop(-.003,.0065),loop(.0005,.0065),loop(.0005,.003)]))
  bag.put(F.RED_LENS,loft([loop(.0005,.0035),loop(.004,.0055),loop(h*.499,.006)]))
}
export function top(body,name,{mast=true}={}){
  const {house,spec}=body,bag=new Bag(),half=new Bag(),S=house.length
  const pane=(x,v,lift)=>house.row(house.find(['f',Math.abs(x)])*Math.sign(x||1),v,lift)
  const van=name==='van',k=van?1.14:name==='hatch'?.95:1
  // Both arms rest towards the passenger, the longer one before the driver.
  wiper(bag,pane,{pin:[-.6*k,-.022],blade:[-.53*k,.055*k],rise:van?.018:.03,v0:van?.05:.064})
  wiper(bag,pane,{pin:[-.03*k,-.022],blade:[.09*k,.6*k],rise:van?.016:.026,v0:van?.05:.064})
  washers(bag,pane,[-.3*k,.3*k])
  const back=(x,v,lift)=>{
    const s=S-(Math.abs(x)<.002?0:S-house.find(['r',Math.abs(x)]))
    return house.row(x<0?2*S-s:s,v,lift)
  }
  if(name==='suv'||name==='hatch')wiper(bag,back,{pin:[.02,-.012],blade:[-.27,.24],v0:.09,rise:.014})
  if(van)highStop(bag,(x,y,lift)=>{const p=back(x,1.1,lift);return [p[0],p[1]+y,p[2],...p.slice(3)]},.34,.026)
  else highStop(bag,(x,y,lift)=>back(x,.905+y*2.4,lift),.26,.016)
  // The roof falls away towards the rear, and the fin leans with it.
  const z=van?-.62:{saloon:.8,suv:1.5,hatch:1.12}[name],s=at=>[house.find(['z',at])][0],roof=at=>body.roof(s(at),0)
  const a=roof(z-.06),b=roof(z+.06)
  if(van&&mast)whip(bag,[.5,body.roof(s(z),.5/body.roof(s(z),1)[0])[1],z])
  if(!van)aerial(bag,roof(z),Math.atan2(a[1]-b[1],b[2]-a[2]),name==='hatch'?.86:1)
  // Mirror glass, slightly bulged, inside the rim of the housing.
  const [x,y,mz]=spec.mirror,[w,h,d]=spec.mirrorSize||[.19,.13,.12]
  half.put(F.CHROME,slab(oblong(w*.8,h*.72,Math.min(w,h)*.26,5),.006,.0015,.0035).moved(x,y,mz+d*.45-.005))
  if(spec.sill!==false){
    const s0=house.find(['z',spec.belt?.[0]??-.8]),s1=house.find(['z',spec.belt?.[1]??1.34])
    half.put(F.CHROME,sweep(steps(s0,s1,22).map(t=>house.row(t,.006)),[[-.0065,0,-.9,.3],[-.003,.0062,-.3,.95],[.003,.0062,.3,.95],[.0065,0,.9,.3]],{caps:true}))
  }
  return {whole:bag,half}
}
