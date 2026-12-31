import {Mesh,vertex,sweep,strip,round,pod,block,lathe,sheet,steps,mix,smooth} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {Bin,loft,tube,brick} from './cabin-seats.mjs'

// What surrounds the seats of a car: roof lining, pillars and window frames
// seen from inside, door cards, floor, mirror and visors. The panels of the
// body say where everything is, so it fits behind every window.
const THICK=.034
// The painted sheet, moved inwards and turned around.
const lining=mesh=>mesh.raised(-THICK).reversed()
const both=m=>m.both()
// Every second point of a path is enough for something this narrow.
const thin=path=>path.length>24?path.filter((_,i)=>i%2===0):path

export function room(body,d){
  const bin=new Bin(),{spec,house}=body,{paint,dark}=body.cabin(1),{windows}=body.cabin(0),{v0,v1}=spec.house
  // Roof and pillars are cloth in a light grey, the lowest rim is dark.
  const top=house.point(house.find(['z',0]),v1)[1]-.02,roof=new Mesh(),post=new Mesh()
  for(const m of [paint,dark])for(let i=0;i<m.v.length;i+=3){
    const tri=m.v.slice(i,i+3)
    // Below the glass the door cards take over.
    if(tri.every(v=>v[1]<d.belt+.02))continue
    ;(tri.some(v=>v[1]>top)?roof:post).v.push(...tri)
  }
  bin.add(F.CREAM,both(lining(roof))).add(F.GREY,both(lining(post)))
  // From the edge of the glass inwards there is a frame of a hand's width.
  for(const w of windows){
    const {path,closed}=house.frame(w.from,w.to,w.low??v0,w.high??v1,w.r??.045)
    const front=w.from===0,on=thin(path).map(([s,v])=>house.row(s,v))
    bin.add(front?F.BLACK:F.PLASTIC,both(sweep(on,[[0,-.004,1,0],[0,-THICK-.006,1,0]],{closed}).add(sweep(on,[[0,-THICK-.006,-1,0],[0,-.004,-1,0]],{closed}))))
  }
  doors(bin,body,d)
  floor(bin,body,d)
  fittings(bin,body,d)
  return bin
}
// A card inside each door: roll at the top, cloth, armrest, pocket.
//            height above the sill as a share, depth towards the seats, finish
const CARD=[[1,.0,F.PLASTIC],[.985,.05,F.PLASTIC],[.88,.064,F.PLASTIC],[.845,.052,F.ALUMINIUM],[.64,.052,F.OWN],[.6,.112,F.LEATHER],[.55,.112,F.LEATHER],[.53,.06,F.PLASTIC],[.3,.05,F.PLASTIC],[.28,.085,F.PLASTIC],[0,.05,F.PLASTIC]]
function doors(bin,body,d){
  const {skin}=body
  for(const [z0,z1] of d.doors){
    const a0=skin.find(['z',z0]),a1=skin.find(['z',z1]),n=Math.max(4,Math.round((z1-z0)/.17)),low=d.floor+.03
    const rows=steps(0,1,n).map(t=>{
      const z=mix(z0,z1,t),x=skin.on(mix(a0,a1,t),d.belt-.06)[0],end=1-.6*smooth(.9,1,Math.abs(t*2-1))
      // The armrest rises to the front and ends before the pillar.
      return CARD.map(([h,depth])=>{
        const arm=depth>.1?mix(.055,depth,smooth(.06,.22,t)*(1-smooth(.86,.95,t))):depth
        return [x-.045-arm*end,mix(low,d.belt+.012,h)+(depth>.1?.03*(1-t):0),z]
      })
    })
    const bins=loft(rows,{flip:true,pick:j=>CARD[j+1][2]})
    const x=(z,y)=>{const [p]=skin.on(skin.find(['z',z]),d.belt-.06);return p-.045-y},h=t=>mix(low,d.belt+.012,t),zh=mix(z0,z1,.22)
    bins.add(F.CHROME,brick([x(zh,.062),h(.77),zh],[.012,.03,.11]),tube([[x(zh,.06),h(.66),zh+.1],[x(zh,.1),h(.68),zh+.16],[x(zh,.1),h(.69),zh+.27],[x(zh,.06),h(.7),zh+.33]],.009,5,{}))
    bins.add(F.GAP,brick([x(zh,.055),h(.77),zh],[.01,.05,.14]))
    const zs=mix(z0,z1,.2),za=mix(z0,z1,.36)
    // Speaker in the front doors, window switches, the light at the foot.
    if(z0<0){
      bins.add(F.DARK_STEEL,lathe([[.08,.006],[0,.01]],12).turned(2,Math.PI/2).moved(x(zs,.056),h(.42),zs))
      bins.add(F.CHROME,lathe([[.088,.004],[.08,.0095]],12).turned(2,Math.PI/2).moved(x(zs,.056),h(.42),zs))
    }
    bins.add(F.GLOSS_BLACK,brick([x(za,.085),h(.645)+.012,za],[.045,.012,.13]),...[-1,1].map(s=>brick([x(za,.085),h(.645)+.02,za+s*.03],[.022,.008,.03])))
    bins.add(F.RED_LENS,brick([x(z1-.05,.062),h(.2),z1-.07],[.008,.022,.06]))
    bin.take(bins,both)
  }
}
function floor(bin,body,d){
  const {floor:y,front,back,half}=d
  // Carpet with a tunnel, up the bulkhead in front and to the seat behind.
  const xs=[-half,-.16,-.12,.12,.16,half],up=[.0,.0,.17,.17,.0,.0]
  loft([front,mix(front,back,.33),mix(front,back,.66),back].map(z=>xs.map((x,i)=>[x,y+up[i],z])),{flip:false,pick:()=>F.CARPET,out:bin})
  loft([y,y+.2,y+.5,d.belt-.02].map((h,i)=>[-half,-.4,0,.4,half].map(x=>[x,h,front-.1*(i>1)])),{flip:true,pick:()=>F.CARPET,out:bin})
  for(const s of [-1,1])bin.add(F.RUBBER,brick([s*d.side,y+.008,d.wheel[2]-.12],[.42,.012,.52]))
}
function fittings(bin,body,d){
  const {house}=body,{v1}=body.spec.house,under=(x,z)=>body.roof(house.find(['z',z]),Math.abs(x)<.01?0:0)[1]
  const head=house.point(0,v1),lid=z=>under(0,z)-THICK
  // Mirror on its foot, with the sensors behind it and a pass for the car park.
  const mz=head[2]+.0,my=head[1]-.055
  bin.add(F.GLOSS_BLACK,brick([0,my+.03,mz-.035],[.09,.05,.07]))
  bin.add(F.PLASTIC,tube([[0,my+.03,mz-.01],[0,my-.005,mz+.045]],.008))
  bin.add(F.PLASTIC,pod([0,my-.015,mz+.06],[.24,.072,.036],.5,12,4))
  bin.add(F.WINDOW,brick([0,my-.015,mz+.0785],[.216,.054,.002]))
  // Visors lie against the lining, a lamp between them, handles over the doors.
  const vz=head[2]+.13,vy=lid(vz)-.012,tip=Math.atan2(lid(vz+.1)-lid(vz-.02),.12)
  for(const s of [-1,1]){
    bin.add(F.CREAM,brick([0,0,0],[.36,.018,.15]).turned(0,-tip).moved(s*.33,vy-.012,vz))
    bin.add(F.PLASTIC,tube([[s*.16,vy-.004,vz-.055],[s*.5,vy-.004,vz-.055]],.006))
  }
  const lz=head[2]+.3
  bin.add(F.GREY,brick([0,lid(lz)-.008,lz],[.15,.022,.13])).add(F.WHITE,brick([-.036,lid(lz)-.02,lz],[.05,.004,.06]),brick([.036,lid(lz)-.02,lz],[.05,.004,.06]))
  for(const z of d.handles??[]){
    const p=house.point(house.find(['z',z]),v1),x=p[0]-THICK-.02,h=p[1]-.012
    bin.add(F.CREAM,both(tube([[x,h+.012,z-.11],[x-.034,h-.014,z-.075],[x-.034,h-.014,z+.075],[x,h+.012,z+.11]],.0085,5,{})))
  }
}
// Shelf between the bench and the rear window, with speakers.
export function shelf(bin,{y,z0,z1,half,speakers=true}){
  loft([z0,mix(z0,z1,.5),z1].map(z=>steps(-1,1,4).map(t=>[t*half*(1-.12*(z-z0)/(z1-z0)),y,z])),{pick:()=>F.CARPET,out:bin})
  if(speakers)for(const s of [-1,1])bin.add(F.DARK_STEEL,lathe([[.088,0],[.08,.012],[0,.015]],12).moved(s*half*.6,y,mix(z0,z1,.5)))
  return bin
}
// ---- Things that people leave behind. Origin: between the front seats, on
// top of the console.
export const things=[
  // A paper cup, a phone in its holder, a folded newspaper.
  d=>{
    const bin=new Bin(),[y,z]=d.cup
    bin.add(F.WHITE,lathe([[0,-.04],[.029,-.04],[.029,-.04],[.038,.062]],10).moved(0,y,z)).add(F.WOOD,lathe([[.0335,-.012],[.0368,.036]],10).moved(0,y,z))
    bin.add(F.BLACK,lathe([[.04,.06],[.04,.068],[.034,.074],[0,.075]],10).moved(0,y,z))
    phone(bin,d);paper(bin,d,.36,.3)
    return bin
  },
  // Sunglasses and letters on the dashboard, a bottle, a bag on the seat.
  d=>{
    const bin=new Bin(),[y,z]=d.cup
    bin.add(F.CLEAR,lathe([[.03,-.04],[.032,.1],[.014,.14],[.014,.155]],9).moved(0,y,z)).add(F.BLUE,lathe([[.0325,.02],[.0325,.07]],9).moved(0,y,z),lathe([[.017,.15],[.017,.168],[0,.169]],12).moved(0,y,z))
    paper(bin,d,-.1,-.2)
    const [x,h,s]=d.seat
    bin.add(F.TINT,pod([x,h+.13,s-.12],[.34,.26,.17],.6,14,8)).add(F.LEATHER,tube([[x-.1,h+.23,s-.12],[x-.08,h+.33,s-.1],[x+.08,h+.33,s-.1],[x+.1,h+.23,s-.12]],.008),brick([x,h+.17,s-.205],[.2,.02,.01]))
    return bin
  },
  // Shopping on the seat, a fir-tree on the mirror, a phone.
  d=>{
    const bin=new Bin(),[x,h,s]=d.seat,[mx,my,mz]=d.mirror
    bin.add(F.WOOD,loft([0,.15,.3].map((y,i)=>[[-.14,-.09],[.14,-.09],[.14,.09],[-.14,.09]].map(([a,b])=>[x+a*(1+i*.02),h+y,s-.1+b])),{closed:true,flip:true,pick:()=>F.WOOD}).map.get(F.WOOD))
    bin.add(F.GREEN,pod([x-.05,h+.33,s-.1],[.1,.16,.09],.8,10,6)).add(F.SAND,pod([x+.06,h+.36,s-.1],[.07,.3,.07],.9,10,8)).add(F.RED,pod([x+.02,h+.31,s-.06],[.08,.08,.08],1,10,6))
    bin.add(F.BLACK,tube([[mx,my,mz],[mx+.004,my-.09,mz]],.0012,4))
    const fir=[[0,.045],[-.028,.0],[-.012,.002],[-.036,-.04],[.036,-.04],[.012,.002],[.028,0]],m=new Mesh()
    for(const side of [-1,1])for(let i=1;i<fir.length-1;i++)m.tri(...[fir[0],fir[i],fir[i+1]].map(([a,b])=>vertex([mx+a,my-.13+b,mz+side*.002],[0,0,side])))
    bin.add(F.GREEN,m)
    phone(bin,d)
    return bin
  }
]
function phone(bin,d){
  const [x,y,z]=d.phone
  bin.add(F.GLOSS_BLACK,brick([0,0,0],[.076,.156,.009]).turned(0,-.25).moved(x,y,z)).add(F.SCREEN,brick([0,0,.0048],[.068,.144,.0008]).turned(0,-.25).moved(x,y,z))
  bin.add(F.PLASTIC,tube([[x,y-.03,z-.01],[x,y-.09,z-.05]],.008),brick([x,y-.075,z],[.05,.012,.022]))
}
function paper(bin,{top},x,turn){
  const [y,z]=top(x)
  for(let i=0;i<3;i++)bin.add(i===1?F.CREAM:F.WHITE,brick([0,0,0],[.2-.02*i,.003,.14]).turned(1,turn+i*.21).moved(x+.012*i,y+.006+i*.004,z))
}
