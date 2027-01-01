import {TAU} from './common.js'

// A tree from half a kilometre and more: a few faces around the trunk, in the box
// of the whole tree. There are thousands of them in one picture.
const SIDES=6
// Rings from the bottom to the top: [height, radius, how far the light comes from above].
const outlines={
  farFir:[[-.41,.5,.35],[-.02,.22,.5],[-.07,.36,.35],[.5,0,.55]],
  farLeaf:[[-.24,.2,-.3],[-.1,.47,.15],[.22,.42,.55],[.5,0,1]]
}
function turned(rings){
  const data=[]
  const corner=(k,i)=>{
    const [y,r,up]=rings[k],a=(i+k*.5)*TAU/SIDES,c=Math.cos(a),s=Math.sin(a),n=Math.hypot(1,up)
    return [c*r,y,s*r,c/n,up/n,s/n,i/SIDES,y+.5]
  }
  for(let k=1;k<rings.length;k++)for(let i=0;i<SIDES;i++){
    const a=corner(k-1,i),b=corner(k-1,i+1),c=corner(k,i),d=corner(k,i+1)
    if(rings[k][1]>=rings[k-1][1]&&rings[k][0]<rings[k-1][0])continue   // under a skirt nobody sees anything
    data.push(...a,...c,...b)
    if(rings[k][1])data.push(...b,...c,...d)
  }
  return new Float32Array(data)
}
export const forestShapes=()=>Object.fromEntries(Object.entries(outlines).map(([name,rings])=>[name,turned(rings)]))
