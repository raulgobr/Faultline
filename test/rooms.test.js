import test from 'node:test'
import assert from 'node:assert/strict'
import {district,makeTower} from '../src/game/district.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {H,MAT as M,PITCH,seeded,vec} from '../src/game/common.js'
import {ROOM} from '../src/game/room-kinds.js'
import {furnishStorey,styleOf} from '../src/game/furnish.js'
import {APERTURES,LAMPS,roomLight,lampPower,glazing} from '../src/game/room-light.js'
import {windowRow,castStorey} from '../src/game/window-holes.js'
import {settle,posture} from '../src/game/tenants.js'
import {exposeOffices} from '../src/game/interior.js'
import {facadeLayoutGLSL} from '../src/render/materials/facade-layout.js'
import {hash12} from '../src/render/block-walls.js'
import {IndoorLight,WIDTH} from '../src/render/indoor-light.js'

const {towers}=district()
const kindOf=a=>a.mat===M.ROOM?a.param%64:-1
const furnish=(b,f)=>furnishStorey(b,f,floorPlan(b))
const storeys=(step,floors=[0,1,2])=>towers.filter((_,i)=>i%step===0).flatMap(b=>floors.filter(f=>f<b.rows.length).map(f=>({b,f})))
const digest=({parts})=>parts.map(a=>a.shape+a.param+','+a.color+','+a.p.toArray().map(v=>v.toFixed(3))).join(';')
const boxOf=a=>{
  const turned=Math.abs(a.q.y)>.5&&Math.abs(a.q.y)<.9,x=(turned?a.s.z:a.s.x)/2,z=(turned?a.s.x:a.s.z)/2
  return [a.p.x-x,a.p.x+x,a.p.z-z,a.p.z+z]
}

test('an address is furnished the same way every time, and no two storeys look alike',()=>{
  const b=towers[21]
  assert.ok(digest(furnish(b,2))===digest(furnish(b,2)))
  const looks=storeys(9).map(({b,f})=>digest(furnish(b,f)))
  assert.equal(new Set(looks).size,looks.length)
})
test('a storey stays within 1500 parts, between its walls and between its floors',()=>{
  for(const {b,f} of storeys(4)){
    const {parts}=furnish(b,f),y=b.base+f*H
    assert.ok(parts.length>120&&parts.length<=1500,`tower ${b.index} storey ${f}: ${parts.length} parts`)
    for(const {p,s,shape} of parts){
      assert.ok([p.x,p.y,p.z,s.x,s.y,s.z].every(Number.isFinite),shape)
      assert.ok(Math.abs(p.x-b.x)<b.w/2&&Math.abs(p.z-b.z)<b.d/2&&p.y>y-.1&&p.y<y+H,`${shape} of tower ${b.index} storey ${f}`)
    }
  }
})
test('no room stays empty, and each use gets what belongs to it',()=>{
  const signs={office:'officeChair',bath:'toilet',kitchen:ROOM.CABINET,lobby:ROOM.LETTERS,shop:'till',flat:'sofa',corridor:ROOM.EXIT,meeting:ROOM.VENEER}
  const seen=new Map()
  for(const {b,f} of storeys(3)){
    const {parts,rooms,style}=furnish(b,f)
    if(style.state==='renovation')continue
    for(const r of rooms){
      const mine=parts.filter(a=>a.p.x>r.x0&&a.p.x<r.x1&&a.p.z>r.z0&&a.p.z<r.z1)
      if((r.x1-r.x0)*(r.z1-r.z0)>9)assert.ok(mine.length>5,`${r.use} of tower ${b.index} storey ${f} has ${mine.length} parts`)
      const count=seen.get(r.use)??{all:0,typical:0}
      count.all++
      if(mine.some(a=>a.shape===signs[r.use]||kindOf(a)===signs[r.use]))count.typical++
      seen.set(r.use,count)
    }
  }
  for(const use of Object.keys(signs)){
    const {all,typical}=seen.get(use)??{all:0,typical:0}
    assert.ok(all>0&&typical>all*.45,`${use}: ${typical} of ${all}`)
  }
})
test('towers differ in style, and some storeys are being renovated',()=>{
  const all=towers.flatMap(b=>b.rows.map((_,f)=>styleOf(b,f))),kinds=new Set(all.map(a=>a.kind))
  assert.deepEqual([...kinds].sort(),['corporate','home','light','loft','warm'])
  const share=all.filter(a=>a.state==='renovation').length/all.length
  assert.ok(share>.04&&share<.16,share)
  assert.ok(towers.every(b=>styleOf(b,0).state==='used'))
})

