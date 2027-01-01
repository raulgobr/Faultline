import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {headingOf} from '../src/map-marks.js'
import {drawLife,drawWild} from '../src/map-live.js'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {createLivestock} from '../src/game/livestock.js'
import {createWildlife} from '../src/game/wildlife.js'
import {Physics} from '../src/game/physics.js'
import {CELL} from '../src/game/terrain.js'
import {NATURE} from '../src/game/world.js'
import {rot} from '../src/game/common.js'

await Physics.ready()
const view=(x,z,r)=>({x,z,r}),at=(x,y,z)=>({x,y,z})
// Notes the calls that matter with the colours of that moment.
function pen(){
  const list=[],c={fillStyle:'',strokeStyle:'',lineWidth:1}
  for(const name of ['save','restore','beginPath','moveTo','lineTo','closePath','translate','rotate','scale','fill','stroke','arc','fillRect','drawImage'])
    c[name]=(...a)=>{list.push({name,a,fill:c.fillStyle,line:c.strokeStyle})}
  return {c,list,of:name=>list.filter(e=>e.name===name)}
}
// Canvases of the page that count what is put on them and keep the last pixels.
function canvases(t){
  const page=openPage(t),made=[],create=document.createElement.bind(document)
  t.mock.method(document,'createElement',tag=>{
    if(tag!=='canvas')return create(tag)
    const ctx={...pen().c,setTransform(){},clearRect(){},puts:0,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(image){this.puts++;this.data=image.data}}
    const el={width:0,height:0,ctx,getContext:()=>ctx}
    made.push(el)
    return el
  })
  return {page,made}
}

test('airliners fly on the map the way they point, never smaller than they can be seen',()=>{
  const plane=(type,x,y,z,yaw,speed,state)=>({type,p:at(x,y,z),q:rot(0,yaw),speed,state})
  // To the north, to the west and to the east.
  for(const [yaw,turn] of [[0,0],[Math.PI/2,-Math.PI/2],[-Math.PI/2,Math.PI/2]])assert.ok(Math.abs(headingOf(rot(0,yaw))-turn)<1e-6)
  const arena={airtraffic:{planes:[plane('narrow',0,0,1360,Math.PI/2,40,'landed'),plane('heavy',60,0,1300,0,0,'docked'),
    plane('narrow',30,200,1340,0,70,'climb'),plane('narrow',5000,0,1360,0,70,'approach')]}}
  const near=pen(),far=pen()
  drawLife(near.c,arena,view(0,1340,110),1,0)
  drawLife(far.c,arena,view(0,300,1968),6.5,0)
  const sizes=p=>p.of('scale').map(e=>e.a[1])
  // Three are in the picture. The one in the air throws a shadow, so it is there twice.
  assert.deepEqual(sizes(near),[38,72,38,38])
  assert.ok(sizes(far).every(long=>long>=15*6.5))
  const tints=near.of('fill').map(e=>e.fill)
  assert.ok(tints[0]===tints[3]&&tints[1]!==tints[0],'who moves is brighter than who is parked')
})

test('the wave of the reactor is drawn as far as it has come, and only while it runs',()=>{
  const ring=reactor=>{
    const p=pen()
    drawLife(p.c,{reactor},view(600,-300,400),1.3,0)
    return Math.max(0,...p.of('arc').map(e=>e.a[2]))
  }
  assert.equal(ring({state:'blast',p:at(640,8,-300),front:260}),260)
  for(const state of ['running','alarm','critical','after'])assert.equal(ring({state,p:at(640,8,-300),front:260}),0,state)
})

