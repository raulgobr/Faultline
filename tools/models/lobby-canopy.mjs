// Canopies over the street doors, 5.2 m wide and 2.8 m deep, in the frame of
// the portal. The sign keeps its place on the board in front (z 2.61).
import {F,kit,slab,face,rimOf,rod,hose,corners} from './lobby-kit.mjs'
import {sheet,steps} from '../../src/game/automotive-mesh.js'

const LOW=3.41,UP=3.69,BACK=.18,FRONT=2.43,WIDE=2.55
// The board behind the letters: y 3.42 to 4.06, its face at z=2.61.
const board=(f,w=5.08)=>[slab(f,w,.64,.15,0,3.74,2.525,.01)]
// A rod from the wall down to the front edge, with fork, plate and turnbuckle.
function hanger(f,a,b){
  const at=t=>a.map((v,k)=>v+(b[k]-v)*t),parts=[rod(f,a,b,.013,10)]
  parts.push([f,kit.tubeMesh([at(.42),at(.44),at(.5),at(.52)],t=>t<.1||t>.9?.014:.026,{n:8})])
  for(const t of [.03,.97])parts.push([f,kit.tubeMesh([at(t-.025),at(t+.025)],.022,{n:8})])
  parts.push(...kit.place([[f,kit.turn([[.1,0],[.1,.014],[.085,.022],[.05,.026],[.044,.05],[.03,.056],[0,.056]],22)]],{at:[a[0],a[1],a[2]-.045]}))
  parts.push(slab(f,.02,.1,.12,b[0],b[1]+.02,b[2]+.02,.004),...kit.place([[f,kit.disc(.022,-.022,.022,12)]],{at:[b[0],b[1]+.03,b[2]],out:[1,0,0]}))
  return parts
}
// Bronze with a coffered soffit, opal lamps, brass lines and a crest.
export function deco(){
  const parts=[slab(F.TINT,2*WIDE,.05,FRONT-BACK,0,UP-.02,(FRONT+BACK)/2,.006),...board(F.TINT)]
  for(const s of [-1,1])parts.push(slab(F.TINT,.12,.3,FRONT-BACK,s*(WIDE-.04),LOW+.15,(FRONT+BACK)/2,.01),
    slab(F.BRASS,.012,.02,FRONT-BACK,s*(WIDE+.024),LOW+.06,(FRONT+BACK)/2,.004),slab(F.BRASS,.012,.02,FRONT-BACK,s*(WIDE+.024),LOW+.24,(FRONT+BACK)/2,.004))
  // The soffit: five by two coffers.
  const cols=5,rows=2,cw=(2*WIDE-.2)/cols,cd=(FRONT-BACK-.2)/rows
  for(let i=0;i<=cols;i++)parts.push(slab(F.TINT,.07,.16,FRONT-BACK,-WIDE+.1+i*cw,LOW+.09,(FRONT+BACK)/2,.01),slab(F.BRASS,.022,.008,FRONT-BACK-.1,-WIDE+.1+i*cw,LOW+.008,(FRONT+BACK)/2,.003))
  for(let j=0;j<=rows;j++)parts.push(slab(F.TINT,2*WIDE-.1,.155,.07,0,LOW+.092,BACK+.1+j*cd,.01),slab(F.BRASS,2*WIDE-.2,.008,.022,0,LOW+.01,BACK+.1+j*cd,.003))
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const x=-WIDE+.1+(i+.5)*cw,z=BACK+.1+(j+.5)*cd,y=LOW+.15
    const down=p=>kit.place(p,{at:[x,y,z],out:[0,-1,0]})
    parts.push(...down([rimOf(F.BRASS,cw-.09,cd-.09,.018,0,0,0,.022,.006),rimOf(F.CREAM,cw-.13,cd-.13,.05,0,0,0,.014,.01),face(F.CREAM,cw-.09,cd-.09,0,0,-.01,.004,.001),
      [F.BRASS,kit.turn([[.2,.004],[.2,.018],[.185,.03],[.17,.02],[.15,.022]],30)],[F.LAMP,kit.dome(.15,.07,26,5,.014)],
      [F.BRASS,kit.turn([[.02,.08],[.016,.09],[.008,.1],[0,.104]],10)]]))
    for(let k=0;k<4;k++)parts.push(...down([[F.BRASS,kit.tubeMesh(steps(0,Math.PI/2,6).map(t=>{
      const a=k*Math.PI/2+.785,r=.153*Math.cos(t)
      return [r*Math.cos(a),r*Math.sin(a),.014+.074*Math.sin(t)]
    }),.004,{n:5})]]))
  }
  // The face: brass borders, a cornice with teeth and a crest of palms.
  parts.push(rimOf(F.BRASS,5.0,.56,.014,0,3.74,2.6,2.614,.004),rimOf(F.BRASS,4.94,.5,.006,0,3.74,2.6,2.609,.002))
  parts.push(slab(F.BRASS,5.2,.045,.26,0,4.075,2.52,.012),slab(F.TINT,5.14,.05,.22,0,4.03,2.52,.01),slab(F.BRASS,5.14,.022,.2,0,3.425,2.525,.006))
  for(let i=0;i<52;i++)parts.push(slab(F.BRASS,.045,.034,.03,-2.52+i*.0988,3.99,2.612,.005))
  for(let i=0;i<27;i++){
    const x=-2.47+i*.19,tall=i%2?.075:.12
    for(const a of [-.7,-.35,0,.35,.7]){
      const l=tall*(1-Math.abs(a)*.35)
      parts.push(hose(F.BRASS,[[x,4.095,2.55],[x+Math.sin(a)*l*.6,4.095+Math.cos(a)*l*.7,2.553],[x+Math.sin(a)*l,4.095+Math.cos(a)*l,2.566]],.0065,5))
    }
    parts.push([F.BRASS,kit.box(.05,.016,.03,[x,4.1,2.55],.005)])
  }
  for(const s of [-1,1]){
    parts.push(...hanger(F.BRASS,[s*2.28,4.36,.66],[s*2.28,3.72,2.2]))
    // Scrolled brackets under the canopy.
    const curl=[]
    for(let t=0;t<=1.0001;t+=.05){const a=t*9.2,r=.13*(1-t*.8);curl.push([s*1.76,3.27-r*Math.sin(a),.52+r*Math.cos(a)])}
    parts.push(hose(F.BRASS,[[s*1.76,2.86,.27],[s*1.76,2.98,.34],[s*1.76,3.12,.5],...curl.reverse()],.017,8),hose(F.BRASS,[[s*1.76,2.86,.27],[s*1.76,3.12,.3],[s*1.76,3.3,.42],[s*1.76,3.4,.9]],.02,8),
      slab(F.BRASS,.07,.62,.025,s*1.76,3.1,.26,.006))
  }
  return parts
}

