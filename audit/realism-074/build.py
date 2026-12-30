"""Rebuild the offline audit from measured evidence. Does not modify or retest the game."""
import json,re,csv,hashlib,statistics,collections,struct,html
from pathlib import Path
r=Path(__file__).resolve().parent
root=r.parents[1]
def read(p):return json.loads(p.read_text())
def data(k):return read(r/'evidence'/(k+'.json'))
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
expected='060b13dcbe6bedde2ffe9591f2ac30c15d971fa916508c65de704d3ad426410c'
order='bridge launch span people outcomes hazards evacuation traffic towers ground player response'.split()
labels=['Deck support','Car launch','Falling spans','Hit detection','Fatal outcomes','Debris & fire','Evacuation','Traffic','Buildings','Terrain','Player','Dispatch']
groups={}
rows=[]
for slug,label in zip(order,labels):
 d=read(r/'findings'/(slug+'.json'))
 groups[slug]=dict(area=d['area'],label=label,scope=d['scope'],control=d['control'])
 for i,item in enumerate(d['findings'],1):
  assert item['kind'] in ('bug','approximation','design')
  assert item['priority'] in ('P1','P2','P3')
  rows.append(dict(id=slug.upper()[:3]+'-'+str(i).zfill(2),group=slug,**item))
assert len(rows)==len(set(f['id'] for f in rows))==37
def summary(key):return dict(collections.Counter(a[key] for a in rows))
assert summary('priority')==dict(P1=12,P2=21,P3=4)
suites=[]
for log in sorted((r/'evidence').glob('suite-*.log')):
 t=log.read_text()
 assert '# fail 0' in t and '# skipped 0' in t and '# cancelled 0' in t and 'exit 0' in t
 suites.extend(re.findall(r'^ok \d+ - (test/[^\s]+\.test\.js)$',t,re.M))
assert len(set(suites))==len(suites)==52
films={slug:data('film-'+slug) for slug in ('shoulder','bridge','pedestrian','tower')}
names=set()
for scene in films.values():
 for f in scene['frames']:
  name='day-'+f['name']+'.png'
  img=(r/'frames'/name).read_bytes()
  assert struct.unpack('>II',img[16:24])==(1024,576) and img[-8:-4]==b'IEND'
  names.add(name)
assert len(names)==36
assert films['shoulder']['frames'][-1]['collisions']==2 and films['shoulder']['frames'][-1]['neighbors']==0
assert all(x['dead']!=x['control'] for x in data('outcomes')['taps'])
timings=[]
for name in ['quiet','launch']:
 trial=[data(name+n) for n in ('','-2','-3')]
 times=[d.pop('cost') for d in trial]
 assert trial[0]==trial[1]==trial[2],name
 if name=='launch':assert trial[0]['topRises'][0]['rise']==42.42
 timings.append(dict(name='No shots' if name=='quiet' else 'Bridge collapse',p50=statistics.median(c['p50'] for c in times),
  p95=statistics.median(c['p95'] for c in times),worst=max(c['worst'] for c in times),over=sum(c['overBudget'] for c in times),mem=round(max(c['peakRssKiB'] for c in times)/1024,1)))
grid=data('grid')
for k,x in [('stand','standing'),('run','running')]:
 m=collections.Counter(grid['grids'][k])
 p=data('people')['grid'][x]
 assert sum(m.values())==8910 and m['1']==p['meshMiss'] and m['2']==p['emptyHit'] and m['3']+m['2']==p['hit']
quick=[
('Repair support and contact first','Trace support for each connected deck fragment. Use a single break plane on tower legs. Release vehicles from the last safe wheel pose. Test both a quiet crossing and a falling one.','BRI-01 BRI-02 BRI-03 LAU-01 SPA-01'),
('Make pedestrians part of the same physical world','Check nearby poses against the visible body. Resolve traffic and debris contact at every speed, then choose a reaction. Blend the current pose into the fall. Keep solid objects solid for pedestrians and the player.','PEO-01 PEO-02 PEO-03 HAZ-01 HAZ-02 TRA-01 PLA-01'),
('Keep a record until the outcome is known','Separate a hit, an injury, an evacuation and a confirmed death. Keep falling people active through landing. Track drivers and residents cheaply while distant. A lost vehicle or floor alone cannot establish a death.','OUT-01 EVA-01 EVA-02 EVA-03 TRA-02'),
('Retest secondary destruction and response','Separate a local corner failure from a whole-floor collapse. Check debris against its visible surface. Dispatch services by reachable crews and update their status at the shore.','TOW-01 GRO-01 RES-01 RES-02 RES-03')]
assert all(key in {x['id'] for x in rows} for s in quick for key in s[2].split())
abstract='A road fragment stayed solid in midair after every connection was cut. A slow car shot upward over 42 m. Moving the camera changed a fatality count. The first fixes should make the visible scene, collision checks and recorded outcomes agree.'
facts=[
 ('8 seconds','An isolated bridge shoulder still stopped both collision probes eight seconds after the last cable snapped. The result held in a full city with traffic.'),
 ('42.42 m','A slow car gained 26.62 m/s of upward speed during one deck contact step. It rose 42.42 m from its first dynamic sample. All three damage runs reproduced the trajectory.'),
 ('1,576 of 2,470','These accepted rays crossed empty space around one fixed running pose. Another 471 crossed the visible model but missed its hit shape. The samples measure this pose only.'),
 ('2 deaths or 1','Only the viewpoint changed between two staged falls. Distance cleanup removed a resident at 27.47 m before landing in the farther run.'),
 ('503 of 513','At four seconds, 503 residents assigned to lost floors had no trip or departure flag. Their outcomes were unresolved. The seven recorded civilian deaths were citywide.'),
 ('19 cars','The bridge replay recorded 19 civilian cars destroyed and no civilian deaths. Visible drivers have no individual outcome records. A separate one-shot replay confirmed three occupied wrecks.')]
