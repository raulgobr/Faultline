import {vec,UP,clamp} from './common.js'
import {onLand} from './world.js'
import {above} from './terrain-contact.js'
import {MOOD,begin} from './crowd-mood.js'
import {Care,needsHelp,isGrave,REACH} from './medic-duty.js'
import {newShroud} from './medic-gear.js'
import {berth} from './medic-way.js'
import {inView} from './spawn-sight.js'

// Ambulances come on their own to wherever people are hurt or killed, with or
// without a star, the way fire engines come to fires. This is the desk that
// takes the calls. What a crew does on the spot is in medic-duty.js.
const FLEET=3,SITES=5
// Metres around the middle of an incident that belong to it.
const AROUND=62
// Seconds from the first casualty to the call, and between two calls. Then
// those between two searches for a way, and after several without success.
const RING=2.5,GAP=3.5,RETRY=1.2,TRIES=8,PAUSE=9
// Seconds for which an incident stays open with nobody there, and for which
// nobody comes back to a place where medics were attacked.
const KEEP=90,SHUNNED=45,LATER=22
// The dead lie where they are for as long as help is on its way.
const BODIES=14,AGE=8
// Ambulances that a plane crash takes at once, whoever else is waiting for one.
const CRASH=2
// Seconds for which the badly hurt hold on once a crew is on the spot, and
// for which whoever is bandaged already waits while one is on its way.
const HOPE=15
const SHEETS=12,LOOK=.5
// Seconds for which somebody who limps goes on waiting once no ambulance is
// there for them any more. Nobody sits down below this height, on the roadway.
const RESTS=2.5,CURB=.1
// Seconds for which somebody lies on a stretcher that was left behind.
const ABANDONED=120
// How far away paramedics take notice of these. In metres.
const SCARE={blast:55,collapse:71,impact:38,shoot:23,auto:24,shotgun:26,enemyShot:8,rifle:8,cannon:38,
  meteor:48,crushFront:58,tankShot:40,petrolBlast:70}
const sq=(x,z)=>x*x+z*z
const target=vec()

export class Medics{
  constructor(response){
    this.response=response
    this.arena=response.arena
    this.sites=[]
    this.crews=[]
    this.sheets=[]
    this.strays=[]
    // Everything that lies or stands in the street, for the renderers.
    this.gear=[]
    this.nextLook=this.nextCall=0
    this.arena.score.onHurt=a=>this.report(a.p)
  }
  event(kind,p,size=1){
    if(kind==='casualty'||kind==='groan'){this.report(p);return}
    if(kind==='planeCrash'){
      this.report(p)
      const site=this.siteOf(p)
      if(site)site.crash=true
    }
    let reach=this.crews.length?SCARE[kind]:0
    // Cars that bump into each other are no reason to run.
    if(kind==='impact')reach*=clamp(size/5,.1,1)
    if(reach&&p)for(const crew of this.crews)crew.scare(p,reach,this.arena.time)
  }
  siteOf(p){
    let site=null,best=AROUND**2
    for(const s of this.sites){
      const d=sq(s.p.x-p.x,s.p.z-p.z)
      if(d<best){best=d;site=s}
    }
    return site
  }
  report(p){
    if(!onLand(p.x,p.z))return
    const t=this.arena.time
    let site=this.siteOf(p)
    if(!site){
      if(this.sites.length>=SITES)return
      site={p:vec(p.x,0,p.z),calls:0,since:t,last:t,due:t+RING,hurt:0,dead:0,sheets:0,crews:0,tries:0,served:false,
        helped:false,next:null}
      this.sites.push(site)
    }
    const share=1/Math.min(++site.calls,20)
    site.p.x+=(p.x-site.p.x)*share
    site.p.z+=(p.z-site.p.z)*share
    site.last=t
    site.served=false
  }
  // Medics who are attacked do not come back for a while.
  shun(p,t){
    for(const s of this.sites)if(sq(s.p.x-p.x,s.p.z-p.z)<75**2)s.due=Math.max(s.due,t+SHUNNED)
  }

