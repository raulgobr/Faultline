"""Validate the saved release evidence and package an offline report. No gameplay is run."""
import base64,collections,copy,hashlib,html,json,re,statistics,struct,zipfile
from pathlib import Path
here=Path(__file__).resolve().parent
root=here.parents[1]
old=here.parent/'realism-074'
dest=root/'Faultline-Realism-Results'
def read(p):return json.loads(p.read_text())
def data(k):return read(here/'evidence'/(k+'.json'))
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
prior=read(old/'index.json')
release=digest(root/'Faultline.html')
expected='7c5a021f9df723457d130a56984ae7ad76f74364f0c958dec853a8a1aa702241'
assert release==expected, 'Faultline.html changed after measurement. Validate a new release separately.'
assert digest(root/'archive/v0.7.4/Faultline.html')==prior['sha']
assert (root/'Faultline-City.html').resolve()==(root/'Faultline.html').resolve()
suites=[]
for p in (here/'evidence').glob('suite-*.log'):
 log=p.read_text()
 assert all(s in log for s in ['# fail 0','# cancelled 0','# skipped 0','exit 0']),p.name
 suites+=re.findall(r'^ok \d+ - (test/[^\s]+\.test\.js)$',log,re.M)
assert sorted(suites)==sorted('test/'+p.name for p in (root/'test').glob('*.test.js'))
assert len(suites)==64
for kind in ['replay','compatibility']:
 log=(here/'evidence'/('browser-'+kind+'.log')).read_text()
 assert all(s in log for s in ['v0.7.5','counters: 3','download Faultline-','pause','exit 0'])
 if kind=='replay':assert 'after loss' in log and 'stored look, fov, record day 67 12345' in log
timings=[]
for name,base in zip(['quiet','launch'],prior['timings']):
 trials=[data(name+suffix) for suffix in ('','-2','-3')]
 times=[d.pop('cost') for d in trials]
 assert trials[0]==trials[1]==trials[2]
 assert all(c['frames']==480 for c in times)
 if name=='launch':assert trials[0]['bridge']==1 and trials[0]['traffic']==16
 else:assert trials[0]['points']==0
 timings.append(dict(name=base['name'],before=base,after=dict(
     p50=statistics.median(c['p50'] for c in times),p95=statistics.median(c['p95'] for c in times),
     worst=max(c['worst'] for c in times),over=sum(c['overBudget'] for c in times),
     mem=round(max(c['peakRssKiB'] for c in times)/1024,1))))
trace=data('launch-context')
assert trace['target']['id']==805 and trace['target']['rise']<.15
assert max(t['rise'] for t in trace['vehicles'])<1
assert all(x['dead']!=x['control'] for x in data('outcomes')['taps'])
trials=data('response-states')['trials']
for far in [False,True]:
 unit=[v for v in trials if v['far']==far]
 assert len(unit)==8 and sum(v['after450']['deaths'] for v in unit)==2
 assert sum(v['after450']['state']=='escaping' for v in unit)==5
 assert sum(v['start']['state']=='incapacitated' for v in unit)==3
 assert all(v['after450']['injured']==v['after450']['points']==0 for v in unit)
images=[]
for scene in ['bridge','shoulder','pedestrian','recovery','tower']:
 film=data('film-'+scene)
 for f in film['frames']:
  name='day-'+f['name']+'.png'
  b=(here/'frames'/name).read_bytes()
  assert b[-8:-4]==b'IEND' and struct.unpack('>II',b[16:24])==(1024,576)
  images.append(name)
assert len(set(images))==42
assert data('film-shoulder')['frames'][-1]['collisions']==0
assert data('film-recovery')['frames'][-1]['civilian']==0
mapping={}
for p in (here/'results').glob('*.json'):
 info=read(p)
 for item in info['items']:
  assert item['id'] not in mapping
  mapping[item['id']]=item
rows=[]
for row in prior['rows']:
 outcome=mapping[row['id']]
 assert outcome['status'] in ['fixed','partial','open']
 rows.append({**{k:row[k] for k in ('id','title','priority','group','observed','repro')},**outcome})
assert len(rows)==len(mapping)==37
counts=collections.Counter(o['status'] for o in rows)
index=dict(version='0.7.5',sha=release,baseline=prior['sha'],rows=rows,counts=counts,tests=sorted(suites),
 groups={k:v['label'] for k,v in prior['groups'].items()},timings=timings,frames=images)
(here/'index.json').write_text(json.dumps(index,indent=2,ensure_ascii=False)+'\n')
def imageData(base,name):
 return 'data:image/png;base64,'+base64.b64encode((base/'frames'/('day-'+name+'.png')).read_bytes()).decode('ascii')
pairs=[
 ('Shoulder','shoulder-661','Eight seconds after the last cable breaks, the isolated road section still hangs over the water in 0.7.4. In 0.7.5 it falls away, both collision probes clear and the through lanes stay open.'),
 ('Pier','bridge-154','At 2.57 seconds the two replays have lost 11 and 9 panels respectively. A brace and taxi are airborne in the earlier run. The revised pier cap still supports a short section of road.'),
 ('Pedestrian','pedestrian-660','At 11 seconds, the earlier figure has shrunk in place. The revised figure holds its full size before fading out. Both runs remove the model at 12 seconds.'),
 ('Tower','tower-240','The opening collapse still reaches its neighbor. Both runs lose 17 floors by nine seconds. The updated run records 21 civilian deaths and five evacuations, compared with 14 and three before. This view checks the chain reaction. A separate simulation tests isolated corners.')]
