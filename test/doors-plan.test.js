import test from 'node:test'
import assert from 'node:assert/strict'
import {district,makeTower} from '../src/game/district.js'
import {floorPlan,CLEAR} from '../src/game/floor-plan.js'
import {fitRoof} from '../src/game/openings.js'
import {H,PITCH,seeded,vec} from '../src/game/common.js'

const city=district().towers
// Sizes that only the new districts have: small houses and long halls.
const sizes=[[2,2],[2,3],[3,3],[2,4],[2,5],[2,6],[4,4],[4,5],[5,5],[2,9],[3,7],[3,11],[4,7],[4,12],[5,8],[6,7],[7,9],[8,8]]
const others=[]
for(const [m,n] of sizes)for(const [nx,nz] of m===n?[[m,n],[m,n]]:[[m,n],[n,m]])for(const use of [undefined,'housing']){
  const index=others.length,b=makeTower(.5*PITCH,.5*PITCH,nx,nz,4,index%6,seeded(index+3),index)
  b.use=use
  fitRoof(b)
  others.push(b)
}
const towers=[...city,...others]
const name=(b,f)=>`tower ${b.index} (${b.nx}x${b.nz}) storey ${f}`
const area=r=>(r.x1-r.x0)*(r.z1-r.z0)
const overlap=(a,b,by=0)=>a.x0<b.x1-by&&a.x1>b.x0+by&&a.z0<b.z1-by&&a.z1>b.z0+by
const well=({core:c})=>({x0:c.x-c.w/2,x1:c.x+c.w/2,z0:c.z-c.d/2,z1:c.z+c.d/2})
const storeys=b=>[0,1,2,3].filter(f=>f<b.levels)

test('rooms and stairs fill every storey without overlapping',()=>{
  for(const b of towers)for(const f of storeys(b)){
    const plan=floorPlan(b),cells=[well(plan),...plan.rooms(f)]
    let sum=0
    for(let i=0;i<cells.length;i++){
      const a=cells[i]
      assert.ok(a.x1-a.x0>1.9&&a.z1-a.z0>1.9,`${name(b,f)}: a room is ${(a.x1-a.x0).toFixed(2)} by ${(a.z1-a.z0).toFixed(2)}`)
      assert.ok(a.x0>=b.x-b.w/2+.35&&a.x1<=b.x+b.w/2-.35&&a.z0>=b.z-b.d/2+.35&&a.z1<=b.z+b.d/2-.35,`${name(b,f)}: a room leaves the house`)
      for(let j=0;j<i;j++)assert.ok(!overlap(a,cells[j]),`${name(b,f)}: two rooms overlap`)
      sum+=area(a)
    }
    const inside=(b.w-.72)*(b.d-.72)
    assert.ok(sum>inside*.93&&sum<inside,`${name(b,f)}: rooms cover ${(sum/inside).toFixed(3)} of the floor`)
  }
})

test('no wall, door or stair stands where a column stands',()=>{
  for(const b of towers){
    const plan=floorPlan(b)
    for(const tile of b.rows[0].tiles)for(const a of tile.parts){
      if(!a.pillar||tile.wall)continue
      assert.ok(plan.pillars.some(p=>Math.hypot(p.x-a.p.x,p.z-a.p.z)<.01),`${name(b,0)}: unknown column`)
    }
    for(const p of plan.pillars){
      const box={x0:p.x-p.w/2,x1:p.x+p.w/2,z0:p.z-p.w/2,z1:p.z+p.w/2}
      assert.ok(!overlap(box,well(plan)),`${name(b,0)}: a column in the stairwell`)
      for(const f of storeys(b)){
        for(const w of plan.walls(f))assert.ok(!overlap(box,w),`${name(b,f)}: a column in a wall`)
        for(const room of plan.rooms(f))for(const d of room.doors)if(!d.open&&!d.street){
          const across=Math.abs((p.x-d.p.x)*d.dir.x+(p.z-d.p.z)*d.dir.z)
          const along=Math.abs((p.x-d.p.x)*d.dir.z+(p.z-d.p.z)*d.dir.x)
          assert.ok(across>1.1||along>p.w/2+d.width/2+.2,`${name(b,f)}: a column blocks a door`)
        }
      }
    }
  }
})

