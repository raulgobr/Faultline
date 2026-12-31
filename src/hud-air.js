// What the panel of a helicopter or a jet shows besides condition and speed: the
// height, every weapon with its key, how far it is loaded and what is left of it,
// the flares, and a warning. What `player.craft` carries for it:
//   wings    'helicopter' or 'jet'
//   height   metres above whatever lies below
//   weapons  [{name,ready:0..1,left}] in the order of the triggers, without `left` if there is no end
//   flares   {ready:0..1}
//   lock     null or {ready:0..1}, 1 when a missile has its target
//   warning  a few words, or ''
const $=id=>document.getElementById(id)
const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const show=(node,on)=>{if(node.hidden===on)node.hidden=!on}

const STEPS=50            // of a gauge
// A bar that follows a share of 0 to 1 in small steps.
export function gauge(node){
  let last=-1
  return share=>{
    const now=Math.round(Math.min(1,Math.max(0,share||0))*STEPS)/STEPS
    if(now!==last)node.style.transform='scaleX('+(last=now)+')'
  }
}

const ROWS=4              // three weapons and the flares
// The third weapon of the jet leaves with the first trigger as soon as it has a target.
const triggers=['Fire','KeyE','Fire']
// F drops the flares of both. A gamepad has no button for F, but the one that sinks
// a helicopter does it in a jet.
const flareKey=(wings,key)=>wings==='jet'&&key('KeyC')!=='C'?'KeyC':'KeyF'

export function makeAirPanel(){
  const height=$('craft-height'),list=$('craft-weapons'),warning=$('craft-warning')
  list.innerHTML='<div class="craft-weapon"><kbd></kbd><span></span><b></b><span class="craft-ready"><i></i></span></div>'.repeat(ROWS)
  const rows=[...list.children].map(node=>{
    const [key,name,left,ready]=node.children
    return {node,key,name,left,ready:gauge(ready.firstElementChild)}
  })
  let wings=null
  function line(row,code,name,part,key){
    show(row.node,!!part)
    if(!part)return
    write(row.key,key(code))
    write(row.name,name)
    const left=Number.isFinite(part.left)?String(part.left):''
    write(row.left,left)
    row.node.classList.toggle('empty',left==='0')
    row.ready(left==='0'?0:part.ready??1)
  }
  return {
    // `family` is null for everything that stays on the ground.
    enter(craft,family){
      wings=family
      for(const node of [height,list])show(node,!!wings)
      show(warning,false)
    },
    show(craft,{height:eyes,response},key){
      if(!wings)return
      write(height,Math.max(0,Math.round(craft.height??eyes??0))+' m high')
      const weapons=craft.weapons??[],locked=craft.lock?.ready>=1
      for(let i=0;i<ROWS-1;i++){
        const name=weapons[i]?.name??''
        line(rows[i],triggers[i],i===2&&craft.lock?name+(locked?' locked':' aiming'):name,weapons[i],key)
      }
      const flares=flareKey(wings,key)
      line(rows[ROWS-1],flares,'Flares',craft.flares,key)
      rows[2].node.classList.toggle('locked',locked)
      // Nothing is more urgent than a missile, and flares are the answer to it.
      const missile=response?.incoming,hunted=missile<Infinity
      const text=hunted?'Missile '+Math.round(missile)+' m  •  '+key(flares)+' flares':craft.warning||''
      show(warning,!!text)
      if(text)write(warning,text)
    }
  }
}
