import {test} from 'node:test'
import assert from 'node:assert/strict'
import {collectMarks,rangeText} from '../src/hud-marks.js'
import {Targets} from '../src/game/targets.js'
import {vec,rot} from '../src/game/common.js'

const W=1879,H=922
// A canvas that remembers its plates and words. Six pixels a letter.
function stage(panels=[]){
  const plates=[],words=[],rings=[],asked=[]
  const ctx=new Proxy({fillStyle:'',measureText(text){asked.push(text);return {width:text.length*6}},
    fillRect(x,y,w,h){if(this.fillStyle==='#0b131fed')plates.push({left:x,top:y,right:x+w,bottom:y+h})},
    fillText(text,x,y){words.push({text,x,y})},arc(x,y,r){rings.push({x,y,r})}},{get:(o,key)=>o[key]??(()=>{})})
  const targets=new Targets({clientWidth:W,clientHeight:H,width:0,height:0,getContext:()=>ctx},panels)
  const view={eye:vec(0,10,0),q:rot(),fov:72}
  const draw=(marks,arena={},...more)=>{
    plates.length=words.length=rings.length=0
    targets.draw({response:{level:0},...arena},view,{cleanView:false},marks,...more)
    return words.map(w=>w.text)
  }
  return {draw,plates,words,rings,asked,targets}
}
const systems=(...list)=>({systems:[{},{marks(add){for(const mark of list)add(...mark)}}]})

test('the marks of all systems come as a copy, without places that are nowhere',()=>{
  const p=vec(1,2,3),list=collectMarks(systems([p,'Truck 1','bad'],[null,'x'],[vec(NaN,0,0),'y'],[{x:4,y:5,z:6},7,'odd'],[vec()]))
  assert.deepEqual(list.map(m=>[m.text,m.tone]),[['Truck 1','bad'],['7','info'],['','info']])
  p.set(9,9,9)
  assert.ok(list[0].p.x===1&&list[1].p.z===6)
  assert.equal(collectMarks({}).length,0)
  assert.equal(collectMarks(null).length,0)
})

test('a mark has its name and its distance at its place, without any enemies about',()=>{
  const {draw,plates}=stage()
  assert.deepEqual(draw(collectMarks(systems([vec(20,10,-60),'Hotel','info']))),['63 m','Hotel'])
  assert.equal(plates.length,1)
  assert.ok(plates[0].left>W*.5&&plates[0].bottom<H*.5)
  assert.deepEqual(draw([]),[])
  assert.equal(rangeText(999),'999 m')
  assert.equal(rangeText(1240),'1.2 km')
})

test('what lies behind or beside the player is named at the edge, inside the picture',()=>{
  const {draw,plates}=stage()
  for(const p of [vec(0,10,80),vec(-900,10,-10),vec(700,10,20),vec(0,500,-10)]){
    assert.equal(draw(collectMarks(systems([p,'Train','warn']))).length,2)
    const [b]=plates
    assert.ok(b.left>=0&&b.top>=0&&b.right<=W&&b.bottom<=H)
  }
})

test('words of marks stay off the crosshair, off the panels and off each other',()=>{
  const panel={left:800,top:380,right:1100,bottom:455,width:300,height:75}
  const {draw,plates}=stage([{getBoundingClientRect:()=>panel}])
  draw(collectMarks(systems([vec(0,10,-50),'Straight ahead'],[vec(0,9.2,-50),'Just below'],[vec(-9,5,-50),'Lower'],[vec(-9.5,4.9,-50),'Beside it'],[vec(9,12,-50),'On the panel'])))
  const hits=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom
  const cross={left:W/2-15,right:W/2+15,top:H/2-15,bottom:H/2+15}
  assert.equal(plates.length,1)
  assert.ok(plates.every(b=>!hits(b,panel)&&!hits(b,cross)))
  assert.ok(plates.every((a,i)=>plates.every((b,j)=>i===j||!hits(a,b))))
})

