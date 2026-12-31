// Every finish of the baked models on the same test piece: a turned knob, a
// block with round edges, a bent pipe and a plate. Two boards of 27, and
// --only=swatch-<number> for three of them from arm's length.
import {merge,sweep,lathe,block,round,steps,vertex} from '../../src/game/automotive-mesh.js'
import {FINISH} from '../../src/game/finishes.js'
import {model} from '../models/pack.mjs'

const stage=[224,0,40],COLS=9,WIDE=.62,TALL=.5,COUNT=1+Math.max(...Object.values(FINISH)),HALF=27
const place=n=>[(n%COLS-(COLS-1)/2)*WIDE,.42+(2-Math.floor(n/COLS)%3)*TALL,0]
function piece(){
  const knob=lathe([[0,-.13],[.06,-.13],[.08,-.1],[.085,-.06],[.078,-.03],[.05,0],[.04,.03],[.045,.05],[.066,.06],[.066,.06],[.066,.11],[.062,.122],[.05,.13],[.05,.13],[0,.13]],40)
  const bend=steps(0,1,24).map(t=>vertex([.1+.11*Math.sin(t*2.6),.13-.24*t,.03*Math.cos(t*5.2)],[0,0,1]))
  return merge(knob.moved(-.19,0,0),block([-.005,-.045,0],[.17,.17,.15],.012),sweep(bend,round(.021,16),{caps:true}),block([0,.085,-.02],[.15,.075,.02],.004))
}
// One copy of the corners per finish, all in one buffer.
function setup(){
  const {corners,index,range,size}=model({name:'swatch',parts:[[FINISH.OWN,piece()]],edge:.04})
  const mould={corners:Buffer.from(corners).toString('base64'),index:Buffer.from(index.buffer).toString('base64'),range,size}
  return `(()=>{
  const mould=${JSON.stringify(mould)},raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  const corners=raw(mould.corners),index=new Uint32Array(raw(mould.index).buffer),gl=renderer.ctx.gl
  const all=new Uint8Array(corners.length*${COUNT}),buffer=gl.createBuffer(),elements=gl.createBuffer(),count=corners.length/16
  for(let f=0;f<${COUNT};f++){
    all.set(corners,f*corners.length)
    for(let i=0;i<count;i++)all[f*corners.length+i*16+6]=f
    renderer.geometry.shapes['swatch'+f]={buffer,elements,at:f*count,first:0,vertices:index.length,range:mould.range,baked:true}
  }
  gl.bindVertexArray(null)
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,all,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)
  const {arena}=run,far=o=>Math.hypot(o.p.x-${stage[0]},o.p.z-${stage[2]})>75
  arena.objects=arena.objects.filter(o=>!o.vehicle||far(o))
  arena.cars=arena.cars.filter(far)
  const places=${JSON.stringify(Array.from({length:COUNT},(_,n)=>place(n)))}
  run.board=from=>run.from=from
  arena.systems.push({name:'swatch',draw({moving}){
    for(let n=run.from;n<Math.min(run.from+${HALF},${COUNT});n++){
      const [x,y,z]=places[n]
      moving.add('swatch'+n,vec(${stage[0]}+x,y,${stage[2]}+z),vec(...mould.size),undefined,0x3f6d8c,0,0)
    }
    for(let r=0;r<3;r++)moving.add('box',vec(${stage[0]},.42+r*${TALL}-.143,${stage[2]}),vec(${WIDE*COLS+.1},.02,.3),undefined,0x8a7a66,32,0)
  }})
  renderer.enter(arena)
  return index.length/3
})()`
}
const at=([x,y,z],dx=0,dy=0,dz=0)=>[stage[0]+x+dx,y+dy,stage[2]+z+dz]
const board=(name,from)=>[{eval:`run.board(${from})`},
  {shot:name,eye:[stage[0]+.35,1.25,stage[2]+3.9],target:[stage[0],.9,stage[2]],fov:44}]
const close=from=>Array.from({length:9},(_,k)=>{
  const p=place(from+k*3+1)
  return {shot:'swatch-'+(from+k*3),eye:at(p,.15,.2,1.05),target:at(p),fov:58}
})
// The piece takes a moment to shade, so it is only made when it is asked for.
const wanted=process.argv.some(a=>/\bswatch\b/.test(a))
export const swatch=[{tick:1},...wanted?[{eval:setup()}]:[],...[0,HALF].flatMap((from,i)=>[...board('swatch-board'+i,from),...close(from)])]