// Steel ribs with round holes, glass between them, fine rods to the wall.
export function modern(){
  const parts=[...board(F.TINT)],long=FRONT-BACK
  const beams=[-2.52,-1.26,0,1.26,2.52]
  for(const x of beams){
    // Outline along the depth: high at the wall, slim at the front. The two
    // sides look the other way, so their outline is mirrored.
    for(const s of [-1,1]){
      const out=[[BACK,3.42],[FRONT,3.47],[FRONT,3.58],[BACK,3.78]].map(([z,y])=>[-s*z,y]),holes=[]
      for(let i=0;i<6;i++){const z=BACK+.24+i*.34;holes.push(kit.circle(.082-i*.0085,16,-s*z,3.6-(z-BACK)*.033))}
      parts.push(...kit.place([[F.STEEL,kit.plate(out,{z0:0,z1:.009,bevel:.001,holes})]],{at:[x,0,0],out:[s,0,0]}))
    }
    parts.push(rod(F.STEEL,[x,3.425,BACK],[x,3.472,FRONT],.016,8),slab(F.STEEL,.09,.012,long,x,3.69,(BACK+FRONT)/2,.003))
    parts.push(slab(F.STEEL,.2,.42,.02,x,3.6,BACK+.03,.004),...corners(.2,.42,x,3.6,BACK+.04,{r:.011,inset:.035}))
  }
  for(const [i,x] of beams.slice(0,-1).entries()){
    const mid=x+.63
    parts.push(slab(F.CLEAR,1.2,.014,long+.1,mid,3.715,(BACK+FRONT)/2+.04,.004))
    for(const u of [-.5,.5])for(const z of [.45,1.2,1.95])parts.push(...kit.place([[F.STEEL,kit.disc(.034,0,.014,16)],[F.STEEL,kit.disc(.014,-.05,0,10)]],{at:[mid+u,3.722,z],out:[0,1,0]}),
      rod(F.STEEL,[mid+u,3.69,z],[mid+Math.sign(u)*.63,3.67,z],.011,8))
    // Lamp housings under the glass, two in every field.
    for(const z of [.85,1.75])parts.push(...kit.place([[F.ALUMINIUM,kit.turn([[.066,-.1],[.074,-.09],[.074,.05],[.069,.056],[.062,.05],[.05,.02]],24)],[F.LAMP,kit.disc(.052,.0,.022,20)]],{at:[mid,3.52,z],out:[0,-1,0]}),
      slab(F.ALUMINIUM,1.24,.035,.05,mid,3.62,z,.006))
    if(i%2)parts.push(...kit.place([[F.CHROME,kit.turn([[.03,0],[.03,.006],[.01,.012],[.008,.04],[.022,.046],[0,.05]],14)]],{at:[mid+.3,3.6,1.3],out:[0,-1,0]}))
  }
  // Edge channels, gutter with its outlet, and a line of light below the board.
  for(const s of [-1,1])parts.push(slab(F.STEEL,.05,.2,long+.02,s*(WIDE+.02),3.55,(BACK+FRONT)/2,.006))
  parts.push(slab(F.STEEL,2*WIDE,.03,.16,0,3.45,2.33,.006),slab(F.STEEL,2*WIDE,.14,.016,0,3.51,2.25,.004))
  // Panels of the board with their joints, a cap and a base profile.
  parts.push(slab(F.ALUMINIUM,5.18,.05,.24,0,4.075,2.52,.006),slab(F.ALUMINIUM,5.18,.035,.2,0,3.43,2.53,.006))
  for(const x of [-1.72,1.72])parts.push(slab(F.GAP,.008,.58,.004,x,3.75,2.6005,.001))
  for(const x of [-2.4,-1.86,1.86,2.4])for(const y of [3.52,3.97])parts.push(...kit.place([[F.STEEL,kit.disc(.016,0,.008,16)]],{at:[x,y,2.6]}))
  for(const x of [-1.26,1.26])parts.push(...hanger(F.STEEL,[x,4.36,.66],[x,3.72,2.15]))
  return parts
}

