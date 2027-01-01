import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Country} from '../src/render/country.js'
import {PATCH,Sheet,bounds} from '../src/render/country-sheet.js'
import {paintOf,waysOf} from '../src/render/country-maps.js'
import {BIOME,RESERVOIR,TERRACES,heightAt,groundGrid} from '../src/game/terrain.js'
import {FAR_GRID,farGrid} from '../src/game/terrain-far.js'
import {LINE_SEEN,STREAMS,TRAILS} from '../src/game/terrain-trails.js'
import {LANDS,NATURE,WATER} from '../src/game/world.js'

// Counts what reaches the card. Every call exists and does nothing else.
function card(){
  const calls={}
  const gl=new Proxy({},{get:(_,name)=>name===name.toUpperCase()?name:(...a)=>{(calls[name]??=[]).push(a);return {}}})
  return {gl,calls}
}
const all={visible:()=>true}
const sheetOf=(grid,hole=null)=>new Sheet({gl:card().gl},grid,{points:{},index:{}},hole)
// How often every square of the grid is drawn.
function drawn(sheet){
  const {wide,deep}=sheet.grid,out=new Uint8Array(wide*deep)
  for(let n=0;n<sheet.count;n++){
    const [x,z,step]=sheet.tiles.subarray(n*4,n*4+3)
    for(let j=z;j<Math.min(z+PATCH*step,deep-1);j++)for(let i=x;i<Math.min(x+PATCH*step,wide-1);i++)out[j*wide+i]++
  }
  return out
}

