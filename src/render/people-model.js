import {REST,restTurns} from '../game/crowd-bones.js'
import {GREY} from '../game/crowd-manner.js'
import {unfit} from '../game/crowd-trades.js'

// The bodies in src/assets/people.bin and people.json. One vertex is 24 bytes:
//   0  position, 3 x int16 over 2.2 m, then the finish of its surface (FINISH)
//   8  normal, 3 x int8, one byte spare
//   12 uv, 2 x uint16 over 0..1
//   16 four bones, 4 x uint8, and their weights, 4 x uint8 that add up to 255
export const VERTEX=24,REACH=2.2
export const FINISH={PLAIN:0,SKIN:1,HAIR:2,COAT:3,LEGS:4,SHOES:5,EYES:6,GEAR:7}
// Who wears what. The file names its models after the work people do.
const WORK={patrol:['officer'],apc:['trooper','soldier'],truck:['soldier','trooper'],engine:['firefighter'],ambulance:['medic']}
// What the models of civilians have on, and who of them is old.
const CLOTHES={consultant:'suit',manager:'suit',designer:'tee',teacher:'dress',retiree:'coat',runner:'hoodie',
  engineer:'tee',courier:'jacket',student:'hoodie',pensioner:'tee'}
const OLD=new Set(['retiree','pensioner'])
// The clothes that crowd-outfit.js has in mind for somebody.
const wish=({suit},{drape,torso})=>suit?'suit':drape==='skirt'?'dress':drape??(torso==='blouse'?'tee':torso)

// How a broad or slim build widens the bones: the trunk from the hips, which
// have to go on fitting the legs, up to the chest, and arms and legs.
const BROAD=[0,.5,1,.3,0,0,0,0,0,0,0,0,0,0,0,0,0]
const LONG=[0,0,0,0,0,1,1,0,1,1,0,1,1,0,1,1,0]
const TIP=[1,2,3,4,4,6,7,7,9,10,10,12,13,13,15,16,16]
// Texels per model in the table of rest poses: the place of every bone and
// whether it is a long one, then its direction and its share of BROAD.
export const REST_TEXELS=34

const triples=list=>Array.isArray(list)&&list.length===17&&list.every(p=>p.length===3&&p.every(Number.isFinite))
// Colours come as '#rrggbb' or as numbers.
const colour=c=>typeof c==='string'?parseInt(c.replace('#',''),16):c
const channels=c=>[c>>16&255,c>>8&255,c&255]
const blend=(a,b,t)=>channels(a).reduce((sum,v,i)=>sum<<8|Math.round(v+(channels(b)[i]-v)*t),0)
const apart=(a,b)=>Math.hypot(...channels(a).map((v,i)=>v-channels(b)[i]))
// The tones of the models are true to life. The one that comes closest to the
// tone from the wardrobe is pulled this far towards it.
const PULL=.35
// Numbers of one person that stay the same for ever, one for each body.
const chance=(seed,i)=>{const x=Math.sin(seed*127.1+i*311.7)*43758.5453;return x-Math.floor(x)}

export class Library{
  // `json` as parsed, `data` an ArrayBuffer or a view of one.
  constructor(json,data){
    this.data=data instanceof Uint8Array?data:new Uint8Array(data)
    this.models=json.models.map((m,index)=>{
      const joints=[m.joints,json.joints].find(triples)??REST
      return {index,name:m.name,role:m.role??'civilian',woman:m.sex==='female',width:m.width??.4,clothes:CLOTHES[m.name],old:OLD.has(m.name),
        skin:colour(m.colors?.skin),wear:this.uniform(m),joints,turns:restTurns(joints),lods:this.levels(m)}
    })
    this.kinds=new Map()
  }
  // A uniform keeps the colours that it was painted for.
  uniform({role='civilian',colors:c}){
    return role==='civilian'||!c?.coat?null:{coat:colour(c.coat),legs:colour(c.trousers??c.coat),shoes:colour(c.shoes??c.coat)}
  }
  rests(){
    const out=new Float32Array(this.models.length*REST_TEXELS*4)
    this.models.forEach(({joints},m)=>joints.forEach((p,i)=>{
      const way=joints[TIP[i]].map((v,k)=>v-p[k]),n=1/(Math.hypot(...way)||1),o=(m*REST_TEXELS+i)*4
      out.set([...p,LONG[i]],o)
      out.set([...way.map(v=>v*n),BROAD[i]],o+17*4)
    }))
    return out
  }
  levels({name,lods}){
    const {length}=this.data
    return lods.map(({vertices:[at,count],indices:[first,n]},k)=>{
      if(at%4||first%2||at+count*VERTEX>length||first+n*2>length||count>65536||n%3)throw Error(`People model ${name}, level ${k}: bad range`)
      return {vertices:at,count,indices:first,triangles:n/3}
    })
  }
  // The models for one kind of work. Somebody of the other sex in the right
  // clothes is better than somebody in the wrong ones.
  among(role,woman){
    const key=role+woman
    let list=this.kinds.get(key)
    if(!list){
      const civilians=this.models.filter(m=>m.role==='civilian')
      const pool=[...(WORK[role]??[role]).map(name=>this.models.filter(m=>m.role===name)),civilians,this.models].find(l=>l.length)
      const fit=pool.filter(m=>m.woman===woman)
      this.kinds.set(key,list=fit.length?fit:pool)
    }
    return list
  }
  // The same person always gets the same body. The outfit remembers it.
  choose(look,role,style){
    if(look.library!==this){
      const list=this.among(role,!!look.woman),{skin}=style,tones=this.models.filter(m=>m.skin!==undefined)
      const cost=new Map(list.map(m=>[m,this.unlike(m,look,style)]))
      look.library=this
      look.body=list.reduce((a,b)=>cost.get(b)<cost.get(a)?b:a).index
      look.complexion=tones.length?blend(tones.reduce((a,b)=>apart(b.skin,skin)<apart(a.skin,skin)?b:a).skin,skin,PULL):skin
    }
    return look.body
  }
  // How little a body suits somebody. A suit is a must, the rest is a matter
  // of taste and chance, so that a street shows every body.
  unlike(m,look,style){
    const {clothes}=m,wanted=wish(style,look)
    return (clothes&&(clothes==='suit')!==(wanted==='suit')||unfit(style,clothes)?9:clothes===wanted?0:.45)+
      (m.old===(style.hair===GREY)?0:.8)+(m.skin===undefined?0:apart(m.skin,style.skin)/300)+1.1*chance(look.seed+look.turn,m.index)
  }
}
