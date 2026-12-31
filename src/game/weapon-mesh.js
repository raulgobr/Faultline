import {TAU} from './common.js'
import {Mesh,merge,vertex,lathe} from './automotive-mesh.js'

// Tools in the hands of police, soldiers and firefighters, all of our own
// design. Metres in the frame of the weapon: +z to the muzzle, +y up, +x to
// the left of whoever holds it. The bore runs along the z axis.

// A flat piece with broken edges: a convex side view in [z,y], as thick as w.
function plate(outline,w,x=0,bevel=.002){
  const out=new Mesh(),n=outline.length,next=i=>(i+1)%n,half=w*.5-bevel
  const turn=Math.sign(outline.reduce((sum,p,i)=>sum+p[0]*outline[next(i)][1]-outline[next(i)][0]*p[1],0))
  const edges=outline.map((p,i)=>{
    const q=outline[next(i)],z=(q[1]-p[1])*turn,y=(p[0]-q[0])*turn,l=Math.hypot(z,y)
    return [0,y/l,z/l]
  })
  const inner=outline.map((p,i)=>{
    const a=edges[(i+n-1)%n],b=edges[i],k=bevel/(1+a[1]*b[1]+a[2]*b[2])
    return [p[0]-(a[2]+b[2])*k,p[1]-(a[1]+b[1])*k]
  })
  const at=([z,y],across,normal)=>vertex([x+across,y,z],normal,.5,.5)
  for(const s of [1,-1]){
    const flat=[s,0,0]
    for(let i=2;i<n;i++)out.tri(at(inner[0],s*w*.5,flat),at(inner[i-1],s*w*.5,flat),at(inner[i],s*w*.5,flat))
    if(bevel)edges.forEach(([,y,z],i)=>{
      const j=next(i),m=[s*.707,y*.707,z*.707]
      out.quad(at(inner[i],s*w*.5,m),at(inner[j],s*w*.5,m),at(outline[j],s*half,m),at(outline[i],s*half,m))
    })
  }
  edges.forEach((m,i)=>{
    const p=outline[i],q=outline[next(i)]
    out.quad(at(p,half,m),at(q,half,m),at(q,-half,m),at(p,-half,m))
  })
  return out
}
const box=(z0,z1,y0,y1,w,bevel=.0015,x=0)=>plate([[z0,y0],[z1,y0],[z1,y1],[z0,y1]],w,x,bevel)
// Something with the same section [x,y] all the way from z0 to z1.
const beam=(section,z0,z1,bevel)=>plate(section,z1-z0,0,bevel).turned(1,TAU/4).moved(0,0,(z0+z1)*.5)
// A turned piece, given as [radius, z].
const tube=(profile,n,y=0)=>lathe(profile,n).turned(0,TAU/4).moved(0,y,0)
const row=(from,to,step,make)=>merge(...Array.from({length:Math.floor((to-from)/step+1.001)},(_,i)=>make(from+i*step)))