  step(dt){
    const {sites,crews}=this
    if(!sites.length&&!crews.length&&!this.sheets.length&&!this.strays.length)return
    const t=this.arena.time
    if(t>=this.nextLook){
      this.nextLook=t+LOOK
      this.look(t)
      this.tidy()
    }
    for(let i=crews.length-1;i>=0;i--){
      crews[i].step(dt,t)
      if(crews[i].done)crews.splice(i,1)
    }
  }
  // Who still needs somebody, twice a second. Until then the dead are not
  // cleared away.
  look(t){
    const {sites,crews,sheets,arena}=this,{crowd}=arena
    for(const s of sites){
      s.hurt=s.dead=s.sheets=s.crews=0
      s.helped=false
      s.next=null
    }
    for(const c of crews)if(c.phase!==c.leaving){
      if(!c.onFoot)c.site.crews++
      if(c.phase===c.working)c.site.helped=true
    }
    if(sites.length&&crowd){
      let bodies=0
      for(const a of crowd.people){
        if(a.dead?!atRest(a):!needsHelp(a))continue
        const s=this.siteOf(a.p)
        if(!s)continue
        if(!this.reached(a.p)&&(!s.next||!a.dead&&(s.next.dead||isGrave(a))))s.next=a
        if(!a.dead){
          s.hurt++
          if(a.role==='civilian'&&!isGrave(a))this.rest(a)
          const {injury}=a,until=crowd.time+HOPE
          if(s.helped&&injury?.dies<until)injury.dies=until
          if(s.crews&&injury?.leaves<until)injury.leaves=until
        }else if(bodies++<BODIES){
          s.dead++
          a.deathAge=Math.min(a.deathAge,AGE)
        }
      }
      for(const sheet of sheets){const s=this.siteOf(sheet.p);if(s)s.sheets++}
    }
    for(const stray of this.strays)this.lookFor(stray,t)
    for(let i=sites.length-1;i>=0;i--){
      const s=sites[i]
      if(!s.crews&&(t>s.last+KEEP*(s.hurt?3:1)&&!s.sheets||!this.wanted(s)))sites.splice(i,1)
    }
  }
  // Down on one knee until it is their turn. Whoever is frightened gets up and
  // runs, see alarm() in the crowd.
  rest(a){
    if(a.partner||a.escort||a.panic>0||a.crossing||a.down>0||a.injury?.pause>0||a.act&&a.act!==MOOD.FALLEN)return
    for(const c of this.crews){
      if(!c.expects(a))continue
      if(!a.act){
        if(a.p.y<CURB)return
        begin(a,MOOD.FALLEN,RESTS,c.u.p)
      }
      a.wait=Math.max(a.wait,RESTS)
      // Only for a crew on the spot, or one ambulance after the other would come
      // to somebody whom nobody gets to.
      if(c.phase===c.working)a.limpUntil=Math.max(a.limpUntil,this.arena.crowd.time+RESTS)
      return
    }
  }
  // Whoever lies on a stretcher that was left behind needs another crew. If
  // none comes, they get up in the end, see suffer() in wounded.js.
  lookFor(stray,t){
    const {litter,rider}=stray
    if(!rider||rider.shroud)return
    if(rider.dead||!rider.cells.length||t>stray.since+ABANDONED){
      litter.clear()
      stray.rider=null
      return
    }
    const s=this.siteOf(litter.p)
    if(!s){this.report(litter.p);return}
    s.hurt++
    if(!this.reached(litter.p))s.next=litter
  }
  // Whether there is a crew that sees to whoever is here.
  reached(p){
    for(const c of this.crews)if(c.phase===c.working&&sq(c.u.p.x-p.x,c.u.p.z-p.z)<REACH*REACH)return true
    return false
  }
  // Ambulances for this incident. Those under a sheet can wait for the last.
  wanted(s){
    const least=s.crash&&!s.served?CRASH:1
    if(s.hurt+s.dead)return clamp(Math.ceil(s.hurt/3+s.dead/6),least,FLEET)
    return s.sheets||!s.served?least:0
  }
  // Out of sight things are cleared away once nobody is coming for them.
  tidy(){
    const eye=this.response.player?.eye
    const unseen=o=>eye&&sq(o.p.x-eye.x,o.p.z-eye.z)>75**2&&!inView(this.arena,o.p,.5)
    for(let i=this.sheets.length-1;i>=0;i--){
      const o=this.sheets[i]
      if((!this.siteOf(o.p)||this.sheets.length>SHEETS)&&!this.crews.some(c=>c.patient===o)&&unseen(o))this.removeSheet(o)
    }
    for(let i=this.strays.length-1;i>=0;i--){
      const {litter}=this.strays[i]
      if(this.siteOf(litter.p)||!unseen(litter))continue
      litter.clear()
      this.drop(litter.deck,litter.legs)
      this.strays.splice(i,1)
    }
  }

