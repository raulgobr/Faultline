// The hull of a ship in the unit box that every instanced mesh uses: the bow at
// x +.5, the keel at y -.5, the beam along z. Three shapes share one plan and
// fit on each other when they get the same place and size.
//   shipKeel  below the water line, narrower towards the bottom
//   shipSide  plating with a flare at the bow, the sheer of the rail and the
//             inside of the bulwark
//   shipDeck  the deck between the bulwarks
// The cutter and the motor boat have the same lines and a model of their own,
// see tools/models/boats.mjs. The value is the plain shape behind it.
export const HULLS={shipKeel:'shipKeel',shipSide:'shipSide',cutterKeel:'shipKeel',cutterSide:'shipSide',motorboatKeel:'shipKeel',motorboatSide:'shipSide'}
const {abs,max,sqrt,sign}=Math
const STATIONS=[-.5,-.42,-.3,-.12,.06,.16,.24,.31,.37,.42,.455,.48,.495,.5]
// Height of the bulwark and of the rail at the bow over the rail amidships.
const BULWARK=.18,SHEER=.2

const taper=(u,from,power)=>u<from?1:1-((u-from)/(.5-from))**power
// Half of the beam at the water line and at the rail.
export const waterBeam=u=>max(.004,.5*taper(u,.04,1.75)*(u<-.3?1-.7*(-.3-u)**1.2:1))
export const railBeam=u=>max(.012,.5*taper(u,.16,2.5)*(u<-.3?1-.35*(-.3-u)**1.2:1))
export const railHeight=u=>.5-SHEER*(1-max(0,(u-.02)/.48)**1.7)+(u<-.2?.05*(-.2-u)/.3:0)
// Half of the beam at the height v, 0 at the water line and 1 at the rail. The
// flare is hollow: most of it happens near the top.
export const beamAt=(u,v)=>waterBeam(u)+(railBeam(u)-waterBeam(u))*max(0,v)**1.6
// The stem leans forward.
const rake=(u,v)=>u-(u>0?.055*(1-v)*(u/.5)**3:0)

class Skin{
  constructor(){this.out=[]}
  tri(a,b,c){
    for(const [p,n] of [a,b,c])this.out.push(...p,...n,p[0]+.5,p[1]+.5)
  }
  quad(a,b,c,d){this.tri(a,b,c);this.tri(a,c,d)}
  // A grid of points with smooth normals. `flip` turns the sheet around.
  sheet(us,vs,at,flip){
    const h=.004
    const corner=(u,v)=>{
      const p=at(u,v),a=at(Math.min(.5,u+h),v),b=at(Math.max(-.5,u-h),v),c=at(u,Math.min(1,v+h)),d=at(u,Math.max(0,v-h))
      const x=a.map((q,i)=>q-b[i]),y=c.map((q,i)=>q-d[i])
      const n=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],k=(flip?-1:1)/(sqrt(n[0]**2+n[1]**2+n[2]**2)||1)
      return [p,n.map(q=>q*k)]
    }
    const grid=us.map(u=>vs.map(v=>corner(u,v)))
    for(let i=1;i<us.length;i++)for(let j=1;j<vs.length;j++){
      const a=grid[i-1][j-1],b=grid[i][j-1],c=grid[i][j],d=grid[i-1][j]
      if(flip)this.quad(a,d,c,b)
      else this.quad(a,b,c,d)
    }
  }
  data(){return new Float32Array(this.out)}
}
const both=[-1,1]

