// Runs inside the page, before probe.js and before the game's own scripts. The
// play test only reads the HUD. The tour has to know what happened in the city:
// which car was entered, where a truck first stood, who was hit. The game keeps
// no handle for that, and it must not get one. But every run passes through
// Promise.all once while it is made, so this catches it there. The game file
// stays untouched, and the tour acts through the keyboard and the mouse.
(()=>{
  const tour=window.__tour={runs:[],events:[],counts:{},firsts:[],frames:0}
  tour.raf=window.requestAnimationFrame.bind(window)
  const remembered=6000 // events
  const {all}=Promise
  Promise.all=function(list){
    const result=all.call(this,list)
    result.then(values=>{
      for(const v of values)if(v&&typeof v==='object'&&v.arena&&v.player&&'live' in v)tour.runs.push(new WeakRef(v))
    },()=>{})
    return result
  }
  // Leaving a page that is being played asks the player first. Nobody is here
  // to answer. This listener comes before the game's, on the same window.
  window.addEventListener('beforeunload',event=>event.stopImmediatePropagation())

  // The game goes on after a bad frame and reports the error as an object, which
  // says nothing outside the page. Write down the message and where it happened.
  const {error}=console
  const told=e=>e instanceof Error?e.message+' @ '+String(e.stack).split('\n').filter(l=>/:\d+:\d+/.test(l)).slice(0,4)
    .map(l=>l.trim().replace(/^at /,'').replace(/\(?(?:file|https?):.*?:(\d+:\d+)\)?/,' $1')).join(' < '):e
  console.error=(...list)=>error.apply(console,list.map(told))

  // The run on the screen. A discarded one has lost its physics.
  tour.run=()=>{
    for(let i=tour.runs.length-1;i>=0;i--){
      const run=tour.runs[i].deref()
      if(run?.live&&run.arena?.physics)return run
    }
    return null
  }

  // Who was the first to call the police, for a chapter in which nobody should.
  function overhear({response}){
    tour.alarm=null
    if(!response?.report)return
    const {report}=response
    // With the amount comes what happened. The next star names it.
    response.report=function(amount,...what){
      const quiet=!this.points
      report.call(this,amount,...what)
      if(!quiet||!this.points||tour.alarm)return
      const calls=Error().stack.split('\n').map(l=>l.trim().replace(/^at /,'').split(/[@ (]/)[0]).filter(n=>n&&n!=='Error')
      tour.alarm={t:this.arena.time,amount,from:calls.slice(1,10).join(' < ')}
    }
  }
  const heard=new WeakSet()
  let known=new WeakSet()
  function listen(run){
    const {arena}=run,{emit}=arena
    heard.add(arena)
    tour.events=[];tour.counts={};tour.firsts=[]
    known=new WeakSet()
    overhear(arena)
    arena.emit=(kind,p,size,dir,obj)=>{
      tour.counts[kind]=(tour.counts[kind]||0)+1
      if(tour.events.length>=remembered)tour.events.splice(0,remembered>>1)
      tour.events.push({kind,t:arena.time,p:p?[p.x,p.y,p.z]:null,size:Number(size)||0,of:obj?.kind??null,
        text:typeof obj?.text==='string'?obj.text:null,...(obj?.sub&&{sub:obj.sub})})
      return emit(kind,p,size,dir,obj)
    }
  }
  // Where a unit exists for the first time tells whether it drove in, came by
  // boat or appeared out of nowhere. One frame holds four steps at the most.
  function meet({arena}){
    for(const u of arena.response?.units??[]){
      if(known.has(u)||!u.p)continue
      known.add(u)
      tour.firsts.push({kind:u.kind,order:u.order,t:arena.time,p:[u.p.x,u.p.y,u.p.z],aboard:!!u.aboard,
        water:tour.overWater(u.p.x,u.p.z)})
    }
  }
  // A frame that took long, with the time of the city and what happened in it.
  const SLOW=250 // ms
  let shown=0,since=0
  tour.slow=[]
  function linger({arena,player},now){
    const ms=now-shown
    if(shown&&ms>SLOW&&tour.slow.length<400){
      const kinds={}
      for(let i=tour.events.length-1;i>=0&&tour.events[i].t>=since;i--)kinds[tour.events[i].kind]=(kinds[tour.events[i].kind]??0)+1
      tour.slow.push({from:shown,ms:Math.round(ms),t:Math.round(arena.time*10)/10,p:[player.eye.x,player.eye.y,player.eye.z].map(Math.round),kinds})
    }
    shown=now
    since=arena.time
  }
  // A measurement of frame times wants nothing that runs in every frame.
  const tick=()=>{
    tour.frames++
    const run=tour.run()
    if(run){
      if(!heard.has(run.arena))listen(run)
      meet(run)
      linger(run,performance.now())
    }else shown=0
    tour.raf(tick)
  }
  if(!window.__quiet)tour.raf(tick)

  // --- what the chapters ask -------------------------------------------------

  // The islands and dams of world.js, in the same numbers: left, right, top and
  // bottom. Bridges count as water.
  const lands=[[-236,236,-236,236],[-124,236,-740,-462],[-806,-462,-540,540],[462,806,-540,540],[-300,300,462,806],
    [-300,412,-1140,-852],[-1022,-300,540,806],[300,1022,540,806],[-1022,1022,806,1490],[932,1420,-300,300],
    [-1028,-708,-1196,-932],[-132,300,-1588,-1324],[596,972,-1196,-876],[708,1028,-1644,-1380],[45.5,66.5,-852,-740],
    [-462,-300,493.5,514.5],[300,462,493.5,514.5],[157.5,178.5,-1324,-1140],[-708,-300,-1018.5,-997.5],[412,596,-1018.5,-997.5],
    [-794.5,-773.5,-932,-540],[773.5,794.5,-876,-540],[829.5,850.5,-1380,-1196],[806,932,-178.5,-157.5],[806,932,157.5,178.5]]
  tour.overWater=(x,z)=>!lands.some(([a,b,c,d])=>x>=a&&x<=b&&z>=c&&z<=d)
  const at=p=>p?[p.x,p.y,p.z]:null
  // Where an object points on the map, as x and z. Vehicles drive towards their
  // own -Z, boats sail towards +X, see fleet-motion.js.
  tour.forward=({q,kind})=>{
    if(!q)return null
    const {x,y,z,w}=q
    const [u,v]=kind==='boat'||kind==='landing'?[1-2*(y*y+z*z),2*(x*z-w*y)]:[-2*(x*z+w*y),2*(x*x+y*y)-1]
    const length=Math.hypot(u,v)||1
    return [u/length,v/length]
  }
  // The word for a kind of boat. In an aircraft this holds the whole machine.
  const sort=o=>typeof o?.craft==='string'?o.craft:null
  tour.thing=o=>o&&{kind:o.kind,name:o.name??null,p:at(o.p),hp:o.hp??null,maxHp:o.maxHp??null,damage:o.damage??null,
    speed:typeof o.speed==='number'?o.speed:null,order:o.order??null,wrecked:!!o.wrecked,craft:sort(o),
    size:at(o.s),forward:tour.forward(o)}
  const craftOf=c=>c&&{name:c.name,kind:c.obj?.kind,craft:sort(c.obj),throttle:c.throttle,speed:c.speed,hp:c.hp,maxHp:c.maxHp,
    p:at(c.obj?.p),forward:c.obj&&tour.forward(c.obj),size:at(c.obj?.s)}
  tour.state=()=>{
    const run=tour.run()
    if(!run)return null
    const {arena,player}=run,{response:r,score}=arena,{inside}=arena
    return {time:arena.time,frames:tour.frames,eye:at(player.eye),yaw:player.yaw,pitch:player.pitch,weapon:player.weapon,
      flying:player.flying,grounded:player.grounded,arrival:player.arrival,vanished:player.vanished,slow:player.slow,
      velocity:at(player.velocity),mask:player.mask??null,visor:player.visor??null,craft:craftOf(player.craft)??null,
      inside:inside?{floor:inside.floor,x:inside.tower?.x,z:inside.tower?.z}:null,
      cooldown:arena.cooldowns[player.weapon],level:r.level,points:r.points,alarm:tour.alarm,armor:r.hp,searching:r.searching,hidden:r.hidden,
      score:score.total,counts:{...score.counts},dead:{...score.fatalities},injured:score.injured,
      people:arena.crowd.people.length,units:r.units.length,load:arena.active.size}
  }
  tour.eye=(x,y,z)=>tour.run().player.eye.clone().set(x,y,z)
  // The first solid thing between two points, or null for a free line.
  tour.look=(from,to,debris=true)=>{
    const start=tour.eye(...from),dir=tour.eye(...to).sub(start),reach=dir.length()
    const hit=tour.run().arena.physics.ray(start,dir.multiplyScalar(1/reach),reach,null,debris)
    return hit&&{dist:hit.dist,left:reach-hit.dist,kind:hit.obj?.kind??null,p:at(hit.p)}
  }
  tour.clear=(from,to,slack=.6)=>{
    const hit=tour.look(from,to)
    return !hit||hit.left<slack
  }
  // How thick the dust of a collapse is at the eye, from 0 to 1, by the same rule
  // as the hint on the display, see src/guide.js.
  tour.dust=()=>{
    const {arena,player:{eye}}=tour.run()
    let most=0
    for(const p of arena.crowd.smoke?.plumes??[]){
      if(p.kind!=='dust'||eye.y>p.top||!(p.r>0))continue
      most=Math.max(most,Math.max(0,Math.min(1,(1-Math.hypot(p.x-eye.x,p.z-eye.z)/p.r)*4))*p.reach/p.far)
    }
    return most
  }
  tour.person=a=>({id:a.id,p:at(a.p),role:a.role,occupation:a.occupation,dead:a.dead,settled:a.settled,airborne:a.airborne,
    injury:!!a.injury,indoor:!!a.indoor,speed:a.speed,unit:a.unit?.kind??null,size:a.style?.size??1})
  tour.unit=u=>({...tour.thing(u),aboard:!!u.aboard,stopped:!!u.stopped,dislodged:!!u.dislodged,leaving:!!u.leaving,age:u.age,
    water:tour.overWater(u.p.x,u.p.z),crew:u.crew?.filter(a=>!a.dead).length??null})
  // Sets the wanted level as if the city had been damaged that much, and keeps
  // it. Waiting for real stars would take longer than the whole chapter.
  const ratings=[0,1,205,430,745,1130,1650,2600]
  tour.stars=n=>{
    const {response:r,time}=tour.run().arena
    // As when a hunt ends by itself: in the next one nobody has found the player yet, so
    // nobody can lose him either.
    if(!n||!r.level)r.hadObservers=false
    r.points=ratings[n]
    r.level=n
    r.since=r.starAt=r.lastAct=time
    r.searching=false
    r.lostAt=undefined
    r.remember()
    r.schedule()
    r.coolAt=time+900
    r.dispatch=0
  }
  tour.since=(t,...kinds)=>tour.events.filter(e=>e.t>=t&&(!kinds.length||kinds.includes(e.kind)))
})()
