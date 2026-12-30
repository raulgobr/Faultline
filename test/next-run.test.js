import {test} from 'node:test'
import assert from 'node:assert/strict'
import {NextRun} from '../src/game/next-run.js'

// Rehearsals that end when the test says so. Like the real one, each borrows
// the tool of the run and gives it back at its end.
function stage(){
  const log={made:0,shown:0,open:0,most:0,waiting:[]}
  const next=new NextRun({
    async make(){return {id:++log.made,tool:0}},
    async show(run){
      const tool=run.tool
      log.shown++
      log.most=Math.max(log.most,++log.open)
      run.tool=7
      await new Promise((done,fail)=>log.waiting.push({done,fail}))
      run.tool=tool
      log.open--
    }
  })
  return {next,log,end:async()=>{log.waiting.shift().done();await settled()}}
}
const settled=()=>new Promise(done=>setTimeout(done))

test('One city is generated however often it is asked for, and it is handed over once',async()=>{
  const {next,log,end}=stage()
  const [a,b]=await Promise.all([next.prepare(),next.prepare()])
  assert.ok(a===b&&log.made===1&&!next.ready)
  next.rehearse()
  await settled()
  await end()
  assert.ok(next.ready)
  const run=await next.finish()
  assert.ok(run===a&&log.shown===1&&next.run===null&&!next.ready)
  await next.prepare()
  assert.equal(log.made,2)
})
test('Play pressed right after a change of look waits for the rehearsal that is still running',async()=>{
  const {next,log,end}=stage()
  await next.prepare()
  next.rehearse()
  await settled()
  next.stale()
  let playing=null
  next.finish().then(run=>{playing=run})
  await settled()
  assert.ok(!playing&&log.shown===1,'the old rehearsal still holds the tool')
  await end()
  assert.ok(!playing&&log.shown===2,'the new look is drawn')
  await end()
  assert.ok(playing)
  assert.equal(playing.tool,0)
  assert.equal(log.most,1)
})
test('Changes in quick succession never overlap, and only the last one counts',async()=>{
  const {next,log,end}=stage()
  await next.prepare()
  next.rehearse()
  await settled()
  for(let i=0;i<4;i++){next.stale();next.rehearse()}
  await settled()
  assert.ok(log.shown===1&&!next.ready)
  await end()
  // The three in between were replaced before they began.
  assert.ok(log.shown===2&&!next.ready)
  await end()
  assert.ok(next.ready&&log.most===1)
  assert.equal(next.run.tool,0)
})
test('A dropped run is not revived by its rehearsal, and a failure reaches the player',async()=>{
  const {next,log,end}=stage()
  await next.prepare()
  next.rehearse()
  await settled()
  next.drop()
  await end()
  assert.ok(!next.ready&&next.run===null)
  await next.prepare()
  const play=next.finish()
  await settled()
  log.waiting.shift().fail(Error('driver'))
  await assert.rejects(play,/driver/)
  assert.ok(!next.ready)
})
