// Layered procedural recordings, impacts and fast pressure transients.
// No network or audio work is needed until a user gesture unlocks the context.
const limit = (x,lo,hi) => Math.min(hi,Math.max(lo,x))
const finite = (n,fallback=0) => Number.isFinite(n)?n:fallback
const random = (lo,hi) => lo+(hi-lo)*Math.random()
const gates = {
  hover:.065, click:.038, equip:.055, shoot:.09, spark:.085, hit:.15, blast:.062,
  shatter:.14, impact:.12, collapse:.35, dust:.31, fire:.28, grapple:.145,
  enemyShot:.078, cannon:.23, armor:.125, auto:.081, pierce:.081, crumple:.142,
  alert:.32, creak:.23, horn:.46, tinkle:.17, clack:.18, panic:1.55,
  dispatchWarning:.45,reacquire:.35,turretSettle:.12,wellPulse:.13,slabLand:.114,
  splash:.13,snap:.085,slash:.18,axeSwing:.3,sawStart:.24,
  woodCut:.09,metalCut:.09,glassCut:.09,personCut:.09,concreteCut:.09
}
const TAU=Math.PI*2

function textures(ctx){
  const sr=ctx.sampleRate
  function buffer(seconds){return ctx.createBuffer(1,Math.floor(sr*seconds),sr)}
  const air=buffer(4), bass=buffer(4), shards=buffer(1.05)
  const white=air.getChannelData(0), low=bass.getChannelData(0)
  let a=0,b=0
  const fast=1-Math.exp(-2*Math.PI*180/sr), slow=1-Math.exp(-2*Math.PI*34/sr)
  for(let i=0;i<white.length;i++){
    white[i]=random(-1,1)
    a+=(white[i]-a)*fast
    b+=(white[i]-b)*slow
    low[i]=limit((a-b)*4.3,-1,1)
  }

  // A cascade of inharmonic glass fragments. Smaller pieces ring higher
  // and die out faster. Slight changes in playback speed vary each break.
  const glass=shards.getChannelData(0)
  for(let i=0;i<132;i++){
    const start=Math.floor(sr*.92*Math.random()**1.65)
    const hz=random(1180,6200)
    const fall=Math.exp(-1/(sr*random(.01,.033)))
    let amp=random(.08,.26)
    const f=2*Math.PI*hz/sr
    for(let j=0;j<sr*.095;j++){
      glass[start+j]+=amp*(Math.sin(f*j)+.42*Math.sin(f*1.396*j))
      amp*=fall
    }
  }
  // Dense low-frequency fractures and small sharp resin pops share an
  // excitation model. Their onset distributions and resonances differ.
  const rock=buffer(1.72), crackle=buffer(4)
  function granular(sound,count,base,range,decay){
    const data=sound.getChannelData(0)
    for(let i=0;i<count;i++){
      const start=Math.floor(Math.random()*(data.length-sr*.11))
      const freq=base+Math.random()*range
      const pole=Math.exp(-1/(random(.43,1.51)*decay*sr))
      let amp=random(.06,.47), a=0
      for(let j=0;j<sr*decay*4;j++){
        a+=(white[start+j]-a)*.68
        data[start+j]+=amp*(.74*a+.64*Math.sin(freq*TAU*j/sr))
        amp*=pole
      }
    }
  }
  granular(rock,148,91,648,.019)
  granular(crackle,284,570,2440,.0036)
  const rotor=buffer(2), motor=buffer(2), siren=buffer(3.2)
  const blades=rotor.getChannelData(0), rpm=motor.getChannelData(0), alert=siren.getChannelData(0)
  for(let i=0;i<blades.length;i++){
    const t=i/sr, phase=t*TAU, impulse=(t*18)%1
    // Alternating pressure pulses from the rotor and the two exhaust banks.
    const slap=Math.exp(-impulse*5.7)*(.86+.14*Math.sin(phase*4.5))
    blades[i]=slap*(.67*Math.sin(phase*90)+.31*Math.sin(phase*199)+low[i]*.95)+.094*white[i]
    rpm[i]=.32*Math.sin(phase*57)+.25*Math.sin(phase*114+.28)+.15*Math.sin(phase*171+.54)
      +.22*low[i]+.13*white[i]*Math.sin(phase*28.5)
  }
  let phase=0
  for(let i=0;i<alert.length;i++){
    const t=i/alert.length
    const curve=t<.44?t/.44:(1-t)/.56
    phase+=TAU*(572+699*curve*curve*(3-2*curve))/sr
    const gate=Math.min(1,t*280,(1-t)*280)
    alert[i]=gate*(.56*Math.sin(phase)+.17*Math.sin(2*phase)+.086*Math.sin(phase*3))
  }
  // Short, distant shouts. A pulse source excites broad vocal resonances.
  const cries=buffer(1.84), group=cries.getChannelData(0)
  for(let n=0;n<6;n++){
    const duration=random(.54,.91), delay=Math.floor(random(.01,.84)*sr)
    const pitch=random(246,496), mod=random(0,TAU)
    let cycle=0
    for(let i=0;i<duration*sr;i++){
      const age=i/(duration*sr)
      const freq=pitch*(.84+.27*Math.sin(age*Math.PI)+.035*Math.sin(age*37+mod))
      cycle+=TAU*freq/sr
      const strength=Math.min(age*12,1,(1-age)*3.1)
      group[delay+i]+=strength*(.12*Math.sin(cycle)+.084*Math.sin(2*cycle)+.075*Math.sin(3*cycle)+.027*white[i])
    }
  }
  return {air,bass,shards,rock,crackle,rotor,motor,siren,cries}
}