  // Whether an ambulance was called in this step. Every call searches the
  // streets around the incident, so there is one at most, and not too often.
  call(t){
    if(!this.sites.length||t<this.nextCall||this.onTheRoad()>=FLEET)return false
    let site=null
    for(const s of this.sites)if(s.due<=t&&s.crews<this.wanted(s)&&(!site||s.crews<site.crews||s.crash&&!site.crash))site=s
    if(!site)return false
    this.nextCall=t+RETRY
    // To somebody whom nobody there can reach. If no road leads to them, then
    // to the middle of it all.
    const p=site.next&&site.tries%2===0?site.next.p:site.p
    if(this.arena.reactor?.closed(p)||!berth(this.arena,site,p,target)){
      site.due=t+RETRY
      return false
    }
    const u=this.response.deploy('ambulance',target)
    if(u){
      site.tries=0
      site.crews++
      site.due=t+GAP
      this.crews.push(u.care=new Care(this,u,site))
    }else if(++site.tries%TRIES===0)site.due=t+PAUSE
    return true
  }
  onTheRoad(){
    let n=0
    for(const u of this.response.units)if(u.kind==='ambulance')n++
    return n
  }

  // ---- The dead

  nearestBody(p,home,range,except){
    let best=range*range,found=null
    for(const a of this.arena.crowd.people){
      if(!a.dead||a===except||!atRest(a)||sq(a.p.x-home.x,a.p.z-home.z)>range*range)continue
      const d=sq(a.p.x-p.x,a.p.z-p.z)
      if(d<best&&!this.crews.some(c=>c.tasks[0].body===a||c.tasks[1].body===a)){best=d;found=a}
    }
    return found
  }
  // The body goes, and a sheet lies there in its place.
  cover(a){
    const {people}=this.arena.crowd,i=people.indexOf(a)
    if(i<0)return
    const gear=newShroud(),d=a.fallDir??a.face
    gear.p.copy(a.p).addScaledVector(d,.3)
    gear.p.y=a.p.y
    gear.q.setFromAxisAngle(UP,Math.atan2(-d.x,-d.z))
    this.sheets.push({shroud:true,gear,p:gear.p})
    this.gear.push(gear)
    this.arena.crowd.remove(i)
    const site=this.siteOf(a.p)
    if(site)site.due=Math.max(site.due,this.arena.time+LATER)
  }
  nearestSheet(p,range){
    let best=range*range,found=null
    for(const o of this.sheets){
      const d=sq(o.p.x-p.x,o.p.z-p.z)
      if(d<best&&!this.crews.some(c=>c.patient===o)){best=d;found=o}
    }
    return found
  }
  removeSheet(o){
    const i=this.sheets.indexOf(o)
    if(i>=0)this.sheets.splice(i,1)
    this.drop(o.gear)
  }
  // A stretcher that another crew had to leave in the street.
  takeStray(p,range){
    const i=this.strays.findIndex(({litter})=>sq(litter.p.x-p.x,litter.p.z-p.z)<range*range)
    return i<0?null:this.strays.splice(i,1)[0]
  }
  drop(...things){
    for(const o of things){
      const i=this.gear.indexOf(o)
      if(i>=0)this.gear.splice(i,1)
    }
  }
}
// On the ground in the open, and through with the fall.
const atRest=a=>a.settled&&!a.airborne&&!a.indoor&&above(a.p)<3&&a.deathAge<11