test('a mark moves above the crosshair instead of covering it',()=>{
  const {draw,rings}=stage()
  // Straight under it, a little below, and well beside it.
  for(const [x,y,moved] of [[0,10,true],[.2,9.4,true],[2,10,false]]){
    assert.deepEqual(draw(collectMarks(systems([vec(x,y,-20),'1']))),['1'])
    const [{x:cx,y:cy,r}]=rings
    assert.ok(cy+r<H/2-18||Math.abs(cx-W/2)-r>18,'the ring at '+[cx,cy])
    assert.equal(Math.abs(cx-W/2)<40,moved)
  }
})

test('a ring stays on its spot, also under the crosshair, and its words stand above it',()=>{
  const {draw,plates,rings}=stage(),[still]=collectMarks(systems([vec(1,2,3),'Plain']))
  assert.equal(still.ring,false)
  // Half a metre at 50 m is about six pixels, far inside of what other marks keep free.
  for(const [x,y] of [[0,10],[.5,9.5],[-.5,10.5],[6,4]]){
    draw(collectMarks(systems([vec(x,y,-50),'Shoot here','warn',true])))
    const f=H/2/Math.tan(36*Math.PI/180),[ring]=rings
    assert.ok(Math.abs(ring.x-W/2-x*f/50)<.01&&Math.abs(ring.y-H/2+(y-10)*f/50)<.01,[x,y].join())
    if(plates.length)assert.ok(plates[0].bottom<=ring.y-ring.r)
  }
  draw(collectMarks(systems([vec(0,10,-50),'Shoot here','warn',true])))
  assert.equal(plates.length,1,'the words are there when the aim is right')
})

test('the number of a charge stands on its spot only, and four names are enough',()=>{
  const {draw,rings}=stage()
  assert.deepEqual(draw(collectMarks(systems([vec(3,10,-20),'1'],[vec(4,10,20),'2']))),['1'])
  assert.equal(rings.length,1)
  // The ring of the goal and what is bad news go first, then whatever is nearest.
  const many=Array.from({length:12},(_,i)=>[vec(i*9-50,10+i,-60-i*9),'Place '+String.fromCharCode(65+i),i===11?'bad':'info'])
  const names=draw(collectMarks(systems(...many))).filter(text=>/^Place/.test(text))
  assert.ok(names.length===4&&names.includes('Place L')&&!names.includes('Place K'),names.join())
})

test('the width of a text is asked for once, not in every picture',()=>{
  const {draw,plates,asked}=stage(),marks=()=>collectMarks(systems([vec(22,10,-61),'Union Hospital','good'],[vec(-900,10,40),'Freighter']))
  assert.equal(draw(marks()).length,4)
  const first=plates.map(b=>b.right-b.left),before=asked.length
  for(let i=0;i<10;i++)draw(marks())
  assert.equal(asked.length,before)
  assert.deepEqual(plates.map(b=>b.right-b.left),first)
})

test('marks stay when the player does not want enemies marked, enemies go',()=>{
  const {draw}=stage(),tank={kind:'tank',p:vec(-12,10,-60),q:rot(),s:vec(3,2.4,6),v:vec(),hp:80,maxHp:100}
  const arena={time:1,detail:1,response:{level:4,units:[tank]},crowd:{armed:[]},physics:{ray:()=>null}}
  const marks=()=>collectMarks(systems([vec(20,10,-60),'Hotel']))
  assert.ok(draw(marks(),arena).includes('TANK'))
  assert.deepEqual(draw(marks(),arena,false),['63 m','Hotel'])
  assert.deepEqual(draw([],arena,false),[])
})

test('Goliath with the ring on its weak spot is not named a second time by its mark',()=>{
  const {draw}=stage(),knee={p:vec(-3,8,-170),q:rot(),s:vec(2.8,2.8,2.8),v:vec(),hp:900,maxHp:900}
  const arena={time:1,detail:1,boss:{title:'Goliath',target:knee},response:{level:7,units:[]},crowd:{armed:[]},physics:{ray:()=>null}}
  const marks=()=>collectMarks(systems([vec(8,16,-178),'Goliath','bad'],[vec(60,10,-60),'Hotel']))
  const words=draw(marks(),arena)
  assert.ok(words.includes('GOLIATH')&&words.includes('Hotel'))
  assert.ok(!words.includes('Goliath'))
  // Without the ring the mark is all there is.
  assert.ok(draw(marks(),arena,false).includes('Goliath'))
})
