import {vec,rot,TAU,MAT as M} from '../common.js'
import {stone} from './quarry-models.js'
import {BENCH,CORES,DEEP,MUCK,PITCH,ROWS,TONGUE,TONGUE_ROWS} from './quarry-plan.js'

// The face of the quarry. In front of the solid hillside stand slabs of rock, eight
// metres wide and ten high. Every slab is a member of a structure, so shots, blasts and
// the earthquake break it out like everything else in the city. What it turns into is
// up to quarry-falls.js. Behind a slab that is gone the fresh rock shows.
export const GREY=[0x8b887f,0x827f78,0x7a7873,0x918b80,0x858479,0x79786f]
export const FRESH=[0xb3ada0,0xaaa69b,0xbab2a2]
export const RUBBLE=0x8f8a80
const TURNS={south:0,west:-TAU/4,north:TAU/2,east:TAU/4}
const LOT=28                      // slabs in one structure
const WAVE=1.5                    // metres that the great face swings out and back
const GRAVEL=292,YARD=297         // see render/materials/plant.js and quarry.js there
export const faceName=k=>'qrFace'+'ABCD'[k%4]

// The place of every slab in a row: the middle of its foot, in the world.
export function slabsOf(row){
  const n=Math.round((row.to-row.from)/PITCH),along=row.look==='south'||row.look==='north'
  return Array.from({length:n},(_,i)=>{
    const at=row.from+(i+.5)*PITCH
    return along?vec(at,row.level*BENCH,row.at):vec(row.at,row.level*BENCH,at)
  })
}
// The back of a slab stays where it is. The farther its front comes out, the deeper it is.
function slab(rng,id,p,turn,wave){
  const wide=.98+rng()*.2,high=.93+rng()*.13,q=rot(0,turn+(rng()-.5)*.1),k=Math.floor(rng()*4)
  const out=wave+(rng()-.5)*1.3,deep=(DEEP+.5+out)/DEEP,at=p.clone().add(vec(0,0,out).applyQuaternion(q))
  const thick=DEEP*deep*.92,inside=vec(0,BENCH*.5*high,-thick*.5-.35).applyQuaternion(q).add(at)
  return {id,parts:[stone(faceName(k),GREY[Math.floor(rng()*GREY.length)],{x:at.x,y:at.y,z:at.z,q,k:[wide,high,deep]})],
    hulls:[{p:inside,s:vec(PITCH*.99,BENCH*high-.2,thick),q}],mass:820,hp:210+rng()*90,joint:0,whole:true,brittle:true}
}
// The slabs of some rows as structures of twenty at the most.
function stand(kit,key,rows,swing=0){
  const all=rows.flatMap(row=>slabsOf(row).map((p,i)=>({p,id:row.key+'#'+i,turn:TURNS[row.look],wave:swing*Math.sin((p.x+p.z)*.047+row.level*2)*WAVE})))
  for(let i=0;i<all.length;i+=LOT){
    const some=all.slice(i,i+LOT),o=some[0].p.clone().lerp(some.at(-1).p,.5)
    kit.structure({name:'Rock face',category:'structure',role:'rock',key:key+i/LOT,x:o.x,y:0,z:o.z,yaw:0,
      members:some.map(({p,id,turn,wave})=>slab(kit.rng,id,vec(p.x-o.x,p.y,p.z-o.z),turn,wave))})
  }
}
function core(kit,[x0,x1,y0,y1,z0,z1],top=GRAVEL){
  const at=[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0]
  kit.solid(kit.box(...at,0x8a857b,M.CONCRETE)).param=top
  // Of gravel only the upper side is drawn. What shows between two slabs is dark rock.
  kit.box(at[0],at[1]-.05,at[2],at[3]-.1,at[4],at[5]-.1,0x5f5b55,M.CONCRETE)
}
// Mounds of broken rock at the foot, solid in three steps.
export function muck(p,turn,{name='qrMuck',k=1,color=RUBBLE,id='muck'}={}){
  const q=rot(0,turn),hulls=[[13.6,1.2,8.2,.6],[10,1.1,5.8,1.7],[5.4,.9,3,2.7]].map(([w,h,d,y])=>
    ({p:vec(0,y*k,0).applyQuaternion(q).add(p),s:vec(w*k,h*k,d*k),q}))
  return {id,parts:[stone(name,color,{x:p.x,y:p.y,z:p.z,q,k:[k,k,k]})],hulls,mass:420,hp:700,joint:0,whole:true,brittle:true}
}
// Boulders that have come to rest between the face and the kerb: the big ones roll when
// something hits them.
function litter(kit){
  const {rng}=kit,lump=(x,y,z,s)=>stone('qrBoulder'+'ABC'[Math.floor(rng()*3)],tone(),{x,y,z,q:rot(rng()*TAU,rng()*TAU,0),k:[s,s*.9,s]})
  const tone=()=>GREY[Math.floor(rng()*GREY.length)]
  for(let i=0;i<26;i++){
    const north=i<17,s=.9+rng()*1.1,x=north?716+rng()*298:1016.3+rng(),z=north?-1632.4-rng()*1.3:-1630+rng()*180
    kit.prop('boulder',x,z,vec(s*.86,s*.76,s*.86),[lump(0,s*.38,0,s)],rot(0,rng()*TAU))
  }
  for(const row of ROWS)for(const p of slabsOf(row)){
    if(row.level&&rng()<.45)continue
    const q=rot(0,TURNS[row.look])
    for(let i=0;i<2;i++){
      const s=.25+rng()*.55,at=vec((rng()-.5)*PITCH,0,.5+rng()*2.4).applyQuaternion(q).add(p)
      kit.fixed(Object.assign(lump(at.x,at.y+FOOT+s*.2,at.z,s),{cosmetic:true}))
    }
  }
}
const FOOT=.2
export function rocks(kit){
  for(const c of CORES)core(kit,c)
  core(kit,TONGUE.core,YARD)
  const ends=ROWS.filter(row=>/^[ws]/.test(row.key))
  for(const row of ROWS)if(!ends.includes(row))stand(kit,row.key,[row],1)
  stand(kit,'ends',ends)
  stand(kit,'tongue',TONGUE_ROWS)
  kit.structure({name:'Broken rock',category:'structure',role:'muck',key:'muck',x:0,y:0,z:0,yaw:0,
    members:MUCK.map(([x,z,turn],i)=>muck(vec(x,.2,z),turn,{id:'muck'+i,name:i%2?'qrMuckB':'qrMuck'}))})
  litter(kit)
}
