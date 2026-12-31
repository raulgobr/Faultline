import {Mesh,vertex,sweep,strip,round,pod,block,lathe,merge,steps,mix,smooth,unit,cross} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'

// Seats, belts and the small pieces every cabin shares. Metres, the nose of
// the car at -z. A seat is drawn around the head of whoever sits in it: the
// middle of the skull is the origin.

// Collects meshes by finish, which is what the baker wants.
export class Bin{
  constructor(){this.map=new Map()}
  add(finish,...meshes){
    if(!this.map.has(finish))this.map.set(finish,new Mesh())
    this.map.get(finish).add(...meshes)
    return this
  }
  take(bin,edit=m=>m){
    for(const [finish,mesh] of bin.map)this.add(finish,edit(mesh))
    return this
  }
  get parts(){return [...this.map]}
  get triangles(){return this.parts.reduce((n,[,m])=>n+m.triangles,0)}
}
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
// A skin over rows of points. Normals come from the neighbours. `pick` names
// the finish of a column, so one seat has leather bolsters and a cloth middle.
export function loft(rows,{closed=false,flip=false,pick=()=>F.OWN,out=new Bin()}={}){
  const m=rows[0].length,n=rows.length,at=(i,j)=>rows[Math.min(n-1,Math.max(0,i))][closed?(j+m)%m:Math.min(m-1,Math.max(0,j))]
  const grid=rows.map((row,i)=>row.map((p,j)=>{
    const normal=unit(...cross(minus(at(i+1,j),at(i-1,j)),minus(at(i,j+1),at(i,j-1))))
    return vertex(p,flip?normal.map(x=>-x):normal,j/m,i/n)
  }))
  const meshes=new Map()
  for(let j=0;j<(closed?m:m-1);j++){
    const finish=pick(j)
    if(!meshes.has(finish))meshes.set(finish,new Mesh())
    for(let i=0;i<n-1;i++)meshes.get(finish).quad(grid[i][j],grid[i+1][j],grid[i+1][(j+1)%m],grid[i][(j+1)%m])
  }
  for(const [finish,mesh] of meshes)out.add(finish,mesh)
  return out
}
export const tube=(points,r,n=6,o={caps:true})=>sweep(points.map((p,i)=>{
  const q=points[i+1]??points[i-1],d=unit(...minus(q,p)),side=Math.abs(d[1])>.9?[1,0,0]:[0,1,0]
  return vertex(p,unit(...cross(cross(d,side),d)))
}),round(r,n),o)

// A plain box for small things: a bevel would cost four times the triangles.
export const brick=([x,y,z],[w,h,d])=>{
  const mesh=new Mesh(),half=[w/2,h/2,d/2],c=[x,y,z]
  for(let k=0;k<3;k++)for(const s of [-1,1]){
    const i=(k+1)%3,j=(k+2)%3,n=[0,0,0];n[k]=s
    const at=(a,b)=>{const q=[...c];q[k]+=s*half[k];q[i]+=a*half[i];q[j]+=b*half[j];return vertex(q,n,.5+a*.5,.5+b*.5)}
    mesh.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1))
  }
  return mesh
}

