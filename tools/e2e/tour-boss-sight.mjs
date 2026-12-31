// How much of the fight the player sees Goliath, and what is in the way: walls, or
// dust and smoke with the name of whoever raised them. With TOUR_FILM set it also
// takes a picture every two seconds of the city.
export const film=!!process.env.TOUR_FILM
const PAUSE=2     // seconds of the city between two looks
const HOUSES=['collapse','crushFront','facadeBurst','chunkHit','creak','shatter','impact','dust','slabLand']

// Runs in the page. Everything that raises dust gets the name of its cause: the solver
// of the renderer takes it from arena.dust, the sprites are in arena.fx.
const watch=HOUSES=>{
  const {arena}=__tour.run(),{dust:feed,fx,boss}=arena,{hull,deck}=boss.model,raised=[]
  let cause=null,kind=null
  const under=(object,name,who)=>{
    const old=object[name]
    object[name]=function(...list){
      const was=cause
      cause=who(...list)??was
      try{return old.apply(this,list)}finally{cause=was}
    }
  }
  under(arena,'blast',(p,r,dir,hit,source,shot)=>source===hull?'its gun':shot?.unit?shot.unit===deck?'its rockets':'army':
    source?.vehicle||source?.kind==='car'?'wrecks':source?'army':boss.state==='falling'?'its end':'own shots')
  under(boss,'step',()=>'its steps')
  under(arena,'emit',kind=>kind==='bossFire'||kind==='bossCharge'?'its gun':kind==='bossStep'?'its steps':kind==='shoot'?'own shots':null)
  const who=()=>cause??(!kind||HOUSES.includes(kind)?'houses':'other')
  const {event,blow,add}=feed
  feed.event=function(k,...rest){
    kind=k
    try{return event.call(this,k,...rest)}finally{kind=null}
  }
  feed.blow=function(p,size,time,o={}){return blow.call(this,p,size,time,{...o,cause:who()})}
  feed.add=function(p,size,o){
    raised.push({t:arena.time,who:o.cause??who(),x:p.x,z:p.z,y:p.y,amount:.857*(o.density??0)*size[0]*size[1]*size[2]})
    if(raised.length>30000)raised.splice(0,10000)
    return add.call(this,p,size,o)
  }
  // A puff is told at its birth. What the step of the effects adds has no event.
  let stepping=false
  const {emit,step}=fx
  fx.emit=function(k,...rest){
    const was=kind
    kind=k
    try{return emit.call(this,k,...rest)}finally{kind=was}
  }
  fx.step=function(...list){
    stepping=true
    try{return step.apply(this,list)}finally{stepping=false}
  }
  const one=fx.sprites[0]??fx.spare[0]??fx.puff(boss.p,null,.02,.01,0,40),kin=Object.getPrototypeOf(one),{reset}=kin
  kin.reset=function(){
    this.who=stepping&&!cause?null:who()
    return reset.call(this)
  }
  window.__sight={raised}
}
// One look at it. Returns plain numbers.
const look=()=>{
  const {arena,player}=__tour.run(),{boss:b,fx,physics}=arena,{eye,dir}=player,m=b.model
  const goals=[b.p,m.deck.p,m.head.p,...m.legs.map(l=>l.knee)].filter(p=>p&&Number.isFinite(p.x)),walls={}
  let open=0
  for(const p of goals){
    const way=p.clone().sub(eye),far=way.length(),hit=physics.ray(eye,way.divideScalar(far),Math.max(1,far-2),null,true)
    if(!hit||hit.obj?.boss||m.bodies.includes(hit.obj))open++
    else walls[hit.obj?.kind??'?']=(walls[hit.obj?.kind??'?']??0)+1
  }
  const to=m.deck.p.clone().sub(eye),far=to.length()
  to.divideScalar(far)
  // Distance of a place from the line of sight, and how far along it lies.
  const beside=p=>{
    const x=p.x-eye.x,y=p.y-eye.y,z=p.z-eye.z,along=x*to.x+y*to.y+z*to.z
    return along<1||along>far+4?Infinity:Math.hypot(x-to.x*along,y-to.y*along,z-to.z*along)
  }
  const puffs={},dust={}
  for(const s of fx.sprites){
    if(s.type!==40||s.age<0||s.age>=s.life)continue
    const r=s.size*.5,d=beside(s.p)
    if(d>=r)continue
    const name=s.who??(s.heat<0?'houses':s.p.distanceTo(m.deck.p)<18?'its own smoke':'fires')
    puffs[name]=(puffs[name]??0)-Math.log(1-Math.min(.95,s.opacity*(1-(d/r)**2)*(1-s.age/s.life)))
  }
  for(const a of window.__sight.raised){
    const age=arena.time-a.t
    if(age>16||beside(a)>16)continue
    dust[a.who]=(dust[a.who]??0)+a.amount*Math.exp(-age/7)
  }
  const tidy=list=>Object.fromEntries(Object.entries(list).map(([k,v])=>[k,Math.round(v*100)/100]))
  return {t:Math.round(arena.time*10)/10,state:b.state,hp:Math.round(100*b.hp/b.maxHp),far:Math.round(far),height:Math.round(eye.y),
    front:Math.round(Math.acos(Math.max(-1,Math.min(1,to.dot(dir))))*57.3),open:Math.round(100*open/goals.length),walls,puffs:tidy(puffs),dust:tidy(dust)}
}
export class Sight{
  constructor(stage){this.stage=stage;this.looks=[];this.at=-Infinity}
  start(){return this.stage.ask(watch,HOUSES)}
  async look(){
    const {time}=await this.stage.state()
    if(time<this.at+PAUSE)return
    this.at=time
    const a=await this.stage.ask(look)
    if(film)a.file=(await this.stage.shoot('film')).file
    this.looks.push(a)
  }
  // Looks at which at least two of its parts are free of walls.
  report(){
    const {looks}=this,free=looks.filter(a=>a.open>=30),sum={}
    for(const a of looks)for(const [who,v] of Object.entries(a.dust))sum[who]=(sum[who]??0)+v
    const all=Object.values(sum).reduce((a,b)=>a+b,0)||1
    const shares=Object.entries(sum).sort((a,b)=>b[1]-a[1]).map(([who,v])=>who+' '+Math.round(100*v/all)+' %').join(', ')
    return 'no wall in front of it in '+Math.round(100*free.length/(looks.length||1))+' % of '+looks.length+' looks, dust on the line of sight: '+shares
  }
}
