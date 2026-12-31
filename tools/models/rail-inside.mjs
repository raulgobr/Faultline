import {block} from '../../src/game/automotive-mesh.js'
import {CAR,WALL} from '../../src/game/rail-shapes.js'
import {F,Work,band,beam,bolt,even,flat,frame,pipe,plate,rect,slab,soft,spread,toSide,tube,turned} from './rail-kit.mjs'
import {windowsOf} from './rail-car.mjs'

// What one sees through the windows. Lamps light the parts that are OWN at night, so
// lining and seats are shapes of their own.
const {WIDE,FLOOR,HEAD,LONG}=CAR,SIDES=[-1,1],UP=[0,1,0]

// The inner side of a wall, with frames around its windows and pictures above them.
export function lining(l,n,fine){
  const work=new Work(),h=l/2
  const holes=windowsOf(l,n).map(a=>soft(a.w-.02,.9,.09,a.x,2.475,fine?3:1))
  work.put(F.OWN,plate([[-h,FLOOR],[h,FLOOR],[h,3.0],[-h,3.0]],0,.012,{holes,back:false}))
  // The panel that leans in below the ceiling carries the frames of the pictures.
  const lean=band([[3.0,.012],[3.33,.2]],-h,h)
  work.put(F.OWN,lean)
  if(fine){
    for(const a of windowsOf(l,n))work.put(F.ALUMINIUM,frame(a.w+.05,.97,.11,.035,.0,.024,a.x,2.475,3))
    const n2=Math.max(2,Math.round(l/.72))
    even(l,n2).forEach((x,i)=>{
      const tilt=m=>m.turned(0,.517).moved(x,3.165,.116)
      work.put(F.ALUMINIUM,tilt(frame(.62,.3,.02,.014,-.002,.012)))
      work.put([F.CREAM,F.BLUE,F.WHITE,F.ORANGE,F.GREEN][(i*2+n)%5],tilt(plate(rect(.59,.27),0,.004,{back:false,rim:false})))
      work.put([F.RED,F.WHITE,F.BLUE,F.BLACK,F.CREAM][(i*2+n)%5],tilt(plate(rect(.2,.15,-.15,.01),0,.0055,{back:false,rim:false}).add(plate(rect(.24,.03,.13,.05),0,.0055,{back:false,rim:false}),plate(rect(.2,.02,.11,-.01),0,.0055,{back:false,rim:false}))))
    })
    work.put(F.DARK_STEEL,slab(-h,h,FLOOR,FLOOR+.12,.012,.022,'zxX'))
  }
  return new Work().add(work,m=>toSide(m,-1).moved(WIDE/2-.055,0,0)).parts
}