// A short rifle with a curved magazine, a rail and a small sight.
const rifleMetal=()=>merge(
  tube([[0,.45],[.0105,.45],[.0125,.447],[.0125,.434],[.0096,.432],[.0096,.424],[.0125,.422],[.0125,.404],[.0085,.4],[.0085,.28]],10),
  plate([[-.135,-.024],[.036,-.024],[.036,.022],[.024,.034],[-.128,.034],[-.135,.026]],.04,0,.003),
  plate([[-.128,-.02],[-.128,-.052],[-.07,-.066],[.056,-.066],[.056,-.02]],.032),
  box(-.002,.056,-.088,-.06,.034),
  box(-.076,0,-.0945,-.09,.012,.001),box(-.043,-.037,-.088,-.062,.006,0),
  box(-.142,-.118,.024,.031,.05),box(-.056,-.004,.0,.019,.002,0,-.0208),
  box(-.13,.28,.033,.039,.016,0),row(-.124,.262,.0322,z=>box(z,z+.0165,.038,.0445,.021,0)),
  plate([[.256,.044],[.274,.044],[.27,.07],[.264,.07]],.008,0,.001),
  plate([[-.124,.044],[-.108,.044],[-.11,.062],[-.12,.062]],.014,0,.001)
)
const guard=[[-.0235,-.018],[-.012,-.031],[.012,-.031],[.0235,-.018],[.0235,.02],[.013,.032],[-.013,.032],[-.0235,.02]]
const magazine=[
  [[.004,-.075],[.052,-.075],[.055,-.13],[.006,-.135]],
  [[.006,-.133],[.055,-.128],[.066,-.182],[.018,-.192]],
  [[.018,-.19],[.066,-.18],[.084,-.228],[.038,-.242]]
]
const rifleGrip=()=>merge(
  beam(guard,.036,.285,.003),
  plate([[.128,-.029],[.206,-.029],[.194,-.058],[.15,-.058]],.024,0,.004),
  plate([[-.118,-.05],[-.07,-.05],[-.092,-.16],[-.14,-.15]],.029,0,.006),
  ...magazine.map(side=>plate(side,.022)),plate([[.035,-.238],[.087,-.222],[.09,-.232],[.037,-.25]],.028),
  tube([[0,-.3],[.0135,-.3],[.0135,-.13]],8,.004),
  plate([[-.318,.031],[-.2,.026],[-.2,-.012],[-.305,-.088],[-.318,-.088]],.031,0,.005),box(-.332,-.316,-.092,.034,.036,.004),
  box(-.062,-.018,.042,.057,.026),
  plate([[-.078,.055],[-.002,.055],[-.002,.09],[-.012,.098],[-.07,.098],[-.078,.09]],.04,0,.004)
)
const rifleFar=()=>merge(
  box(.27,.45,-.011,.011,.022,0),box(-.135,.285,-.045,.036,.044,0),box(-.078,-.002,.036,.098,.038,0),
  plate([[.004,-.045],[.054,-.045],[.084,-.228],[.036,-.242]],.024,0,0),
  plate([[-.118,-.045],[-.07,-.045],[-.092,-.16],[-.14,-.15]],.029,0,0),
  plate([[-.332,.032],[-.135,.022],[-.135,-.02],[-.332,-.09]],.034,0,0)
)
// Police carry a pump shotgun or a service pistol.
const ribs=[]
for(let z=.3;z>.15;z-=.04)ribs.push([.0228,z-.003],[.0228,z-.026],[.0202,z-.03],[.0202,z-.037])
const shotgunMetal=()=>merge(
  tube([[0,.45],[.0088,.45],[.0112,.448],[.0112,.02]],12),tube([[0,.392],[.0128,.388],[.0128,.03]],10,-.027),
  box(.366,.382,-.041,.013,.017),box(.436,.44,.011,.017,.004,0),
  plate([[-.145,-.042],[.03,-.046],[.03,.013],[.004,.021],[-.12,.021],[-.145,.006]],.036,0,.004),
  box(-.118,-.036,-.08,-.076,.012,.001),plate([[-.04,-.078],[-.034,-.078],[-.026,-.044],[-.034,-.044]],.012,0,.001),
  box(-.08,-.074,-.072,-.042,.006,0),box(-.07,-.005,-.012,.012,.002,0,-.0188)
)
const shotgunGrip=()=>merge(
  tube([[0,.3],[.0205,.3],...ribs,[.0205,.13],[0,.13]],9,-.023),
  plate([[-.25,-.01],[-.138,.012],[-.138,-.04],[-.25,-.062]],.03,0,.007),
  plate([[-.322,-.004],[-.232,-.008],[-.232,-.057],[-.322,-.11]],.037,0,.008),box(-.334,-.32,-.113,-.002,.039,.004)
)
const shotgunFar=()=>merge(
  box(.02,.45,-.04,.012,.024,0),box(.13,.3,-.045,-.004,.044,0),box(-.145,.03,-.045,.021,.036,0),
  plate([[-.334,-.003],[-.138,.012],[-.138,-.04],[-.334,-.113]],.036,0,0)
)
const pistol=()=>merge(
  plate([[.072,0],[.25,0],[.25,.026],[.244,.031],[.077,.031],[.072,.026]],.025,0,.003),
  tube([[.0035,.2555],[.0065,.2555],[.0065,.24]],8,.018),plate([[.08,-.02],[.236,-.014],[.24,.002],[.08,.002]],.022),
  box(.13,.174,-.046,-.042,.01,.001),box(.17,.175,-.045,-.012,.01,.001),box(.143,.148,-.04,-.014,.006,0),
  plate([[.078,-.004],[.13,-.012],[.108,-.118],[.056,-.11]],.027,0,.005),
  box(.236,.243,.03,.036,.004,0),box(.078,.084,.03,.037,.014,0)
)
// The branch at the end of a fire hose, with its handle on top.
const branch=()=>merge(
  tube([[0,.2],[.02,.2],[.03,.196],[.033,.17],[.029,.11],[.022,.09],[.021,.01],[.027,-.01],[.027,-.09],[.035,-.1],[.037,-.14],[.035,-.165],[0,-.165]],14),
  plate([[-.078,-.02],[-.03,-.02],[-.054,-.142],[-.1,-.13]],.03,0,.006),
  box(-.022,0,0,.068,.006,.001,.031),box(-.022,0,0,.068,.006,.001,-.031),box(-.024,.002,.062,.074,.068,.003)
)

const makers={rifleMetal,rifleGrip,rifleFar,shotgunMetal,shotgunGrip,shotgunFar,pistol,branch}
let made
// Every piece with the box that its unit mesh is scaled back to.
export const weaponPieces=()=>made??=Object.fromEntries(Object.entries(makers).map(([name,make])=>{
  const mesh=make(),box=mesh.bounds()
  return [name,{mesh:mesh.pack(box),...box}]
}))
export const weaponShapes=()=>Object.fromEntries(Object.entries(weaponPieces()).map(([name,{mesh}])=>[name,mesh]))
