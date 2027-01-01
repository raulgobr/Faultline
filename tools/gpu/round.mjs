// A walk past everything that is built: every tower from the street and from above its
// roof, every structure, and one of every kind of prop and car from a few steps away.
// The renderer has no fallback for a shape or a surface that does not exist, so one bad
// name stops the picture of whoever comes near. Prints what went wrong, and how many
// places were seen: node tools/gpu/run.mjs round --out=DIR
const walk=`(async()=>{
  const {arena,player}=run,places=[],add=(name,x,y,z,far,up,seen=0)=>places.push({name,eye:[x+far*.8,y+up,z+far*.6],target:[x,y+seen,z]})
  const towers=arena.towers??arena.city.towers
  for(const b of towers){
    const wide=Math.hypot(b.w,b.d)/2
    add('tower '+b.index+' '+(b.area??''),b.x,b.base??0,b.z,wide+14,2,6)
    add('roof '+b.index+' '+(b.area??''),b.x,b.top,b.z,wide*.9,9)
  }
  const middle=o=>o.p??o.at??(o.x!==undefined?{x:o.x,y:o.y??0,z:o.z}:null)
  for(const s of arena.structures?.list??arena.city.structures??[]){
    const m=middle(s)??middle(s.members?.[0]?.parts?.[0]??{})
    if(m)add('structure '+(s.def?.name??s.name??s.kind),m.x,m.y,m.z,16,5)
  }
  const kinds=new Set()
  for(const o of [...arena.props??[],...arena.city.props??[],...arena.cars??[]]){
    const kind=o.kind??o.type,m=middle(o)
    if(!kind||!m||kinds.has(kind))continue
    kinds.add(kind)
    add('thing '+kind,m.x,m.y,m.z,4,1.6)
  }
  const wrong=[]
  let seen=0
  for(const [i,o] of places.entries()){
    if(![...o.eye,...o.target].every(Number.isFinite)){wrong.push(o.name+': no place');continue}
    player.eye.set(...o.eye)
    try{
      if(i%12===0)lab.tick(1)
      const r=await lab.shot({eye:o.eye,target:o.target,w:480,h:270,settle:2,quality:'high',look:i%2?'day':'night',type:'image/jpeg',q:.2})
      if(r.error)wrong.push(o.name+': GL error '+r.error)
      seen++
    }catch(e){wrong.push(o.name+': '+String(e.message).slice(0,160))}
  }
  return {places:places.length,seen,kinds:kinds.size,wrong:wrong.slice(0,60),more:Math.max(0,wrong.length-60)}
})()`
export const round=Object.assign([{tick:3},{eval:walk}],{areas:true,city:true})
