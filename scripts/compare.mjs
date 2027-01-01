// Reuse one Firefox play for FPS. Run the same seeded novice once on current source.
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'

const phases=['idle','collapse','after','meteor','street']
function firefox(run){
  if(!run?.pass||!run.browser?.startsWith('Firefox'))throw Error('A passing Firefox play is required')
  if(phases.some(phase=>!Number.isFinite(run.phases?.[phase]?.fps)))throw Error('Incomplete Firefox phase data')
  return run
}

function score(report){
  const player=report.players?.[report.version]?.find(p=>p.who==='novice'&&p.seed===1&&p.seconds===180)
  if(!Array.isArray(player?.stars)||!Number.isFinite(player.perMinute))throw Error('Missing 180-second novice run, seed 1')
  return {player,run:firefox(report.play?.firefox)}
}

export function comparison(before,after){
  const a=score(before),b=score(after)
  const stars=({player})=>player.stars.map(([time,level])=>level+'★ '+time+'s').join(', ')||'none'
  const fps=({run})=>phases.map(name=>run.phases[name].fps).join('/')
  const notes=[]
  if(a.run.renderer!==b.run.renderer||a.run.browser!==b.run.browser)notes.push('different renderer or browser')
  for(const name of ['collapse','street']){
    const [old,now]=[a,b].map(({run})=>run.phases[name].floors)
    if(old!==now)notes.push(name+' floors '+old+' → '+now)
  }
  return [
    'Stars · '+stars(a)+' → '+stars(b),
    'Career points/min · '+a.player.perMinute+' → '+b.player.perMinute,
    'Firefox FPS ('+phases.join('/')+') · '+fps(a)+' → '+fps(b)+(notes.length?' (unequal conditions, '+notes.join(', ')+')':'')
  ]
}

async function main(previous,result,output,...extra){
  if(!result||extra.length)throw Error('Usage: npm run -s compare -- older-report.json result.json [new-report.json]')
  if(output&&existsSync(output))throw Error('Choose a new report path. The file already exists.')
  const read=file=>JSON.parse(readFileSync(file,'utf8'))
  const before=read(previous),play=read(result),{version}=read(new URL('../package.json',import.meta.url))
  score(before)
  const run=firefox(play.runs?.firefox)
  if(play.version!==version)throw Error('Firefox played '+play.version+', current source is '+version)
  if(play.look!=='day'||play.seconds!==45||String(play.size)!=='1879,922')throw Error('Use the default daylight, 45 s, 1879 × 922 Firefox play')
  const {novice}=await import('../tools/sim/novice.mjs')
  const after={version,players:{[version]:[await novice()]},play:{firefox:run}}
  console.log(comparison(before,after).join('\n'))
  if(output)writeFileSync(output,JSON.stringify(after,null,2)+'\n',{flag:'wx'})
}

if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename){
  main(...process.argv.slice(2)).catch(error=>{
    console.error(error.message.slice(0,320))
    process.exitCode=1
  })
}