// Ground that somebody 82 cm wide can reach from the landing of the stairs.
// The narrowest doors measure 90 cm, and the grid needs a little play.
function reach(b,f,solids){
  const plan=floorPlan(b),{core}=plan,cell=.06,free=.41
  const nx=Math.ceil(b.w/cell),nz=Math.ceil(b.d/cell),grid=new Uint8Array(nx*nz),x0=b.x-b.w/2,z0=b.z-b.d/2
  const block=([ax,bx,az,bz])=>{
    for(let i=Math.max(0,Math.floor((ax-free-x0)/cell));i<=Math.min(nx-1,(bx+free-x0)/cell);i++)
      for(let k=Math.max(0,Math.floor((az-free-z0)/cell));k<=Math.min(nz-1,(bz+free-z0)/cell);k++){
        const dx=Math.max(ax-x0-i*cell,0,x0+i*cell-bx),dz=Math.max(az-z0-k*cell,0,z0+k*cell-bz)
        if(dx*dx+dz*dz<free*free)grid[i*nz+k]=1
      }
  }
  for(const a of plan.walls(f))if(a.y0<1.7)block([a.x0,a.x1,a.z0,a.z1])
  for(const a of plan.pillars)block([a.x-a.w/2,a.x+a.w/2,a.z-a.w/2,a.z+a.w/2])
  for(const a of solids)block(boxOf(a))
  const at=(x,z)=>Math.round((x-x0)/cell)*nz+Math.round((z-z0)/cell)
  const L=core.along.x?core.w:core.d,start=at(core.x-core.along.x*(L/2-.55),core.z-core.along.z*(L/2-.55)),queue=[start]
  assert.equal(grid[start],0,'the landing is free')
  grid[start]=2
  while(queue.length){
    const n=queue.pop(),i=Math.floor(n/nz),k=n%nz
    for(const [di,dk] of [[1,0],[-1,0],[0,1],[0,-1]])if(i+di>=0&&i+di<nx&&k+dk>=0&&k+dk<nz&&!grid[(i+di)*nz+k+dk]){
      grid[(i+di)*nz+k+dk]=2
      queue.push((i+di)*nz+k+dk)
    }
  }
  return p=>grid[at(p.x,p.z)]===2
}
// Houses of two bays and long halls, as the new districts have them.
const others=[[2,2],[2,3],[3,3],[4,4],[2,5],[4,5],[3,9],[5,8]].flatMap(([m,n],k)=>[undefined,'housing'].map((use,i)=>{
  const b=makeTower(.5*PITCH,.5*PITCH,i?n:m,i?m:n,3,k%6,seeded(k*2+i+3),k*2+i)
  b.use=use
  return b
}))
test('nine tenths of a metre stay free at every door, and every room can be reached from the stairs',()=>{
  let doors=0
  for(const {b,f} of [...storeys(10),...others.flatMap(b=>[0,1,2].map(f=>({b,f})))]){
    const {solids,rooms}=furnish(b,f),reached=reach(b,f,solids),boxes=solids.map(boxOf)
    for(const r of rooms)for(const {p,dir,width,open,street} of r.doors){
      const name=`tower ${b.index} storey ${f}: door of ${r.use} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`,half=Math.min(.9,width)/2
      const far=p.clone().addScaledVector(dir,-.95),lane=dir.x?[Math.min(p.x,far.x),Math.max(p.x,far.x),p.z-half,p.z+half]:[p.x-half,p.x+half,Math.min(p.z,far.z),Math.max(p.z,far.z)]
      assert.ok(!boxes.some(a=>a[0]<lane[1]-.01&&a[1]>lane[0]+.01&&a[2]<lane[3]-.01&&a[3]>lane[2]+.01),name)
      if(street)continue
      doors++
      // A column may stand in the middle of a wide opening.
      const inside=o=>reached(p.clone().addScaledVector(dir,-.55).add(vec(dir.z*o,0,dir.x*o)))
      if(open)assert.ok([0,-1.2,1.2].some(inside),name)
      else assert.ok(reached(p)&&inside(0),name)
    }
  }
  assert.ok(doors>100)
})
test('floors and ceilings break with the bay that carries them',()=>{
  for(const {b,f} of storeys(12))for(const a of furnish(b,f).parts){
    if(![ROOM.CARPET,ROOM.WOOD,ROOM.TILE,ROOM.STONE,ROOM.CEILING,ROOM.RAW].includes(kindOf(a))||a.shape!=='box'||a.s.y>.045)continue
    const runner=kindOf(a)===ROOM.CARPET&&a.param>=128
    if(!runner)assert.ok(a.s.x<5.2+.62&&a.s.z<5.2+.62,`${a.s.x} x ${a.s.z}`)
  }
})
test('windows have the size that the facade draws',()=>{
  const rows=[...facadeLayoutGLSL.matchAll(/(?:family==(\w+)\))?return Layout\(([^;]+)\);/g)]
  const names=['CURTAIN','GRID','STONE','PIERS','DECO','STEEL']
  const split=text=>{let depth=0,at='';const list=[];for(const c of text){if(c==='('||c==='?')depth++;if(c===')'||c===':')depth--;if(c===','&&!depth){list.push(at);at=''}else at+=c}return [...list,at]}
  for(const b of towers.filter((_,i)=>i%5===0)){
    const name=b.residential?'BRICKWORK':names[b.style],text=rows.find(a=>(a[1]??'CURTAIN')===name)[2]
    const r={x:hash12(b.index,3.7),y:hash12(b.index,19.1),z:hash12(b.index,41.3),w:hash12(b.index,67.9)}
    const [count,pier,sill,head]=split(text).slice(0,4).map(t=>Function('r','return '+t)(r)),mine=windowRow(b,2)
    for(const [key,value] of Object.entries({count,pier,sill,head}))assert.ok(Math.abs(mine[key]-value)<1e-6,`${name} ${key}: ${mine[key]} and ${value}`)
  }
})
test('the sun passes windows and stops at piers, sills and partitions',()=>{
  const b=towers[21],f=2,plan=floorPlan(b),made=furnish(b,f),list=[],y=b.base+f*H,z=b.z+b.d/2-.18
  const shell=plan.walls(f).map(w=>({bay:w.i*b.nz+w.j,wall:true,solid:{p:vec((w.x0+w.x1)/2,y+(w.y0+w.y1)/2,(w.z0+w.z1)/2),s:vec(w.x1-w.x0,w.y1-w.y0,w.z1-w.z0)}}))
  const goods=made.solids.map(solid=>({bay:0,goods:true,solid}))
  castStorey({add:(shape,p,s,q)=>list.push({p:p.clone(),s:s.clone(),back:q?.clone().invert()})},b,{f,row:b.rows[f],shell,goods})
  const blocked=(px,py)=>list.some(({p,s,back})=>{
    const at=vec(px,py,z).sub(p)
    if(back)at.applyQuaternion(back)
    return Math.abs(at.x)<s.x/2&&Math.abs(at.y)<s.y/2&&Math.abs(at.z)<s.z/2
  })
  const {sill,head}=windowRow(b,f)
  let open=0
  const tries=200
  for(let i=0;i<tries;i++)if(!blocked(b.x-b.w/2+.8+(b.w-1.6)*i/(tries-1),y+(sill+head)/2))open++
  const share=glazing(b,f)[2]
  assert.ok(open/tries>share-.2&&open/tries<1,`${open} of ${tries}, glazed share ${share.toFixed(2)}`)
  assert.ok(blocked(b.x,y+sill/2)&&blocked(b.x,y+(head+H)/2))
})
test('rooms get daylight by their windows, lamps go out in a wrecked tower',()=>{
  const b=towers[26],f=2,{lamps}=furnish(b,f),rooms=roomLight(b,f,lamps)
  assert.ok(rooms.every(r=>r.apertures.length<=APERTURES&&r.lamps.length<=LAMPS))
  const bright=rooms.filter(r=>r.r.windows.length),inner=rooms.filter(r=>!r.r.windows.length&&r.r.use==='corridor')
  assert.ok(Math.min(...bright.map(r=>r.day))>Math.max(...inner.map(r=>r.day)))
  assert.ok(rooms.every(r=>r.day<.45))
  const row={tiles:Array.from({length:20},()=>({alive:true})),scar:0},tower={index:3,rows:[row,row,row,row],floorsAtStart:4}
  const at=n=>{row.tiles.forEach((t,i)=>{t.alive=i>=n});return new Set(Array.from({length:400},(_,i)=>lampPower(tower,1,i*.05)))}
  assert.deepEqual([...at(0)],[1])
  assert.deepEqual([...at(3)].sort(),[.12,1])
  assert.deepEqual([...at(8)],[0])
})
test('residents take the seats, look up at a visitor and get down when the house is hit',()=>{
  const b=towers[21],f=3,made=furnish(b,f),row=b.rows[f]
  assert.ok(made.seats.length>3)
  for(const {p} of made.seats)assert.ok(made.rooms.some(r=>p.x>r.x0&&p.x<r.x1&&p.z>r.z0&&p.z<r.z1))
  const people=Array.from({length:30},(_,i)=>({away:i%3===0,seed:i*.2,style:{size:1}}))
  const house={levels:[]}
  house.levels[f]=[{people}]
  const list=settle({walls:new Map([[b,house]])},{b,f,row,made})
  assert.ok(list.length>3&&list.length<=12)
  assert.equal(new Set(list.map(t=>t.resident)).size,list.length)
  assert.ok(list.every(t=>!t.resident.away))
  const t=list.find(t=>t.seat.on),side=vec(Math.cos(t.seat.yaw),0,-Math.sin(t.seat.yaw)),eye=t.seat.p.clone().addScaledVector(side,2).setY(t.seat.p.y+1.6)
  let pose
  for(let i=0;i<120;i++)pose=posture(t,eye,10+i/60,Infinity,1/60)
  assert.equal(pose.seated,1)
  assert.ok(pose.gaze>.8,`turned by ${pose.gaze}`)
  for(let i=0;i<180;i++)pose=posture(t,eye,12+i/60,12,1/60)
  assert.equal(pose.seated,0)
  assert.equal(pose.figure.brace,1)
})
test('a blast makes up no office furniture in a storey that has real rooms',()=>{
  const tiles=b=>[b.rows[5].tiles.find(t=>t.wall)],[shut,open]=towers.filter(b=>b.rows.length>7&&b.nx>4&&b.nz>4&&!b.residential)
  assert.ok(exposeOffices(shut,tiles(shut)).length>0)
  const row=open.rows[5]
  assert.equal(exposeOffices(open,tiles(open),[{b:open,row}]).filter(a=>a.p.y>open.base+5*H&&a.p.y<open.base+6*H).length,0)
})
test('a storey that closes does not move the light of the others',()=>{
  const sent=[],gl=new Proxy({},{get:(_,k)=>k==='texSubImage2D'?(...a)=>sent.push([a[3],a[5]]):k===k.toUpperCase()?1:()=>({})})
  const light=new IndoorLight({gl}),b=towers[21],open=f=>({b,f,lamps:furnish(b,f).lamps,goods:[],version:1})
  const [one,two]=[open(1),open(2)],set=new Set([one,two])
  light.update(set,1)
  light.update(set,1.1)
  assert.deepEqual([...light.open.slice(0,2)],[b.index,1])
  assert.ok(light.open[2]>0&&light.open[2]<1,'panes clear step by step')
  for(let i=0;i<20;i++)light.update(set,1.2+i*.1)
  assert.equal(light.open[2],1)
  sent.length=0
  light.update(set,4)
  assert.equal(sent.length,0,'nothing is sent while nothing changes')
  set.delete(one)
  light.update(set,4.1)
  assert.deepEqual(sent,[[0,1]],'only the header')
  assert.deepEqual([...light.open.slice(0,2)],[b.index,2])
  // The next one to open takes the free place, not that of a neighbour.
  const rows=({b,f})=>{
    for(let o=0;o<80;o+=8)if(light.data[o+4]===Math.fround(b.base+f*H)&&light.data[o+6])
      return [...light.data.slice(light.data[o+5]*WIDTH*4,(light.data[o+5]+light.data[o+6])*WIDTH*4)].join()
  }
  const before=rows(two)
  assert.ok(before.length>400)
  set.add(open(3))
  light.update(set,4.2)
  assert.ok(rows(two)===before)
  light.update(new Set(),5)
  assert.equal(light.open[0],-9)
})
