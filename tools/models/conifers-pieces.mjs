import {FINISH as F} from '../../src/game/finishes.js'
import {seeded} from '../../src/game/common.js'
import {Mesh,cross,sheet,steps,unit,vertex} from '../../src/game/automotive-mesh.js'
import {bitMeshes} from '../../src/game/forest-mesh.js'

// What is left where a tree breaks. All pieces lie along Y in a box that the game
// stretches: brokenParts() and logParts() in src/game/forest-models.js say how.
const TAU=Math.PI*2
const at=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r]
const flat=(a,b,c)=>{
  const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]]
  return unit(...cross(u,v))
}
// A sheared sliver: three or four sides, thin at the tip, a little twisted.
function sliver(mesh,foot,tip,wide,thick,turn){
  const c=Math.cos(turn),s=Math.sin(turn),ring=(p,k)=>[[-1,-1],[1,-1],[1.1,.8],[-.9,1]].map(([x,z])=>[p[0]+(x*wide*c-z*thick*s)*k,p[1],p[2]+(x*wide*s+z*thick*c)*k])
  const mid=foot.map((x,i)=>x+(tip[i]-x)*.55),low=ring(foot,1),high=ring([mid[0]+wide*.25*s,mid[1],mid[2]-wide*.25*c],.72)
  const heart=[(foot[0]+tip[0])/2,(foot[1]+tip[1])/2,(foot[2]+tip[2])/2]
  const face=(...p)=>{
    let n=flat(p[0],p[1],p[2])
    if(n[0]*(p[0][0]-heart[0])+n[1]*(p[0][1]-heart[1])*.1+n[2]*(p[0][2]-heart[2])<0)n=n.map(x=>-x)
    const v=p.map((q,i)=>vertex(q,n,i%2,q[1]))
    mesh.tri(v[0],v[1],v[2])
    if(v[3])mesh.tri(v[0],v[2],v[3])
  }
  for(let k=0;k<4;k++){
    const l=(k+1)%4
    face(low[k],low[l],high[l],high[k])
    face(high[k],high[l],tip)
  }
}
// The torn end of a stem of radius .5. Fibres hold longest on one side.
const TALL=2.16
function torn(){
  const rng=seeded(51),mesh=new Mesh(),foot=.16
  const rough=(r,a)=>foot+.10*Math.sin(a*3+1)*r+.17*Math.abs(Math.sin(a*8+r*9))*(.3+r)+.10*Math.sin(r*23+a*2)
  mesh.add(sheet(steps(0,TAU,22),steps(.02,.47,5),(a,r)=>at(a,r,rough(r,a)-TALL/2),{up:true}))
  mesh.add(sheet(steps(0,TAU,22),[0,1],(a,t)=>at(a,.47,(t?rough(.47,a):0)-TALL/2),{flip:true}))
  for(let i=0;i<46;i++){
    const a=i*2.39996,r=.455*Math.sqrt((i+.6)/46),side=.5+.5*Math.cos(a-.7),long=(.28+1.35*rng()**2.4)*(.45+.85*side*side)
    const lean=.10+.10*rng(),p=at(a,r,foot-.08-TALL/2),wide=.030+.055*rng()
    sliver(mesh,p,[p[0]*(1+lean*.6)+.05*(rng()-.5),Math.min(TALL/2,p[1]+.08+long),p[2]*(1+lean*.6)+.05*(rng()-.5)],wide,wide*.38,a+TAU/4+(rng()-.5)*.8)
  }
  return {name:'tornWood',box:{p:[0,0,0],s:[1,TALL,1]},parts:[[F.STRAW,mesh]],shade:{reach:.25,strength:.9},open:true}
}
// A clean cut with its rings, and the strip that broke when the tree went over.
function sawn(){
  const rng=seeded(77),high=.25,rings=new Mesh(),strip=new Mesh()
  const ringed=(a,r)=>[3+r*2,a/TAU]
  rings.add(sheet(steps(0,TAU,28),[0,.12,.25,.38,.47,.49],(a,r)=>at(a,r,high/2-(r>.48?.014:0)),{up:true,uv:ringed}))
  rings.add(sheet(steps(0,TAU,28),[0,1],(a,t)=>at(a,.49,high/2-.014-(t?0:high-.014)),{flip:true,uv:a=>[3.98,a/TAU]}))
  for(let i=0;i<15;i++){
    const x=-.40+.80*i/14,z=.17+.03*(rng()-.5)
    if(Math.hypot(x,z)>.46)continue
    sliver(strip,[x,high/2-.02,z],[x+.02*(rng()-.5),high/2+.05+.20*rng()**2,z+.02*(rng()-.5)],.030,.012,(rng()-.5)*.5)
  }
  return {name:'sawnWood',box:{p:[0,0,0],s:[1,high,1]},parts:[[F.OWN,rings],[F.STRAW,strip]],shade:false}
}
// A piece of a stem without its ends, with the bark that the kind wears.
function log(name,finish,rough){
  const mesh=sheet(steps(0,TAU,18),steps(-.5,.5,6),(a,y)=>{
    const wave=rough*(Math.sin(a*3+y*7)+.7*Math.sin(a*7-y*13+1)+.5*Math.sin(a*11+y*31))
    return at(a,.48*(1+wave),y)
  },{flip:true})
  return {name,box:{p:[0,0,0],s:[1,1,1]},parts:[[finish,mesh]],shade:false,open:true}
}
function* splinters(){
  for(const [name,seed,count] of [['woodSplinterA',11,3],['woodSplinterB',29,5]]){
    const rng=seeded(seed),mesh=new Mesh()
    for(let i=0;i<count;i++){
      const x=(i/(count-1)-.5)*.7,long=.6+.4*rng(),mid=(rng()-.5)*(1-long)
      sliver(mesh,[x,mid,0],[x*.8+.1*(rng()-.5),mid+long*.5,.2*(rng()-.5)],.17+.10*rng(),.22+.1*rng(),(rng()-.5)*.6)
      sliver(mesh,[x,mid+.02,0],[x*1.1+.1*(rng()-.5),mid-long*.5,.2*(rng()-.5)],.17+.10*rng(),.22+.1*rng(),(rng()-.5)*.6)
    }
    yield {name,box:{p:[0,0,0],s:[1,1,1]},parts:[[F.STRAW,mesh]],shade:false}
  }
}
export function* pieces(){
  yield torn()
  yield sawn()
  yield log('roughLog',F.BARK,.014)
  yield log('birchLog',F.BARK_BIRCH,.007)
  yield log('smoothLog',F.BARK_SMOOTH,.006)
  yield log('burntLog',F.CHARCOAL,.022)
  yield* splinters()
  yield* bitMeshes()
}
