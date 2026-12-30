import {Batch} from './geometry.js'
import {SurfaceHistory} from './history-map.js'
import {onLand,WATER} from './world.js'
import {wellEnvelope} from './sighting.js'
import {vec,rot,quat,rand,clamp,pick,seeded,TAU,UP,FORWARD,MAT,AMBER,CYAN,VIOLET,TOOLS} from './common.js'

const SMOKE=40, FIRE=41, GLOW=42, CORE=43, WELL=44, WAVE=45, FLARE=46
const DUST=[0xab9e90,0xa99d92,0xbfb1a4,0xa29990], ASH=[0x554f49,0x444246,0x635952]
const STONE=[0x9e9186,0x444652,0x797267,0x4f4e4b]
const GLASS=[0x243b51,0xa8bec4,0x49778b,0x597789]
const DOWN=vec(0,-1,0), SUN=vec(.817,.376,-.571).normalize()
const dimensions=vec(), params=quat(), axis=vec(), mid=vec(), temp=vec(), next=vec(), spin=quat()
const forward=vec(), right=vec(), vertical=vec()
const rotorAxis=vec(),carried=vec(),dustPath=vec()
const chipLimit=[250,570,1060], spriteLimit=[105,209,358], probeLimit=[4,12,25]
const signed=()=>rand(-1,1)
function scatter(){
  const y=signed(), a=rand(0,TAU), r=Math.sqrt(1-y*y)
  return vec(r*Math.cos(a),y,r*Math.sin(a))
}

function billboard(batch,p,d,color,mat,opacity,angle=0,stretch=1,age=0,seed=0,heat=0){
  batch.add('billboard',p,dimensions.set(d,d*stretch,1),params.set(age,seed,heat,1),color,mat,angle,opacity)
}

function beam(batch,a,b,radius,tint,alpha,material=31){
  axis.subVectors(b,a)
  const len=axis.length()
  if(len<.002)return
  mid.lerpVectors(a,b,.5)
  spin.setFromUnitVectors(UP,axis.multiplyScalar(1/len))
  batch.add('rod',mid,dimensions.set(radius,len,radius),spin,tint,material,0,alpha)
}