limits='These tests measure consistency in the fictional game world. No engineering or medical prediction is implied. Deliberate flight, powers, protective armor, zero screen shake and delayed escalation were preserved. One seed or a constructed fixture cannot establish how often a fault occurs during unscripted play.'
perf='Three quiet and three damaged runs each covered 480 timed steps after 16 initial ticks. The table shows the median of the three run medians and 95th percentiles, plus the single worst step, total steps over 16.67 ms and largest process high-water mark. The measurements include the simulation and probe overhead. They exclude browser rendering, GPU work and audio. They cannot establish live FPS, a leak or the cause of a previous freeze.'
method='The 52 existing test files passed serially in eight bounded groups. The audit added controlled probes, full-city replays, fixed-camera captures and source review. Tests used local v0.7.4 modules, a 60 Hz simulation and the original city assets. Captures used Clear daylight on High via the offline Mesa CPU renderer, with scripted cameras and HUD hidden. They are fresh game renders. No user screenshot was used as replay evidence. Small signs may differ in a browser.'
protection='Keep spatial queries local. Run detailed contacts near a hit or moving obstacle and store distant occupants as compact records. Recheck the same replays after every change, then use J during real play to measure frame stalls. Keep adaptive detail on. A desktop wrapper alone would keep these rules and their errors.'
priority='P1 means a major contradiction or a central missing outcome. P2 means a localized break in the simulation. P3 covers polish or tuning. A bug contradicts other game behavior. An approximation loses accuracy to a simplified model. A design gap needs a gameplay decision. Priorities and proposed thresholds are audit recommendations.'
report={'groups':groups,'rows':rows,'timings':timings,'films':films,'grid':grid,'fixes':quick,'facts':facts,'method':method,'limits':limits,'perf':perf,'protection':protection,'priority':priority,'sha':expected,'suite':suites,'car':data('launch')['carPath'],'quiet':data('quiet')['carPath']}
(r/'index.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
with (r/'findings.csv').open('w',newline='',encoding='utf-8-sig') as file:
 out=csv.DictWriter(file,fieldnames=['id','group','priority','kind','title','observed','repro','evidence','fix','accept'])
 out.writeheader();out.writerows(rows)
md=['# Faultline · Realism audit','Alpha 0.7.4 · 30 December 2026 · Breakwater City','**37 findings · 12 P1 · 21 P2 · 4 P3**','21 bugs, 11 approximations and 5 design gaps. The game has not been changed.',abstract,'[Open the interactive field report](Faultline-Realism-Audit.html) · [Download the register](audit/realism-074/findings.csv)','## Most important evidence']
for stat,body in facts:md.append('**'+stat+'** — '+body)
for key,title,idx in [('shoulder','Unsupported shoulder',-1),('bridge','Northbank failure',6),('pedestrian','Street-level cleanup',7),('tower','Lost floors',5)]:
 f=films[key]['frames'][idx]
 md.append(f"![{title}](audit/realism-074/frames/day-{f['name']}.png)\n\n{title} · {f['t']:.2f} s. {films[key]['method']}")
md.append('## Recommended order')
for i,(title,body,ids) in enumerate(quick,1):md.append(f'### {i}. {title}\n\n{body}\n\n{ids}')
md.extend(['## Simulation cost',perf,'|Run|Median ms|P95 ms|Worst ms|Over budget / 1,440|Peak RSS MiB|\n|---|---:|---:|---:|---:|---:|\n'+'\n'.join('|'+ '|'.join(str(v) for v in m.values())+'|' for m in timings),protection,'## Scope and evidence',method,limits,priority,'File fingerprint for Faultline.html (SHA-256) `'+expected+'`','## Findings'])
for slug,d in groups.items():
 md.extend(['### '+d['area'],d['scope'],'**Control** — '+d['control'],f'[Raw evidence](audit/realism-074/evidence/{slug}.json)'])
 for f in rows:
  if f['group']!=slug:continue
  md.extend([f"#### {f['id']} · {f['priority']} · {f['kind']} · {f['title']}", f['observed']])
  for k,key in [('repro','Reproduce'),('evidence','Evidence'),('fix','Proposed change'),('accept','Pass condition')]:md.append('**'+key+'** — '+f[k])
(root/'Faultline-Realism-Audit.md').write_text('\n\n'.join(md)+'\n')
page=(r/'template.html').read_text().replace('@@DATA@@',json.dumps(report,ensure_ascii=False,separators=(',',':')).replace('</','<\\/'))
(root/'Faultline-Realism-Audit.html').write_text(page)
print(len(rows),summary('priority'),summary('kind'),timings,len(names),len(suites))
