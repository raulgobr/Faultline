// Old against new: node tools/e2e/compare.mjs old.json new.json
// Reads result.json or a saved baseline and marks changes larger than noise.
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {crowded,table} from './report.mjs'

// Smaller changes than these happen between two runs of the same file.
const noise={share:.08,ms:1,percent:3}
const counted=['over16','over33','long']
function verdict(name,before,after){
  if(before==null||after==null||before===after||name==='floors')return ''
  const change=after-before
  const floor=/^(page|console|webgl|lost)$/.test(name)?0:Math.max(Math.abs(before)*noise.share,name.endsWith('%')?noise.percent:noise.ms)
  if(Math.abs(change)<=floor)return ''
  return change>0===(name==='fps')?'better':'worse'
}
function row(group,name,before,after){
  const change=before&&after!=null?Math.round((after/before-1)*100)+'%':''
  return {name:group+' '+name,before,after,change,verdict:verdict(name,before,after)}
}
// A slower phase shows fewer frames. Compare the share that was late, not the count.
function phaseRows(phase,before,after={}){
  const share=({frames,...stats},name)=>stats[name]==null?null:Math.min(100,Math.round(100*stats[name]/frames))
  return Object.keys(before).filter(name=>name!=='frames').map(name=>counted.includes(name)?
    row(phase,name+' %',share(before,name),share(after,name)):row(phase,name,before[name],after[name]))
}

export function changes(old,now){
  const list=[]
  for(const [browser,before] of Object.entries(old.runs)){
    const after=now.runs[browser]
    if(!after)continue
    const rows=[]
    for(const group of ['load','heap','errors'])for(const [name,value] of Object.entries(before[group]??{}))
      rows.push(row(group,name,value,after[group]?.[name]))
    for(const [phase,stats] of Object.entries(before.phases))rows.push(...phaseRows(phase,stats,after.phases[phase]))
    list.push({browser,before,after,rows})
  }
  return list
}

// Frame times from a crowded machine and from a quiet one say nothing about the game.
export function unfair(old,now){
  const [a,b]=[old,now].map(({runs,threads})=>Object.values(runs).some(run=>crowded(run.busy,threads)))
  if(a&&b)return 'Other programs were busy during both runs. Repeat them before trusting small changes.'
  return a||b?'Other programs were busy during the '+(a?'old':'new')+' run only. Do not compare the frame times. Record both again.':''
}

function print(old,now){
  for(const {browser,before,after,rows} of changes(old,now)){
    console.log('\n'+browser+'  '+old.version+' -> '+now.version+'   machine load '+before.busy.join(' to ')+' -> '+after.busy.join(' to '))
    console.log(table([['','old','new','change',''],
      ...rows.map(r=>[r.name,r.before,r.after,r.change,r.verdict])],['left','right','right','right','left']))
    const count=word=>rows.filter(r=>r.verdict===word).length
    console.log(count('better')+' better, '+count('worse')+' worse. '+(before.pass?'PASS':'FAIL')+' -> '+(after.pass?'PASS':'FAIL')+
      (after.failed.length?'  '+after.failed.join('; '):''))
  }
  const warning=unfair(old,now)
  if(warning)console.log('\n'+warning)
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
  const paths=process.argv.slice(2)
  if(paths.length!==2){
    console.error('Usage: node tools/e2e/compare.mjs old.json new.json')
    process.exit(2)
  }
  print(...paths.map(path=>JSON.parse(readFileSync(path,'utf8'))))
}