// A bench for six along the right wall: shells with a dip for each of them.
export function bench(fine){
  const work=new Work(),l=WALL-.12,seats=6,step=l/seats,x=1.34
  if(!fine){
    work.put(F.OWN,slab(x-.48,x,FLOOR+.38,FLOOR+.45,-l/2,l/2),slab(x-.07,x,FLOOR+.45,FLOOR+.95,-l/2,l/2))
    work.put(F.STEEL,slab(x-.42,x-.08,FLOOR+.02,FLOOR+.38,-l/2+.1,l/2-.1))
    return work.parts
  }
  // The outline of a shell: front lip, seat, back. Its sides rise a little.
  const shell=[[-.47,.36],[-.485,.4],[-.475,.43],[-.44,.44],[-.3,.425],[-.17,.42],[-.1,.44],[-.07,.5],[-.05,.7],[-.03,.9],[-.012,.94],[0,.94]]
  for(let i=0;i<seats;i++){
    const z=(i+.5-seats/2)*step,w=step/2-.008
    for(const [a,b,lift] of [[-w,-w+.045,1],[-w+.045,w-.045,0],[w-.045,w,-1]])for(let k=1;k<shell.length;k++){
      const at=(j,edge)=>{
        const [p,q]=shell[j],up=edge?.022:0
        return [x+p-(j>6?up:0),FLOOR+q+(j<7&&j>1?up:0)]
      },e0=lift>0,e1=lift<0,[ax,ay]=at(k-1,e0),[bx,by]=at(k,e0),[cx,cy]=at(k,e1),[dx,dy]=at(k-1,e1)
      const u=[bx-ax,by-ay],len=Math.hypot(...u)||1,nrm=[-u[1]/len,u[0]/len,-lift*.3]
      const v=(px,py,pz)=>[px,py,pz,...nrm,pz,py,pz,py]
      const mesh=slab(0,0,0,0,0,0,'xXyYzZ')
      mesh.quad(v(ax,ay,z+a),v(bx,by,z+a),v(cx,cy,z+b),v(dx,dy,z+b))
      work.put(F.OWN,mesh)
    }
  }
  work.put(F.STEEL,pipe([x-.4,FLOOR+.35,-l/2],[x-.4,FLOOR+.35,l/2],.02,7),slab(x-.36,x-.02,FLOOR+.02,FLOOR+.36,-l/2+.15,l/2-.15,'yY'))
  for(const z of even(l-.4,3))work.put(F.STEEL,flat([x-.42,FLOOR+.34,z],[x-.1,FLOOR+.12,z],.03,.02))
  // Screens at both ends, a bent tube around a pane.
  for(const s of SIDES){
    const z=s*(WALL/2-.035)
    work.put(F.STEEL,tube([[x-.5,FLOOR+.04,z],[x-.5,FLOOR+1.32,z],[x-.46,FLOOR+1.4,z],[x-.02,FLOOR+1.4,z]],.017,8))
    work.put(F.GREY,slab(x-.48,x-.02,FLOOR+.36,FLOOR+.98,z-.005,z+.005))
  }
  return work.parts
}

// Poles, bars and straps in the whole car, and the covers of the lamps.
export function bars(fine){
  const work=new Work(),l=LONG-1.2,top=3.38
  for(const z of [-4.75,-2.9,-1.1,1.1,2.9,4.75])work.put(F.STEEL,pipe([0,FLOOR+.03,z],[0,top,z],fine?.019:.022,fine?10:4))
  for(const x of [-.72,.72])work.put(F.STEEL,pipe([x,2.94,-l/2],[x,2.94,l/2],fine?.017:.02,fine?8:4))
  if(!fine)return work.parts
  for(const z of [-4.75,-2.9,-1.1,1.1,2.9,4.75])for(const [y,d] of [[FLOOR+.036,1],[top,-1]])work.put(F.STEEL,turned([0,y,z],[0,d,0],[[.05,0],[.05,.008],[.026,.02]],10))
  for(const x of [-.72,.72]){
    for(const z of even(l,8))work.put(F.STEEL,pipe([x,2.94,z],[x,top,z],.012,6))
    // Straps: a loop of webbing with a grip.
    for(const z of even(l,22)){
      const sway=Math.sin(z*7.3+x)*.03
      work.put(F.WHITE,beam([x-.0,2.93,z],[x+sway*.3,2.79,z],rect(.028,.012)),
        tube([[x+sway*.3,2.79,z],[x+sway,2.71,z-.055],[x+sway,2.68,z-.05],[x+sway,2.68,z+.05],[x+sway,2.71,z+.055],[x+sway*.3,2.79,z]],.009,5))
    }
  }
  for(const x of [-.62,.62])for(const z of even(l-.4,9))work.put(F.ALUMINIUM,slab(x-.13,x+.13,top-.085,top-.06,z-.012,z+.012))
  // A grille along the middle of the ceiling.
  for(let i=0;i<5;i++)work.put(F.DARK_STEEL,slab(-.12+i*.06-.006,-.12+i*.06+.006,top-.03,top-.015,-l/2,l/2,'Y'))
  return work.parts
}
