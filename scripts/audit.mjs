// Bundle the verified capture set. Rebuilding the document does not run
// the game or remeasure it. Replace the measurements when changing builds.
import {readFileSync,writeFileSync,renameSync,existsSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const text=path=>readFileSync(path,'utf8')
const b64=path=>readFileSync(path).toString('base64')
const findings=JSON.parse(text('audit/findings.json'))
const {slides,frames,media,bench,stats,checks,sweep,footfall,contact}=JSON.parse(text('audit/study.json'))
const real=findings.filter(x=>x.type==='realism')
const game=findings.filter(x=>x.type==='play')
const critical=real.filter(x=>x.priority==='Critical')
const changes=findings.filter(x=>x.version==='0.6')
const verified=findings.filter(x=>x.verification)
assert.ok(critical.length===50&&real.length===104&&game.length===30)
assert.equal(changes.length,42)
assert.equal(changes.filter(x=>x.type==='realism').length,12)
assert.ok([...critical,...changes].every(x=>x.verification&&existsSync(x.verification)))
for(const x of verified){
  const names=text(x.verification).matchAll(/\btest\s*\(\s*["'`]([^"'`\n]+)/g)
  assert.ok([...names].some(([,name])=>name.includes(x.id)),x.id+' needs a matching test in '+x.verification)
}
assert.equal(findings.filter(x=>x.status==='done').length,134)
assert.equal(checks.tests,checks.passed)
assert.equal(checks.steps,18000)
assert.equal(contact.chips+contact.breaks,contact.impacts)
assert.equal(contact.slabs+contact.loose,contact.breaks)
assert.ok(contact.slabs>0&&contact.loose>0&&contact.bestChain>1)
for(const key of ['id','area','issue','action','check']){
  assert.ok(new Set(findings.map(x=>x[key])).size===findings.length,'Duplicate field '+key)
}
for(const v of findings){
  assert.ok(existsSync(v.source),'Unknown source '+v.source)
  assert.ok(v.issue.length>28&&v.action.length>28&&v.check.length>28,v.id+' has an incomplete finding')
}
const images={original:'data:image/png;base64,'+b64('audit/media/incident.png')}
for(const key of media)images[key]='data:image/webp;base64,'+b64('audit/media/'+key+'.webp')
for(const [,a,b] of slides)assert.ok(images[a]&&images[b])
for(const f of frames)assert.ok(images['oldfly1-'+f]&&images['tower73-'+f])
const json=JSON.stringify({findings,slides,frames,images}).replaceAll('<','\\u003c')
const metrics=[
  ['Peak rise','rise','m'],['Peak upward speed','up','m/s'],['Widest collision box','width','m'],
  ['Longest fragment lifetime','longest','s'],['Building impacts','crashes',''],['Fragments released','pieces','']
].map(([label,key,unit])=>`<tr><th scope="row">${label}</th>${stats.map(s=>`<td>${unit?s[key].toFixed(2):s[key]}${unit?' '+unit:''}</td>`).join('')}</tr>`).join('')
const tests=[
 [checks.passed+' / '+checks.tests,'Checks passed across '+checks.files+' test files, covering repeated fire, support loss, score tracking, pursuit and input handling.'],
 [checks.steps/3600+' min','Simulated at 60 steps per second. The stress run reached '+checks.stars+' stars and '+checks.units+' response vehicles.'],
 [checks.loose+' max','Loose bodies at peak. The same run ended with '+checks.piles+' permanent piles and '+checks.colliders.toLocaleString('en-US')+' colliders.'],
 [checks.rss+' MiB','Memory used by the simulation process at the final sample. Browser and graphics memory are separate.']
].map(([n,s])=>`<article><b>${n}</b><p>${s}</p></article>`).join('')
const median=(series,key)=>series[key].slice().sort((a,b)=>a-b)[16]
const cost=(label,key)=>{
  const change=median(bench.at(-1),key)-median(bench.at(-2),key)
  return `${label} took ${Math.abs(change).toFixed(1)} ms ${change>0?'more':'less'}`
}
assert.equal(bench.length,5)
assert.equal(stats.length,4)
const rows=[['Opening','start'],['Window','window'],['Street','street']].map(([name,key])=>{
  const data=bench.slice(1).map(v=>{
    assert.equal(v[key].length,33)
    const median=v[key].slice().sort((a,b)=>a-b)[16]
    return `<td>${median.toFixed(1)} ms</td>`
  }).join('')
  return `<tr><th scope="row">${name}</th>${data}</tr>`
}).join('')
const sameAim=({yaw,pitch,hold})=>[yaw,pitch,hold].join('/')
assert.equal(sweep.length,4)
for(const attempts of sweep){
  assert.equal(attempts.length,24)
  assert.equal(new Set(attempts.map(sameAim)).size,24)
  for(const [index,attempt] of attempts.entries()){
    assert.equal(sameAim(attempt),sameAim(sweep[0][index]))
    assert.ok(Number.isFinite(attempt.rise)&&attempt.rise>=0&&attempt.pieces>=0)
  }
}
const active=sweep.map(set=>set.filter(t=>t.pieces>0))
const current=footfall.at(-1)
assert.equal(footfall.length,3)
assert.equal(current.central,footfall[0].walkers*5)
assert.equal(current.walkers,1040)
assert.equal(current.northbank,240)
assert.equal(current.central+current.northbank,current.walkers)
assert.equal(current.samples.at(-1).travel10m,current.walkers)
const complete=current.samples.find(x=>x.travel10m===current.walkers)
const walkRows=[
  ['Started outdoors',x=>x.walkers],
  ['Walked 10 m in 30 s',x=>x.samples[2].travel10m],
  ['Walking at 60 s',x=>x.samples.at(-1).walking],
  ['Alive at 60 s',x=>x.samples.at(-1).alive],
  ['Median simulation step',x=>x.simMs.median.toFixed(2)+' ms'],
  ['95th percentile step',x=>x.simMs.p95.toFixed(2)+' ms']
].map(([label,read])=>`<tr><th scope="row">${label}</th>${footfall.map(a=>`<td>${read(a)}</td>`).join('')}</tr>`).join('')
const samples=checks.samples
assert.equal(samples.length,10)
assert.equal(samples.at(-1).rssMiB,checks.rss)
function trafficStudy({total,capable,parked,rollingAny,meanRolling,averageDistanceM,samples}){
  assert.equal(total,capable+parked)
  assert.equal(samples.length,7)
  assert.equal(rollingAny,capable)
  const views=samples.filter(x=>x.seconds%30===0)
  const rows=[
    ['In motion citywide',s=>s.rolling],
    ['Northbank Bridge',s=>s.bridges.northbank.total],
    ['West Harbor Bridge',s=>s.bridges.west.total],
    ['East Harbor Bridge',s=>s.bridges.east.total]
  ].map(([label,read])=>`<tr><th scope="row">${label}</th>${views.map(x=>`<td>${read(x)}</td>`).join('')}</tr>`).join('')
  return `<div class="bench" id="traffic">
    <div><p class="eyebrow">Street traffic <span>/</span> 60 seconds</p>
    <h3>How many cars moved?</h3>
    <p>All ${rollingAny} drivers moved during the minute. The average car traveled ${averageDistanceM.toFixed(1)} m. At a typical instant, around ${Math.round(meanRolling)} cars were moving faster than 1 m/s. The other ${parked} vehicles in the starting fleet were parked.</p>
    <p class="hint">Bridge counts include stopped cars with their centers over the deck. Each side route has 30 cars. Some are turning around on land at any given moment.</p></div>
    <table class="series three" aria-label="Vehicles by time and location"><thead><tr><th scope="col">Vehicles</th><th scope="col">Start</th><th scope="col">30 s</th><th scope="col">60 s</th></tr></thead><tbody>${rows}</tbody></table>
  </div>`
}
function longRun(series){
  if(!series)return ''
  assert.equal(series.length,30)
  for(const [i,p] of series.entries()){
    assert.equal(p.seconds,(i+1)*30)
    assert.ok(p.peakRubble<=195 && p.ruins<=120 && p.crowd<=1200 && p.rssMiB>0)
    assert.ok(p.colliders>0 && Number.isInteger(p.colliders))
    if(i<samples.length){
      for(const field of ['score','ruins','colliders','objects','crowd','peakStars','peakUnits']){
        assert.equal(p[field],samples[i][field])
      }
    }
  }
  const views=series.filter(p=>p.seconds%300===0)
  const max=Math.max(...series.map(p=>p.rssMiB))
  const change=views[2].rssMiB-views[0].rssMiB
  const difference=change===0?'stayed the same':(change>0?'rose by ':'fell by ')+Math.abs(change)+' MiB'
  const rows=[
    ['Memory (MiB)','rssMiB'],['Rubble piles','ruins'],['Colliders','colliders'],['Active characters','crowd'],
    ['Bridges cut','bridges'],['Crater cells','cells']
  ].map(([label,key])=>`<tr><th scope="row">${label}</th>${views.map(x=>`<td>${x[key].toLocaleString('en-US')}</td>`).join('')}</tr>`).join('')
  return `<div class="bench" id="extended">
    <div><p class="eyebrow">Longer run <span>/</span> 54,000 steps</p>
    <h3>Fifteen minutes of sustained damage</h3>
    <p>A second run repeated the same damage sequence and continued for ten more minutes. Between minutes five and fifteen, process memory ${difference}. The highest reading in the 30 samples was ${max} MiB.</p>
    <p class="hint">The simulation checked for stale colliders on every step. Character counts include responders and casualties still in the scene. The two runs used separate processes, so their memory readings can differ. Run <code>npm run stress -- --long</code> to repeat the extended test.</p></div>
    <table class="series three" aria-label="Simulation resources over fifteen minutes"><thead><tr><th scope="col">Sample</th><th scope="col">5 min</th><th scope="col">10 min</th><th scope="col">15 min</th></tr></thead><tbody>${rows}</tbody></table>
  </div>`
}
const ceiling=Math.ceil(Math.max(...samples.map(s=>s.rssMiB))/100)*100
const memory=samples.map(({seconds,rssMiB},i)=>{
  assert.ok(seconds===30*(i+1)&&rssMiB>0)
  return `<li aria-label="${seconds} seconds, ${rssMiB} MiB">${rssMiB}<i style="height:${112*rssMiB/ceiling}px"></i><span>${seconds}</span></li>`
}).join('')
const sweepRows=[
  ['Trials with fragments',a=>a.length+' / 24'],
  ['Trials over 1 m',a=>a.filter(t=>t.rise>1).length],
  ['Trials over 10 m',a=>a.filter(t=>t.rise>10).length],
  ['Highest rise',a=>Math.max(...a.map(t=>t.rise)).toFixed(2)+' m']
].map(([label,read])=>`<tr><th scope="row">${label}</th>${active.map(a=>`<td>${read(a)}</td>`).join('')}</tr>`).join('')
const font=(name,file)=>`@font-face{font-family:'${name}';src:url(data:font/ttf;base64,${b64('public/fonts/'+file+'.ttf')}) format('truetype');font-style:normal;font-weight:100 1000;font-display:swap}`
const styles='/*\n'+text('public/fonts/LICENSE.txt').replaceAll('*/','* /')+'\n*/\n'+font('Faultline Sans','UbuntuSans')+font('Faultline Mono','UbuntuSansMono')+text('audit/report.css')
const tags={FAVICON:b64('public/favicon.svg'),LOGO:text('public/favicon.svg'),CSS:styles,JS:text('audit/report.js'),METRICS:metrics,DATA:json,TESTS:tests,BENCH:rows,
 CLIP:b64('audit/preview.mp4'),
 CONTACT:`Debris struck ${contact.bays} separate wall and floor bays across ${contact.buildings} neighboring buildings. Of the ${contact.impacts} damaging contacts, ${contact.chips} chipped a surface and ${contact.breaks} broke through. Slabs caused ${contact.slabs} breaks and smaller chunks caused ${contact.loose}. The full sequence brought down ${contact.floors} floors and left ${contact.piles} rubble piles.`,
 SWEEP:sweepRows,WALKERS:walkRows,TRAFFIC:trafficStudy(current.traffic),
 WALKSUMMARY:`By the ${complete.seconds}-second sample, every pedestrian had walked at least ten meters. At one minute, ${current.samples.at(-1).walking} were walking faster than 0.34 m/s. Some walkers stop for signals. The simulation times exclude drawing and display.`,
 MEMORY:memory,EXTENDED:longRun(checks.extended),
 MEMORYNOTE:`The simulation held ${samples[0].ruins} rubble piles at 30 seconds and ${checks.piles} at five minutes. Memory went from ${samples[0].rssMiB} to ${checks.rss} MiB over that interval. Loose debris reached its cap of ${checks.loose} bodies early. Piles and their collision shapes continued to accumulate.`,
 BENCHSUMMARY:`Compared with 0.5, ${cost('the skyline','start')} per frame, ${cost('the room','window')} and ${cost('the street','street')}. These measurements cover drawing the city at a fixed instant. Live frame rates on a gaming GPU will differ.`,
 LIMITS:'Firefox checks covered map travel, all three melee weapons, score updates and saving screenshots during play. After a simulated graphics context loss, a separate run kept the score, equipment and altitude while switching to the simpler compatibility renderer. The full graphics checks used Mesa to render the city and replay browser drawing commands. The new comparison replays use scripted cameras. Stair times are estimates. Collision shapes, contact sampling and debris counts have practical limits. These simulation runs do not establish long-session stability on your hardware.'}
const result=text('audit/report.html').replace(/%%([A-Z]+)%%/g,(_,name)=>{
  assert.ok(tags[name]!==undefined,name)
  return tags[name]
})
mkdirSync('reports',{recursive:true})
writeFileSync('reports/Faultline-audit.html.tmp',result)
renameSync('reports/Faultline-audit.html.tmp','reports/Faultline-audit.html')
console.log('Bundled',slides.length,'comparisons,',critical.length,'implemented critical priorities,',real.length,'realism findings and',game.length,'gameplay suggestions.',(result.length/1e6).toFixed(1),'MB')


