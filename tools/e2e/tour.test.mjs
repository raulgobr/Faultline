// The parts of the tour that need no browser: command line, picture measures,
// limits, steering, the way through a building and the leash of a chapter.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {clarity,share,bloody} from './tour-image.mjs'
import {readTourOptions} from './tour-options.mjs'
import {chapters,groups} from './tour-plan.mjs'
import {openPlan,wayAround,wayIn,wayOut,flight} from './tour-route.mjs'
import {slack} from './tour-slack.mjs'
import {leash} from './tour-stage.mjs'
import {bearing} from './tour-wheel.mjs'

const picture=(width,height,color)=>{
  const data=new Uint8Array(width*height*3)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)data.set(color(x,y),(y*width+x)*3)
  return {width,height,channels:3,data}
}

test('every chapter plays in exactly one of three groups',()=>{
  assert.deepEqual(groups.flat().sort(),Object.keys(chapters).sort())
  assert.equal(groups.length,3)
})
test('the command line takes known chapters only',()=>{
  const known=['tank','boat']
  assert.deepEqual(readTourOptions(['a.html','--only=boat,boat,tank'],known).only,['boat','tank'])
  assert.equal(readTourOptions(['a.html','--strict','--browser=chrome'],known).strict,true)
  for(const bad of [[],['a.html','--only=plane'],['a.html','b.html'],['a.html','--browser=opera'],['a.html','--w=12']])
    assert.throws(()=>readTourOptions(bad,known))
})
test('haze lowers contrast and detail',()=>{
  const checks=(x,y)=>(x>>2)+(y>>2)&1?210:30,clear=picture(120,80,(x,y)=>Array(3).fill(checks(x,y)))
  const haze=picture(120,80,(x,y)=>Array(3).fill(.15*checks(x,y)+.85*170))
  const a=clarity(clear,[0,0,1,1]),b=clarity(haze,[0,0,1,1])
  assert.ok(b.detail<a.detail*.2&&b.contrast<a.contrast*.2,'haze '+JSON.stringify([a,b]))
  assert.ok(b.mean>a.mean)
})
test('blood is told from brick, skin and asphalt',()=>{
  for(const c of [[120,12,10],[70,14,12],[150,30,24]])assert.ok(bloody(...c),c+' is blood')
  for(const c of [[148,90,70],[207,168,146],[60,60,64],[220,60,50],[20,8,8]])assert.ok(!bloody(...c),c+' is none')
  assert.equal(share(picture(10,10,(x,y)=>y<5?[120,12,10]:[90,90,90]),bloody),.5)
})
test('limits stretch with the load, up to four times',()=>{
  assert.equal(slack(3,12),1)
  assert.equal(slack(30,12),3)
  assert.equal(slack(400,12),4)
})
test('bearing tells right from left and ahead from behind',()=>{
  // Heading towards -z, so +x lies to the right.
  const craft={p:[0,0,0],forward:[0,-1]}
  assert.ok(bearing(craft,[5,0,-5]).side>.5&&bearing(craft,[5,0,-5]).ahead>.5)
  assert.ok(bearing(craft,[-5,0,0]).side<-.9)
  assert.ok(bearing(craft,[0,0,9]).ahead<-.9)
})
test('a chapter that is over can send nothing more and holds no key',async()=>{
  const sent=[],driver={version:'x',keyDown:async c=>{sent.push('down '+c)},keyUp:async c=>{sent.push('up '+c)},mouseUp:async()=>{},evaluate:async()=>1}
  const own=leash(driver)
  assert.equal(own.version,'x')
  await own.keyDown('KeyW')
  await own.release()
  assert.deepEqual(sent,['down KeyW','up KeyW'])
  await assert.rejects(own.evaluate(),/over/)
})

// The routes come from the floor plans of this version of the game.
const tower={index:26,x:-28,z:84,w:26,d:26,nx:5,nz:5,base:.22,levels:8,floorsAtStart:8}
test('the way in ends in the stairwell, and every flight joins the next',async t=>{
  const plan=await openPlan(tower)
  if(!plan)return t.skip('this version has no floor plans')
  const {core}=plan.plan,near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
  const [x,,z]=wayIn(plan).at(-1)
  assert.ok(Math.abs(x-core.x)<core.w/2&&Math.abs(z-core.z)<core.d/2,'the last point lies in the stairwell')
  const [indoors,outside]=wayAround(plan,3)
  assert.ok(Math.abs(indoors[0]-core.x)<core.w/2&&Math.abs(indoors[2]-core.z)<core.d/2,'starts on the landing')
  assert.ok(Math.abs(outside[0]-core.x)>core.w/2||Math.abs(outside[2]-core.z)>core.d/2,'ends in the corridor')
  for(let f=0;f<7;f++)assert.ok(near(flight(plan,f).at(-1),flight(plan,f+1)[0])<2,'flight '+f)
  assert.ok(Math.abs(flight(plan,7).at(-1)[1]-(tower.base+32))<1e-6)
  assert.ok(near(flight(plan,7).at(-1),wayOut(plan)[0])<2)
})