function filter(ctx,source,type,hz,q=.65){
  const node=ctx.createBiquadFilter()
  node.type=type
  node.frequency.value=hz
  node.Q.value=q
  source.connect(node)
  return node
}

export class AudioFX {
  constructor(){
    this.volume=.6
    this.muted=false
    this.slow=false
    this.voices=new Set()
    this.last={}
    this.loops=[]
    this.nextUpdate=0
    this.obstacles=new WeakMap()
    this.queries=0
  }
  configure({volume=.6,muted=false}){
    this.volume=limit(finite(volume,.6),0,1)
    this.muted=muted
    if(this.master)this.master.gain.setTargetAtTime(muted?0:this.volume*.85,this.ctx.currentTime,.015)
    if((muted||!this.volume)&&(this.loops.length||this.voices.size))this.pause()
  }
  unlock(){
    const Context=globalThis.AudioContext||globalThis.webkitAudioContext
    if(!Context||this.disabled||this.muted||!this.volume)return
    try{
      if(!this.ctx){
        const ctx=this.ctx=new Context()
        this.master=ctx.createGain()
        this.master.gain.value=this.muted?0:this.volume*.85
        this.bus=ctx.createDynamicsCompressor()
        this.bus.threshold.value=-14
        this.bus.knee.value=9
        this.bus.ratio.value=5
        this.bus.attack.value=.003
        this.bus.release.value=.18
        this.bus.connect(this.master)
        this.master.connect(ctx.destination)
        // A short, damped return from the opposite side of the street.
        this.echo=ctx.createDelay(.3)
        this.echo.delayTime.value=.19
        const send=this.reflection=ctx.createGain()
        send.gain.value=.024
        filter(ctx,this.echo,'lowpass',1250).connect(send)
        send.connect(this.bus)
        this.buffers=textures(ctx)
      }
      if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
    }catch{
      // An unavailable or restricted audio device must not interrupt play.
      this.disabled=true
    }
  }
  // Several slabs can hit the same roof in one physics step. Keep the
  // strongest audible contact until the next mix, independent of body order.
  landing(position,energy,eye){
    if(!this.ctx||this.disabled||this.muted||!this.volume||energy<14)return
    const d2=position.distanceToSquared(eye)
    if(d2>155**2)return
    const weight=Math.cbrt(Math.min(energy,5200))/(1+d2/38**2)
    if(weight>(this.contact?.weight??0))this.contact={p:position,energy,weight}
  }
  play(kind,position=null,size=1){
    size=finite(size,1)
    if(!this.ctx&&['click','start'].includes(kind))this.unlock()
    if(!this.ctx||this.disabled||this.muted||!this.volume)return
    const ctx=this.ctx, now=ctx.currentTime
    let distance=0,pan=0
    const spatial=position && this.eye && !['shoot','auto','grab','throw','grapple','hit','armor','alert','disabled','vanish','arrival','dispatchWarning','reacquire'].includes(kind)
    if(spatial){
      const x=position.x-this.eye.x, y=position.y-this.eye.y, z=position.z-this.eye.z
      distance=finite(Math.hypot(x,y,z))
      pan=finite(limit((z*this.dir.x-x*this.dir.z)/Math.max(3,Math.hypot(x,z)),-.8,.8))
    }
    const local=distance<74&&['slabLand','impact','collapse','splash','snap','slash','axeSwing','sawStart',
      'woodCut','metalCut','glassCut','personCut','concreteCut'].includes(kind)
    const group=local?kind+'Near':kind
    if(now-(this.last[group]??-10)<(gates[kind]??.09))return
    const priority=['blast','collapse','impact','slabLand','shoot','auto','cannon','disabled','alert','turretSettle','reacquire','dispatchWarning'].includes(kind)
    const lean=this.detail===0
    const dispatch=['turretSettle','alert','reacquire','dispatchWarning'].includes(kind)
    const maxVoices=dispatch?(lean?57:96):local?(lean?54:92):priority?(lean?50:88):(lean?39:68)
    if(this.voices.size>=maxVoices)return
    this.last[group]=now
    const start=now+.003+Math.min(.33,distance/343)
    const range=priority?72:52
    const covered=spatial&&priority&&this.occluded(position,null,now)
    const scale=spatial?(covered?.61:1)/Math.sqrt(1+(distance/range)**2):1
    const rate=(spatial||kind==='shoot'||kind==='auto')&&this.slow ? .65 : 1
    let dest=this.bus,live=0
    const shared=[]
    if(spatial && ctx.createStereoPanner){
      dest=ctx.createStereoPanner()
      dest.pan.value=pan
      dest.connect(this.bus)
      shared.push(dest)
    }
    if(distance>24||covered){
      const damp=ctx.createBiquadFilter()
      damp.type='lowpass'
      damp.frequency.value=covered?850:Math.max(1380,16900/(1+(distance/67)**1.56))
      damp.connect(dest)
      dest=damp
      shared.push(damp)
    }
    // A layer is a noise band or a pitch sweep. Exponential tails keep the
    // initial impact short even when the reverberation lasts several seconds.
    const layer=(source,from,to,peak,length,delay=0,attack=.003,q=.68)=>{
      if(this.voices.size>=maxVoices)return
      const t=start+delay/rate, duration=length/rate
      const end=t+duration
      const node=this.buffers[source]?ctx.createBufferSource():ctx.createOscillator()
      let output=node,frequency
      if(this.buffers[source]){
        node.buffer=this.buffers[source]
        node.playbackRate.value=rate*random(.91,1.08)
        if(from){
          output=filter(ctx,node,'bandpass',from,q)
          frequency=output.frequency
        }
      }else{
        node.type=source
        frequency=node.frequency
      }
      if(frequency){
        frequency.setValueAtTime(from*rate,t)
        frequency.exponentialRampToValueAtTime(to*rate,t+duration*.72)
      }
      const envelope=ctx.createGain()
      envelope.gain.value=0
      envelope.gain.setValueAtTime(0,t)
      envelope.gain.linearRampToValueAtTime(peak*scale,t+attack/rate)
      envelope.gain.exponentialRampToValueAtTime(.0001,end)
      output.connect(envelope)
      envelope.connect(dest)
      if(priority&&(!dispatch||kind==='turretSettle'))envelope.connect(this.echo)
      const voice={node,envelope}
      this.voices.add(voice)
      live++
      node.onended=()=>{
        this.voices.delete(voice)
        node.disconnect()
        if(output!==node)output.disconnect()
        envelope.disconnect()
        if(--live===0)for(const effect of shared)effect.disconnect()
      }
      if(node.buffer)node.start(t,source==='shards'||source==='cries'?0:random(0,Math.max(0,node.buffer.duration-.018-length*1.08)))
      else node.start(t)
      node.stop(end+.012)
    }
    const power=limit(size/10,.4,1.55)
    switch(kind){
      case 'slash':
        layer('air',760,4920,.275,.109,0,.032)
        layer('air',3190,605,.19,.15,.042,.019)
        layer('triangle',1100,563,.027,.146,.039,.014)
        break
      case 'axeSwing':
        layer('air',193,1540,.44,.185,0,.058)
        layer('air',2090,207,.31,.22,.076,.044)
        layer('sine',96,45,.095,.154,.118,.024)
        break
      case 'sawStart':
        layer('motor',130,750,.23,.29,0,.046)
        layer('air',1680,4400,.145,.27,0,.048)
        break
      case 'personCut':
        layer('sine',119,48,.335,.125)
        layer('air',610,142,.455,.154)
        layer('air',3180,510,.125,.11,.015)
        break
      case 'metalCut':
        layer('air',5100,880,.33,.14)
        layer('sine',2384,2016,.081,.204)
        layer('triangle',767,589,.093,.166,.003)
        break
      case 'woodCut':
        layer('air',1560,395,.38,.134)
        layer('triangle',223,66,.21,.091)
        layer('crackle',4430,1290,.20,.144)
        break
      case 'glassCut':
        layer('shards',3900,1870,.27,.374)
        layer('air',4110,434,.21,.11)
        break
      case 'concreteCut':
        layer('air',2360,270,.31,.126)
        layer('rock',971,262,.22,.191)
        break
      case 'hover':
        layer('air',4100,1350,.12,.044)
        break
      case 'click':
      case 'equip':
        layer('air',3400,970,.19,.075)
        layer('triangle',420,105,.085,.106,.007)
        if(kind==='equip')layer('air',900,2440,.18,.12,.052)
        break
      case 'start':
      case 'end':
        layer('air',120,1450,.32,.56,0,.135)
        layer('sine',126,37,.32,.89,.124)
        layer('bass',0,0,.31,1.3,.142)
        break
      case 'grapple':
      case 'throw':
        layer('air',620,4700,.34,.29,0,.055)
        layer('triangle',kind==='throw'?240:810,49,.14,.29,.033)
        layer('air',1780,120,.5,.5,.051)
        break
      case 'slow':
        layer('air',4800,160,.28,.59,0,.025)
        layer('sine',179,41,.093,.48)
        break
      case 'grab':
        layer('sine',58,344,.12,.28)
        layer('air',270,2340,.29,.31,0,.05)
        break
      case 'shoot':
        layer('air',6100,380,.39,.167)
        layer('triangle',710,68,.22,.186)
        layer('sine',142,44,.48,.43)
        layer('bass',0,0,.39,.49,.032)
        layer('air',1790,185,.32,.48,.018)
        break
      case 'auto':
        layer('air',random(4600,7300),460,.59,.109)
        layer('sine',random(153,177),58,.47,.228)
        layer('bass',0,0,.49,.356,.008)
        layer('air',1190,435,.45,.258,.019)
        layer('rock',3800,760,.24,.155,.05)
        break
      case 'pierce':
        layer('air',4500,650,.35,.195)
        layer('rock',0,0,.51,.51,.016)
        layer('triangle',random(1600,2300),210,.044,.226,.016)
        break
      case 'enemyShot':
        layer('air',random(2670,4880),620,.45,.205)
        layer('triangle',random(272,368),65,.18,.174)
        layer('bass',0,0,.36,.48,.018)
        break
      case 'cannon':
        layer('air',3370,128,.66,.42)
        layer('sine',133,39,.63,.63)
        layer('bass',0,0,.79,1.26,.012)
        layer('rock',0,0,.32,.87,.084,.013)
        break
      case 'armor':
        layer('air',3780,820,.35,.138)
        layer('sine',177,42,.35,.317)
        layer('triangle',1230,813,.075,.172)
        break
      case 'alert':
        layer('air',2600,1240,.19,.316,.012,.07)
        layer('triangle',577,1370,.084,.338,.064,.06)
        layer('air',4700,1470,.117,.127,.234)
        break
      case 'dispatchWarning':
        // A quiet radio squelch. Each tick is scheduled by the simulation
        // independently, so it leaves no countdown running during a search.
        layer('air',1750,790,.087,.094)
        layer('sine',710+size*52,539,.048,.088,.011)
        break
      case 'reacquire':
        layer('air',3450,1120,.156,.141)
        layer('triangle',1230,525,.068,.168,.034)
        break
      case 'turretSettle':
        layer('motor',680,150,.36,.25,0,.026)
        layer('rock',3020,890,.45,.159,.055)
        layer('triangle',308,119,.165,.154,.082)
        break
      case 'wellPulse':
        layer('air',650,141,.22,.21)
        layer('sine',size===2?350:141,50,size===2?.35:.18,.14)
        if(size===2)layer('air',420,3650,.29,.135,.012)
        break
      case 'disabled':
        layer('rock',0,0,.52,1.1)
        layer('air',2930,150,.52,1.51,.01,.038)
        layer('sine',118,28,.41,1.67)
        layer('bass',0,0,.59,2.1,.01,.2)
        break
      case 'vanish':
        layer('air',135,7100,.46,.39,0,.24)
        layer('sine',55,320,.192,.33,.06,.18)
        break
      case 'arrival':
        layer('air',5200,184,.524,.43)
        layer('sine',222,46,.37,.57)
        layer('bass',0,0,.51,.46,.04)
        break
      case 'horn':{
        const f=random(359,414), length=random(.59,1.29)
        layer('sawtooth',f,f*.982,.061,length,0,.049)
        layer('triangle',f*1.193,f*1.182,.096,length,.014,.044)
        break
      }
      case 'panic':
        layer('cries',0,0,.153,1.85,0,.59)
        layer('air',1650,824,.132,1.8,.035,.447)
        break
      case 'well':
        layer('sine',326,38,.22,.72)
        layer('bass',0,0,.61,3.25,.04,1.87)
        layer('air',215,1980,.52,3.16,0,2.52,1.6)
        break
      case 'meteor':
        layer('air',227,1390,.63,1.48,0,.89)
        layer('air',1420,316,.42,1.75,.39,.63,4)
        layer('bass',0,0,.38,1.98,.15,.83)
        break
      case 'spark':
        layer('air',random(4400,8200),1450,.13,.102)
        break
      case 'hit':
        layer('air',2800,780,.112,.057)
        break
      case 'shatter':
        layer('air',4110,920,.16*power,.35)
        layer('shards',0,0,.25*power,1.11,.02,.082)
        break
      case 'tinkle':
        layer('shards',0,0,.095*power,.356,0,.017)
        break
      case 'clack':
        layer('rock',0,0,.23*power,.321,0,.018)
        layer('triangle',198,96,.076*power,.133)
        break
      case 'creak':
        layer('rock',0,0,.46,.93,.01,.095)
        layer('sawtooth',random(116,155),66,.044,.97,.016,.28)
        layer('air',337,97,.37,1.33,.012,.24,7)
        break
      case 'crumple':
        layer('air',2550,440,.47*power,.47)
        layer('rock',0,0,.64*power,.794,0,.03)
        layer('bass',0,0,.43*power,.73,.02)
        if(size>1.5)layer('shards',0,0,.108*power,.56,.052,.11)
        break
      case 'blast':
        layer('air',4200,194,.57*power,.51)
        layer('sine',random(104,136),32,.52*power,.64)
        layer('bass',0,0,.82*power,1.32,.012)
        layer('air',663,125,.53*power,1.59,.07,.07)
        layer('bass',0,0,.38*power,1.8,.124,.12)
        break
      case 'slabLand':{
        const weight=limit(Math.cbrt(size/1750),.17,1.14)
        layer('triangle',147-weight*41,38,.22*weight,.27)
        layer('rock',0,0,.39*weight,.52,.008,.009)
        layer('bass',0,0,.38*weight,.58,.017,.041)
        break
      }
      case 'snap':{
        const bend=random(.85,1.12)
        layer('air',5200,990,.26,.115)
        layer('triangle',643*bend,98*bend,.143,.33)
        layer('sine',282*bend,133*bend,.09,.7,.014,.006)
        break
      }
      case 'splash':{
        const weight=limit(Math.sqrt(size/9),.17,1.3)
        layer('air',1630,310,.44*weight,.3+.44*weight,0,.011)
        layer('air',4670,797,.38*weight,.54+weight*.97,.047,.124)
        if(size>2.2){
          layer('bass',0,0,.51*weight,.85,.009,.038)
          layer('air',681,2380,.27*weight,.9,.42,.18)
        }
        break
      }
      case 'impact':
        layer('triangle',98,27,.29*power,.56)
        layer('bass',0,0,.74*power,1.46)
        layer('air',1250,238,.53*power,.73)
        layer('rock',0,0,.42*power,1.46,.075,.089)
        break
      case 'collapse':
        layer('bass',0,0,.8,3.3,0,.24)
        layer('air',740,152,.68,2.9,.05,.38)
        layer('air',1200,83,.51,1.8,.012,.06,3.2)
        layer('rock',0,0,.45,1.53,.48,.36)
        for(let i=0;i<4;i++){
          layer('air',random(800,2480),125,.46,.85,i*.21+random(0,.15))
        }
        break
      case 'dust':
        layer('air',450,185,.24*power,1.1,0,.098)
        break
      case 'fire':
        layer('air',920,244,.28,2.24,0,.08)
        layer('bass',0,0,.158,2.05,.11,.08)
        break
    }
  }