// Half a cushion seen from the end: across, thickness. A groove with a seam
// parts the soft middle from the bolster, which stands out and holds the body.
const HALF=[[0,.05],[.62,.05],[.65,.034],[.69,.062],[.83,.099],[1,.05],[1.02,0]]
const profile=(w,lift)=>{
  const right=HALF.map(([x,d],i)=>[x*w,i>2&&i<6?mix(.055,d,lift):d])
  return [...right.slice(1).reverse().map(([x,d])=>[-x,d]),...right]
}
const SEAMS=new Set([3,4,7,8]),MIDDLE=new Set([5,6])
const front=j=>SEAMS.has(j)?F.GAP:MIDDLE.has(j)?F.OWN:F.LEATHER
// `line` runs up the back or along the cushion: [y, z, half width, bolster].
function pad(line,out,flip=false){
  const normalOf=slope(line,flip)
  const rows=line.map(([y,z,w,lift],i)=>{
    const [ny,nz]=normalOf(i)
    return profile(w,lift).map(([x,d])=>[x,y+ny*d,z+nz*d])
  })
  loft(rows,{pick:front,flip,out})
}
const slope=(line,flip)=>i=>{
  const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],y=b[0]-a[0],z=b[1]-a[1],l=Math.hypot(y,z)||1
  return flip?[-z/l,y/l]:[z/l,-y/l]
}
const BACK=[[-.8,.02,.19,.3],[-.78,.05,.235,.7],[-.68,.075,.25,1],[-.54,.105,.255,1],[-.4,.14,.255,1],[-.28,.165,.245,.8],[-.17,.182,.215,.45],[-.125,.19,.17,.1],[-.115,.215,.15,0]]
const SEAT=[[-.79,.1,.22,.3],[-.8,.02,.25,.6],[-.802,-.12,.265,.9],[-.79,-.28,.27,1],[-.775,-.42,.265,.8],[-.775,-.5,.25,.35],[-.8,-.545,.24,.1],[-.86,-.55,.235,0]]
// `raise` lifts the headrest, `van` sits upright and has an armrest.
export function frontSeat({side=1,upright=false,arms=false}={}){
  const bin=new Bin(),back=upright?BACK.map(([y,z,w,l],i)=>[y,mix(.1,z,.55)+(i?0:-.01),w,l]):BACK
  pad(back,bin)
  pad(SEAT,bin,true)
  // The hard shell behind the backrest with its map pocket.
  const shell=back.slice(1,-1).map(([y,z,w])=>steps(-1,1,5).map(t=>[t*w*1.01,y,z+.075+.022*(1-t**4)]))
  loft(shell,{flip:true,pick:()=>F.PLASTIC,out:bin})
  for(const s of [-1,1])loft(back.slice(1,-1).map(([y,z,w])=>[[s*w*1.01,y,z+.075],[s*w*1.03,y,z]]),{flip:s>0,pick:()=>F.PLASTIC,out:bin})
  bin.add(F.CARPET,brick([0,-.56,back[3][1]+.105],[.36,.24,.012])).add(F.LEATHER,brick([0,-.44,back[3][1]+.111],[.35,.012,.012]))
  // Headrest on two posts.
  const z=back.at(-2)[1]-.012
  bin.add(F.LEATHER,pod([0,.012,z],[.275,.185,.105],.52,12,6))
  bin.add(F.GAP,pod([0,.012,z+.002],[.281,.006,.11],.52,12,2))
  for(const s of [-1,1])bin.add(F.CHROME,tube([[s*.062,-.14,z+.008],[s*.062,-.05,z]],.0065))
  // Base with the lever, the buckle on its stalk.
  bin.add(F.PLASTIC,brick([0,-.88,-.2],[.44,.12,.62]),brick([side*-.262,-.8,-.18],[.025,.075,.42]))
  bin.add(F.DARK_STEEL,...[-1,1].map(s=>brick([s*.19,-.945,-.18],[.05,.03,.72])))
  bin.add(F.BLACK,brick([side*.262,-.735,.0],[.028,.11,.05]))
  bin.add(F.RED,brick([side*.262,-.678,-.004],[.02,.008,.028]))
  if(arms)for(const s of [-1,1])bin.add(F.LEATHER,pod([s*.275,-.5,-.07],[.06,.055,.32],.5,8,4))
  return bin
}
// The bench behind: `width` across all three places.
export function bench({width,heads=[-1,1],split=.2}){
  const bin=new Bin(),w=width/2
  const row=(line,flip)=>{
    const normal=slope(line,flip)
    // Two hollows to sit in, a flat place between them, a seam at each border.
    const xs=[-1,-.92,-.6,-.3,-.222,-.205,.205,.222,.3,.6,.92,1]
    loft(line.map(([y,z,,lift],i)=>xs.map(t=>{
      const a=Math.abs(t),hollow=a>.24&&a<.96?.034*Math.sin((a-.24)/.72*Math.PI):0,seam=0
      const [ny,nz]=normal(i),d=.075-hollow*lift-seam-(a>.97?.05:0)
      return [t*w,y+ny*d,z+nz*d]
    })),{pick:j=>j===4||j===6?F.GAP:j>1&&j<9?F.OWN:F.LEATHER,flip,out:bin})
  }
  row([[-.8,.0,0,.2],[-.74,.06,0,.8],[-.6,.1,0,1],[-.44,.15,0,1],[-.3,.185,0,.8],[-.2,.205,0,.3],[-.175,.235,0,0],[-.175,.33,0,0]])
  row([[-.76,.1,0,.3],[-.775,-.05,0,.8],[-.77,-.25,0,1],[-.755,-.4,0,.7],[-.775,-.47,0,.2],[-.84,-.485,0,0]],true)
  for(const h of heads){
    const x=h*w*.56
    bin.add(F.LEATHER,pod([x,-.055,.2],[.26,.15,.095],.52,12,5))
    for(const s of [-1,1])bin.add(F.CHROME,tube([[x+s*.06,-.2,.215],[x+s*.06,-.11,.205]],.006))
  }
  // Buckles between the places, and the belts that lie over the backrest.
  for(const x of [-w*.2,w*.2,-w*.12])bin.add(F.BLACK,brick([x,-.72,-.02],[.025,.07,.045])),bin.add(F.RED,brick([x,-.684,-.022],[.018,.006,.026]))
  for(const s of [-1,1])bin.add(F.BLACK,sweep([[s*w*.86,-.17,.24],[s*w*.84,-.2,.125],[s*w*.8,-.42,.072],[s*w*.72,-.68,-.02]].map(p=>vertex(p,[0,.3,-1])),strip(.045,.006)))
  return bin
}
// A belt that nobody wears hangs from the pillar down to the sill.
export const looseBelt=(top,foot)=>{
  const s=Math.sign(top[0]),line=[top,[mix(top[0],foot[0],.5)-s*.006,mix(top[1],foot[1],.5),mix(top[2],foot[2],.5)-.012],foot]
  return new Bin().add(F.BLACK,sweep(line.map(p=>vertex(p,[-s,0,-.25])),strip(.046,.002)),brick([top[0],top[1]+.01,top[2]],[.02,.06,.07]))
    .add(F.CHROME,brick([mix(top[0],foot[0],.45)-s*.012,mix(top[1],foot[1],.45),mix(top[2],foot[2],.45)-.012],[.008,.05,.036]))
}
const rim=(r,fat,n,m)=>loft(steps(0,Math.PI*2,n).map(a=>steps(0,Math.PI*2,m).slice(0,-1).map(b=>{
  const f=fat(a),out=r+f*Math.cos(b)
  return [out*Math.sin(a),f*1.1*Math.sin(b),out*Math.cos(a)]
})),{closed:true,flip:false}).map.get(F.OWN)
// Rim, three spokes, the cushion of the air bag and its buttons. The axle is
// the local z axis, the driver looks at it from +z.
export function steeringWheel(r=.185){
  const bin=new Bin()
  const flat=m=>m.turned(0,Math.PI/2)
  // Thicker where the hands lie, with a seam on the inside.
  const fat=a=>.0155+.0028*Math.max(0,1-(Math.min(Math.abs(a-1.45),Math.abs(a-4.83))/.55)**4)
  bin.add(F.LEATHER,flat(rim(r,fat,30,6)))
  bin.add(F.CHROME,flat(lathe([[r-.0172,-.0022],[r-.0172,.0022]],30,{inward:true})))
  const spoke=(x0,y0,x1,y1,w)=>loft(steps(0,1,2).map(t=>{
    const x=mix(x0,x1,t),y=mix(y0,y1,t),l=Math.hypot(x1-x0,y1-y0),nx=-(y1-y0)/l,ny=(x1-x0)/l,k=w*(1+.5*(1-t)**2)
    return [[x-nx*k,y-ny*k,-.012],[x-nx*k*.9,y-ny*k*.9,.006-.014*t],[x+nx*k*.9,y+ny*k*.9,.006-.014*t],[x+nx*k,y+ny*k,-.012]]
  }),{flip:true,pick:()=>F.PLASTIC})
  bin.take(spoke(.05,.0,r-.01,.012,.02)).take(spoke(-.05,0,-r+.01,.012,.02)).take(spoke(0,-.05,0,-r+.01,.024))
  bin.add(F.ALUMINIUM,brick([0,-r*.62,.0],[.03,.05,.012]),...[-1,1].map(s=>brick([s*r*.6,.004,.003],[.062,.026,.01])))
  bin.add(F.GLOSS_BLACK,...[-1,1].flatMap(s=>[-1,0,1].map(i=>brick([s*(r*.6+i*.018),.004,.009],[.013,.017,.004]))))
  bin.add(F.LEATHER,pod([0,-.004,.004],[.15,.125,.06],.55,14,5))
  bin.add(F.GAP,pod([0,-.004,.0],[.156,.131,.03],.55,14,2))
  bin.add(F.CHROME,flat(lathe([[.017,.036],[.02,.038],[.023,.0355]],12)).moved(0,.012,0),brick([0,.012,.0365],[.03,.0035,.003]))
  // The boss behind it.
  bin.add(F.PLASTIC,flat(lathe([[.04,-.05],[.05,-.02],[.05,-.005]],10)))
  return bin
}
export {merge,smooth}
