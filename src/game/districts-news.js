// What the player is told about the lines. Whatever happens within two seconds is one
// message, and the largest of it counts: a heart before a quarter of the city, that before a
// district that falls, and that before a single cut. Every message says what follows from it.
const COLLECT=2                 // seconds
const WITHOUT={power:'power',water:'water',fuel:'fuel',roads:'roads',command:'radio'}
// What is dead, and what follows where the hunt has no word of its own for it, see loss() in
// lifelines.js.
const HEARTS={
  power:['Power is dead in the whole city','Dark streets everywhere: they lose you sooner'],
  water:['Water is dead in the whole city','Hydrants are dry: fires burn twice as long'],
  fuel:['Fuel is dead in the whole city','Half as many tanks come, and late'],
  roads:['Roads are dead in the whole city','The army comes by boat, and boats sink'],
  command:['Command is dead in the whole city','No more tanks or helicopters']
}
const COUNT=['No','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen',
  'Fifteen','Sixteen','Seventeen','All 18']
const and=new Intl.ListFormat('en-GB')
const names=list=>list.length>2?`${COUNT[list.length]} districts`:and.format(list.map(d=>d.name))
const nouns=lines=>and.format([...lines].map(id=>WITHOUT[id]))
// The Runways are more than one as well.
const several=list=>list.length>1||list[0].name.startsWith('The ')
const more=(n,list)=>`${n===1?'One more line':COUNT[n]+' more lines'} and ${several(list)?'they fall':'it falls'}`

export class News{
  constructor(districts){
    this.districts=districts
    this.clear()
  }
  clear(){
    this.until=Infinity
    this.heart=null
    this.quarters=[]
    this.fallen=new Set()
    this.cuts=new Map()          // district to the lines that it has just lost
    this.backs=new Map()
  }
  wait(){this.until=Math.min(this.until,this.districts.arena.time+COLLECT)}
  dies(id){this.heart=id;this.wait()}
  dims(quarter){this.quarters.push(quarter);this.wait()}
  falls(district){this.fallen.add(district);this.wait()}
  loses(district,line){note(this.cuts,district,line);this.wait()}
  regains(district,line){
    this.cuts.get(district)?.delete(line)
    note(this.backs,district,line)
    this.wait()
  }
  step(){
    if(this.districts.arena.time<this.until)return
    const told=this.heading()??this.fall()??this.cut()??this.back()
    this.clear()
    if(!told)return
    const {arena,player}=this.districts,[text,sub,tone='good']=told
    arena.emit('notice',player?.eye?.clone()??this.districts.middle(this.districts.list[0]),1,null,{text,sub,tone})
  }
  // A heart or a transformer, and what has fallen with it. That the district in which the heart
  // lies falls as well is no news.
  heading(){
    const {heart,quarters}=this,{response}=this.districts.arena
    if(!heart&&!quarters.length)return null
    const down=[...this.fallen].filter(d=>!heart||d.heart!==heart)
    const who=down.length>1?`${COUNT[down.length]} districts`:down[0]?.name
    const lost=who&&`${who} ${several(down)?'fall':'falls'} with it, dark and empty`
    if(heart)return [HEARTS[heart][0],lost||response?.lines?.loss?.(heart)||HEARTS[heart][1]]
    const dark=quarters.flatMap(q=>q.ids).length
    return [`No more power for ${and.format(quarters.flatMap(q=>q.names))}`,lost||`${COUNT[dark]} districts stay dark for good`]
  }
  fall(){
    const down=[...this.fallen]
    if(!down.length)return null
    return [`${names(down)} ${several(down)?'have':'has'} fallen`,'Dark and empty. They lose you there twice as fast.']
  }
  // The same loss in several districts is one line, otherwise the one that is nearest to its fall.
  cut(){
    const {districts}=this,all=[...this.cuts].filter(([d,lines])=>lines.size&&!d.down).sort(([a],[b])=>districts.left(a)-districts.left(b))
    if(!all.length)return null
    const [[first,lines]]=all,key=[...lines].join(),same=all.filter(([,own])=>[...own].join()===key).map(([d])=>d)
    return [`${names(same)} without ${nouns(lines)}`,more(districts.left(first),same)]
  }
  back(){
    const [found]=[...this.backs].filter(([d])=>!d.down)
    if(!found)return null
    const [d,lines]=found
    return [`${d.name} ${several([d])?'have':'has'} ${nouns(lines)} again`,more(this.districts.left(d),[d]),'info']
  }
}
function note(map,district,line){
  if(!map.has(district))map.set(district,new Set())
  map.get(district).add(line)
}
