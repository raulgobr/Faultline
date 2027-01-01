import {F,Model,TAU,pod,sheet,steps} from './west-parts.mjs'

// Snow that the wind has built up over the edge of the summit, and the heaps of blocks
// that an avalanche leaves behind. Metres.

// Three waves across each other are rough enough for snow.
const rough=(x,y,z)=>.5*Math.sin(x*1.9+z*.7+.4)+.3*Math.sin(z*2.7-x*1.1+y*1.3+2)+.2*Math.sin(x*4.3+z*3.9+y*2.1)
const worn=(mesh,by)=>mesh.map(v=>{
  const k=by*rough(v[0],v[1],v[2])
  for(let i=0;i<3;i++)v[i]+=v[3+i]*k
})

// A heap of 6 by 8 metres, lower at its edges, with the blocks that lie on it.
export function cableSnow(fine){
  const m=new Model(fine),random=(()=>{let s=41;return ()=>{s=Math.imul(s,1664525)+1013904223|0;return (s>>>0)/4294967296}})()
  m.put(F.SNOW,worn(pod([0,-.2,0],[6.2,3.1,8.2],.84,fine?20:11,fine?10:6),.34))
  for(let i=0;i<(fine?44:16);i++){
    const a=i*2.4+random(),r=.3+.68*Math.sqrt((i+.5)/(fine?44:16)),x=Math.cos(a)*3*r,z=Math.sin(a)*4*r,size=(fine?.5:.85)*(.5+random()*1.1)
    m.put(F.SNOW,worn(pod([0,0,0],[size*1.3,size*.85,size],.3,fine?7:5,fine?4:3),.1).turned(0,random()-.5).turned(1,random()*TAU).moved(x,1.35*Math.sqrt(Math.max(0,1.06-r*r))+.1,z))
  }
  return m
}
// 4.7 metres of a cornice along x. It hangs out to -z over the edge at z=0.
export function cableCornice(fine){
  const m=new Model(fine),line=[[3.4,-.5],[2.6,.25],[1.4,.95],[0,1.42],[-1.3,1.55],[-2.3,1.3],[-2.85,.86],[-2.7,.5],[-2.05,.3],[-1.2,-.2],[-.7,-1],[-.55,-2.6]]
  const at=(u,t)=>{
    const k=Math.max(0,Math.min(line.length-2,Math.floor(t))),f=Math.max(0,Math.min(1,t-k)),s=f*f*(3-2*f),x=(u-.5)*4.9,wave=.28*Math.sin(u*TAU+.6)+.14*Math.sin(u*TAU*2.3)
    const [z0,y0]=line[k],[z1,y1]=line[k+1],out=Math.max(0,-(z0+(z1-z0)*s))/2.85
    return [x,y0+(y1-y0)*s+.07*rough(x*1.4,0,z0),z0+(z1-z0)*s-wave*out]
  }
  const us=steps(0,1,fine?12:5),ts=steps(0,line.length-1,fine?33:11)
  const skin=sheet(us,ts,at,{flip:true})
  m.put(F.SNOW,skin,skin.raised(-.5).reversed())
  // The broken ends, which show when a neighbour has gone.
  for(const u of [0,1])m.put(F.SNOW,sheet([0,1],ts,(k,t)=>{const p=at(u,t),q=at(u,Math.min(line.length-1,t*.2+6));return [p[0],p[1]+(q[1]*.3+.1-p[1])*k*.9,p[2]+(0-p[2])*k*.9]},{flip:u===0}))
  return m
}