  // Select the nearest source for each continuous sound. Pitch follows
  // relative radial velocity, so an object passing across the view only
  // shifts down as it recedes. Fixed loop slots bound the number of nodes.
  nearby(list,match,range){
    let best=null, nearest=range*range*9
    const eye=this.eye, dir=this.dir
    for(const obj of list||[]){
      if(!obj?.p||!match(obj))continue
      const {x,y,z}=obj.p
      const d=(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2
      if(d<nearest){nearest=d;best=obj}
    }
    if(!best)return {level:0,pan:0,rate:1}
    const x=best.p.x-eye.x,y=best.p.y-eye.y,z=best.p.z-eye.z
    const drive=finite(best.velocity)*finite(best.sign,1)
    const vx=finite(best.v?.x,finite(best.velocity?.x,best.axis?drive:0))
    const vy=finite(best.v?.y,finite(best.velocity?.y))
    const vz=finite(best.v?.z,finite(best.velocity?.z,best.axis?0:drive))
    const relative=finite((x*(vx-finite(this.dx))+y*(vy-finite(this.dy))+z*(vz-finite(this.dz)))/Math.max(1,Math.sqrt(nearest)))
    const rate=limit(343/(343+limit(relative,-149,225)),.66,1.58)
    const pan=limit((z*dir.x-x*dir.z)/Math.max(3,Math.hypot(x,z)),-.92,.92)
    return {level:finite(Math.max(0,1.1/(1+nearest/(range*range))-.11)),pan:finite(pan),rate:finite(rate,1),best}
  }
  // Four directions and their diagonals estimate the first reflected
  // arrival. Open water, parks and a flight over roofs have little return.
  surroundings(towers){
    const eye=this.eye
    let power=0,dist=0
    for(let i=0;i<8;i++){
      const vx=Math.cos(i*TAU/8),vz=Math.sin(i*TAU/8)
      let near=74
      for(const b of towers||[]){
        if(b.rows?.length===0||!(b.top>eye.y-.5)||Math.abs(b.x-eye.x)>98||Math.abs(b.z-eye.z)>98)continue
        const dx=b.x-eye.x,dz=b.z-eye.z
        const x=dx*Math.sign(vx)-b.w*.5,z=dz*Math.sign(vz)-b.d*.5
        const a=Math.max(1e-6,Math.abs(vx)),c=Math.max(1e-6,Math.abs(vz))
        const start=Math.max(x/a,z/c)
        const end=Math.min((x+b.w)/a,(z+b.d)/c)
        if(start>=0&&start<=end&&start<near)near=start
      }
      if(near>=74)continue
      const strength=1/(1+(near/32)**2)
      dist+=near*strength
      power+=strength
    }
    return {gain:.021+.235*power/8,delay:power?limit(dist/power*2/343+.012,.038,.259):.226}
  }
  siren(units,t){
    const eligible=o=>(o.kind==='patrol'||o.kind==='engine')&&o.hp>0
    const previous=this.alarm
    let alarm=this.nearby(units,eligible,63)
    if(previous?.best&&alarm.best!==previous.best&&units?.includes(previous.best)&&eligible(previous.best)){
      const kept=this.nearby([previous.best],eligible,63)
      if(kept.best&&alarm.level<(kept.level*1.14+.024))alarm=kept
    }
    alarm.rate*=alarm.best?.kind==='engine'?.83:1
    if(alarm.best?.stopped)alarm.level*=.45
    if(!alarm.best){this.alarm=null;return alarm}
    if(previous&&t>=previous.time&&t-previous.time<.5){
      const k=1-Math.exp(-(t-previous.time)*11)
      for(const key of ['rate','pan','level'])alarm[key]=previous[key]+(alarm[key]-previous[key])*k
    }
    // Keep an unoccluded copy. Filtering modifies the per-frame mix.
    this.alarm={...alarm,time:t}
    return alarm
  }
  scrape(fx,glass){
    let best,amplitude=0,weight=0
    for(const a of fx?.chips||[]){
      if(!a.slide||a.sleeping||!!a.glass!==glass)continue
      const d=(a.p.x-this.eye.x)**2+(a.p.y-this.eye.y)**2+(a.p.z-this.eye.z)**2
      if(d>45*45)continue
      const loud=limit(a.slide.speed/7,0,1)*limit(a.s.x/.38,.21,1)
      const gain=loud/(1+d/324)
      if(gain>weight){weight=gain;amplitude=loud;best=a}
    }
    const sound=this.nearby(best?[best]:[],()=>true,18)
    sound.level*=amplitude
    sound.rate*=.68+amplitude*.54
    return sound
  }
  // Use one existing loop for the loudest moving span or its fragments.
  // An arrested section is quiet even if it is closest to the listener.
  rumble(arena){
    let best,amplitude=0,score=0
    for(const group of [arena?.falling,arena?.rubble]){
      for(const o of group||[]){
        if(group===arena.rubble&&o.kind!=='section'||!o.p)continue
        const d2=(o.p.x-this.eye.x)**2+(o.p.y-this.eye.y)**2+(o.p.z-this.eye.z)**2
        if(d2>198*198)continue
        const v=o.velocity??o.v??o.body?.linvel?.()
        const spin=finite(o.spin)*finite(o.s?.y)*.38
        const speed=Math.hypot(finite(v?.x),finite(v?.y),finite(v?.z),spin)
        const gain=limit((speed-.25)/12,0,1)*(o.kind==='section'?.58+.26*limit(finite(o.mass,4)/12,0,1):1)
        const weight=gain/(1+d2/(66*66))
        if(weight>score){best=o;score=weight;amplitude=gain}
      }
    }
    const sound=this.nearby(best?[best]:[],()=>true,66)
    sound.level*=amplitude
    return sound
  }
  occluded(p,source,time){
    if(!this.physics?.ray||!this.eye?.clone)return false
    const previous=source&&this.obstacles.get(source)
    if(previous&&time<previous.until)return previous.covered
    if(this.queries<=0)return previous?.covered??false
    const d=this.eye.clone().subVectors(p,this.eye)
    const length=d.length()
    if(length<2.1)return false
    this.queries--
    const hit=this.physics.ray(this.eye,d.multiplyScalar(1/length),length-.32,source?.obj||source)
    const covered=!!hit&&hit.obj!==source&&hit.obj!==source?.obj&&
      ['tower','falling','ruin','section','ground'].includes(hit.obj?.kind)
    if(source)this.obstacles.set(source,{until:time+.126,covered})
    return covered
  }
  screenSounds(t,sources){
    // At most a few rays per mixer tick, shared across every layer of one
    // source. Prioritize audible signals when several start together.
    sources.sort((a,b)=>b.level-a.level)
    for(const s of sources){
      if(!s.best||s.level<.023)continue
      if(this.occluded(s.best.p,s.best,t)){
        s.level*=.56
        s.covered=true
      }
    }
  }
  update(eye,dir,speed,slow,beam,held,arena=null,fx=null){
    this.eye=eye
    this.dir=dir
    this.slow=slow
    const ctx=this.ctx
    if(!ctx||this.disabled||this.muted||!this.volume||ctx.currentTime<this.nextUpdate)return
    const t=ctx.currentTime
    this.detail=arena?.detail??2
    this.physics=arena?.physics
    this.queries=this.detail===0?2:4
    this.nextUpdate=t+(this.detail===0?.054:.031)
    if(this.reflection&&t>=(this.nextReflection||0)){
      this.nextReflection=t+.26
      const room=this.surroundings(arena?.city?.towers)
      this.echo.delayTime.setTargetAtTime(room.delay,t,.145)
      this.reflection.gain.setTargetAtTime(room.gain,t,.098)
    }
    const elapsed=t-(this.prev?.time??t)
    const delta=elapsed>.001&&elapsed<.3?1/elapsed:0
    this.dx=limit((eye.x-(this.prev?.x??eye.x))*delta,-65,65)
    this.dy=limit((eye.y-(this.prev?.y??eye.y))*delta,-65,65)
    this.dz=limit((eye.z-(this.prev?.z??eye.z))*delta,-65,65)
    this.prev={x:eye.x,y:eye.y,z:eye.z,time:t}
    if(this.contact){
      this.play('slabLand',this.contact.p,this.contact.energy)
      this.contact=null
    }
    if(fx?.contacts?.length){
      for(const impact of fx.contacts)this.play(impact.kind,impact.p,impact.power)
      fx.contacts.length=0
    }
    const drive=limit(speed/55,0,1)
    let i=0
    const loop=(texture,frequency,level,smoothing,q=.68,spatial=null,pitch=1)=>{
      const slot=i++
      const target=finite(level*(spatial?.level??1))
      const playback=finite(pitch*(spatial?.rate??1)*(slow?.64:1),1)
      const balance=finite(spatial?.pan)
      const cutoff=spatial?.covered?735:16800
      frequency=finite(frequency,440)
      if(!this.loops[slot]){
        if(target<.0001)return
        const node=ctx.createBufferSource()
        node.buffer=this.buffers[texture]
        node.loop=true
        node.playbackRate.value=playback
        const band=filter(ctx,node,'bandpass',frequency,q)
        const gain=ctx.createGain()
        gain.gain.value=0
        const screen=spatial?filter(ctx,band,'lowpass',cutoff):null
        ;(screen??band).connect(gain)
        const pan=spatial&&ctx.createStereoPanner?ctx.createStereoPanner():null
        if(pan){
          pan.pan.value=balance
          gain.connect(pan)
          pan.connect(this.bus)
        }else gain.connect(this.bus)
        node.onended=()=>{
          node.disconnect()
          band.disconnect()
          screen?.disconnect()
          gain.disconnect()
          pan?.disconnect()
        }
        node.start(t,random(0,node.buffer.duration*.97))
        this.loops[slot]={node,band,screen,cutoff,gain,pan,silent:null,lastLevel:0,lastPitch:playback,lastHz:frequency,lastPan:balance}
      }
      const sound=this.loops[slot]
      const {node,band,gain,pan}=sound
      // Retire inaudible loops and avoid scheduling redundant automation
      // events on every frame of a long session.
      if(target<.0001){
        if(sound.silent===null){
          sound.silent=t
          sound.lastLevel=0
          gain.gain.setTargetAtTime(0,t,smoothing)
        }else if(t-sound.silent>Math.max(.71,smoothing*7)){
          node.stop(t+.01)
          this.loops[slot]=null
        }
        return
      }
      sound.silent=null
      if(sound.screen&&sound.cutoff!==cutoff){
        sound.cutoff=cutoff
        sound.screen.frequency.setTargetAtTime(cutoff,t,.061)
      }
      if(pan&&Math.abs(sound.lastPan-balance)>.009){
        sound.lastPan=balance
        pan.pan.setTargetAtTime(balance,t,.044)
      }
      if(Math.abs(sound.lastPitch-playback)>.003){
        sound.lastPitch=playback
        node.playbackRate.setTargetAtTime(playback,t,.052)
      }
      const hz=frequency*(slow?.57:1)
      if(Math.abs(hz-sound.lastHz)>1){
        sound.lastHz=hz
        band.frequency.setTargetAtTime(hz,t,.08)
      }
      if(Math.abs(target-sound.lastLevel)>.00022){
        sound.lastLevel=target
        gain.gain.setTargetAtTime(target,t,smoothing)
      }
    }
    loop('bass',96,.042+drive*.062,.22)
    loop('air',324+drive*810,.041+drive*drive*.16,.13)
    loop('air',2300+Math.sin(79*t)*430,beam ? .23 : 0,.018,1.8)
    loop('air',476,beam ? .21 : 0,.029)
    loop('bass',136+Math.sin(11*t)*18,held ? .19 : 0,.055)
    const units=arena?.response?.units
    const rotor=this.nearby(units,o=>o.kind==='helicopter'&&o.hp>0,86)
    const alarm=this.siren(units,t)
    const automobile=this.nearby(arena?.cars,o=>!o.wrecked&&Math.abs(o.velocity)>2,24)
    const projectile=this.nearby(arena?.projectiles,o=>o.kind==='meteor',77)
    const incoming=this.nearby(arena?.response?.shots,()=>true,19)
    const blaze=this.nearby(fx?.fires,()=>true,26)
    const water=this.nearby(arena?.crowd?.people,o=>o.jet,23)
    const falling=this.rumble(arena)
    const stone=this.scrape(fx,false),glass=this.scrape(fx,true)
    this.screenSounds(t,[alarm,rotor,falling,blaze,automobile,water,projectile,incoming,stone,glass])
    const throttle=limit(Math.abs(finite(automobile.best?.velocity))/19,.13,1)
    const shaft=rotor.best?.rotorPower??1
    loop('rotor',157,.52*shaft,.153,.42,rotor,.42+.58*shaft)
    loop('air',787,.105*shaft,.15,.41,rotor)
    loop('siren',943,.146,.168,.52,alarm)
    loop('motor',145,.16,.118,.41,automobile,.61+.83*throttle)
    loop('air',678,.083,.113,.56,automobile)
    loop('air',946,.315,.06,.36,projectile)
    loop('bass',165,.296,.055,.59,projectile)
    loop('air',2200,.31,.024,3.8,incoming)
    loop('crackle',1930,.43,.117,.37,blaze)
    loop('air',341,.188,.182,.52,blaze)
    loop('air',2550,.105,.112,.53,water)
    loop('bass',104,.315,.18,.4,falling)
    loop('rock',465,.24,.048,.49,stone)
    loop('air',735,.12,.038,.6,stone)
    loop('air',3540,.077,.037,1.45,glass)
    loop('shards',3700,.13,.05,.98,glass)
    const saw=arena?.melee?.kind==='chainsaw'?arena.melee:null
    const load=saw?.contact||0
    const rev=saw?.running?1:0
    const pitch=(saw?1:0)*(.77+rev*(1.79-.38*load+.056*Math.sin(39*t)))
    loop('motor',140+226*rev-76*load,saw?.067+.19*rev:0,.076,.7,null,pitch||1)
    loop('air',1960+1420*rev-620*load,rev*(.106+.12*load),.049,2.1,null,pitch||1)
    loop('crackle',762+1071*rev,saw?.032+.124*rev:0,.055,1.3,null,pitch||1)
  }
  pause(){
    this.contact=null
    this.alarm=null
    this.nextReflection=0
    this.physics=null
    this.queries=0
    this.obstacles=new WeakMap()
    if(!this.ctx||this.disabled)return
    const t=this.ctx.currentTime
    for(const sound of this.loops){
      if(!sound)continue
      const {node,gain}=sound
      gain.gain.setTargetAtTime(0,t,.009)
      node.stop(t+.06)
    }
    this.loops=[]
    for(const {node,envelope} of this.voices){
      const gain=envelope.gain.value
      envelope.gain.cancelScheduledValues(t)
      envelope.gain.setValueAtTime(gain,t)
      envelope.gain.setTargetAtTime(0,t,.008)
      node.stop(t+.05)
    }
    this.voices.clear()
    this.nextUpdate=0
    this.prev=null
    this.slow=false
    this.last={}
  }
}