test('The patches cover the country and the land behind it once, fine around the eye and coarse further out',()=>{
  const sheet=sheetOf(groundGrid()),{wide,deep,left,top,cell}=sheet.grid
  sheet.choose({x:-400,y:30,z:-1200},all,560)
  const times=drawn(sheet)
  for(let j=0;j<deep-1;j++)for(let i=0;i<wide-1;i++)assert.ok(times[j*wide+i]===1,`square ${i} ${j} is drawn ${times[j*wide+i]} times`)
  for(let n=0;n<sheet.count;n++){
    const [x,z,step]=sheet.tiles.subarray(n*4,n*4+3),away=Math.hypot(left+(x+8*step)*cell+400,top+(z+8*step)*cell+1200)
    assert.ok(step===1?away<560+230:away>560-10,`a patch of step ${step} at ${Math.round(away)} m`)
  }
  assert.ok(sheet.count*PATCH*PATCH*2<300000,'too many triangles')
  // The land behind leaves out what the ground itself covers, and nothing more.
  behind()
})
function behind(){
  const hole={left:-1570,top:-2470,right:1570,bottom:1e4},sheet=sheetOf(farGrid(),hole)
  sheet.choose({x:0,y:40,z:0},all,3400)
  const times=drawn(sheet),{wide,left,top,cell}=FAR_GRID
  let left_=0
  for(let j=0;j<FAR_GRID.deep-1;j++)for(let i=0;i<wide-1;i++){
    const x=left+i*cell,z=top+j*cell
    if(x+cell<=-1600||x>=1600||z+cell<=-2500)assert.ok(times[j*wide+i]===1,`a gap at ${x} ${z}`)
    else left_+=times[j*wide+i]===0
  }
  assert.ok(left_>0,'the hole is filled')
}
test('A tile out of sight is not drawn, and its box holds every point of it',()=>{
  const grid=groundGrid(),b=bounds(grid),{wide,deep,heights}=grid
  for(let j=0;j<deep;j+=7)for(let i=0;i<wide;i+=7){
    const k=(Math.min(b.down-1,Math.floor(j/32))*b.across+Math.min(b.across-1,Math.floor(i/32)))*2,h=heights[j*wide+i]
    assert.ok(h>=b.coarse[k]&&h<=b.coarse[k+1])
  }
  const sheet=sheetOf(grid)
  sheet.choose({x:0,y:40,z:0},{visible:()=>false},560)
  assert.equal(sheet.count,0)
})
test('Wood, rock, snow, fields, sand and paths reach the material, each in its own channel',()=>{
  const grid={wide:9,deep:9,cell:5,left:0,top:0},kinds=new Uint8Array(81).fill(BIOME.MEADOW)
  kinds.set([BIOME.WOOD,BIOME.ROCK,BIOME.SNOW,BIOME.CROP,BIOME.BEACH,BIOME.WATER])
  const paint=paintOf(kinds),ways=waysOf(kinds,grid,[[[0,30],[40,30]]])
  assert.deepEqual([0,1,2,3,4,5,6].map(i=>[...paint.subarray(i*4,i*4+4)].map(v=>v>0?1:0).join('')),['1000','0100','0010','0001','0000','0000','0000'])
  assert.deepEqual([...ways.subarray(0,28)].filter((_,i)=>i%4===0),[0,0,0,0,255,255,0])
  assert.equal(ways[(6*9+4)*4+1],255)
  assert.ok(Math.abs(ways[(7*9+4)*4+1]-255*(1-5/LINE_SEEN))<1.5)
  assert.equal(ways[(3*9+4)*4+1],0)
  // The side of the path crosses its middle value on the path itself, so that its edge can be sharp.
  const side=j=>ways[(j*9+4)*4+2]-127.5
  assert.ok(Math.abs(side(6))<1&&Math.abs(side(5)+side(7))<2&&side(5)*side(7)<-1000)
})
test('Burnt land is sent to the card when the fire has changed it, and its embers die with it',()=>{
  const {gl,calls}=card(),it=Object.create(Country.prototype)
  Object.assign(it,{ctx:{gl},embers:0,revision:-1,scorched:null,burnt:[0,0,.1,0]})
  const fire={land:{left:-1500,top:-2400,wide:301,deep:184},cells:new Uint8Array(301*184),revision:3,burning:4,glowing:0}
  const sent=()=>calls.texSubImage2D?.length??0
  it.burn(fire)
  assert.equal(calls.texImage2D.length,1)
  it.burn(fire)
  assert.equal(sent(),0)
  fire.revision++
  it.burn(fire)
  it.burn(fire)
  assert.equal(sent(),1)
  assert.ok(calls.texSubImage2D[0].at(-1)===fire.cells)
  assert.deepEqual(it.burnt,[-1500,-2400,.1,1])
  fire.burning=0
  for(let i=0;i<300;i++)it.burn(fire)
  assert.equal(it.burnt[3],0)
})
test('Footpaths lead to the summit, the lake and the towers, and streams run down to still water',()=>{
  const near=(p,x,z,r)=>Math.hypot(p[0]-x,p[1]-z)<r
  for(const {id,x,z,r} of TERRACES)assert.ok(TRAILS.some(t=>t.some(p=>near(p,x,z,r+12))),'no path to '+id)
  let long=0
  for(const line of TRAILS)for(let i=1;i<line.length;i++){
    const [ax,az]=line[i-1],[bx,bz]=line[i],len=Math.hypot(bx-ax,bz-az)
    for(let d=0;d+6<=len;d+=6){
      const at=t=>heightAt(ax+(bx-ax)*t/len,az+(bz-az)*t/len),climb=Math.abs(at(d+6)-at(d))/6
      assert.ok(climb<.95,`${(climb*100).toFixed(0)} % at ${Math.round(ax)} ${Math.round(az)}`)
      assert.ok(at(d)>WATER+.5,'through the water at '+ax+' '+az)
      const x=ax+(bx-ax)*d/len,z=az+(bz-az)*d/len
      assert.ok(!LANDS.some(a=>x>a.left+8&&x<a.right-8&&z>a.top+8&&z<a.bottom-8),'through a village at '+x+' '+z)
    }
    long+=len
  }
  assert.ok(long>3000)
  {
    const near=(line,x,z)=>line.some(([bx,bz],i)=>{
      const [ax,az]=line[i-1]??[bx,bz],l2=(bx-ax)**2+(bz-az)**2||1,t=Math.min(1,Math.max(0,((x-ax)*(bx-ax)+(z-az)*(bz-az))/l2))
      return Math.hypot(ax+(bx-ax)*t-x,az+(bz-az)*t-z)<12
    })
    assert.ok(STREAMS.length>=10)
    for(const line of STREAMS){
      const [x,z]=line.at(-1),from=heightAt(...line[0]),to=heightAt(x,z)
      let low=Infinity,up=0
      // No sill across its bed, not even between the points of the grid.
      line.forEach(([bx,bz],i)=>{
        const [ax,az]=line[i-1]??[bx,bz],parts=Math.ceil(Math.hypot(bx-ax,bz-az)/2)||1
        for(let k=0;k<=parts;k++){const h=heightAt(ax+(bx-ax)*k/parts,az+(bz-az)*k/parts);up=Math.max(up,h-low);low=Math.min(low,h)}
      })
      assert.ok(from-to>5&&up<2.6,`from ${from.toFixed()} to ${to.toFixed()} m, ${up.toFixed(1)} m uphill at ${line[0]}`)
      const edge=x<NATURE.left-130||x>NATURE.right+130||z<NATURE.top-130
      assert.ok(edge||to<WATER+4||Math.abs(to-RESERVOIR.level)<14||STREAMS.some(a=>a!==line&&near(a,x,z))||LANDS.some(a=>x>a.left-12&&x<a.right+12&&z>a.top-12&&z<a.bottom+12),'a stream ends on dry land at '+x+' '+z)
    }
  }
})
