import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {deflateSync} from 'node:zlib'
import {contrast,decodePng,difference,sceneProblem,sceneStats} from './image.mjs'
import {parseOptions} from './options.mjs'
import {heading} from './pilot.mjs'
import {limitVerdicts,percentile,phaseStats,pictureProblems,verdicts} from './report.mjs'
import {changes,unfair} from './compare.mjs'
import {pause} from './wait.mjs'

// A small PNG writer. Rows cycle through all five filters that a browser may use.
function encode(width,height,paint,channels=3){
  const stride=width*channels,rows=[]
  let above=new Uint8Array(stride)
  for(let y=0;y<height;y++){
    const row=new Uint8Array(stride),out=Buffer.alloc(stride+1),filter=y%5
    for(let x=0;x<width;x++)row.set([...paint(x,y),255].slice(0,channels),x*channels)
    out[0]=filter
    for(let i=0;i<stride;i++){
      const a=i<channels?0:row[i-channels],b=above[i],c=i<channels?0:above[i-channels]
      const p=a+b-c,near=[a,b,c].reduce((best,v)=>Math.abs(p-v)<Math.abs(p-best)?v:best)
      out[i+1]=row[i]-[0,a,b,(a+b)>>1,near][filter]
    }
    rows.push(out)
    above=row
  }
  const chunk=(type,body)=>{
    const head=Buffer.alloc(8)
    head.writeUInt32BE(body.length);head.write(type,4,'latin1')
    return Buffer.concat([head,body,Buffer.alloc(4)])
  }
  const header=Buffer.alloc(13)
  header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=channels===4?6:2
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),
    chunk('IDAT',deflateSync(Buffer.concat(rows))),chunk('IEND',Buffer.alloc(0))])
}
const scene=(x,y)=>[(x*37+y*11)%256,(x*x+y*29)%256,(x*y+90)%256]

test('decodes every PNG filter with three and four channels',()=>{
  for(const channels of [3,4]){
    const image=decodePng(encode(23,17,scene,channels))
    assert.equal(image.width,23)
    for(let y=0;y<17;y++)for(let x=0;x<23;x++)
      assert.deepEqual([...image.data.subarray((y*23+x)*channels,(y*23+x)*channels+3)],scene(x,y))
  }
  assert.throws(()=>decodePng(Buffer.from('not a picture')),/PNG/)
})

test('tells a scene from a black, plain or nearly plain picture',()=>{
  const judge=paint=>sceneProblem(sceneStats(decodePng(encode(240,160,paint))))
  assert.equal(judge(scene),'')
  assert.match(judge(()=>[0,0,0]),/black/)
  assert.match(judge(()=>[90,120,200]),/one colour/)
  assert.match(judge(x=>x%20<10?[90,120,200]:[200,120,90]),/only 2 colours/)
})

test('measures text contrast and change between pictures',()=>{
  const plain=decodePng(encode(60,40,()=>[40,40,40]))
  const text=decodePng(encode(60,40,(x,y)=>x>20&&x<24&&y>10&&y<20?[250,250,250]:[40,40,40]))
  assert.equal(contrast(plain,[0,0,60,40]),0)
  assert.ok(contrast(text,[10,5,30,20])>200)
  assert.equal(contrast(text,[40,25,10,10]),0)
  assert.equal(difference(plain,plain),0)
  assert.ok(difference(plain,text,2)>0)
  assert.equal(difference(plain,decodePng(encode(10,10,scene))),Infinity)
})