// Small fragments are integrated here. Heavy, player-interactive rubble
// remains in Arena. A staggered sweep checks a subset of paths each tick.
export class Effects {
  constructor(){
    this.opaque=new Batch()
    this.alpha=new Batch()
    this.glow=new Batch()
    this.sprites=[]
    this.visible=[]
    this.chips=[]
    this.spalls=[]
    this.fires=[]
    this.history=new SurfaceHistory()
    this.lights=[]
    this.contacts=[]
    this.trails=new WeakMap()
    this.silt=seeded(72631)
    this.shedding=0
    this.shedPhase=0
    this.descending=0
    this.banks=new WeakSet()
    this.breakPoint=vec()
    this.breakTime=-1
    this.cloudCount=0
    this.flashes=new Float32Array(16)
    this.ripples=new Float32Array(32)
    this.foam=[]
    this.eye=vec()
    this.hit=this.burst=this.time=this.probe=this.wash=0
    this.quality=this.setting=2
    this.spawned=0
    this.dustCursor=0
  }
  puff(p,v,size,life,color,type,opacity=1,heat=0,stretch=1,delay=0){
    if(size<.01 || life<=0)return
    const flame=type===FIRE, upright=flame&&heat>1.325
    const angle=upright?signed()*.22:rand(0,TAU)
    this.sprites.push({p:p.clone(),v,size,life,color,type,opacity,heat,stretch,angle,
      spin:signed()*(upright?.31:1.04),age:-delay,seed:Math.random()})
  }
  flash(p,power,life){
    this.lights.push({p:p.clone(),power,age:0,life})
    if(this.lights.length>32)this.lights.shift()
  }
  trim(){
    const a=this.sprites.length-spriteLimit[this.quality]
    const b=this.chips.length-chipLimit[this.quality]
    if(a>0){
      // Keep a small share of the existing budget for recently suspended
      // dust. Shower after shower of short-lived sparks and exhaust would
      // otherwise erase the entire collapse in the middle of its descent.
      let skip=a, keep=8+this.quality*6, end=0
      for(const s of this.sprites){
        if(skip){
          if(keep && s.heat===-2 && s.age<s.life*.62)keep--
          else{skip--;continue}
        }
        this.sprites[end++]=s
      }
      this.sprites.length=end
    }
    if(b>0)this.chips.splice(0,b)
  }
  street(p){
    return this.craters?.heightAt(p.x,p.z)??0
  }
  spray(kind,p,count,spread,speed,normal=null){
    const glass=kind==='glass', hot=kind==='slag'
    const water=kind==='water'
    const spark=kind==='spark'||kind==='ion'||kind==='ember'||water
    const speedBias=kind==='ember'?1.3:.24
    const far=p.distanceToSquared(this.eye)>(62+this.quality*22)**2
    const fraction=(.48+this.quality*.26)*(far?.39:1)
    count=Math.min(Math.ceil(count*fraction),chipLimit[this.quality]*.54-this.spawned)
    for(let i=0;i<count;i++){
      const v=scatter()
      if(normal)v.addScaledVector(normal,rand(.65,1.27))
      v.y+=speedBias
      v.normalize()
      const pos=p.clone().addScaledVector(v,spread*Math.random())
      v.multiplyScalar(speed*rand(.29,1.21))
      const size=spark?rand(.016,.052):glass?rand(.053,.36):rand(.065,.48)
      const s=vec(size,size*rand(.41,1.82),size*(glass?.071:rand(.46,.93)))
      const color=water?0xb3d1db:kind==='ion'?CYAN:spark?pick([0xff7725,0xffd69a,0xffa137]):glass?pick(GLASS):pick(STONE)
      const life=water?.174:spark?rand(.27,.98):rand(2.84,5.63)
      pos.y=Math.max((onLand(pos.x,pos.z)?this.street(pos):WATER)+.04,pos.y)
      this.chips.push({
        p:pos,v,s,spark,glass,hot,kind,color,life,age:0,bounces:0,
        checked:pos.clone(),q:rot(rand(-3,3),rand(-3,3)),axis:scatter(),spin:rand(2,17),trail:0
      })
      this.spawned++
    }
  }
  // Sample the measured positions of torn surfaces. A facet starts in its
  // original orientation, then follows a ballistic path using the same
  // collision probe and lifetime budgets as glass from the player's shots.
  breakSurface(group,velocity){
    if(group.p.distanceToSquared(this.eye)>(132+35*this.quality)**2)return
    const rng=this.silt
    const faces=group.parts.filter(a=>!a.detail&&!a.cosmetic&&a.s.length()>1.9&&
      a.mat!==MAT.GLOW&&a.mat!==MAT.SIGN)
    const amount=Math.min(faces.length,4+this.quality*6,Math.floor(chipLimit[this.quality]*.8-this.spawned))
    for(let i=0;i<amount;i++){
      const a=faces[Math.floor((i+rng())*faces.length/amount)]
      const s=a.s.clone()
      const glass=a.mat>=MAT.FACADE&&a.mat<MAT.ROOF
      const scale=glass?.2+rng()*.49:.21+rng()*.38
      const p=a.p.clone().applyQuaternion(group.q).add(group.p)
      const v=velocity.clone().multiplyScalar(.66+rng()*.24)
      v.add(vec((rng()-.5)*8,-rng()*5.4,(rng()-.5)*8))
      v.y=Math.min(v.y,1.35)
      s.clampScalar(.04,5.2).multiplyScalar(scale)
      if(glass)s.z=.052
      const q=group.q.clone().multiply(a.q)
      const axis=vec(rng()-.5,rng()-.5,rng()-.5).normalize()
      this.chips.push({
        p,v,s,q,axis,spin:1.9+rng()*5.2,checked:p.clone(),age:0,bounces:0,
        glass,kind:glass?'glass':'stone',life:2.55+rng()*1.97,color:a.color,
        shape:glass?'glass':a.mat===MAT.METAL?'box':rng()>.5?'slabA':'slabB',
        mat:glass?37:a.mat===MAT.METAL?MAT.METAL:MAT.WALL
      })
      this.spawned++
    }
    if(amount>0){
      const drift=velocity.clone().multiplyScalar(.23)
      drift.y=Math.min(drift.y,-1.7)
      this.billow(group.p,drift,Math.min(17,group.s.length()*.75),3.7+rng(),.39,.99,.09*rng())
    }
    this.trim()
  }
  mist(start,end,rise){
    const d=end.distanceTo(start)
    for(let i=0;i<5;i++){
      const t=rand(.08,.99)
      const p=vec().lerpVectors(start,end,t)
      p.y+=t*(1-t)*rise
      const before=this.chips.length
      this.spray('water',p,1,.1,1.72)
      if(this.chips.length>before){
        const v=this.chips.at(-1).v
        v.addScaledVector(temp.subVectors(end,start),Math.min(1,21/Math.max(1,d)))
        v.y+=(1-2*t)*rise
      }
    }
    this.puff(end,vec(signed(),1.72,signed()),2.64,.86,0xdbe3e4,SMOKE,.56)
  }
  splash(p,size){
    const r=clamp(size,.42,12),distance=p.distanceToSquared(this.eye)
    // Merge neighbouring entry points within a solver step. Otherwise a
    // shower of small debris can erase the wake from a falling deck.
    for(const f of this.foam)if(f.age<.12&&f.p.distanceToSquared(p)<(f.size*.55+1)**2){
      f.size=Math.max(f.size,r)
      return
    }
    if(this.foam.length>=8){
      let weak=0
      const strength=f=>f.size*(1-f.age/f.life)
      for(let i=1;i<8;i++)if(strength(this.foam[i])<strength(this.foam[weak]))weak=i
      if(strength(this.foam[weak])>r*1.65)return
      this.foam.splice(weak,1)
    }
    this.foam.push({p:p.clone(),size:r,life:1.04+Math.sqrt(r)*.89,age:0})
    if(distance>280**2)return
    const start=this.chips.length
    this.spray('water',p,9+4*r,.18*r,4+4.4*Math.sqrt(r),UP)
    for(let i=start;i<this.chips.length;i++){
      const a=this.chips[i]
      a.life=rand(.38,1.19)+.049*r
      a.s.x*=1+.25*r
      a.v.y=Math.abs(a.v.y)+1.2
    }
    const count=Math.ceil((2+r*.85)*(.51+this.quality*.245))
    for(let i=0;i<count;i++){
      const angle=i*TAU/count+rand(-.4,.4)
      const dir=vec(Math.cos(angle),0,Math.sin(angle))
      const pos=p.clone().addScaledVector(dir,r*rand(.12,.48))
      const v=dir.multiplyScalar(rand(1.7,3.8)*Math.sqrt(r)*.6)
      v.y=rand(3.5,7.3)*Math.sqrt(r)
      this.puff(pos,v,r*rand(.49,.93)+.71,rand(.71,1.31),0xd6e8ed,SMOKE,.68,0,rand(1.24,2.1))
      const sprite=this.sprites.at(-1)
      sprite.spray=true
      sprite.angle=rand(-.34,.34)
      sprite.spin*=.18
    }
    this.trim()
  }
  // Negative heat selects mineral dust in the smoke shader. Long-lived
  // fines use broad, nearly level sheets under the denser rolling front.
  billow(p,v,size,life,opacity,stretch,delay=0,fine=false,source=p){
    const rng=this.silt
    this.sprites.push({p,v,size,life,opacity,stretch,type:SMOKE,age:-delay,
      sweptFrom:source.clone(),probeAt:0,
      heat:fine?-2:-1,seed:rng(),angle:(rng()-.5)*(fine?.26:.62),
      spin:(rng()-.5)*.49,color:DUST[Math.floor(rng()*DUST.length)]})
    this.cloudCount++
  }
  dust(p,r,normal,force=1){
    if(this.cloudCount>=14+this.quality*9)return
    const rng=this.silt
    const count=Math.ceil(clamp(r*.69,1.5,9)*force*(.61+this.quality*.195))
    const phase=rng()*TAU
    // Keep breakup dust close enough to join across neighbouring bays.
    // A ground normal supplies a little updraft, never a vertical jet.
    for(let i=0;i<count;i++){
      const a=phase+TAU*(i+rng()*.32)/count
      const v=vec(Math.cos(a),0,Math.sin(a))
      if(normal)v.addScaledVector(normal,.38)
      const point=p.clone().addScaledVector(v,(.08+.31*rng())*r)
      point.y=Math.max(this.street(point)+.36,point.y)
      v.multiplyScalar(Math.min(9,r*(.39+.47*rng())))
      v.y=(p.y>8?-.29:.14)*r+rng()*1.75
      this.billow(point,v,r*(1.68+rng()*.92),2.32+rng()*2.9,.45+rng()*.24,.57+rng()*.41,.09*rng(),false,p)
    }
  }
  collapseDust(p,r,normal,section){
    const rng=this.silt
    const span=clamp(Math.max(r,Math.min(18,(section?.s?.x||0)*.5)),7,23)
    const low=p.y<span*.75
    const phase=rng()*TAU
    this.breakPoint.copy(p)
    this.breakTime=this.time
    // A common dense centre joins the outflow while it spreads across
    // several bays. Stagger the outer lobes and entrained lighter material.
    this.billow(p.clone(),vec(.4,low?1.7:-3.8,-.4),span*3.1,7.9,.59,.56,0,true)
    const count=5+this.quality*2
    for(let i=0;i<count;i++){
      const angle=phase+TAU*(i+rng()*.38)/count
      const v=vec(Math.cos(angle),0,Math.sin(angle))
      if(normal)v.addScaledVector(normal,.31)
      const at=p.clone().addScaledVector(v,span*(.32+rng()*.37))
      at.y=Math.max(this.street(at)+.32,p.y+span*(low?.06+rng()*.16:(rng()-.67)*.31))
      v.multiplyScalar(span*(low?.62:.35)*(.73+.59*rng()))
      v.y=low?1.4+rng()*3.2:-span*(.15+.38*rng())
      this.billow(at,v,span*(1.69+rng()*.78),4.4+2.6*rng(),.66+.16*rng(),.51+.27*rng(),.14*rng(),false,p)
      if(i%3===0){
        const veil=at.clone()
        veil.y+=span*.16
        this.billow(veil,v.clone().multiplyScalar(.48),span*(2.2+rng()*.64),
          9.5+5*rng(),.39,.66,.23+.39*rng(),true,p)
      }
    }
  }
  shedDust(arena){
    const rng=this.silt, reach=(144+this.quality*51)**2
    let remaining=3+this.quality*2
    const shed=(o,v)=>{
      if(!v||o.p.distanceToSquared(this.eye)>reach)return
      const {p,s,q}=o
      const width=clamp(Math.max(s.x,s.z),4,31)
      // Dust trails the lower, torn edges as the section rotates. Inherit
      // just part of its velocity so the air remains behind the masonry.
      const at=vec((rng()-.5)*s.x,-s.y*.43,(rng()-.5)*s.z).applyQuaternion(q).add(p)
      at.y=Math.max(this.street(at)+.5,at.y)
      const drift=vec().copy(v).multiplyScalar(.29).clampLength(0,10)
      drift.y=Math.min(-1,drift.y)
      this.billow(at,drift,width*(.77+.47*rng()),2.8+rng()*2.1,.48,.76+.47*rng())
      remaining--
    }
    if(arena.falling)for(const o of arena.falling){
      if(!remaining)break
      if(!o.hanging)shed(o,o.velocity)
    }
    if(remaining&&arena.settling)for(const r of arena.settling){
      if(this.banks.has(r)||r.p.distanceToSquared(this.eye)>reach)continue
      this.banks.add(r)
      const a=r.p.clone()
      a.y+=r.s.y+.58
      const width=clamp(Math.max(r.s.x,r.s.z),5,18)
      this.billow(a,vec(.83,2.1,-.38),width*1.89,10.6+rng()*4.3,.46,.54,.27,true)
      remaining--
      break
    }
    if(remaining&&arena.rubble){
      // Sample a lone section every pulse. Under a chain collapse rotate
      // the same allowance through the larger set of moving bodies.
      const stride=Math.max(1,Math.ceil(this.descending/remaining))
      const phase=this.shedPhase++
      let moving=0
      for(const o of arena.rubble){
        if(o.kind!=='section'||!(o.beforeV?.y< -2.4))continue
        if(remaining&&(phase+moving)%stride===0)shed(o,o.beforeV)
        moving++
      }
      this.descending=moving
    }
  }
  pressure(p,r){
    for(const group of [this.sprites,this.chips])for(const a of group){
      const offset=temp.subVectors(a.p,p)
      const strength=1-offset.length()/(r*2.35)
      if(strength<=0)continue
      a.v.addScaledVector(offset.normalize(),strength*(a.heat<0?6:26))
      if(a.checked){
        a.sleeping=false
        a.checked.copy(a.p)
      }
    }
  }
  ignite(p,r,obj=null,check=false){
    if(this.fires.some(f=>obj?f.obj===obj:!f.obj&&f.p.distanceToSquared(p)<r*r))return
    const life=check?rand(4,8):rand(8,15)
    this.fires.push({p:p.clone(),obj,attached:obj?.body??null,r,life,duration:life,next:0,smoke:0,check,support:0})
    if(this.fires.length>10)this.fires.shift()
  }
  explosion(p,r,dir){
    this.pressure(p,r)
    this.flash(p,r*r*2.35,.56)
    this.puff(p,vec(),r*3.46,.29,0xff9d46,GLOW,.76)
    this.puff(p,vec(),r*1.67,.17,0xffdba8,CORE,.82)
    // Fuel jets and their delayed soot lobes inherit the same launch vector.
    const count=Math.round(clamp(7+r*.51,8,17))
    for(let i=0;i<count;i++){
      const d=scatter()
      if(dir)d.addScaledVector(dir,-.26)
      d.y+=.32
      const point=p.clone().addScaledVector(d,r*rand(.04,.44))
      point.y=Math.max(this.street(point)+.48,point.y)
      const v=d.multiplyScalar(r*rand(.63,1.74))
      const size=r*rand(.84,1.83)
      this.puff(point,v.clone(),size,rand(.46,1.18),0xff8a30,FIRE,.98,rand(.69,1.22))
      if(i%2===0)this.puff(point,v.multiplyScalar(.71),size*1.36,rand(2.57,5),pick(ASH),SMOKE,.91,.93,1,.083)
    }
    const outward=dir?.clone().negate()
    this.spray('slag',p,Math.min(6,r*.41),r*.37,32,outward)
    this.spray('spark',p,Math.min(56,r*4),r*.51,45,outward)
    this.spray('stone',p,Math.min(42,r*3.1),r*.55,27,outward)
    if(p.y<r*.87&&onLand(p.x,p.z))this.dust(vec(p.x,this.street(p)+.44,p.z),r,null,.81)
    if(r>7){
      const fuel=dir?p.clone().addScaledVector(dir,r*.36):p
      this.ignite(fuel,clamp(r*.24,1.7,4.1),null,true)
    }
  }
  emit(kind,p,r=1,eye=this.eye,dir=null,obj=null){
    if(!p)return
    if((kind==='blast'||kind==='impact')&&r>2.7&&p.y<r*.92&&onLand(p.x,p.z)){
      this.history.scorch(p,r*.85-p.y*.42,kind==='blast'?1:.45,this.time)
    }
    this.eye.copy(eye)
    switch(kind){
      case 'bladeHit':{
        const saw=obj?.kind==='chainsaw'
        if(obj?.material==='person'){
          this.hit=1
          break
        }
        const start=p.clone().addScaledVector(dir,.019)
        if(obj?.material==='metal'){
          this.spray('spark',start,saw?8:5,.039,6.8,dir)
          this.flash(start,.75,.054)
        }else{
          const wood=obj?.material==='wood',glass=obj?.material==='glass'
          const from=this.chips.length
          this.spray(glass?'glass':'stone',start,saw&&wood?8:3,.068,wood?4.7:glass?3.8:2.9,dir)
          for(let i=from;i<this.chips.length;i++){
            const a=this.chips[i]
            a.s.multiplyScalar(.13)
            a.life=Math.min(a.life,.99)
            if(wood){a.color=0xba8856;a.s.y*=.26}
          }
          if(!glass)this.puff(start,dir.clone().multiplyScalar(.35),.32,.37,wood?0xc99a60:0xab9c88,SMOKE,.38)
        }
        break
      }
      case 'excavate':{
        // A low skirt of dust escapes the broken lip. Disturb loose
        // fragments above the new floor even when they were at rest.
        const rng=this.silt
        for(const a of this.chips){
          if((a.sleeping||a.slide)&&a.p.distanceToSquared(p)<r*r&&a.p.y>this.street(a.p)+.2){
            a.sleeping=false
            a.slide=null
            a.checked.copy(a.p)
          }
        }
        const count=3+this.quality*2,phase=rng()*TAU
        for(let i=0;i<count&&this.cloudCount<15+this.quality*9;i++){
          const angle=phase+TAU*(i+rng()*.6)/count
          const normal=vec(Math.cos(angle),0,Math.sin(angle))
          const origin=p.clone().addScaledVector(normal,r*(.58+rng()*.22))
          origin.y=this.street(origin)+.23
          normal.multiplyScalar(2.27+rng()*2.9)
          normal.y=1.6+rng()*2.4
          this.billow(origin,normal,Math.min(7,r*.48),1.25+rng()*1.23,.56,.58,.03+rng()*.18)
          this.sprites[this.sprites.length-1].color=0x89715c
        }
        break
      }
      case 'splash':
        this.splash(p,r)
        break
      case 'snap':
        this.spray('spark',p,6+r*2,.23,18,dir)
        this.puff(p,vec(0,.84,0),1.53,.61,0xb3b6b7,SMOKE,.43)
        break
      case 'contact':
      case 'hit':this.hit=1;break
      case 'exhaust':{
        const drift=vec(rand(.4,1.5),rand(1.7,3.8),signed())
        if(dir)drift.addScaledVector(dir,.12)
        this.puff(p,drift,rand(2.9,4.7)*r,rand(2.4,3.6),pick(ASH),SMOKE,.84,.68)
        break
      }
      case 'shoot':
      case 'throw':
      case 'auto':
        this.burst=kind==='auto'?.066:.106
        break
      case 'blast':
        this.explosion(p,r,dir)
        break
      case 'well':
        this.flash(p,-445,.74)
        break
      case 'spark':
      case 'pierce':{
        const cutter=kind==='spark'
        this.flash(p,cutter?11:22,.14)
        this.puff(p,vec(),cutter?3.7:5.7,.16,0xff792e,GLOW,.72)
        this.spray('spark',p,cutter?9:8+3*r,.17,cutter?25:32,dir)
        if(!cutter){
          this.spray('stone',p,r*4,.42,20,dir)
          this.dust(p,r*.86,dir)
        }else this.puff(p,vec(0,1.9,0),1.68,.64,0x786e62,SMOKE,.4)
        break
      }
      case 'shatter':{
        const glaze=obj?.glazing??1
        const count=clamp(r*8,5,60)
        if(glaze>0)this.spray('glass',p,count*glaze,r*.56,rand(12,21),dir)
        if(glaze<.88){
          const first=this.chips.length
          this.spray('stone',p,count*(1-glaze),r*.47,rand(5,12),dir)
          if(obj?.brick)for(let i=first;i<this.chips.length;i++)this.chips[i].color=pick([0x924e37,0x694839,0xa37e6e])
        }
        break
      }
      case 'crumple':
        this.spray('spark',p,Math.min(22,r*3.5),.3,18,dir)
        if(r>1.32)this.spray('glass',p,r*2.8,.33,12,dir)
        this.dust(p,clamp(r*.55,.6,3),dir,.72)
        break
      case 'creak':
        this.spray('stone',p,Math.min(17,r*2),r*.52,6,dir)
        this.dust(p,clamp(r*.65,.8,4.5),dir,.68)
        break
      case 'impact':
      case 'collapse':
        this.spray('stone',p,Math.min(r*3.8,67),r*.62,kind==='impact'?21:15,dir)
        if(r>=6)this.collapseDust(p,r,dir,obj)
        else this.dust(p,r,dir,.95)
        break
      case 'dust':
        // Arena also sends a dust cue at the same seam or contact point.
        if(this.time!==this.breakTime||this.breakPoint.distanceToSquared(p)>.01)this.dust(p,r,dir)
        break
      case 'fire':
        this.ignite(p,r,obj,!obj&&p.y>4.5)
        break
      case 'cannon':
      case 'enemyShot':{
        const heavy=kind==='cannon'
        const v=dir?.clone().multiplyScalar(heavy?12:5)||vec()
        this.flash(p,heavy?42:5,heavy?.21:.078)
        this.puff(p,v.clone(),heavy?4.7:1.16,heavy?.16:.081,0xffc686,CORE,.88)
        this.puff(p,v,heavy?5.4:1.5,heavy?1.87:.65,0xa89e90,SMOKE,heavy?.64:.3)
        if(heavy)this.spray('spark',p,7,.25,18,dir)
        break
      }
      case 'arrival':
      case 'vanish':
        this.pressure(p,r)
        this.flash(p,-63,.32)
        this.puff(p,vec(),r*3.83,.34,CYAN,WAVE,.53)
        this.spray('ion',p,38,.51,19)
        this.dust(p,r,null,.71)
        break
    }
    this.trim()
  }
  burn(f,dt,physics){
    if(f.obj&&(f.attached&&f.attached!==f.obj.body||f.obj.body===null||
        f.obj.body?.isValid?.()===false)){
      // A detached spill needs a surface directly below it. A distant
      // street several storeys down cannot support fire at the old pose.
      f.obj=f.attached=null
      f.check=f.settled=true
      f.support=0
    }
    if(f.obj?.p){
      if(f.obj.submerged)return false
      f.p.copy(f.obj.p)
      f.p.y+=Math.min(.83,(f.obj.s?.y??1)*.32)
      f.p.y=Math.max(this.street(f.p)+.31,f.p.y)
    }else if(f.check && (f.support-=dt)<=0){
      let floor
      for(let i=0;i<(f.settled?1:5);i++){
        const start=temp.copy(f.p).addScaledVector(UP,.68)
        if(i){
          const angle=i*Math.PI*.5
          start.x+=Math.cos(angle)*f.r*1.52
          start.z+=Math.sin(angle)*f.r*1.52
        }
        const hit=physics?.ray?.(start,DOWN,f.settled?2.75:f.r*5.7)
        if(hit&&hit.dist>.01&&hit.normal.y>.3){floor=hit;break}
      }
      if(!floor)return false
      f.p.copy(floor.p).addScaledVector(UP,.18)
      if(floor.obj?.vehicle&&floor.obj.body){
        f.obj=floor.obj
        f.attached=f.obj.body
      }
      f.settled=true
      f.support=.56
    }
    const intensity=Math.min(1,f.life*.84)
    const r=f.r*intensity
    const distance=f.p.distanceToSquared(this.eye)
    if(distance>(135+this.quality*59)**2)return true
    const interval=(1.61-this.quality*.305)*(distance>66**2?1.38:1)
    if((f.next-=dt)<=0){
      const pos=f.p.clone().add(vec(signed()*r*.39,r*.27,signed()*r*.39))
      const v=vec(rand(.22,1.31),rand(3.2,5.4)+r*.45,signed())
      const source=f.obj?.body?.linvel?.()??f.obj?.v??f.obj?.velocity
      if(Number.isFinite(source?.x+source?.y+source?.z)){
        carried.copy(source).multiplyScalar(.62).clampLength(0,14)
        v.add(carried)
      }
      this.puff(pos,v,r*rand(1.38,2.48),rand(.52,.98),0xff872a,FIRE,.96,rand(1.58,1.93),rand(1.18,1.72))
      if(Math.random()<.42)this.spray('ember',pos,2,.56,6.8)
      f.next=rand(.074,.141)*interval
    }
    if((f.smoke-=dt)<=0){
      const pos=f.p.clone()
      pos.y+=r*.94
      this.puff(pos,vec(rand(.4,2.3),rand(4.5,7.4),signed()),r*rand(2.4,4.2),rand(3.48,5.93),pick(ASH),SMOKE,.79,.53)
      f.smoke=rand(.21,.32)*interval
    }
    return true
  }
  trajectory(shot,dt){
    const meteor=shot.kind==='meteor'
    if(!meteor&&shot.kind!=='impulse')return
    const {p,v}=shot
    let from=this.trails.get(shot)
    if(!from){
      from=p.clone().addScaledVector(v,-dt)
      this.trails.set(shot,from)
    }
    const step=meteor?2.36:2.1
    const delta=temp.subVectors(p,from)
    const steps=Math.min(8,Math.floor(delta.length()/step))
    delta.setLength(step)
    for(let i=0;i<steps;i++){
      from.add(delta)
      if(meteor){
        this.puff(from,scatter(),rand(4.9,6.6),.33,0xff9834,FIRE,.86,.98)
        if(Math.random()<.46)this.puff(from,scatter(),7.4,1.27,0x645955,SMOKE,.64,.41)
        if(Math.random()<.38)this.spray('spark',from,2,1.54,10)
      }else this.puff(from,vec(),1.24,.111,0xffac47,GLOW,.39)
    }
  }
  downwash(arena){
    for(const unit of arena.response?.units||[]){
      if(unit.kind!=='helicopter'||unit.hp<=0)continue
      const shaft=clamp(unit.rotorPower??1,0,1)
      if(shaft<.18)continue
      rotorAxis.copy(DOWN)
      if(unit.q)rotorAxis.applyQuaternion(unit.q)
      if(rotorAxis.y>-.25)continue
      const floor=arena.physics?.ray?.(unit.p,rotorAxis,19,unit)
      if(!floor||floor.dist<1||floor.normal.y<.5)continue
      const r=(1-floor.dist/20)*shaft*shaft*Math.max(0,-rotorAxis.dot(floor.normal))
      if(r<.025)continue
      for(let j=0;j<Math.ceil(3*shaft);j++){
        const a=rand(0,TAU),v=vec(Math.cos(a),.12,Math.sin(a))
        const p=floor.p.clone().addScaledVector(v,(4+Math.random()*2)*shaft)
        v.x+=rotorAxis.x*.64
        v.z+=rotorAxis.z*.64
        this.puff(p,v.multiplyScalar(24*r),2.3+2.9*shaft,1.24,pick(DUST),SMOKE,.5*r)
      }
    }
  }
  // Concentrate the budget on fast mineral fronts. Sweep the entire path
  // since the previous probe, including the initial offset at detachment.
  guideDust(arena){
    const list=this.sprites,count=list.length
    if(!count||!arena.physics?.ray)return
    let remaining=3+this.quality*4
    for(let i=0;i<count&&remaining;i++){
      const a=list[this.dustCursor++%count]
      if(!a.sweptFrom||a.age<0||this.time<a.probeAt||a.age>a.life*.86||a.size<2.1)continue
      const dense=a.opacity*a.size*(1-a.age/a.life)>4
      const from=a.sweptFrom
      dustPath.subVectors(a.p,from)
      const distance=dustPath.length()
      if(distance<.025)continue
      dustPath.multiplyScalar(1/distance)
      const lip=clamp(a.size*.093,.13,1.53)
      const hit=arena.physics.ray(from,dustPath,distance+lip)
      remaining--
      a.probeAt=this.time+(dense?.069:.218)
      if(hit&&hit.normal.lengthSq()>.5){
        const n=hit.normal,closing=-a.v.dot(n)
        if(closing>0){
          // Keep the leading surface outside the wall. Transfer some
          // blocked speed along the plane rather than bouncing the puff.
          const before=a.v.length()
          a.v.addScaledVector(n,closing)
          if(Math.abs(n.y)<.8){
            const side=a.v.x*n.z-a.v.z*n.x
            const slip=(side===0?(a.seed>.5?1:-1):Math.sign(side))*closing*.46
            a.v.x+=n.z*slip
            a.v.z-=n.x*slip
            a.v.y+=closing*.11
          }
          a.v.clampLength(0,before)
          if(hit.dist<distance+.09)a.p.copy(hit.p).addScaledVector(n,.12)
          a.flowNormal??=vec()
          a.flowNormal.copy(n)
          a.flowLimit=hit.p.dot(n)+.09
          a.blockedUntil=this.time+.24
          a.wallRevision=arena.revision
        }
      }
      from.copy(a.p)
    }
    this.dustCursor%=count
  }
  pull(a,fields,dt,chip){
    for(const field of fields){
      const d=temp.subVectors(field.p,a.p)
      const length=d.length()
      if(length>36 || length<.001)continue
      const speed=(chip?38:24)*clamp((length-2.7)/9,-.31,1)
      d.multiplyScalar(1/length)
      const tangent=chip?15:9
      const mix=1-Math.exp(-dt*5.2)
      a.v.x+=(d.x*speed-d.z*tangent-a.v.x)*mix
      a.v.y+=(d.y*speed+3-a.v.y)*mix
      a.v.z+=(d.z*speed+d.x*tangent-a.v.z)*mix
      a.sleeping=false
      a.slide=null
    }
  }
  // Non-rigid chips leave surface pitting and radial cracks on the exact
  // surviving panel. Large, load-bearing fragments are handled in Arena.
  chipWall(a,hit){
    if(a.spark||a.scuffed||!hit.tile?.alive||!hit.row||hit.obj?.kind!=='tower')return
    const speed=-hit.normal.dot(a.v)
    if(speed<4.2||a.s.x*speed<1.46||Math.abs(hit.normal.y)>.83)return
    const n=hit.normal.clone().normalize(),m=hit.part?.mat
    const glass=m===MAT.GLASS||m>=MAT.FACADE&&m<MAT.ROOF
    const radius=clamp(Math.cbrt(a.s.x*a.s.y*a.s.z)*Math.sqrt(speed)*.53,.08,.82)
    const center=hit.p.clone().addScaledVector(n,.013)
    const q=quat().setFromUnitVectors(FORWARD,n)
    const rng=seeded(Math.imul(211,Math.round(center.y*709))+Math.round(center.z*157))
    const lines=[]
    for(let i=0;i<(glass?6:3);i++){
      const angle=(i+rng()*.7)*TAU/(glass?6:3)
      const end=vec(Math.cos(angle),Math.sin(angle),0).applyQuaternion(q)
      end.multiplyScalar(radius*(.46+.47*rng())).add(center)
      lines.push(end)
    }
    a.scuffed=true
    if(this.spalls.length>=128)this.spalls.shift()
    this.spalls.push({center,q,glass,lines,radius,b:hit.obj,tile:hit.tile,row:hit.row})
  }
  drawSpalls(eye){
    let remaining=0
    for(const mark of this.spalls){
      const {center,q,glass,lines,radius,b,tile,row}=mark
      if(!tile.alive||b.rows[row.f]!==row)continue
      this.spalls[remaining++]=mark
      const d=temp.subVectors(center,eye).dot(forward)
      if(d<.07||d>radius*286||d>108)continue
      const size=glass?.48:.93
      this.opaque.add('rock',center,dimensions.set(radius*size,radius*size*.73,.018),q,glass?0x18202a:0x4a4240,MAT.WALL)
      for(const to of lines)beam(this.opaque,center,to,Math.min(.039,radius*(glass?.045:.09)),glass?0xabc4cd:0x63554a,1,MAT.WALL)
    }
    this.spalls.length=remaining
  }
  collide(a,normal){
    const speed=-a.v.dot(normal)
    if(speed<=0)return
    const restitution=a.spark?.34:a.glass?.16:.29
    a.v.addScaledVector(normal,speed*(1+restitution)).multiplyScalar(a.glass?.68:.82)
    a.checked.copy(a.p)
    a.spin*=-.61
    if(!a.spark && a.bounces===0 && speed>5.5){
      const power=Math.min(8,speed*a.s.x)
      if(this.contacts.length<10)this.contacts.push({kind:a.glass?'tinkle':'clack',p:a.p.clone(),power,time:this.time})
      if(!a.glass && power>3.7)this.puff(a.p,normal.clone().multiplyScalar(1.2),rand(1.1,2.6),.84,pick(DUST),SMOKE,.42)
    }
    a.bounces++
    if(normal.y>.68&&(speed<1.6 || a.bounces>(a.glass?2:4))){
      a.v.addScaledVector(normal,-a.v.dot(normal))
      if(!a.spark&&a.v.lengthSq()>.38){
        a.slide={normal:normal.clone(),speed:a.v.length(),probe:0}
        if(a.glass)a.q.setFromUnitVectors(FORWARD,normal)
        return
      }
      a.sleeping=true
      a.v.set(0,0,0)
      a.life=Math.min(a.age+(a.spark?.06:rand(.8,2)),a.life)
      if(a.glass)a.q.setFromUnitVectors(FORWARD,normal)
    }
  }
  moveChip(a,dt,arena,gravity,probe){
    if(arena.wells.length)this.pull(a,arena.wells,dt,true)
    if(a.sleeping)return
    const radius=a.spark?.015:a.s.x*(a.glass?.074:.36)
    if(a.slide){
      const s=a.slide
      s.speed=Math.max(0,s.speed-dt*(a.glass?4.8:8.7))
      a.v.setLength(s.speed)
      a.p.addScaledVector(a.v,dt)
      if(!a.glass)a.q.multiply(spin.setFromAxisAngle(a.axis,a.spin*dt))
      a.spin*=Math.exp(-dt*5.2)
      if(probe&&arena.physics?.ray){
        // Spend the normal particle ray budget, alternating a forward
        // sweep and a support check so chips can go off a ledge.
        if((a.p.y>radius+.035||this.craters?.maskAt(a.p.x,a.p.z))&&++s.probe%2===0){
          const support=arena.physics.ray(temp.copy(a.p).addScaledVector(UP,.035),DOWN,radius+.18,null,true)
          if(!support||support.normal.y<.68)a.slide=null
          else a.p.y=support.p.y+radius+.006
        }else{
          const d=temp.subVectors(a.p,a.checked),len=d.length()
          const hit=len>.005&&arena.physics.ray(a.checked,d.multiplyScalar(1/len),len,null,true)
          if(hit&&a.v.dot(hit.normal)<-.25){
            a.slide=null
            a.p.copy(hit.p).addScaledVector(hit.normal,radius+.006)
            this.chipWall(a,hit)
            this.collide(a,hit.normal)
          }
          a.checked.copy(a.p)
        }
      }
      if(s.speed<.18&&a.slide){a.slide=null;a.sleeping=true;a.v.set(0,0,0)}
      return
    }
    a.v.y+=dt*(a.kind==='ion'?-2:a.kind==='ember'?-6:gravity)
    a.v.multiplyScalar(Math.exp(-dt*(a.spark?1.18:a.glass?.57:.092)))
    a.p.addScaledVector(a.v,dt)
    if(!a.spark)a.q.multiply(spin.setFromAxisAngle(a.axis,a.spin*dt))
    if(probe && arena.physics?.ray && a.p.distanceToSquared(this.eye)<(61+33*this.quality)**2){
      const d=temp.subVectors(a.p,a.checked)
      const len=d.length()
      if(len>.028){
        const hit=arena.physics.ray(a.checked,d.multiplyScalar(1/len),len,null,true)
        if(hit && hit.dist>.002 && hit.normal.dot(a.v)<0){
          this.chipWall(a,hit)
          a.p.copy(hit.p).addScaledVector(hit.normal,radius+.007)
          this.collide(a,hit.normal)
        }
        a.checked.copy(a.p)
      }
    }
    if(a.p.y<radius+1 && a.v.y<0){
      if(onLand(a.p.x,a.p.z)){
        const floor=this.street(a.p)+radius
        if(a.p.y<floor){
          a.p.y=floor
          this.collide(a,UP)
        }
      }else if(a.p.y<=WATER+radius*.42)a.age=a.life
    }
    if(a.hot&&a.age<.84&&(a.trail-=dt)<=0){
      a.trail=clamp(.79/Math.max(1,a.v.length()),.026,.067)
      this.puff(a.p,vec(0,1.18,0),2.27-a.age,.79,0x686059,SMOKE,.57,.91)
      if(a.age<.38)this.puff(a.p,vec(0,.37,0),1.78-a.age,.31,0xff842d,FIRE,.78,.85)
    }
  }
  step(dt,arena){
    this.craters=arena.craters?.list?.length?arena.craters:null
    if(this.foam.length){
      this.ripples.fill(0)
      let n=0
      for(const f of this.foam){
        f.age+=dt
        if(f.age>=f.life)continue
        const k=n*4
        this.ripples[k]=f.p.x
        this.ripples[k+1]=f.p.z
        this.ripples[k+2]=f.age/f.life
        this.ripples[k+3]=f.size
        this.foam[n++]=f
      }
      this.foam.length=n
    }
    this.time+=dt
    this.quality=Math.min(this.setting,arena.detail??2)
    this.burst=Math.max(0,this.burst-dt)
    this.hit=Math.max(0,this.hit-dt*4.3)
    this.lights=this.lights.filter(l=>(l.age+=dt)<l.life)
    this.contacts=this.contacts.filter(c=>this.time-c.time<.14)
    this.fires=this.fires.filter(f=>(f.life-=dt)>0&&this.burn(f,dt,arena.physics))
    for(const shot of arena.projectiles)this.trajectory(shot,dt)
    if((this.wash-=dt)<=0){
      this.downwash(arena)
      this.wash=.16
    }
    if((this.shedding-=dt)<=0){
      this.shedDust(arena)
      this.shedding=.22-this.quality*.035
    }
    const wind=2.7+Math.sin(this.time*.69)*.76
    let remaining=0
    for(const a of this.sprites){
      a.age+=dt
      if(a.age>=a.life)continue
      this.sprites[remaining++]=a
      if(a.age<0)continue
      const t=a.age/a.life
      if(a.spray){
        a.v.y-=dt*12.7
        a.v.multiplyScalar(Math.exp(-dt*1.45))
      }else if(a.type===SMOKE || a.type===FIRE){
        const mineral=a.heat<0,fine=a.heat===-2
        const swirl=Math.sin(a.seed*TAU+this.time*(mineral?1.04:2.35)+a.p.y*.19)
        let lift=a.type===FIRE?5:a.heat>0?4.6-.41*t:1.55-t*2.04
        if(mineral){
          const height=clamp((a.p.y-1.6)/11,0,1)
          lift=fine?.91-t*1.29-height*1.45:1.64-t*2.26-height*3.71
        }
        const drag=1-Math.exp(-dt*(a.type===FIRE?1.69:mineral?1.35:1.07))
        a.v.x+=(wind*(mineral?.48:1)+swirl-a.v.x)*drag
        a.v.y+=(lift+swirl*.38-a.v.y)*drag
        a.v.z+=(swirl*1.35-.76-a.v.z)*drag
        if(arena.wells.length)this.pull(a,arena.wells,dt,false)
      }
      a.p.addScaledVector(a.v,dt)
      if(a.blockedUntil>this.time&&a.wallRevision===arena.revision){
        const n=a.flowNormal
        a.p.addScaledVector(n,Math.max(0,a.flowLimit-a.p.dot(n)))
        a.v.addScaledVector(n,Math.max(0,-a.v.dot(n)))
      }
      if(a.p.y<1.08)a.p.y=Math.max(onLand(a.p.x,a.p.z)?this.street(a.p)+.08:WATER+.03,a.p.y)
    }
    this.sprites.length=remaining
    this.guideDust(arena)
    this.history.update(this.time,this.sprites,arena,this.quality)
    const count=this.chips.length
    const gravity=arena.physics?.scene?.gravity?.y??-9.81
    const probes=Math.min(probeLimit[this.quality],count)
    remaining=0
    for(let i=0;i<count;i++){
      const a=this.chips[i]
      a.age+=dt
      if(a.age>=a.life)continue
      this.moveChip(a,dt,arena,gravity,(i-this.probe+count)%count<probes)
      this.chips[remaining++]=a
    }
    this.chips.length=remaining
    this.probe=(this.probe+probes)%Math.max(1,this.chips.length)
    this.trim()
    this.spawned=0
    this.cloudCount=0
  }
  clouds(view){
    const visible=this.visible
    visible.length=0
    const tan=this.vertical
    for(const a of this.sprites){
      if(a.age<0)continue
      const t=a.age/a.life
      const delta=temp.subVectors(a.p,view.eye)
      const z=delta.dot(forward)
      if(z<.13)continue
      let opacity=a.opacity*(1-t*t)
      let d=a.size*(.4+Math.sqrt(t)*.83)
      switch(a.type){
        case SMOKE:
          if(a.heat<0){
            // Fill the gap quickly, then let the edges expand and diffuse
            // over seconds. Fade by elapsed time even on long-lived veils.
            opacity*=Math.min(1,a.age*(a.heat===-2?2.54:6.4))*(1-.37*t)
            d=a.size*(.46+.33*(1-Math.exp(-a.age*1.78))+.36*t)
          }else opacity*=Math.min(1,t*9.5)
          break
        case FIRE:d*=1.24-t*.48;break
        case WAVE:d=a.size*Math.sqrt(t);opacity*=1-t;break
        case CORE:
        case GLOW:opacity*=1-t;break
      }
      const bound=d*Math.max(1,a.stretch)
      if(Math.abs(delta.dot(vertical))>tan*z+.69*bound || Math.abs(delta.dot(right))>this.horizontal*z+.69*bound)continue
      if(a.type===SMOKE || a.type===FIRE)opacity*=clamp((z/d-.115)*2.65,0,1)
      if(opacity<.012)continue
      a.depth=z
      a.d=d
      a.alpha=opacity
      visible.push(a)
    }
    // Budget large, overlapping sheets by projected area. Keep the nearest
    // contributions first and then composite surviving clouds back-to-front.
    visible.sort((a,b)=>a.depth-b.depth)
    let dust=2.5+this.quality*2.7, flame=1.86+this.quality*1.95
    for(const a of visible){
      const cover=Math.min(1,(a.d/(2*tan*a.depth))**2*a.stretch)
      if(a.type===SMOKE){
        a.alpha*=clamp(dust,0,1)
        dust-=cover
      }else if(a.type===FIRE){
        a.alpha*=clamp(flame,0,1)
        flame-=cover
      }
    }
    for(let i=visible.length-1;i>=0;i--){
      const a=visible[i]
      if(a.alpha<.012)continue
      const t=a.age/a.life
      const batch=a.type===SMOKE||a.type===FIRE?this.alpha:this.glow
      billboard(batch,a.p,a.d,a.color,a.type,a.alpha,a.angle+a.spin*t,a.stretch,t,a.seed,a.heat)
    }
  }
  fragments(view){
    for(const a of this.chips){
      const delta=temp.subVectors(a.p,view.eye), z=delta.dot(forward)
      if(z<.09 || z>96+this.quality*60 || Math.abs(delta.dot(right))>z*this.horizontal+1 ||
          Math.abs(delta.dot(vertical))>z*this.vertical+1)continue
      const left=1-a.age/a.life
      if(a.spark){
        const power=Math.min(1,left*1.54)*(a.kind==='water'?.38:1)
        const width=Math.max(a.s.x,z*.00094)
        const trail=next.copy(a.p).addScaledVector(a.v,-(a.kind==='ion'?.044:.022))
        beam(this.glow,a.p,trail,width,a.color,power)
        if(z<34+this.quality*32)billboard(this.glow,a.p,width*6.9,a.color,GLOW,.43*power)
      }else{
        const s=dimensions.copy(a.s).multiplyScalar(Math.min(1,left*13))
        if(z>s.x*(210+230*this.quality))continue
        const shape=z>s.x*(91+68*this.quality)?'box':a.shape||(a.glass?'glass':'rock')
        if(a.glass)this.alpha.add(shape,a.p,s,a.q,a.color,37,0,clamp((z-.13)*1.62,0,1))
        else this.opaque.add(shape,a.p,s,a.q,a.color,a.mat??MAT.CONCRETE)
        if(a.glass){
          const half=delta.normalize().negate().add(SUN).normalize()
          const reflect=Math.abs(axis.copy(FORWARD).applyQuaternion(a.q).dot(half))
          if(reflect>.967)billboard(this.glow,a.p,Math.min(s.x*4,z*.115),0xfffcf4,FLARE,(reflect-.967)*19,.07,.45)
        }
        if(a.hot&&a.age<.86)billboard(this.glow,a.p,1.73,0xff7718,GLOW,.69*(1-a.age/.86))
      }
    }
  }
  tracer(shot,view,muzzle=null){
    const {p,v,heavy}=shot
    const distance=p.distanceTo(view.eye)
    const width=Math.max(heavy?.123:.047,distance*.00161)
    const tint=heavy?0xff822c:muzzle?0xffc662:0xff6837
    const tail=temp.copy(p).addScaledVector(v,-(heavy?.027:.018))
    if(muzzle&&distance<17)tail.lerp(muzzle,clamp((17-distance)/14,0,1))
    beam(this.glow,p,tail,width*1.88,tint,.37)
    beam(this.glow,p,tail,width*.72,0xffdeb1,.97)
    billboard(this.glow,p,width*4.2,tint,CORE,.96)
    billboard(this.glow,p,width*11,tint,GLOW,heavy?.57:.4)
  }
  water({nozzle,jet}){
    if(!jet)return
    const count=clamp(Math.ceil(nozzle.distanceTo(jet.end)*.65),6,16)
    temp.copy(nozzle)
    for(let i=1;i<=count;i++){
      const t=i/count
      next.lerpVectors(nozzle,jet.end,t)
      next.y+=jet.rise*t*(1-t)
      const width=.062+t*.093
      beam(this.alpha,temp,next,width,0xb6d8e5,.88-.29*t,32)
      if(this.quality&&t>.25)beam(this.alpha,temp,next,width*(1.4+t),0xe6f4f7,.25,32)
      temp.copy(next)
    }
  }
  build(arena,view,player){
    this.setting=view.quality==='low'?0:view.quality==='medium'?1:2
    this.quality=Math.min(this.setting,arena.detail??2)
    this.vertical=Math.tan((view.fov||72)*Math.PI/360)
    this.horizontal=this.vertical*(view.aspect||globalThis.innerWidth/globalThis.innerHeight||16/9)
    this.eye.copy(view.eye)
    forward.copy(FORWARD).applyQuaternion(view.q)
    vertical.copy(UP).applyQuaternion(view.q)
    right.set(1,0,0).applyQuaternion(view.q)
    const {opaque,alpha,glow}=this
    opaque.reset(); alpha.reset(); glow.reset()
    const muzzle=vec(.30,-.254,-1.08).applyQuaternion(view.q).add(view.eye)
    this.clouds(view)
    this.drawSpalls(view.eye)
    this.fragments(view)
    for(const person of arena.crowd?.jets||[])this.water(person)
    const lamps=[]
    const light=(p,power)=>{
      const weight=Math.abs(power)/(p.distanceToSquared(view.eye)+48)
      if(weight>.00011)lamps.push({p,power,weight})
    }
    if(arena.beam){
      beam(glow,muzzle,arena.beam,.028,0xffede5,1)
      beam(glow,muzzle,arena.beam,.082,0xff390c,.41)
      beam(glow,muzzle,arena.beam,.17,0xff290a,.087)
      billboard(glow,arena.beam,4.2,0xff4a14,GLOW,.83)
      light(arena.beam,18)
    }
    if(player.tether){
      const a=vec(-.36,-.67,-.39).applyQuaternion(view.q).add(view.eye)
      beam(opaque,a,player.tether,.05,AMBER,1)
      beam(glow,a,player.tether,.09,0xffdb79,.28)
      billboard(glow,player.tether,2.1,AMBER,CORE,1)
    }
    if(arena.held){
      const o=arena.held,d=Math.max(o.s.x,o.s.y,o.s.z)
      billboard(glow,o.p,d*2.3,CYAN,GLOW,.32)
      for(const k of [-1,1]){
        const end=temp.copy(o.p).addScaledVector(right,k*d*.32)
        beam(glow,muzzle,end,.014,CYAN,.43)
      }
    }
    if(this.burst || arena.beam || arena.held){
      const color=arena.held?CYAN:TOOLS[player.weapon]?.color??AMBER
      const strength=this.burst?Math.min(1,this.burst*15):.48
      billboard(glow,muzzle,.85,color,GLOW,.66*strength)
      billboard(glow,muzzle,.23,color,CORE,.88*strength)
      if(this.burst)billboard(glow,muzzle,1.51,0xffc990,FLARE,.6*strength,0,.24)
    }
    for(const shot of arena.projectiles){
      if(shot.kind==='auto'){
        this.tracer(shot,view,muzzle)
        continue
      }
      const {p,v,kind}=shot, d=kind==='meteor'?3.19:.47
      billboard(glow,p,d*4.15,0xff711a,GLOW,.65)
      billboard(glow,p,d*1.63,0xffc833,CORE,.97)
      beam(glow,p,temp.copy(p).addScaledVector(v,-.023),d*.48,0xffc947,.72)
      light(p,d*d*12)
    }
    for(const shot of arena.response?.shots||[])this.tracer(shot,view)
    for(const field of arena.wells){
      const {ring,beat,final}=wellEnvelope(field)
      // The envelope follows simulation time in both standard and slow play.
      // The outer wave reaches its minimum on each physical pull.
      const d=(.79+.21*ring-.32*beat)*(final?.26+.74*ring:1)
      billboard(alpha,field.p,d*22,VIOLET,WELL,1)
      billboard(glow,field.p,7+28*ring,final?0xbff5ff:0xb18bff,WAVE,.69)
      billboard(glow,field.p,d*29,0x9a52ff,GLOW,.097+beat*.24)
      billboard(glow,field.p,d*33,final?0xe2fcff:0xcf93ff,FLARE,.41+beat*.45,.243,.29)
      if(final)billboard(glow,field.p,12*beat+3,0x95edff,CORE,.8)
      light(field.p,-315*(d+beat*.63))
    }
    for(const f of this.fires){
      const pulse=1.38+Math.sin(this.time*16+f.p.x)*.22+Math.cos(this.time*29+f.p.z)*.11
      light(f.p,f.r*f.r*pulse*Math.min(1,f.life))
    }
    for(const l of this.lights)light(l.p,l.power*(1-l.age/l.life)**2)
    lamps.sort((a,b)=>b.weight-a.weight)
    this.flashes.fill(0)
    for(let i=0;i<Math.min(4,lamps.length);i++){
      const {p,power}=lamps[i]
      this.flashes.set([p.x,p.y,p.z,power],i*4)
    }
    return this
  }
}
