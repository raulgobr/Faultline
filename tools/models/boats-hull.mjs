import {sheet,steps,unit} from '../../src/game/automotive-mesh.js'
import {TAU} from '../../src/game/common.js'
import {railBeam,railHeight,waterBeam} from '../../src/game/hull-mesh.js'
import {Mesh,brick,corner,merge,slab,tube} from './boats-kit.mjs'

// A steel hull on the lines of hull-mesh.js, so that it lies where shots and
// feet meet it, with what plating has in close-up: a knuckle, dents between the
// frames, weld seams, a rail and brackets behind the bulwark.
const BULWARK=.18
export const rake=(u,v)=>u-(u>0?.055*(1-v)*(u/.5)**3:0)

export class Lines{
  // `knuckle` is the height of the fold as a share of the side, `frames` the
  // metres between two frames, `dent` how far the plating sinks between them.
  constructor({length,beam,low,line,top,knuckle=.62,dent=.0045,frames=.62}){
    Object.assign(this,{length,beam,low,line,top,knuckle,dent,frames})
  }
  railY(u){return this.line+(railHeight(u)+.5)*(this.top-this.line)}
  deckY(x){return this.line+(railHeight(x/this.length)-BULWARK*.97+.5)*(this.top-this.line)}
  // Half of the beam at a height v, 0 at the water line and 1 at the rail.
  half(u,v){
    const a=waterBeam(u),b=railBeam(u),k=this.knuckle
    return (v<k?a+(b*.975-a)*(Math.max(0,v)/k)**1.35:b*(.975+.025*(v-k)/(1-k)))*this.beam
  }
  inner(x){return Math.max(.02,railBeam(x/this.length)*this.beam-.1)}
  side(u,v,s=1,lift=0){
    const x=rake(u,v)*this.length,y=this.line+(railHeight(u)+.5)*(this.top-this.line)*v
    const wave=this.dent*Math.sin(Math.PI*x/this.frames)**2*Math.sin(Math.PI*Math.min(1,v/this.knuckle))**2
    return [x,y,s*(this.half(u,v)-wave+lift)]
  }
  // Where the side is at a place along the boat and a height above the water.
  at(x,y,s=1,lift=0){
    let u=x/this.length,v=0
    for(let i=0;i<4;i++){
      v=(y-this.line)/((railHeight(u)+.5)*(this.top-this.line))
      u=Math.min(.5,x/this.length+(u>0?.055*(1-v)*(Math.min(u,.5)/.5)**3:0))
    }
    const h=.004,p=this.side(u,v,s),a=this.side(Math.min(.5,u+h),v,s),b=this.side(u-h,v,s),c=this.side(u,v+h,s),d=this.side(u,v-h,s)
    const e=a.map((q,k)=>q-b[k]),f=c.map((q,k)=>q-d[k])
    const n=unit(...[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]].map(q=>q*s))
    return {p:p.map((q,k)=>q+n[k]*lift),n}
  }
  // Bend something flat onto the plating: x to the right, y the height over the
  // water, z away from the hull. Letters stay readable on both sides.
  drape(mesh,s,x){
    return mesh.map(w=>{
      const {p,n}=this.at(x+s*w[0],w[1],s,w[2]),t=unit(n[2]*1,0,-n[0]),along=t[0]*s<0?t.map(q=>-q):t
      const up=[n[1]*along[2]-n[2]*along[1],n[2]*along[0]-n[0]*along[2],n[0]*along[1]-n[1]*along[0]],[a,b,c]=[w[3],w[4],w[5]]
      for(let k=0;k<3;k++){w[k]=p[k];w[3+k]=along[k]*a+up[k]*b+n[k]*c}
    })
  }
  plating(fine){
    const us=fine?[...steps(-.5,.38,Math.round(this.length*.88/this.frames*1.3)),...steps(.38,.5,10).slice(1)]:[-.5,-.4,-.2,0,.12,.22,.31,.38,.44,.48,.5]
    const k=this.knuckle,vs=fine?[0,.14,.31,.48,k,k,.8,1]:[0,.3,k,k,1]
    return merge(...[1,-1].map(s=>sheet(us,vs,(u,v)=>this.side(Math.min(.5,Math.max(-.5,u)),v,s),{flip:s<0})))
  }
  // The flat stern, up to the rail.
  transom(from=0,to=1,x=-.5,back=false){
    const mesh=new Mesh(),n=[back?1:-1,0,0],rows=[0,.2,.45,this.knuckle,1].filter(v=>v>=from&&v<=to)
    const p=(v,s)=>{const [a,b,c]=this.side(-.5,v,s);return corner([x*this.length,b,c],n,c,b)}
    for(let i=1;i<rows.length;i++)mesh.quad(p(rows[i-1],-1),p(rows[i-1],1),p(rows[i],1),p(rows[i],-1))
    return mesh
  }
  // The inside of the bulwark, from the deck to the rail.
  bulwark(fine,thick=.07){
    const us=fine?steps(-.497,.485,48):[-.497,-.2,.1,.25,.36,.44,.485]
    const z=u=>Math.max(.01,railBeam(u)*this.beam-thick),inside=s=>sheet(us,[0,1],(u,v)=>{
      const q=Math.min(.5,Math.max(-.5,u)),x=q*this.length*.99
      return [x,this.deckY(q*this.length)*(1-v)+this.railY(q)*v,s*z(q)]
    },{flip:s>0})
    const stern=new Mesh(),x=-.5*this.length+thick,a=z(-.5),y=[this.deckY(-this.length/2),this.railY(-.5)],n=[1,0,0]
    stern.quad(corner([x,y[0],a],n),corner([x,y[0],-a],n),corner([x,y[1],-a],n),corner([x,y[1],a],n))
    return merge(inside(1),inside(-1),stern)
  }
  // The line of the rail from the stern to the bow on one side.
  rail(s,n=40,lift=0,inset=.035,to=.497){
    return steps(-.5,to,n).map(u=>[u*this.length,this.railY(u)+lift,s*Math.max(.0,railBeam(u)*this.beam-inset)])
  }
  cap(fine,width=.13,high=.045){
    const n=fine?24:9,mesh=new Mesh()
    for(const s of [1,-1]){
      const path=this.rail(s,n),w=width/2
      const ring=path.map((p,i)=>{
        const a=path[Math.max(0,i-1)],b=path[Math.min(n,i+1)],t=unit(b[0]-a[0],0,b[2]-a[2]),out=[-t[2]*-s,0,t[0]*s]
        const at=(q,y,m)=>corner([p[0]+out[0]*q,p[1]+y,p[2]+out[2]*q],unit(out[0]*m[0],m[1],out[2]*m[0]),i,q)
        return [at(-w,0,[-1,-.2]),at(-w,high*.6,[-1,.4]),at(-w*.7,high,[-.4,1]),at(w*.7,high,[.4,1]),at(w,high*.6,[1,.4]),at(w,0,[1,-.2])]
      })
      for(let i=0;i<n;i++)for(let k=0;k<5;k++)mesh.quad(ring[i][k],ring[i+1][k],ring[i+1][k+1],ring[i][k+1])
    }
    const z=railBeam(-.5)*this.beam-.035
    mesh.add(brick([-.5*this.length,this.railY(-.5)+high/2,0],[width,high,z*2+width*.6]))
    return mesh
  }
  // A bar that runs along the side at one height.
  strake(s,from,to,y,r,sides=8,flat=.8,step=1){
    const n=Math.max(2,Math.round((to-from)/step))
    return tube(steps(from,to,n).map(x=>this.at(x,typeof y==='function'?y(x):y,s,r*(flat-.35)).p),r,sides)
  }
  seams(s,every=1.9){
    const mesh=new Mesh(),bead=points=>mesh.add(tube(points,.0075,3,{caps:false}))
    for(let x=-this.length/2+every;x<this.length*.42;x+=every)bead(steps(0,1,4).map(v=>this.at(x,this.line+.02+v*(this.railY(x/this.length)-this.line-.04),s).p))
    for(const share of [.36])bead(steps(-.495,.46,22).map(u=>this.side(u,share,s)))
    return mesh
  }
  // Brackets that hold the bulwark up.
  stays(every=1.25){
    const mesh=new Mesh()
    for(let x=-this.length*.47;x<this.length*.4;x+=every)for(const s of [1,-1]){
      const y=this.deckY(x),top=this.railY(x/this.length)-y,z=this.inner(x)
      for(const n of [-1,1])mesh.quad(...[[0,0],[-.26,0],[-.05,top],[0,top]].map(([a,b])=>corner([x+n*.006,y+b,s*(z+.03+a)],[n,0,0],a,b)))
      mesh.quad(...[[-.006,-.26,0],[.006,-.26,0],[.006,-.05,top],[-.006,-.05,top]].map(([a,b,c])=>corner([x+a,y+c,s*(z+.03+b)],unit(0,.35,-s))))
    }
    return mesh
  }
  deck(fine){
    const us=fine?steps(-.497,.485,40):[-.497,-.2,.1,.25,.36,.44,.485],mesh=new Mesh(),n=[0,1,0]
    const p=(u,s)=>corner([u*this.length*.99,this.deckY(u*this.length),s*Math.max(.01,railBeam(u)*this.beam-.06)],n,u*this.length,s*railBeam(u)*this.beam)
    for(let i=1;i<us.length;i++)mesh.quad(p(us[i-1],1),p(us[i],1),p(us[i],-1),p(us[i-1],-1))
    return mesh
  }
  // A mat on the deck between x0..x1 and z0..z1, clipped to the outline.
  pad(x0,x1,z0,z1,lift=.006,margin=.16){
    const mesh=new Mesh(),n=[0,1,0],count=Math.max(1,Math.ceil((x1-x0)/.7)),cut=.05
    const xs=[x0,x0+cut,...steps(x0+cut,x1-cut,count).slice(1),x1]
    const p=(x,z)=>{const w=this.inner(x)-margin;return corner([x,this.deckY(x)+lift,Math.max(-w,Math.min(w,z))],n,x,z)}
    xs.forEach((x,i)=>{
      if(!i)return
      const a=xs[i-1],e=q=>q===x0||q===x1?cut:0
      mesh.quad(p(a,z0+e(a)),p(x,z0+e(x)),p(x,z1-e(x)),p(a,z1-e(a)))
    })
    return mesh
  }
}
// Water and rust run down the plating in thin threads of uneven length. Flat,
// y is the height.
export function streak(y,length,width,seed=1){
  const mesh=new Mesh(),n=Math.max(3,Math.min(9,Math.round(width/.045)))
  for(let i=0;i<n;i++){
    const f=k=>((seed*7.13+i*3.71+k*1.93+i*i*.37)%1+1)%1,x=((i+f(1))/n-.5)*width,l=length*(.2+.8*f(2)**2),w=.006+.011*f(3)
    const at=(a,b)=>corner([x+a,b,.0075+i*.0004],[0,0,1],a,b)
    mesh.quad(at(-w,y),at(-w*.7,y-l*.5),at(w*.7,y-l*.5),at(w,y))
    mesh.tri(at(-w*.7,y-l*.5),at(0,y-l),at(w*.7,y-l*.5))
  }
  return mesh
}
// A sheet between two slanting lines from y0 to y1: the stripes of a livery. It
// leans towards the bow, which is where +x goes for s 1 and -x for s -1.
export function slash(s,x0,width,lean,y0,y1,z,rows=16,cols=4){
  return sheet(steps(0,1,cols),steps(0,1,rows),(u,v)=>[s*(x0+u*width+lean*v),y0+(y1-y0)*v,z],{flip:s<0})
}
export const disc=(r,z=0,n=20)=>slab(Array.from({length:n},(_,i)=>[Math.cos(i*TAU/n)*r,Math.sin(i*TAU/n)*r]),z,z)
