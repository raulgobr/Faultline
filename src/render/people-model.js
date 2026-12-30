import {REST,restTurns} from '../game/crowd-bones.js'

// The bodies in src/assets/people.bin and people.json. One vertex is 24 bytes:
//   0  position, 3 x int16 over 2.2 m, then the finish of its surface (FINISH)
//   8  normal, 3 x int8, one byte spare
//   12 uv, 2 x uint16 over 0..1
//   16 four bones, 4 x uint8, and their weights, 4 x uint8 that add up to 255
export const VERTEX=24,REACH=2.2
export const FINISH={PLAIN:0,SKIN:1,HAIR:2,COAT:3,LEGS:4,SHOES:5,EYES:6,GEAR:7}
// Who wears what. The file names its models after the work people do.
const WORK={civilian:['civilian'],patrol:['patrol','police','officer'],apc:['soldier','apc','trooper'],truck:['soldier','apc','trooper'],
  engine:['engine','firefighter','fire'],ambulance:['ambulance','paramedic','medic']}

const triples=list=>Array.isArray(list)&&list.length===17&&list.every(p=>p.length===3&&p.every(Number.isFinite))
export class Library{
  // `json` as parsed, `data` an ArrayBuffer or a view of one.
  constructor(json,data){
    this.data=data instanceof Uint8Array?data:new Uint8Array(data)
    this.textures=json.textures??[]
    this.models=json.models.map((m,index)=>{
      const joints=[m.joints,json.joints].find(triples)??REST
      return {index,name:m.name,role:m.role??'civilian',woman:m.sex==='female'||m.sex==='woman'||m.sex==='f',
        height:m.height??1.75,texture:m.texture??0,joints,turns:restTurns(joints),lods:this.levels(m)}
    })
    this.kinds=new Map()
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
      const names=WORK[role]??[role]
      const all=this.models.filter(m=>names.includes(m.role)||names.includes(m.name))
      const pool=all.length?all:this.models.filter(m=>m.role==='civilian')
      const fit=pool.filter(m=>m.woman===woman)
      this.kinds.set(key,list=fit.length?fit:pool.length?pool:this.models)
    }
    return list
  }
  // The same person always gets the same body. The outfit remembers it.
  choose(look,role){
    if(look.library!==this){
      const list=this.among(role,!!look.woman)
      look.library=this
      look.body=list[Math.floor((look.turn*.5+.5)*list.length*.9999)].index
    }
    return look.body
  }
}
