// Turns the raw samples of a session into numbers, verdicts and text.
import {contrast,decodePng,difference,sceneProblem,sceneStats} from './image.mjs'

// Displays and timers jitter by a fraction of a millisecond around 16.7.
const jitter=1.5
const round=(value,digits=1)=>value==null||!Number.isFinite(value)?null:Number(value.toFixed(digits))
export function percentile(sorted,share){
  return sorted.length?sorted[Math.min(sorted.length-1,Math.ceil(sorted.length*share)-1)]:null
}
// Pictures stall the page, and the frame after one is late as well.
const overlaps=(from,to,holds)=>holds.some(([a,b])=>from<b+100&&to>a)

export function phaseStats({frames,long,longTasks,spans,holds,cpu={},floors={}}){
  const phases={}
  for(const name of new Set(spans.map(span=>span[0]))){
    const own=spans.filter(span=>span[0]===name)
    const during=(at,length)=>own.some(([,from,to])=>at>=from&&at+length<=to)&&!overlaps(at,at+length,holds)
    const kept=frames.filter(([at,length])=>during(at,length))
    const all=frames.filter(([at,length])=>own.some(([,from,to])=>at>=from&&at+length<=to)).length
    const shown=kept.map(f=>f[1]).sort((a,b)=>a-b),busy=kept.map(f=>f[2]).sort((a,b)=>a-b)
    // Firefox reports no long tasks, so count frames whose own script ran long.
    const stalls=longTasks?long.filter(([at,length])=>length>50&&during(at,length)).map(t=>t[1]):busy.filter(ms=>ms>50)
    const seconds=shown.reduce((a,b)=>a+b,0)/1000
    phases[name]={frames:kept.length,fps:round(kept.length/seconds,0),
      median:round(percentile(shown,.5)),p95:round(percentile(shown,.95)),p99:round(percentile(shown,.99)),worst:round(shown.at(-1)),
      over16:shown.filter(ms=>ms>1000/60+jitter).length,over33:shown.filter(ms=>ms>1000/30+jitter).length,
      long:stalls.length,longest:round(Math.max(0,...stalls),0),
      workMedian:round(percentile(busy,.5)),workP95:round(percentile(busy,.95)),
      cpu:round(cpu[name]/all),...(name in floors&&{floors:floors[name]})}
  }
  return phases
}

// Which pictures have to show a street or a tower, and which show a menu.
export function pictureProblems(shots,read){
  const problems=[]
  let last=null
  for(const {name,file,place,boxes} of shots){
    let image
    try{image=decodePng(read(file))}catch(error){problems.push(name+': '+error.message);continue}
    const problem=boxes.length||place==='file'?sceneProblem(sceneStats(image)):'unknown screen '+place
    if(problem)problems.push(name+': '+problem)
    for(const {selector,shown,text,box} of boxes){
      if(!shown||!text)problems.push(name+': '+selector+' is missing')
      else if(contrast(image,box)<60)problems.push(name+': '+selector+' cannot be read')
    }
    // Two steps never share a view, so equal pictures mean a frozen canvas.
    if(last&&place==='playing'&&last.place===place&&difference(last.image,image)<.4)problems.push(name+': the picture did not change')
    last={image,place}
  }
  return problems
}

const software=/llvmpipe|softpipe|swiftshader|software|basic render/i
export function verdicts(run){
  const {errors,canvas,steps,pictures}=run
  const list=[
    ['no page errors',!errors.page.length,errors.page[0]],
    ['no console errors',!errors.console.length,errors.console[0]],
    ['no WebGL errors',!errors.webgl.length,errors.webgl.join(', ')],
    ['graphics context kept',!errors.lost&&canvas.live,errors.lost?'lost '+errors.lost+' times':'the WebGL canvas is gone'],
    ['graphics card in use',!!run.renderer&&!software.test(run.renderer)&&!/CPU/.test(run.mode),(run.renderer||'no graphics card found')+' '+run.mode],
    ['pictures show the game',!pictures.length,pictures.slice(0,4).join('; ')]
  ]
  for(const {name,ok,note} of steps)list.push(['step '+name,ok,note])
  return list.map(([name,ok,why])=>({name,ok:!!ok,...(!ok&&{why:String(why??'')})}))
}