test('herds are small marks for those who are close, and not on the overview',()=>{
  const arena=new Arena('free',()=>{},false,{areas:['goldfield']}),player=new Player(arena)
  const livestock=createLivestock(arena,player),wildlife=createWildlife(arena,player)
  const count=(from,a,r)=>{
    const p=pen(),{x,z}=a.p??a
    drawLife(p.c,from,view(x,z,r),1,0)
    return p.of('arc').length
  }
  for(const [from,list] of [[{livestock},livestock.list],[{wildlife},wildlife.animals]]){
    const [one]=list,close=count(from,one,30)
    assert.ok(close>0)
    assert.equal(count(from,one,1968),0)
    one.dead=true
    assert.equal(count(from,one,30),close-1,'nobody looks for a dead animal')
  }
})

test('burnt land turns black and flames orange, painted twice a second at most',t=>{
  const {made}=canvases(t),wide=(NATURE.right-NATURE.left)/CELL+1,deep=(NATURE.bottom-NATURE.top)/CELL+1
  const cells=new Uint8Array(wide*deep),k=90*wide+40,fire={cells,revision:0,front:{count:1,k:Int32Array.of(k+1)}},arena={wildfire:fire}
  const {c,of}=pen(),puts=()=>made.reduce((n,el)=>n+el.ctx.puts,0)
  drawWild(c,arena,view(0,0,67),2,100)
  assert.equal(made.length,0,'without a fire there is nothing to paint')
  cells[k]=255
  for(let i=0;i<20;i++){
    fire.revision++
    drawWild(c,arena,view(0,-900,67),2,100+i*.095)
  }
  assert.ok(puts()>=3&&puts()<=5,'painted '+puts()+' times in two seconds')
  const {data}=made[0].ctx,pixel=n=>[...data.slice(n*4,n*4+4)]
  assert.ok(pixel(k)[0]<40&&pixel(k)[3]>150&&pixel(k+1)[0]===255&&pixel(k+1)[2]<90&&pixel(k+2)[3]===0)
  // It lies where the land is: one point for each square of its net.
  const [,x,z,w,d]=of('drawImage').at(-1).a
  assert.ok(x===NATURE.left-CELL/2&&z===NATURE.top-CELL/2&&w===wide*CELL&&d===deep*CELL)
})

test('single trees are painted anew only when the view leaves them or one has changed',t=>{
  const {made}=canvases(t)
  let asked=0
  const trees={count:2,x:[0,8],z:[-900,-900],size:[20,20],kind:[0,1],state:new Uint8Array(2)}
  const forest={trees,revision:1,look:i=>trees.state[i],near(x,z,r,each){asked++;each(0);each(1)}},arena={forest},{c}=pen()
  const picture=(x,time)=>drawWild(c,arena,view(x,-900,67),2,time,true)
  for(let i=0;i<30;i++)picture(i,10+i*.1)
  assert.equal(asked,1)
  picture(200,14)
  assert.equal(asked,2)
  forest.revision++
  picture(200,14.1)
  assert.equal(asked,2)
  picture(200,14.7)
  assert.equal(asked,3)
  // Down in the city nobody asks for trees, and from far away nobody sees them.
  drawWild(c,arena,view(0,0,67),2,20,true)
  drawWild(c,arena,view(0,-900,900),.6,20)
  assert.equal(asked,3)
  assert.equal(made.length,1)
})

test('the lake behind the broken dam runs dry and its water stands in the valley',t=>{
  const {made}=canvases(t),{c}=pen(),reservoir={broken:false,depthAt:(x,z)=>z>-1330&&z<-1200?2:0}
  drawWild(c,{reservoir},view(505,-1400,300),1.5,5)
  assert.equal(made.length,0)
  reservoir.broken=true
  drawWild(c,{reservoir},view(505,-1400,300),1.5,5)
  const {data}=made[0].ctx,{width}=made[0],pixel=(x,z)=>[...data.slice(((z+1650)/10*width+(x-360)/10)*4).slice(0,4)]
  const [bed,,,full]=pixel(500,-1480),[,,wet,deep]=pixel(510,-1250)
  assert.ok(bed>80&&full>200&&wet>150&&deep>100)
})
