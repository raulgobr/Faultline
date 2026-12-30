// Processor time of the game's main thread, read from the kernel. Frame times
// swell when other programs compete for the processor. This hardly does.
import {readFileSync,readdirSync} from 'node:fs'

const tickMs=10 // Linux counts in hundredths of a second.
function threadStat(pid){
  // The name in brackets can hold spaces, so split after it.
  const fields=readFileSync('/proc/'+pid+'/task/'+pid+'/stat','utf8').split(') ').at(-1).split(' ')
  return {parent:Number(fields[1]),ms:(Number(fields[11])+Number(fields[12]))*tickMs}
}
export function mainThreadMs(pid){
  try{return threadStat(pid).ms}catch{return null}
}

// The busiest page process below the browser is the one that runs the game.
export function findPage(root){
  const parents=new Map(),pages=[]
  for(const name of readdirSync('/proc')){
    if(!/^\d+$/.test(name))continue
    try{
      const pid=Number(name),{parent,ms}=threadStat(pid)
      parents.set(pid,parent)
      const command=readFileSync('/proc/'+pid+'/cmdline','utf8')
      if(/--type=renderer|-contentproc.*\btab\b/s.test(command))pages.push({pid,ms})
    }catch{} // The process ended while we were reading it.
  }
  const below=pid=>{while(pid>1){if(pid===root)return true;pid=parents.get(pid)}return false}
  return pages.filter(p=>below(p.pid)).sort((a,b)=>b.ms-a.ms)[0]?.pid??null
}
