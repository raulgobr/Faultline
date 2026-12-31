import {seeded,TAU} from '../../src/game/common.js'
import {Mesh,vertex,unit} from '../../src/game/automotive-mesh.js'
import {SPROUT as S,SHARE,MIDDLE,LAYOUT,ROOT} from '../../src/game/greens.js'

// Lawn. Blades are listed once per near tile and written as meshes at three
// densities. The normal of a blade is not a normal: it says how far a corner is
// from the root, so that a blade stands or sinks as a whole. Those that are left
// from afar are wider, or they would be thinner than a pixel.
const HEIGHT=.12

// Tufts of eight to fourteen blades that lean away from one another.
function blades(seed,count){
  const rng=seeded(seed),list=[]
  while(list.length<count){
    const cx=rng()-.5,cz=rng()-.5,n=6+Math.floor(rng()*9),lush=.72+.5*rng()
    for(let i=0;i<n&&list.length<count;i++){
      const a=rng()*TAU,r=.045*Math.sqrt(rng()),out=rng()<.7?a+(rng()-.5)*1.6:rng()*TAU
      const high=(.046+.060*rng()*rng()+.016*rng())*lush,lean=high*(.20+.80*rng())
      list.push({x:cx+Math.sin(a)*r,z:cz+Math.cos(a)*r,out,high,lean,half:.0031+.0022*rng(),face:out+TAU/4+(rng()-.5)*1.1})
    }
  }
  // The dice decide which blades stay from afar: spread them over the tufts.
  const order=list.map((_,i)=>i)
  for(let i=order.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  order.forEach((b,i)=>list[b].dice=(i+.5)/count*.998)
  // Daisies and clover grow in some places only, that is up to the shader.
  for(let i=0;i<9;i++)list.push({daisy:true,x:rng()-.5,z:rng()-.5,out:rng()*TAU,high:.045+.03*rng(),lean:.02*rng(),r:.0085+.003*rng(),face:0,dice:.13*rng()})
  for(let i=0;i<26;i++)list.push({clover:true,x:rng()-.5,z:rng()-.5,out:rng()*TAU,high:.026+.024*rng(),lean:.012*rng(),r:.011+.005*rng(),face:0,dice:.40*rng()})
  return list
}
// Flat things on a stalk: a daisy with a yellow heart, a clover leaf in three.
function herb(mesh,b,wide){
  const top=[b.x+Math.sin(b.out)*b.lean,b.high,b.z+Math.cos(b.out)*b.lean],r=b.r*Math.min(1.5,wide)
  const at=(a,k,h,color,v)=>{const x=top[0]+Math.sin(a)*r*k,z=top[2]+Math.cos(a)*r*k;return vertex([x,top[1]+h,z],unit(x-b.x,ROOT,z-b.z),color,v)}
  const stalk=[at(b.out,.12,-b.high,S.STEM+b.dice,.1),at(b.out+Math.PI,.12,-b.high,S.STEM+b.dice,.1),at(0,0,0,S.STEM+b.dice,.7)]
  // From afar a daisy is a white dot.
  if(wide>2){
    const [a,c,d,e]=[0,1,2,3].map(i=>at(b.out+i*TAU/4,1,0,S.WHITE+b.dice,1))
    return mesh.v.push(a,c,d,a,d,e)
  }
  if(wide===1||b.daisy)mesh.v.push(...stalk)
  if(b.daisy){
    const n=6
    for(let i=0;i<n;i++){const a=b.out+i/n*TAU;mesh.v.push(at(0,0,0,S.WHITE+b.dice,.7),at(a-.50,1,.002,S.WHITE+b.dice,1),at(a+.50,1,.002,S.WHITE+b.dice,1))}
    for(let i=0;i<3;i++){const a=b.out+i/3*TAU;mesh.v.push(at(a,.42,.003,S.HEART+b.dice,.9),at(a+TAU/3,.42,.003,S.HEART+b.dice,.9),at(0,0,.0055,S.HEART+b.dice,1))}
    return
  }
  for(let i=0;i<3;i++){
    const a=b.out+i/3*TAU,l=at(a-.62,.86,.002,S.LEAF+b.dice,.95),r1=at(a+.62,.86,.002,S.LEAF+b.dice,.95)
    if(wide>1){mesh.v.push(at(0,0,-.001,S.DEEP+b.dice,.6),l,r1);continue}
    mesh.v.push(at(0,0,-.001,S.DEEP+b.dice,.6),l,at(a,1.05,0,S.LEAF+b.dice,.9),at(0,0,-.001,S.DEEP+b.dice,.6),at(a,1.05,0,S.LEAF+b.dice,.9),r1)
  }
}
function blade(mesh,b,bent,wide=1){
  if(b.r)return herb(mesh,b,wide)
  const sx=Math.sin(b.face),sz=Math.cos(b.face),lx=Math.sin(b.out)*b.lean,lz=Math.cos(b.out)*b.lean
  const at=(v,side)=>{
    const w=b.half*wide*(1-.35*v)*side,k=v*v,x=lx*k+sx*w,z=lz*k+sz*w
    return vertex([b.x+x,v*b.high*(1-.22*v*b.lean/b.high),b.z+z],unit(x,ROOT,z),S.BLADE+b.dice,v)
  }
  const tip=at(1,0),l=at(0,-1),r=at(0,1)
  for(const c of [l,r])c[1]=-.012
  if(!bent)return mesh.v.push(l,r,tip)
  const ml=at(.52,-1),mr=at(.52,1)
  mesh.v.push(l,r,mr,l,mr,ml,ml,mr,tip)
}
const placed=(list,{x,z,k})=>list.map(b=>{
  // A quarter turn about y takes +x to -z.
  const [px,pz]=[[b.x,b.z],[b.z,-b.x],[-b.x,-b.z],[-b.z,b.x]][k&3]
  return {...b,x:x+px,z:z+pz,out:b.out+k*TAU/4,face:b.face+k*TAU/4}
})
const meshOf=(list,bent,wide)=>{const mesh=new Mesh();for(const b of list)blade(mesh,b,bent,wide);return mesh}
const tile=(name,size,mesh)=>({name,box:{p:[0,HEIGHT/2,0],s:[size,HEIGHT,size]},parts:[[0,mesh]],shade:false,open:true})

export function* turf(){
  const kinds=[blades(4177,1000),blades(9011,1000)]
  yield tile('turfA',1,meshOf(kinds[0],true))
  yield tile('turfB',1,meshOf(kinds[1],true))
  const middle=MIDDLE.flatMap(at=>placed(kinds[at.kind],at)).filter(b=>b.dice<SHARE[1])
  yield tile('turfMid',2,meshOf(middle,false,1.4))
  yield tile('turfFar',4,meshOf(LAYOUT[1].flatMap(at=>placed(middle.filter(b=>b.dice<SHARE[2]&&!b.clover),at)),false,2.3))
}
