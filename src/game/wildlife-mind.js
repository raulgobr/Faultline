import {NAMES} from './wildlife-kinds.js'
import {MEASURES} from './wildlife-pose.js'
import {blocked,clearWay,heat,placeNear,shoreNear,wrap,yawOf} from './wildlife-land.js'
import {flatAt} from './world.js'
import {part,rivals} from './wildlife-duel.js'

// What a group of animals does together. Calm, it grazes, moves on, drinks and
// rests. When something worries it, all heads go up; when it comes too close, all
// of them run the same way, away from it and never into water or over a cliff.
// Fire is worse than a player: with fire behind them they run past him.
const dist=(a,b,c,d)=>Math.hypot(a-c,b-d)
// What one of them says when it has seen somebody.
const ALARM={deer:'bark',roe:'bark',boar:'grunt',wolf:'growl'}
const STAG=NAMES.indexOf('stag')
const FAR=130         // metres from a danger at which a flight ends
const STILL={x:0,y:0,z:0}
const RINGS=[10,20,32,46,62,80]
const EIGHT=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)])

export class Mind{
  constructor(wild){
    Object.assign(this,{wild,land:wild.land,rng:wild.rng,noise:{x:0,y:0,z:0,k:0},news:0})
  }
  get time(){return this.wild.time}
  // How loud the player is, once a step: standing still he is nearly one of them.
  listen(){
    const {player}=this.wild,{noise}=this,{eye,velocity:v=STILL,craft}=player,speed=craft?Math.hypot(craft.velocity?.x??craft.velocity??0,craft.velocity?.z??0):Math.hypot(v.x,v.y,v.z)
    noise.x=eye.x;noise.y=eye.y;noise.z=eye.z
    noise.k=player.vanished?0:craft?1.7+Math.min(.8,speed*.03):speed<.5?.5:speed<4.5?.8:Math.min(1.7,.95+speed*.022)
  }
  think(g){
    const {time,rng}=this
    this.gather(g)
    g.next=time+1
    if(!g.alive)return
    const worry=this.fire(g)||this.near(g)||this.hunter(g)
    if(g.state==='flee')this.flight(g)
    else if(worry!=='flee')this[g.state==='watch'?'watch':g.tribe==='wolf'?'pack':g.tribe==='fox'?'stalk':g.tribe==='bear'?'bear':'calm'](g)
    g.next=time+(g.state==='flee'?.28:.55)+rng()*.12
  }
  gather(g){
    let x=0,z=0,n=0
    for(const a of g.members)if(!a.dead){x+=a.x;z+=a.z;n++}
    if(n){g.x=x/n;g.z=z/n}
    g.alive=n
    for(const a of g.members)a.fear=g.state==='calm'?0:1
  }
  // Which way the fire is. Its heat is felt a long way before it arrives.
  fire(g){
    const {wildfire}=this.wild.arena
    if(!wildfire?.burning&&!this.wild.hotTest)return null
    let hx=0,hz=0,most=heat(wildfire,g.x,g.z)*2
    for(let i=0;i<8;i++)for(let k=0;k<RINGS.length;k++){
      const [dx,dz]=EIGHT[i],r=RINGS[k],h=heat(wildfire,g.x+dx*r,g.z+dz*r)*(1.5-r*.014)
      hx+=dx*h;hz+=dz*h;most=Math.max(most,h)
    }
    if(most<.05)return null
    const l=Math.hypot(hx,hz)||1
    g.burning=this.time+4
    this.scatter(g,g.x+hx/l*24,g.z+hz/l*24,7,'fire')
    return 'flee'
  }
  near(g){
    const {noise,time}=this,d=Math.hypot(noise.x-g.x,noise.z-g.z,Math.max(0,noise.y-3-(g.members[0]?.y??0))),{nature}=g
    g.reach=d
    if(!noise.k)return null
    const least=g.members.reduce((n,a)=>a.dead?n:Math.min(n,dist(a.x,a.z,noise.x,noise.z)),Infinity),close=noise.y-(g.members[0]?.y??0)>30?d:Math.min(d,least)
    const run=nature.flee*noise.k*(g.burning>time?.22:1)*(g.duel?.55:1)*(g.tame??1)
    if(run&&close<run&&g.state!=='flee'){this.scatter(g,noise.x,noise.z,6+4*this.rng(),'player');return 'flee'}
    if(run&&close<run*1.25&&g.state==='flee'&&!(g.burning>time)){g.danger.x=noise.x;g.danger.z=noise.z;g.until=Math.max(g.until,time+3)}
    if(close<nature.notice*noise.k&&g.state==='calm'&&time>g.used&&g.tribe!=='bear'&&!g.duel){
      g.state='watch';g.until=time+4+4*this.rng();g.danger.x=noise.x;g.danger.z=noise.z;g.own=true
      if(ALARM[g.tribe]&&this.rng()<.4)this.voice(g,g.members[g.members.length-1],ALARM[g.tribe])
      return 'watch'
    }
    return null
  }
  // Hares run from the fox, deer from the wolves, and nobody waits for a bear.
  hunter(g){
    if(g.tribe==='wolf'||g.tribe==='bear'||g.state==='flee')return null
    for(const o of this.wild.awake){
      const fierce=o.tribe==='wolf'||g.tribe==='hare'&&o.tribe==='fox'||o.tribe==='bear'&&g.tribe!=='boar'
      if(!fierce||o===g||!o.alive)continue
      const d=dist(o.x,o.z,g.x,g.z),reach=o.charge>this.time?46:o.tribe==='bear'?18:o.tribe==='fox'?13:34
      if(d<reach){this.scatter(g,o.x,o.z,5+3*this.rng(),'hunter');return 'flee'}
    }
    return null
  }
  // All of them run from this place.
  scatter(g,x,z,seconds,why){
    const {time}=this,fresh=g.state!=='flee'
    g.danger.x=x;g.danger.z=z
    g.until=Math.max(fresh?0:g.until,time+seconds)
    if(!fresh)return
    g.state='flee';g.why=why;g.charge=0
    part(g)
    g.heading=yawOf(g.x-x,g.z-z)
    for(const a of g.members)if(!a.dead){a.mood='run';a.fear=1;a.start=time+this.rng()*(why==='fire'?.7:.32);a.lookX=x;a.lookZ=z}
    if(time-g.cried>5){
      g.cried=time
      this.wild.cry('animalFlee',g.x,g.members[0].y+.6,g.z,g.alive,{species:g.members[g.members.length-1].species,tribe:g.tribe,why,yaw:g.heading})
    }
    this.flight(g)
  }
  flight(g){
    const {time,land,rng}=this,away=yawOf(g.x-g.danger.x,g.z-g.danger.z),d=dist(g.x,g.z,g.danger.x,g.danger.z)
    // Near the danger straight away from it, later on along the way they have.
    const wish=g.heading+wrap(away-g.heading)*(d<45?.8:.35)
    g.heading=clearWay(land,g.x,g.z,wish,58,true,g.hand)
    const fx=-Math.sin(g.heading),fz=-Math.cos(g.heading)
    for(const a of g.members){
      if(a.dead)continue
      const m=MEASURES[a.kind],ahead=(a.x-g.x)*fx+(a.z-g.z)*fz,wide=(a.x-g.x)*fz-(a.z-g.z)*fx,room=g.nature.spread*.55
      a.mood='run'
      // Those at the sides come in, whoever was cut off runs after the others.
      a.goal=Math.hypot(ahead,wide)>room*2.6?yawOf(g.x+fx*30-a.x,g.z+fz*30-a.z):
        g.heading-(Math.abs(wide)>room?Math.sign(wide)*Math.min(.7,(Math.abs(wide)-room)*.09):0)+(a.seed-.5)*.16
      a.want=time<a.start?0:m.run*(.86+.12*a.seed)*(ahead>room*1.6?.8:ahead<-room*2?1.06:1)*(g.tired>12?.6:1)
      a.lookX=g.danger.x;a.lookZ=g.danger.z
    }
    if(time>g.until&&(d>FAR*(g.why==='hunter'?.4:.62)||time>g.until+9)){
      g.state='watch';g.until=time+5+rng()*5;g.own=false;g.used=time+14
      if(blocked(land.cost(g.x,g.z,false)))return
      g.spot=placeNear(land,g.x,g.z,22,rng,g.like)??{x:g.x,z:g.z}
    }
  }
  // Heads up. They walk out of the way of somebody who stays.
  watch(g){
    const {time,rng,noise}=this
    if(g.own){g.danger.x=noise.x;g.danger.z=noise.z}
    for(const a of g.members)if(!a.dead){
      a.lookX=g.danger.x;a.lookZ=g.danger.z
      a.mood='look'
      a.want=0
      const m=MEASURES[a.kind],off=Math.abs(wrap(yawOf(a.lookX-a.x,a.lookZ-a.z)-a.yaw))
      if(a.speed<.1&&off>1.9&&a.seed>.3)a.goal=a.aim=yawOf(a.lookX-a.x,a.lookZ-a.z)+(a.seed-.5)*1.4
      if(!g.own&&a.speed>m.trot)a.want=m.trot*.8
    }
    if(time<g.until)return
    const {nature}=g,still=g.own&&g.reach<nature.notice*noise.k*.95
    g.state='calm';g.used=time+(still?9:16)*(.7+rng()*.6)
    for(const a of g.members){a.busy=0;a.fear=0}
    if(still&&rng()<.7){this.goOn(g,yawOf(g.x-noise.x,g.z-noise.z));g.task='move'}
  }
  goOn(g,yaw=null){
    const {rng,land}=this,{home}=g
    let to=null
    if(yaw!==null){const w=clearWay(land,g.x,g.z,yaw,40,false,g.hand);to=placeNear(land,g.x-Math.sin(w)*34,g.z-Math.cos(w)*34,14,rng,g.like)}
    to??=placeNear(land,home.x,home.z,home.reach,rng,g.like)
    if(to){g.spot=to;g.task='move';g.till=this.time+70;g.pace=1}
  }
  calm(g){
    const {time,rng,land}=this,{nature}=g
    if(time>g.till){
      const dice=rng()
      if(dice<nature.rest&&g.task==='graze'){g.task='rest';g.till=time+60+rng()*70}
      else if(dice<nature.rest+.25&&nature.drinks&&g.task!=='drink'){
        const shore=shoreNear(land,g.x,g.z,95)
        if(shore){g.spot=shore;g.task='drink';g.till=time+45+rng()*25;g.pace=1}
        else this.goOn(g)
      }
      else if(g.task==='graze')this.goOn(g)
      else{g.task='graze';g.till=time+45+rng()*60;g.spot={x:g.x,z:g.z}}
      for(const a of g.members)a.busy=Math.min(a.busy,time+rng()*5)
    }
    if(g.task==='move'&&dist(g.x,g.z,g.spot.x,g.spot.z)<nature.spread*.7+2){g.task='graze';g.till=time+50+rng()*70}
    if(g.tribe==='deer'&&!rivals(this,g)&&time>g.howl)this.bellow(g)
    g.members.forEach((a,i)=>{if(!a.dead&&!a.duel)this.one(g,a,i)})
  }
  voice(g,a,voice,kind='animalCall'){if(!a.dead)this.wild.cry(kind,a.x,a.y+MEASURES[a.kind].tall,a.z,1,{species:a.species,tribe:g.tribe,voice,pitch:.92+.16*a.seed})}
  // A stag tells the whole valley that this is his herd.
  bellow(g){
    const {time,rng}=this,a=g.members[0]
    g.howl=time+55+rng()*80
    if(a.dead||a.kind!==STAG||a.speed>.4||g.task==='rest'||g.task==='drink')return
    a.mood='roar';a.want=0;a.busy=time+3.6
    this.voice(g,a,'bellow')
  }
  // One animal of a calm group.
  one(g,a,i){
    const {time,rng,land}=this,m=MEASURES[a.kind],{nature,spot}=g
    if(a.mood==='roar'&&time<a.busy)return
    if(g.task==='move'||g.task==='drink'){
      // In a loose line behind the first one, or side by side along the shore.
      let tx=spot.x,tz=spot.z
      if(g.task==='drink'){const k=(i-(g.members.length-1)/2)*nature.near*.62;tx+=-(spot.dz??0)*k;tz+=(spot.dx??0)*k}
      else if(i){const b=g.members[i-1-(i>1&&a.seed>.5?1:0)];tx=b.dead?spot.x:b.x+Math.sin(b.yaw)*nature.near*1.1;tz=b.dead?spot.z:b.z+Math.cos(b.yaw)*nature.near*1.1}
      const d=dist(a.x,a.z,tx,tz)
      if(d>(g.task==='drink'?1.0:nature.near*.8)){
        a.goal=clearWay(land,a.x,a.z,yawOf(tx-a.x,tz-a.z),Math.min(14,d+3),g.task==='drink',a.hand)
        a.want=d>nature.near*4?m.trot*.8:m.walk*g.pace*(.9+.25*a.seed)
        a.mood='go'
      }else{
        a.want=0
        if(g.task==='drink'){a.goal=a.aim=yawOf(spot.dx,spot.dz);a.mood=time>a.busy?'drink':'look';a.sip=1;if(time>a.busy+9*a.seed+5)a.busy=time+2+rng()*4}
      }
      return
    }
    a.sip=0
    if(time<a.busy){
      if(a.want>0&&dist(a.x,a.z,a.toX,a.toZ)<.8){a.want=0;a.mood='graze';a.busy=time+6+rng()*14}
      return
    }
    const dice=rng()
    // A hare sits up, and whoever grazes near two fighting stags looks at them.
    if(m.hops&&a.want===0&&dice>.8){a.mood='rise';a.busy=time+2.5+rng()*4;return}
    if(g.duel&&dice<.3){a.want=0;a.mood='look';a.busy=time+3+rng()*4;a.lookX=g.duel.x;a.lookZ=g.duel.z;return}
    if(g.task==='rest'){a.want=0;a.mood=dice<.3?'doze':'rest';a.busy=time+20+rng()*30;return}
    if(a.mood==='graze'&&dice<.42){a.mood='look';a.busy=time+2+rng()*4;a.lookX=a.x+(rng()-.5)*60;a.lookZ=a.z+(rng()-.5)*60;return}
    if(dice<.78||dist(a.x,a.z,spot.x,spot.z)>nature.spread*1.5){
      const p=placeNear(land,dist(a.x,a.z,spot.x,spot.z)>nature.spread?spot.x:a.x,dist(a.x,a.z,spot.x,spot.z)>nature.spread?spot.z:a.z,dist(a.x,a.z,spot.x,spot.z)>nature.spread?nature.spread*.7:5,rng)
      if(p){
        a.toX=p.x;a.toZ=p.z
        a.goal=yawOf(p.x-a.x,p.z-a.z)
        a.want=m.walk*(m.hops?1.6:.62+.3*a.seed);a.mood='sniff';a.busy=time+12
        return
      }
    }
    a.want=0;a.mood='graze';a.busy=time+7+rng()*15
  }
  // Wolves keep near a herd of deer, look at it, run at it now and then, and sing at night.
  pack(g){
    const {time,rng,land,wild}=this
    if(wild.night>.5&&time>g.howl){
      g.howl=time+28+rng()*45
      if(g.members[0].speed<1)g.sing=time+7
    }
    if(g.sing>time){
      g.members.forEach((a,i)=>{
        if(a.dead||time<g.sing-7+i*.9)return
        a.want=0
        if(a.mood!=='howl'){a.mood='howl';if(i<4)this.voice(g,a,'howl',i?'animalCall':'howl')}
      })
      return
    }
    const prey=wild.groups.reduce((best,o)=>o.tribe==='deer'&&dist(o.x,o.z,g.x,g.z)<(best?dist(best.x,best.z,g.x,g.z):420)?o:best,null)
    if(!prey||g.charge<0&&time<g.till)return this.calm(g)
    const d=dist(prey.x,prey.z,g.x,g.z)
    if(g.charge>time){
      this.follow(g,prey.x,prey.z,m=>m.run*.86)
      if(d<14)g.charge=time
      return
    }
    if(time>(g.bold??=time+60+rng()*90)&&d<135){g.bold=time+110+rng()*120;g.charge=time+7;return}
    if(d>112||d<70){
      const k=(d<70?1.15:.88)*Math.max(70,Math.min(105,d))/d
      this.follow(g,prey.x+(g.x-prey.x)*k,prey.z+(g.z-prey.z)*k,m=>d>170?m.trot:m.walk*1.15)
    }else{
      g.spot={x:g.x,z:g.z};g.task='rest'
      g.members.forEach(a=>{if(a.dead||time<a.busy)return;a.want=0;a.mood=rng()<.4?'look':rng()<.6?'rest':'sniff';a.lookX=prey.x;a.lookZ=prey.z;a.busy=time+6+rng()*12})
    }
  }
  // One behind the other, each in the track of the one before.
  follow(g,x,z,pace){
    const {land}=this
    let last=null
    for(const a of g.members){
      if(a.dead)continue
      const m=MEASURES[a.kind],tx=last?last.x+Math.sin(last.yaw)*1.9:x,tz=last?last.z+Math.cos(last.yaw)*1.9:z,d=dist(a.x,a.z,tx,tz)
      a.mood='go';a.goal=clearWay(land,a.x,a.z,yawOf(tx-a.x,tz-a.z),Math.min(26,d+4),false,g.hand)
      a.want=last&&d<1.2?last.speed*.8:pace(m)*(last&&d>5?1.35:1)
      last=a
    }
  }
  // The fox trots alone along its round and tries for a hare.
  stalk(g){
    const {time,rng,wild}=this,a=g.members[0],m=MEASURES[a.kind]
    if(time>(g.bold??0)){
      const prey=wild.awake.find(o=>o.tribe==='hare'&&dist(o.x,o.z,a.x,a.z)<62)
      if(prey){
        g.charge??=0
        const h=prey.members.find(b=>!b.dead),d=h?dist(h.x,h.z,a.x,a.z):99
        if(!h||g.chase&&time>g.chase){g.bold=time+45+rng()*60;g.chase=0;return}
        const last=d<15
        if(last&&!g.chase)g.chase=time+6
        a.mood=last?'run':'sniff'
        a.goal=clearWay(this.land,a.x,a.z,yawOf(h.x-a.x,h.z-a.z),12,false,g.hand)
        a.want=g.chase?m.run*.93:d<30?m.walk*.75:m.trot
        return
      }
    }
    if(g.task==='move'&&time<g.till){g.pace=m.trot/m.walk*.9}
    else if(this.mousing(g,a))return
    this.calm(g)
  }
  // It hears a mouse in the grass, stands quite still and dives on it from above.
  mousing(g,a){
    const {time,rng}=this
    if(time>(g.mouse??=time+4+rng()*12)){
      g.mouse=time+16+rng()*30;g.dive=time+1.5+rng()
      a.mood='look';a.want=0;a.busy=g.dive+3.5
      a.lookX=a.x-Math.sin(a.yaw)*3;a.lookZ=a.z-Math.cos(a.yaw)*3
    }else if(g.dive&&time>g.dive){
      g.dive=0
      a.vy=3.5;a.speed=2.1;a.want=.05;a.mood='dive'
    }else if(a.mood==='dive'&&!a.hover&&!a.vy){a.want=0;a.mood='graze'}
    return time<a.busy&&(g.dive||a.mood==='dive')
  }
  // The bear walks along the brook. Who comes too close is warned once.
  bear(g){
    const {time,noise,wild,rng}=this,a=g.members[0],{player}=wild,d=dist(a.x,a.z,noise.x,noise.z),low=noise.y-a.y<3.2&&!player.craft&&!player.vanished
    if(g.charge>time){
      a.mood='run';a.goal=a.aim=yawOf(noise.x-a.x,noise.z-a.z);a.want=d<2?0:MEASURES[a.kind].run*.72
      if(d<2.5&&low){wild.paw(a);g.charge=0;g.used=time+45;this.scatter(g,noise.x,noise.z,5,'player')}
      else if(!low||d>24)g.charge=0
      return
    }
    if(d<17&&low&&time>g.used){
      if(!g.warned||time-g.warned>9){g.warned=time;this.voice(g,a,'growl')}
      a.want=0;a.mood='look';a.lookX=noise.x;a.lookZ=noise.z;a.goal=a.aim=yawOf(noise.x-a.x,noise.z-a.z)
      if(d<8.5&&time-g.warned>1.1)g.charge=time+3.5
      return
    }
    // It stands up to see who is there, and then does not care.
    if(a.mood==='rise'&&time<a.busy)return
    if(d<g.nature.notice*Math.max(.8,noise.k)*.75&&d>19&&low&&time>(g.rose??0)){
      g.rose=time+38+rng()*40
      a.want=0;a.mood='rise';a.busy=time+5+rng()*2;a.lookX=noise.x;a.lookZ=noise.z;a.goal=a.aim=yawOf(noise.x-a.x,noise.z-a.z)
      return
    }
    if(d<g.nature.notice*noise.k*.7&&low&&a.speed<.3&&rng()<.5){a.mood='look';a.lookX=noise.x;a.lookZ=noise.z;a.busy=time+2;return}
    this.calm(g)
  }
}
export const onRoad=(x,z)=>!!flatAt(x,z)