function side(){
  const skin=new Skin(),top=railHeight,low=u=>top(u)-BULWARK
  for(const s of both){
    const outer=(u,v)=>[rake(u,v),-.5+(top(u)+.5)*v,s*beamAt(u,v)]
    const inner=(u,v)=>[u*.985,low(u)+(top(u)-low(u))*v,s*max(0,railBeam(u)-.014)]
    skin.sheet(STATIONS,[0,.35,.7,1],outer,s<0)
    skin.sheet(STATIONS,[0,1],inner,s>0)
    // The rail itself.
    for(let i=1;i<STATIONS.length;i++){
      const up=[0,1,0],at=(u,f)=>[f(u,1),up],a=STATIONS[i-1],b=STATIONS[i]
      const ring=[at(a,outer),at(b,outer),at(b,inner),at(a,inner)]
      skin.quad(...s>0?ring:ring.reverse())
    }
  }
  // The transom.
  const n=[-1,0,0],u=-.5
  for(const [a,b] of [[0,.35],[.35,.7],[.7,1]]){
    const y=v=>-.5+(top(u)+.5)*v,p=(v,s)=>[[u,y(v),s*beamAt(u,v)],n]
    skin.quad(p(a,-1),p(a,1),p(b,1),p(b,-1))
  }
  const back=[1,0,0],z=railBeam(u)-.014
  skin.quad([[u*.985,low(u),z],back],[[u*.985,low(u),-z],back],[[u*.985,top(u),-z],back],[[u*.985,top(u),z],back])
  return skin.data()
}
function keel(){
  const skin=new Skin(),beam=(u,v)=>waterBeam(u)*(.72+.28*sqrt(v))
  for(const s of both)skin.sheet(STATIONS,[0,.25,1],(u,v)=>[rake(u,0)-(u>0?.05*(1-v)*(u/.5)**4:0),v-.5,s*beam(u,v)],s<0)
  const n=[0,-1,0],back=[-1,0,0]
  const low=(u,s)=>[[rake(u,0)-(u>0?.05*(u/.5)**4:0),-.5,s*beam(u,0)],n]
  for(let i=1;i<STATIONS.length;i++){
    const a=STATIONS[i-1],b=STATIONS[i]
    skin.quad(low(a,-1),low(b,-1),low(b,1),low(a,1))
  }
  const p=(v,s)=>[[-.5,v-.5,s*beam(-.5,v)],back]
  for(const [a,b] of [[0,.25],[.25,1]])skin.quad(p(a,-1),p(a,1),p(b,1),p(b,-1))
  return skin.data()
}
function deck(){
  const skin=new Skin(),n=[0,1,0]
  const at=(u,s)=>[[u*.985,railHeight(u)-BULWARK*.97,s*max(0,railBeam(u)-.013)],n]
  for(let i=1;i<STATIONS.length;i++){
    const a=STATIONS[i-1],b=STATIONS[i]
    skin.quad(at(a,1),at(b,1),at(b,-1),at(a,-1))
  }
  return skin.data()
}
let made
export function hullShapes(){return made??={shipSide:side(),shipKeel:keel(),shipDeck:deck()}}

// Boxes that stand in for a hull in the physics world, from the keel up to the
// deck: [from, to, share of the beam] along its length.
const plan=[[-.5,.13,1],[.13,.31,.86],[.31,.43,.56],[.43,.49,.24]]
export function hullBlocks({p,q,s,shape}){
  return plan.map(([from,to,share])=>{
    const top=HULLS[shape]==='shipKeel'?.5:railHeight((from+to)*.5)-BULWARK*.97
    return {q,p:p.clone().add({x:(from+to)*.5*s.x,y:(top-.5)*.5*s.y,z:0}),s:s.clone().set((to-from)*s.x,(top+.5)*s.y,s.z*share)}
  })
}
// Bring a point at the side of those boxes to the plating of part `a`, and find
// the normal there. Both are in the space of the boat.
export function plate(a,at,normal){
  const u=Math.min(.5,max(-.5,(at.x-a.p.x)/a.s.x)),keeled=HULLS[a.shape]==='shipKeel'
  if(u<=-.498){at.x=a.p.x-a.s.x*.5;return normal.set(-1,0,0)}
  const v=keeled?0:Math.min(1,max(0,((at.y-a.p.y)/a.s.y+.5)/(railHeight(u)+.5)))
  const half=w=>beamAt(w,v)*a.s.z,s=sign(at.z-a.p.z)||1,h=.01
  at.z=a.p.z+s*half(u)
  const slope=(half(Math.min(.5,u+h))-half(u-h))/(2*h*a.s.x)
  return normal.set(-slope,0,s).normalize()
}
// Half of the beam of a boat that far from its middle, for everything that has to
// know where its side is. Boats of the first generation have oval hulls.
export const sideAt=(x,length,beam,oval)=>oval?beam*.5*sqrt(max(0,1-(2*x/length)**2)):beam*(abs(x)>length*.5?0:waterBeam(x/length)*.4+railBeam(x/length)*.6)