gallery=[dict(name=label,caption=caption,files=[imageData(old,key),imageData(here,key)],labels=['0.7.4  /  Before','0.7.5  /  Now']) for label,key,caption in pairs]
gallery.insert(2,dict(name='Recovery',caption='One nonfatal hit in 0.7.5. The same pedestrian kneels, walks with a guarded stride and escapes. The camera follows from a constant offset. No points or deaths were recorded.',
 files=[imageData(here,'recovery-'+k) for k in ['30','270','440']],labels=['0.50 s  /  Kneeling','4.50 s  /  Walking','7.33 s  /  Running']))
table=['| Scene | Build | Median | 95th percentile | Worst | Above 16.67 ms | Peak RSS |','|---|---|---:|---:|---:|---:|---:|']
for row in timings:
 for key,build in [('before','0.7.4'),('after','0.7.5')]:
  c=row[key]
  table.append('| %s | %s | %.2f ms | %.2f ms | %.2f ms | %d / 1,440 | %.1f MiB |'%(row['name'],build,c['p50'],c['p95'],c['worst'],c['over'],c['mem']))
summary=[
 'The release addresses all 37 findings from the previous audit. All 64 test files passed. These checks cover specific scenes. The game still approximates structural failure, injury and recovery.',
 'The original Northbank car rose 42.42 m in the previous replay. Its largest rebound measured across all steps is now 0.112 m. A taxi rebounded 0.801 m. All three crossings passed the hinge and shoulder checks. Direct blasts and falling beams still transfer real momentum in the simulation.',
 'All five tools can produce a recoverable limb hit. All five original centered contacts still produce one fatality each. Confirmed fatalities, evacuated people and unresolved occupants are tracked separately. Fatalities earn zero points.',
 'Open Faultline.html and select Play sandbox. Use M to visit Northbank, T for slow motion, B for stats, J for frame times and K for a screenshot. Finish your current run before reloading.']
limitations=[
 'Bridge contact uses simplified deck cells, a short hinge phase and rigid fragments. Loose cables check standing roadway. Smoke and repeated spray can obscure the break.',
 'The city and people remain visibly stylized. Joint seams, a patterned fade and occasional limb overlap are visible. Fallen people can stop short of the waterline. Pedestrians steer around fire, but prolonged heat exposure is not modeled for them.',
 'The simulator tracks displacement separately. In the 720-step multi-hit series, 1,012 residents lacked a confirmed outcome. A damaged driver without a safe exit can remain trapped offshore.',
 'Thin decorative bars can extend outside the solid rubble. Aiming at those details can miss. Large slabs and terrain contacts remain approximations.',
 'The measurements exclude physical GPU rendering, audio and long play sessions. A simulated context loss preserved the run but produced six frames longer than 100 ms in the recorder. Hardware FPS and freedom from freezes are unverified.']
performance='Three 480-step trials per row after 16 initial ticks. Median and 95th percentile values are medians of the three run summaries. Worst step and process RSS are maxima. Time covers the CPU simulation and probe overhead. The old and new captures used the same workload on separate runs. Machine load and the number of pieces falling can change the results.'
memory='A retained disposed city held 88.3 MiB of JavaScript heap before dispatch cleanup and 19.7 MiB afterward. Retaining only the score used 19.7 MiB in both cases. This specific saving does not imply a matching decrease in process or graphics memory.'
recommend='Keep the offline browser build for now. Enable automatic detail adjustment and try Medium if the frame meter shows persistent slowdowns. A desktop wrapper alone would still run the same simulation. Benchmark live GPU time and memory on the target PC before considering an engine migration.'
index.update(summary=summary,limitations=limitations,performance=performance,memory=memory,recommend=recommend,gallery=gallery)
md=['# Faultline 0.7.5 · Realism verification','',*sum(([s,''] for s in summary),[]),'## Simulation cost','',*table,'',performance,'',memory,'',recommend,'','## Remaining limits','',*['- '+v for v in limitations],'','## Comparison frames','']
for entry in gallery:
 md+=['- **'+entry['name']+'** '+entry['caption']]
md+=['','See Faultline-Realism-Results.html for embedded comparisons and audit/realism-075/frames for all 42 screenshots.','','## Findings from 0.7.4 and verification in 0.7.5','']
for a in rows:
 md+=['### '+a['id']+' · '+a['title'],'',a['change'],'',a['result'],'']
 if a['limit']:md+=['**Limit**  '+a['limit'],'']
md+=['## Reproduction','','The full evidence directory is audit/realism-075. See its README for input sequences, compatibility checks and provenance. The original probes sometimes identify themselves as 0.7.4 in their output.','','Portable game SHA-256 `'+release+'`','']
dest.with_suffix('.md').write_text('\n'.join(md))
page=(here/'template.html').read_text().replace('@@DATA@@',json.dumps(index,ensure_ascii=False,separators=(',',':')).replace('</','<\\/'))
dest.with_suffix('.html').write_text(page)
with zipfile.ZipFile(dest.with_suffix('.zip'),'w',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as bundle:
 for p in [dest.with_suffix('.html'),dest.with_suffix('.md'),*sorted(here.rglob('*'))]:
  if p.is_file() and '__pycache__' not in p.parts:bundle.write(p,p.relative_to(root))
print('Packaged',len(suites),'files checked,',len(images),'frames and',dict(counts))
