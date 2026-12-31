import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,lathe,vertex} from '../../src/game/automotive-mesh.js'
import {TAU,along,polar,pieces,sloped,floor,stud,nutTop,asHub,laid} from './wheels-shared.mjs'

// What stands still inside a wheel. The parts keep the scale of the rim, so the
// brakes grow with it. Both sides of the car share the mesh, which is therefore
// the same above and below the axle: the caliper sits level with it, in front.
const FRONT=Math.PI          // the turn of the caliper: -z in this frame, +z once it is laid

// A block that follows the edge of the disc: rows of [radius, height] from the
// street side over the top to the back, spanning the turn from a to b.
function saddle(rows,a,b,n=5){
  const line=sloped(rows),mesh=new Mesh()
  const slice=t=>line.map(([r,y,nr,ny])=>vertex([r*Math.sin(t),y,r*Math.cos(t)],[nr*Math.sin(t),ny,nr*Math.cos(t)]))
  const cuts=along(n+1,i=>a+(b-a)*i/n),rings=cuts.map(slice)
  for(let i=0;i<n;i++)for(let j=0;j<rows.length-1;j++)if(rows[j]!==rows[j+1])mesh.quad(rings[i][j],rings[i+1][j],rings[i+1][j+1],rings[i][j+1])
  for(const [i,s] of [[0,-1],[n,1]]){
    const t=cuts[i],end=rings[i].map(v=>vertex(v,[s*Math.cos(t),0,-s*Math.sin(t)]))
    for(let j=2;j<end.length;j++)mesh.tri(end[0],end[j-1],end[j])
  }
  return mesh
}
const bolt=(r,a,y,size)=>stud(r,a,nutTop(y,size,size*1.1),6)

// Two friction plates with cooling channels between them on a dark hat, the
// caliper with its pads around them, and the shield that closes the wheel.
export function brakes({caliper=F.ALUMINIUM,drilled=false}={}){
  const out=[]
  out.push([F.DISC,lathe([[.155,-.0235],[.155,-.0152],[.155,-.0152],[.0985,-.0152]],30)])
  out.push([F.GAP,pieces(30,[[.1535,-.0345,1,0],[.1535,-.0235,1,0]])],[F.RUSTY,pieces(30,[[.1548,-.0345,1,0],[.1548,-.0235,1,0]],{gap:.7})])
  out.push([F.DISC,lathe([[.155,-.0415],[.155,-.0345]],30)])
  out.push([F.DARK_STEEL,lathe([[.0985,-.0152],[.0915,-.0165],[.0905,-.001],[.084,.003],[.05,.0035]],20)])
  // Slots that wipe the pads, and holes in the faster ones.
  for(let i=0;i<8;i++){
    const a=TAU*(i+.3)/8,line=[[.106,a-.004],[.106,a+.012],[.147,a+.108],[.147,a+.098]].map(([r,t])=>polar(r,t))
    out.push([F.GAP,floor(line,-.0149)])
  }
  if(drilled)for(let i=0;i<24;i++)out.push([F.GAP,floor(along(5,k=>{
    const [x,z]=polar(.112+.011*(i%3),TAU*i/24),t=TAU*k/5
    return [x+.0032*Math.cos(t),z+.0032*Math.sin(t)]
  }),-.0148)])
  const half=.5,back=[.174,-.07],shell=[[.104,-.0155],[.107,.0095],[.107,.0095],[.128,.0175],[.156,.0175],[.156,.0175],[.177,.0085],[.182,-.012],[.182,-.045],back]
  out.push([caliper,saddle(shell,FRONT-half,FRONT+half,4)])
  // Ribs, the window over the pads, their backing plates and the pins.
  for(const t of [-.27,.27])out.push([caliper,saddle([[.108,.0085],[.112,.0205],[.112,.0205],[.152,.0225],[.152,.0225],[.17,.0125]],FRONT+t-.12,FRONT+t+.12,2)])
  out.push([F.GAP,saddle([[.1835,-.004],[.1836,-.04]],FRONT-.2,FRONT+.2,2)])
  for(const y of [-.0125,-.0445])out.push([F.RUSTY,saddle([[.12,y+.002],[.1855,y+.002],[.1855,y+.002],[.1855,y-.004]],FRONT-.36,FRONT+.36,3)])
  for(const t of [-.4,.4])out.push([F.STEEL,bolt(.166,FRONT+t,.013,.0065)])
  // The shield behind the disc, then the wall that no light may pass.
  out.push([F.DARK_STEEL,lathe([[.168,-.052],[.06,-.055]],22)],[F.GAP,lathe([[.238,-.088],[0,-.088]],18)],
    [F.DARK_STEEL,lathe([[0,-.0965],[.05,-.0965],[.06,-.0935],[.236,-.0905]],18)])
  return out
}
export const carBrakes=options=>laid(brakes(options),asHub)
