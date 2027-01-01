// Stars, points, fallen districts and FPS of a build beside those of an older one. The FPS
// come from the one Firefox play of the finished page, the rest from the same seeded novice
// in the current source.
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'

const phases=['street','collapse','fight','forest','airport'],NONE='–'
function firefox(run){
  if(!run?.pass||!run.browser?.startsWith('Firefox'))throw Error('A passing Firefox play is required')
  return run
}
const complete=scenes=>phases.every(name=>Number.isFinite(scenes?.[name]?.fps))
// Up to 0.16.0 the play test measured other scenes, two of them under the same names. The
// first three of today are those of rate.mjs, which played that version as well.
function scenesOf({version,play,rate}){
  if(complete(play.firefox.phases))return {scenes:play.firefox.phases,by:'play'}
  const own='v'+version,run=rate?.runs?.find(({phases})=>phases.some(p=>p.version===own))
  if(!run)throw Error('Incomplete Firefox phase data for '+version)
  const scenes=Object.fromEntries(run.phases.filter(p=>p.version===own).map(({phase,fps})=>[phase,{fps}]))
  scenes.collapse.floors=run.floors?.[own]?.floorsDown
  return {scenes,by:'rate.mjs'}
}
function score(report){
  const player=report.players?.[report.version]?.find(p=>p.who==='novice'&&p.seed===1&&p.seconds===180)
  if(!Array.isArray(player?.stars)||!Number.isFinite(player.perMinute))throw Error('Missing 180-second novice run, seed 1')
  return {player,run:firefox(report.play?.firefox),...scenesOf(report)}
}

const starsOf=({player})=>player.stars.map(([time,level])=>level+'★ '+time+'s').join(', ')||'none'
const districtsOf=({player:{districts,cuts}})=>districts===undefined?NONE:districts+' ('+cuts+' lines cut)'
const fpsOf=({scenes})=>phases.map(name=>scenes[name]?.fps??NONE).join('/')
function unequal(a,b){
  const notes=[],[old,now]=[a,b].map(({scenes})=>scenes.collapse.floors??NONE)
  if(a.run.renderer!==b.run.renderer||a.run.browser!==b.run.browser)notes.push('different renderer or browser')
  if(a.by!==b.by)notes.push('the older one by '+a.by)
  if(old!==now)notes.push('collapse floors '+old+' → '+now)
  return notes.length?' (unequal conditions: '+notes.join(', ')+')':''
}
export function comparison(before,after){
  const a=score(before),b=score(after)
  return [
    'Stars · '+starsOf(a)+' → '+starsOf(b),
    'Career points/min · '+a.player.perMinute+' → '+b.player.perMinute,
    'Districts down after three minutes · '+districtsOf(a)+' → '+districtsOf(b),
    'Firefox FPS ('+phases.join('/')+') · '+fpsOf(a)+' → '+fpsOf(b)+unequal(a,b)
  ]
}

async function main(previous,result,output,...extra){
  if(!result||extra.length)throw Error('Usage: npm run -s compare -- older-report.json result.json [new-report.json]')
  if(output&&existsSync(output))throw Error('Choose a new report path. The file already exists.')
  const read=file=>JSON.parse(readFileSync(file,'utf8'))
  const before=read(previous),play=read(result),{version}=read(new URL('../package.json',import.meta.url))
  score(before)
  const run=firefox(play.runs?.firefox)
  if(!complete(run.phases))throw Error('Incomplete Firefox phase data')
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