test('reports missing text, unreadable text and a frozen canvas',()=>{
  const files={a:encode(240,160,scene),flat:encode(240,160,()=>[9,9,9])}
  const box=[0,0,200,100],shown={selector:'#fps',shown:true,text:'60 FPS',box}
  const shot=(name,file,boxes=[shown])=>({name,file,place:'playing',boxes})
  assert.deepEqual(pictureProblems([shot('one','a')],name=>files[name]),[])
  assert.match(pictureProblems([shot('one','a',[{...shown,shown:false}])],name=>files[name])[0],/#fps is missing/)
  assert.match(pictureProblems([shot('one','flat')],name=>files[name]).join(),/one colour.*cannot be read/)
  assert.match(pictureProblems([shot('one','a'),shot('two','a')],name=>files[name])[0],/two: the picture did not change/)
})

test('summarizes a phase and leaves out frames near a picture',()=>{
  const frames=Array.from({length:100},(_,i)=>[i*20,i===50?70:20,i===50?60:5])
  const stats=phaseStats({frames,long:[],longTasks:false,spans:[['idle',0,1000],['idle',1500,2000]],
    holds:[[200,300]],cpu:{idle:375}}).idle
  // 50 + 25 frames lie inside. The picture covers 200 to 300 plus a tenth of a second.
  assert.equal(stats.frames,75-10)
  assert.equal(stats.cpu,5)
  assert.deepEqual([stats.median,stats.worst,stats.over16,stats.over33,stats.long],[20,20,65,0,0])
  const late=phaseStats({frames,long:[],longTasks:false,spans:[['fall',900,1200]],holds:[]}).fall
  assert.deepEqual([late.worst,late.over33,late.long,late.longest],[70,1,1,60])
  assert.equal(late.cpu,null)
})

test('uses the browser list of long tasks when there is one',()=>{
  const frames=[[0,16,80],[16,16,2]]
  const stats=phaseStats({frames,long:[[5,20],[8,120]],longTasks:true,spans:[['x',0,200]],holds:[]}).x
  assert.deepEqual([stats.long,stats.longest],[1,120])
})

test('percentiles never read past the last sample',()=>{
  const list=[1,2,3,4,5,6,7,8,9,10]
  assert.deepEqual([.5,.95,1].map(q=>percentile(list,q)),[5,10,10])
  assert.equal(percentile([],.5),null)
})

const healthy=()=>({errors:{page:[],console:[],webgl:[],lost:0,warnings:['slow path']},canvas:{live:true},
  renderer:'AMD Radeon RX 7800 XT',mode:'Sandbox',steps:[{name:'walk',ok:true,note:''}],pictures:[],
  load:{total:3000,restart:400},heap:{start:80,end:95},phases:{idle:{p95:17,worst:33},collapse:{p95:40,worst:90}}})
const failed=list=>list.filter(v=>!v.ok).map(v=>v.name)
test('passes a healthy run and names each kind of failure',()=>{
  assert.deepEqual(failed(verdicts(healthy())),[])
  const broken=change=>{const run=healthy();change(run);return failed(verdicts(run))}
  assert.deepEqual(broken(r=>r.errors.page.push('boom')),['no page errors'])
  assert.deepEqual(broken(r=>{r.errors.lost=1}),['graphics context kept'])
  assert.deepEqual(broken(r=>{r.renderer='llvmpipe (LLVM 20)'}),['graphics card in use'])
  assert.deepEqual(broken(r=>{r.mode='Sandbox · CPU'}),['graphics card in use'])
  assert.deepEqual(broken(r=>{r.renderer=''}),['graphics card in use'])
  assert.deepEqual(broken(r=>{r.steps[0].ok=false}),['step walk'])
})

test('applies limits to every phase or to one',()=>{
  const check=limits=>failed(limitVerdicts(healthy(),limits))
  assert.deepEqual(check({p95:20}),['max p95 20 in collapse'])
  assert.deepEqual(check({'p95.idle':16}),['max p95 16 in idle'])
  assert.deepEqual(check({p95:16,'p95.collapse':45}),['max p95 16 in idle'])
  assert.deepEqual(check({load:2500,growth:20}),['max load 2500'])
  assert.deepEqual(check({worst:100}),[])
})

test('reads options and refuses mistakes',()=>{
  const options=parseOptions(['a.html','--browser=chrome','--max-p95=20','--max-p95.collapse=30','--seconds=60'])
  assert.deepEqual([options.file,options.browser,options.seconds,options.w],['a.html','chrome',60,1879])
  assert.deepEqual(options.limits,{p95:20,'p95.collapse':30})
  for(const bad of [[],['a.html','b.html'],['a.html','--browser=safari'],['a.html','--max-p95=fast'],
    ['a.html','--max-speed=3'],['a.html','--seconds=5'],['a.html','--quick']])assert.throws(()=>parseOptions(bad))
})

test('turns a target into the heading the game uses',()=>{
  const {yaw,pitch}=heading({x:3,y:66,z:96},[25.5,37.5,31.4])
  assert.ok(Math.abs(yaw+.3351)<.001&&Math.abs(pitch+.394)<.002)
})

test('compares two results and ignores noise',()=>{
  const run=(median,pass=true)=>({runs:{chrome:{pass,failed:[],load:{total:2000},heap:{end:90},errors:{page:0},
    phases:{idle:{median,p95:20}}}}})
  const [chrome]=changes(run(16.7),run(33.4))
  assert.equal(chrome.rows.find(r=>r.name==='idle median').verdict,'worse')
  assert.equal(chrome.rows.find(r=>r.name==='idle p95').verdict,'')
  assert.equal(changes(run(33.4),run(16.7))[0].rows.find(r=>r.name==='idle median').verdict,'better')
  assert.deepEqual(changes(run(16.7),{runs:{firefox:{}}}),[])
})

test('compares late frames by share and leaves fallen floors without a verdict',()=>{
  const run=(frames,over33,floors)=>({runs:{chrome:{phases:{collapse:{frames,over33,floors}}}}})
  const [{rows}]=changes(run(200,100,24),run(100,50,12))
  assert.deepEqual(rows.map(r=>[r.name,r.before,r.after,r.verdict]),
    [['collapse over33 %',50,50,''],['collapse floors',24,12,'']])
  assert.equal(changes(run(200,20,24),run(100,50,24))[0].rows[0].verdict,'worse')
})

test('warns when one of the two runs shared the machine with other programs',()=>{
  const at=load=>({threads:12,runs:{chrome:{busy:[1,load]}}})
  assert.equal(unfair(at(2),at(3)),'')
  assert.match(unfair(at(40),at(3)),/old run only/)
  assert.match(unfair(at(2),at(40)),/new run only/)
  assert.match(unfair(at(40),at(50)),/both runs/)
})

test('a killed tester leaves neither its browser nor the profile behind',async()=>{
  // One process stands in for the tester, and its sleeping child for a browser.
  const script=`import {guard} from ${JSON.stringify(new URL('./guard.mjs',import.meta.url).href)}
    import {spawn} from 'node:child_process'
    const {folder,env}=guard()
    const {pid}=spawn('sleep',['60'],{env,detached:true,stdio:'ignore'})
    console.log(JSON.stringify({folder,pid}))
    setInterval(()=>{},1000)`
  const tester=spawn(process.execPath,['--input-type=module','-e',script],{stdio:['ignore','pipe','inherit']})
  const {folder,pid}=JSON.parse(await new Promise(done=>tester.stdout.once('data',done)))
  const left=()=>[folder,'/proc/'+pid].filter(path=>existsSync(path))
  assert.equal(left().length,2)
  tester.kill('SIGKILL')
  for(let i=0;i<200&&left().length;i++)await pause(100)
  assert.deepEqual(left(),[])
})
