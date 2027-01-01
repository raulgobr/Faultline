import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {indexImports} from '../scripts/context/imports.mjs'
import {focus} from '../scripts/focus.mjs'
import report from '../scripts/check.mjs'
import {comparison} from '../scripts/compare.mjs'

test('focus follows worker and re-export edges to tests without running modules or reading packed assets',t=>{
  const root=mkdtempSync(join(tmpdir(),'faultline-focus-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  for(const dir of ['src/assets','test','tools/gpu/out'])mkdirSync(join(root,dir),{recursive:true})
  const put=(name,text)=>writeFileSync(join(root,name),text)
  put('src/assets/baked.js','throw Error("packed")')
  put('tools/gpu/out/noise.js','throw Error("output")')
  put('src/worker.js','throw Error("never import me")\nexport const antenna=42')
  put('src/entry.js',"export {\n antenna\n} from './worker.js?worker&inline'")
  put('test/radio.test.js',"import '../src/entry.js'")
  const {users}=indexImports(root)
  assert.deepEqual([...users.keys()],['src/entry.js','src/worker.js','test/radio.test.js'])
  const lines=focus(root,'antenna')
  assert.match(lines[0],/src\/worker\.js:2/)
  assert.match(lines.at(-1),/test\/radio\.test\.js/)
  assert.match(focus(root,'src/entry.js').join('\n'),/Uses · src\/worker\.js/)
  assert.match(focus(root,'invisible').join('\n'),/No matches/)
})

test('area guide links problems to real source files and focused checks',()=>{
  const root=resolve(import.meta.dirname,'..')
  const rows=readFileSync(join(root,'docs/areas.md'),'utf8').split('\n').filter(line=>line.startsWith('| ')&&line.includes('.test.'))
  assert.ok(rows.length>0)
  for(const row of rows){
    for(const [,file] of row.matchAll(/`((?:src\/|test\/|index\.html)[^`]*)`/g))assert.ok(existsSync(join(root,file)),file)
  }
})

test('the quiet reporter clips large failures, names the file and keeps the totals',async()=>{
  const failure={type:'test:fail',data:{name:'example',file:resolve('test/example.test.js'),line:3,
    details:{error:{message:'failure\n'+'x'.repeat(10000)}}}}
  const totals=['tests 6','pass 0','fail 6','cancelled 0','skipped 0','todo 0','duration_ms 1500']
    .map(message=>({type:'test:diagnostic',data:{nesting:0,message}}))
  const lines=await Array.fromAsync(report([...Array(6).fill(failure),...totals]))
  assert.equal(lines.length,7)
  assert.match(lines[0],/example\.test\.js:3 example/)
  assert.ok(lines[0].length<320)
  assert.match(lines[5],/1 further failure/)
  assert.match(lines[6],/6 failed.*1\.50s/)
})

test('the delivery comparison uses the seeded player and flags a different collapse',()=>{
  const run={browser:'Firefox',pass:true,phases:Object.fromEntries(['idle','collapse','after','meteor','street'].map(name=>[name,{fps:55}]))}
  const fixture={version:'v',play:{firefox:run},players:{v:[{who:'novice',seed:1,seconds:180,stars:[[20,1]],perMinute:100}]}}
  const after=structuredClone(fixture)
  run.phases.collapse.floors=39
  after.play.firefox.phases.collapse.floors=92
  after.players.v[0].perMinute=200
  const lines=comparison(fixture,after)
  assert.equal(lines.length,3)
  assert.match(lines[0],/1★ 20s/)
  assert.match(lines[1],/100 → 200/)
  assert.match(lines[2],/collapse floors 39 → 92/)
  run.pass=false
  assert.throws(()=>comparison(fixture,after),/passing Firefox/)
})