// --max-p95=20 limits every phase. --max-p95.collapse=30 limits one of them.
const phaseLimits={median:'median',p95:'p95',p99:'p99',worst:'worst',over16:'over16',over33:'over33',long:'long',
  work:'workP95',cpu:'cpu'}
const runLimits={load:run=>run.load.total,heap:run=>run.heap.end,growth:run=>run.heap.end-run.heap.start,
  restart:run=>run.load.restart}
export const limitNames=[...Object.keys(phaseLimits),...Object.keys(runLimits)]
export function limitVerdicts(run,limits){
  const list=[]
  for(const [key,max] of Object.entries(limits)){
    const [name,phase]=key.split('.')
    if(runLimits[name]){
      const value=runLimits[name](run)
      list.push({name:'max '+key+' '+max,ok:value!=null&&value<=max,why:'measured '+round(value)})
      continue
    }
    for(const [id,stats] of Object.entries(run.phases)){
      // A limit for one phase replaces the general one there.
      if(phase?id!==phase:name+'.'+id in limits)continue
      const value=stats[phaseLimits[name]]
      list.push({name:'max '+name+' '+max+' in '+id,ok:value!=null&&value<=max,why:'measured '+value})
    }
  }
  return list
}

export function table(rows,align=[]){
  const widths=rows[0].map((_,i)=>Math.max(...rows.map(row=>String(row[i]??'-').length)))
  return rows.map(row=>row.map((cell,i)=>{
    const text=String(cell??'-')
    return align[i]==='left'?text.padEnd(widths[i]):text.padStart(widths[i])
  }).join('  ').trimEnd()).join('\n')
}
// More waiting programs than this and the frame times no longer describe the game alone.
export const crowded=(busy,threads)=>Math.max(...busy)>threads*.6
const seconds=ms=>Number.isFinite(ms)?(ms/1000).toFixed(1)+' s':'-'
const megabytes=value=>value==null?'-':Math.round(value)+' MB'
export function describe(run){
  const {load,heap,errors,phases,verdict}=run
  const rows=[['phase','frames','fps','median','p95','p99','worst','>16.7','>33','long','script','p95','cpu/frame']]
  for(const [name,p] of Object.entries(phases))rows.push([name,p.frames,p.fps,p.median,p.p95,p.p99,p.worst,p.over16,p.over33,
    p.long,p.workMedian,p.workP95,p.cpu])
  const failed=verdict.filter(v=>!v.ok)
  return [
    run.browser+'  |  '+run.renderer,
    'Faultline '+run.version+'  |  '+run.width+' x '+run.height+'  |  title '+seconds(load.menu)+', play '+seconds(load.start)+
      ', together '+seconds(load.total)+', restart '+seconds(load.restart),
    '',table(rows,['left']),'',
    'Heap '+megabytes(heap.start)+' at the start, '+megabytes(heap.end)+' at the end, '+megabytes(heap.restart)+' after a restart',
    'Errors: page '+errors.page.length+', console '+errors.console.length+', WebGL '+errors.webgl.length+', context lost '+errors.lost+
      '. Warnings: '+errors.warnings.length,
    'Machine load '+run.busy.join(' to ')+' on '+run.threads+' threads'+
      (crowded(run.busy,run.threads)?'. OTHER PROGRAMS WERE BUSY: repeat before trusting frame times':''),
    ...failed.map(v=>'FAILED  '+v.name+': '+v.why),
    (failed.length?'FAIL':'PASS')+'  '+(verdict.length-failed.length)+' of '+verdict.length+' checks'
  ].join('\n')
}