test('every room and the stairs can be reached from the street',()=>{
  for(const b of towers)for(const f of storeys(b)){
    const plan=floorPlan(b),rooms=plan.rooms(f),stairs=well(plan)
    const at=(x,z)=>[...rooms,stairs].find(r=>x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1)
    // Upstairs people arrive by the stairs.
    const reached=new Set([f?stairs:rooms.find(r=>r.doors.some(d=>d.street&&d.p===plan.door.p))])
    assert.ok(!reached.has(undefined),`${name(b,f)}: the main entrance opens into nothing`)
    for(let size=0;size<reached.size;){
      size=reached.size
      for(const r of rooms)for(const d of r.doors)if(!d.street){
        const other=at(d.p.x+d.dir.x*.2,d.p.z+d.dir.z*.2)
        assert.ok(other&&other!==r,`${name(b,f)}: a door opens into nothing`)
        if(reached.has(r))reached.add(other)
        if(reached.has(other))reached.add(r)
      }
    }
    assert.equal(reached.size,rooms.length+1,`${name(b,f)}: a room cannot be reached`)
  }
})

test('walls leave the doors free and close everything else',()=>{
  for(const b of towers)for(const f of storeys(b)){
    const plan=floorPlan(b),walls=plan.walls(f)
    for(const w of walls){
      assert.ok(w.i>=0&&w.i<b.nx&&w.j>=0&&w.j<b.nz&&w.y1<=CLEAR+1e-6)
      assert.ok(Math.max(w.x1-w.x0,w.z1-w.z0)<5.21,`${name(b,f)}: a wall crosses a bay line`)
    }
    for(const room of plan.rooms(f))for(const d of room.doors){
      const hit=y=>walls.some(w=>d.p.x>w.x0-.01&&d.p.x<w.x1+.01&&d.p.z>w.z0-.01&&d.p.z<w.z1+.01&&y>w.y0&&y<w.y1)
      assert.ok(!hit(1),`${name(b,f)}: a wall in a doorway`)
      assert.ok(d.open||d.street||hit(3),`${name(b,f)}: nothing above a door`)
    }
  }
})

test('the stairwell stays within one bay and the plan never changes',()=>{
  for(const b of towers){
    const plan=floorPlan(b),{i,j}=plan.core,box=well(plan)
    const x0=b.x-b.w/2+i*b.dx,z0=b.z-b.d/2+j*b.dz
    assert.ok(box.x0>=x0-.01&&box.x1<=x0+b.dx+.01&&box.z0>=z0-.01&&box.z1<=z0+b.dz+.01,`${name(b,0)}: the stairs cross a bay line`)
    assert.ok(Math.max(plan.core.w,plan.core.d)>4.75&&Math.min(plan.core.w,plan.core.d)>2.7)
    assert.ok(plan.storeys===b.levels&&plan.doors.length>=3&&plan.door===plan.doors[0])
    assert.ok(floorPlan(b)===plan&&plan.rooms(1)===plan.rooms(1)&&plan.walls(1)===plan.walls(1))
    const y=plan.rooms(1)[0].doors[0].p.y
    assert.ok(Math.abs(y-(b.base+H))<1e-6)
  }
  const again=district().towers
  const flat=b=>JSON.stringify([0,1,2,3].filter(f=>f<b.levels).map(f=>floorPlan(b).rooms(f)))
  for(const n of [0,13,36,67,87,105])assert.ok(flat(city[n])===flat(again[n]),`tower ${n} is planned differently`)
})

test('the door of the stairs is at the end where the flights begin',()=>{
  for(const b of towers){
    const plan=floorPlan(b),{core}=plan,{along}=core,half=(along.x?core.w:core.d)/2
    for(const f of [0,1])for(const room of plan.rooms(f))for(const {p,dir,street} of room.doors){
      const x=p.x+dir.x*.5-core.x,z=p.z+dir.z*.5-core.z
      if(street||Math.abs(x)>core.w/2||Math.abs(z)>core.d/2)continue
      assert.ok((p.x-core.x)*along.x+(p.z-core.z)*along.z<-half+.2,`tower ${b.index}, storey ${f}`)
    }
  }
})

test('nothing on a roof reaches down into the rooms',()=>{
  const axis=vec()
  for(const b of towers)for(const a of b.crown){
    if(a.cosmetic||b.landmark)continue
    let half=0
    for(const k of ['x','y','z'])half+=Math.abs(axis.set(0,0,0).setComponent('xyz'.indexOf(k),a.s[k]).applyQuaternion(a.q).y)/2
    assert.ok(a.p.y-half>b.top-.6,`${name(b,b.levels)}: ${a.shape} hangs ${(b.top-a.p.y+half).toFixed(1)} m down`)
  }
})
