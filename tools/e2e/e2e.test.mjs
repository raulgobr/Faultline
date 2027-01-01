import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {existsSync,readFileSync} from 'node:fs'
import {deflateSync} from 'node:zlib'
import {contrast,decodePng,difference,sceneProblem,sceneStats} from './image.mjs'
import {parseOptions} from './options.mjs'
import {Pilot,heading} from './pilot.mjs'
import {limitVerdicts,percentile,phaseStats,pictureProblems,verdicts} from './report.mjs'
import {changes,unfair} from './compare.mjs'
import {gain} from './session.mjs'
import {pause} from './wait.mjs'
import {restore} from '../../src/game/settings.js'
import {parse} from '../../test/helpers/page.js'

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

// The probe runs in the page and cannot import anything. Here it reads a page that is
// only text: everything that is not hidden counts as visible.
function probed(html,storage){
  const page=parse(html),node=Object.getPrototypeOf(page),box={x:0,y:0,width:90,height:20}
  node.getBoundingClientRect=()=>box
  const document=Object.assign(page,{getElementById:id=>page.querySelector('#'+id),addEventListener(){},hasFocus:()=>true,
    body:{dataset:{screen:'playing'}}}),window={requestAnimationFrame(){},addEventListener(){}}
  new Function('window','document','HTMLCanvasElement','getComputedStyle','performance','localStorage',
    readFileSync(new URL('probe.js',import.meta.url),'utf8'))(window,document,class{},()=>({visibility:'',opacity:'1'}),{now:()=>0},storage)
  return window.__e2e
}
const list=(cars=0,floors=0,away=0)=>`<div><div data-stat="traffic"><b>${cars}</b><span>90</span></div>
  <div data-stat="floors"><b>${floors}</b><span>1,200</span></div><div data-stat="evacuated"><b>${away}</b><span>7</span></div></div>`
const old=(damage,...counts)=>probed(`<div id="hud-score"><span id="damage">${damage}</span></div>${list(...counts)}`).hud()
const fresh=(haul,factor='×1.00',...counts)=>probed(`<div id="rush-score" hidden><span id="damage">0</span></div>
  <div id="haul"${haul?'':' hidden'}><strong id="haul-worth">${haul||'0'}</strong><b id="haul-factor">${factor}</b></div>${list(...counts)}`).hud()

test('a hit counts by the number of the old display and by the haul of the new one',()=>{
  assert.equal(gain(old('4,210'),old('5,102')),892)
  assert.equal(gain(fresh('1,204'),fresh('1,217')),13)
  assert.equal(gain(fresh(''),fresh('9')),9,'the first star came in between')
  assert.equal(gain(fresh('252','×2.50'),fresh('255','×2.50')),1,'a single point is a hit')
  // Without a star there is no number at all, and a hidden one is none.
  assert.equal(gain(fresh('','×1.00',1),fresh('','×1.00',3)),0)
})
test('one more star raises the haul, and that is no hit',()=>{
  assert.ok(gain(fresh('101'),fresh('126','×1.25'))<=0)
  assert.equal(gain(fresh('101'),fresh('151','×1.25')),20)
})
test('the list counts what is lost, in this run and without those who got away',()=>{
  assert.equal(old('12',3,'1,021',55).losses,1024)
  assert.equal(fresh('12','×1.00',3,'1,021',55).losses,1024)
})
test('a line that only newer versions have is looked at there alone',()=>{
  const names=['#pause','#run-safe?'],boxes=html=>probed(html).overlays(names).map(({selector,shown,text})=>[selector,shown,text])
  assert.deepEqual(boxes('<h2 id="pause">Paused</h2>'),[['#pause',true,'Paused']])
  assert.deepEqual(boxes('<h2 id="pause">Paused</h2><p id="run-safe">This run: 9 points are safe</p>'),
    [['#pause',true,'Paused'],['#run-safe',true,'This run: 9 points are safe']])
  assert.deepEqual(boxes('<h2 id="pause">Paused</h2><p id="run-safe" hidden></p>').at(-1),['#run-safe',false,''])
})

test('every page begins on a clear day that stays, and keeps what else was saved',()=>{
  const key='faultline.prefs.v1',saved={},storage={getItem:name=>saved[name]??null,setItem:(name,text)=>{saved[name]=text}}
  probed('<p></p>',storage)
  assert.equal(restore(JSON.parse(saved[key])).look,'day','the game takes it for a choice')
  saved[key]='{"look":"night","volume":0.3}'
  probed('<p></p>',storage)
  const {look,volume}=JSON.parse(saved[key])
  assert.deepEqual([look,volume],['day',.3])
  // An empty page has no storage, and the browser says so with an error.
  assert.ok(probed('<p></p>',{getItem(){throw Error('denied')}}).hud())
})
test('a jump waits until the map allows it',async()=>{
  const pilot=new Pilot({}),clicks=[]
  let hud={map:true,jump:false},looks=0
  pilot.hud=async()=>({...hud,jump:++looks>3})
  pilot.click=async selector=>{
    clicks.push([selector,looks])
    if(selector==='#jump')hud={map:false}
  }
  pilot.capture=async pitch=>pitch
  assert.equal(await pilot.reappear('roof'),-.18)
  assert.deepEqual(clicks,[['[data-landing="roof"]',0],['#jump',4]])
})
test('R goes on until the player is back at the plaza',async()=>{
  const pilot=new Pilot({})
  let presses=0
  pilot.press=async()=>{presses++}
  pilot.until=async(test,ms,message)=>{
    if(presses<3)throw Error(message)
    return {moved:5}
  }
  assert.deepEqual(await pilot.returnToPlaza(),{moved:5})
  assert.equal(presses,3,'it was refused twice')
})
test('G goes on until the look is chosen, not until it looks like it',async()=>{
  const order=['day','gold','rain','night','storm','auto']
  let at=4,presses=0
  const pilot=new Pilot({evaluate:async()=>order[at]})
  pilot.press=async()=>{at=(at+1)%order.length;presses++}
  await pilot.chooseLook('day')
  assert.equal(presses,2,'the light that changes by itself is bright as well')
  await pilot.chooseLook('day')
  assert.equal(presses,2)
  await assert.rejects(pilot.chooseLook('fog'),/did not bring/)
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