// A cloth marquee on brass poles: a low vault with scalloped edges.
const rise=x=>.62*Math.sqrt(Math.max(0,1-(x/2.56)**2))
const SPRING=3.8
export function house(){
  const parts=[],xs=steps(-2.54,2.54,36),zs=steps(.5,2.6,8)
  // The cloth sags a little between its hoops.
  const vault=(u,z)=>{const t=(z-.5)/2.1*4;return [u,SPRING+rise(u)-.022*Math.sin(Math.PI*(t-Math.floor(t)))**2*(1-(u/2.56)**2),z]}
  parts.push([F.OWN,sheet(xs,zs,vault,{flip:true})],[F.OWN,sheet(xs,zs,(u,v)=>vault(u,v).map((k,i)=>i===1?k-.012:k),{})])
  // The end towards the street, and the board of the letters.
  const arch=xs.map(x=>[x,SPRING+rise(x)])
  parts.push([F.OWN,kit.plate([[-2.54,3.44],[2.54,3.44],...arch.slice().reverse()],{z0:2.56,z1:2.605,bevel:.006})])
  parts.push([F.WHITE,kit.tubeMesh(arch.map(([x,y])=>[x,y,2.606]),.014,{n:7})],rimOf(F.WHITE,3.5,.6,.014,0,3.745,2.6,2.611,.003))
  // Valances with scallops and white piping.
  const wave=(n,w,at)=>{
    const step=w/n,low=[]
    for(let i=0;i<n;i++)for(let k=0;k<=7;k++)if(k<7||i===n-1)low.push([-w/2+(i+k/7)*step,-.05-.085*Math.sin(Math.PI*k/7)])
    const outline=[...low,[w/2,.16],[-w/2,.16]]
    for(const s of [0,1])parts.push(...kit.place([[F.OWN,kit.plate(outline,{z0:0,z1:.007,bevel:.001})]],{...at,...(s?{out:at.out.map(v=>-v)}:{})}))
    parts.push(...kit.place([[F.WHITE,kit.tubeMesh(low.map(([a,b])=>[a,b,.004]),.0085,{n:6})]],at))
  }
  wave(20,5.08,{at:[0,3.43,2.6],out:[0,0,1]})
  for(const s of [-1,1])wave(8,2.1,{at:[s*2.545,SPRING-.16,1.55],out:[s,0,0]})
  // Hoops and purlins of the frame, seen from below.
  for(const z of [.55,1.025,1.55,2.075,2.54])parts.push([F.STEEL,kit.tubeMesh(xs.map(x=>[x*.985,SPRING-.03+rise(x)*.985,z]),.014,{n:6})])
  for(const x of [-2.5,-1.7,-.85,0,.85,1.7,2.5])parts.push(rod(F.STEEL,[x,SPRING-.045+rise(x)*.985,.5],[x,SPRING-.045+rise(x)*.985,2.56],.011,6))
  for(const z of [.55,2.52])parts.push(rod(F.STEEL,[-2.5,SPRING-.03,z],[2.5,SPRING-.03,z],.014,7))
  // Poles with foot, collars and a ball.
  for(const s of [-1,1]){
    parts.push([F.BRASS,kit.spin([[.1,0],[.1,.018],[.085,.03],[.05,.045],[.042,.09],[.03,.1],[.027,.12],[.027,1.18],[.034,1.19],[.034,1.23],[.027,1.24],[.027,3.3],[.036,3.31],[.036,3.36],[.027,3.38],[.027,3.72]],20).moved(s*2.44,0,2.46)],
      [F.BRASS,kit.spin([[.0,3.7],[.036,3.72],[.05,3.76],[.036,3.8],[0,3.82]],16).moved(s*2.44,0,2.46)])
    for(let i=0;i<4;i++){const a=.785+i*Math.PI/2;parts.push(...kit.bolt({at:[s*2.44+.078*Math.cos(a),.022,2.46+.078*Math.sin(a)],out:[0,1,0],r:.008}))}
    parts.push(hose(F.BRASS,[[s*2.44,3.1,2.46],[s*2.44,3.45,2.3],[s*2.44,3.74,2.0]],.012,7))
  }
  // Three lanterns on the middle line.
  for(const z of [.95,1.55,2.15]){
    const y=SPRING+rise(0)-.05
    parts.push(...kit.chain({from:[0,y,z],to:[0,y-.3,z],drop:0,r:.0035,finish:F.BRASS}),
      [F.BRASS,kit.spin([[0,y-.29],[.02,y-.3],[.06,y-.34],[.125,y-.37],[.13,y-.385]],20).moved(0,0,z)],[F.LAMP,kit.spin([[.11,y-.385],[.118,y-.45],[.1,y-.54],[.05,y-.59],[0,y-.6]].reverse(),22).moved(0,0,z)],
      [F.BRASS,kit.spin([[0,y-.64],[.012,y-.62],[.03,y-.6],[.03,y-.585]],12).moved(0,0,z)])
    for(let k=0;k<6;k++){const a=k*Math.PI/3;parts.push(hose(F.BRASS,[[.122*Math.cos(a),y-.385,z+.122*Math.sin(a)],[.128*Math.cos(a),y-.45,z+.128*Math.sin(a)],[.108*Math.cos(a),y-.54,z+.108*Math.sin(a)],[.03*Math.cos(a),y-.6,z+.03*Math.sin(a)]],.0045,5))}
  }
  return parts
}
