// Baked models by themselves on the open stage, for whoever is modelling them:
//   SHAPE=saloonShell+ MAT=20 COLOR=0x873230 node tools/gpu/run.mjs model [--only=model-front,model-near]
// SHAPE may be a list with commas: the models stand in a row. AT=.5 looks at
// half height, FAR=2 stands twice as far away. The size comes from the file.
// studio.mjs does the same for many people without a new browser every time.
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {modelList} from '../../src/game/model-file.js'

const folder=join(dirname(fileURLToPath(import.meta.url)),'../../src/assets/models')
// Small things stand on a street with a city around them. A barn or an airliner
// needs room for the camera: it stands on the grass between the two runways.
const street=[224,0,40],field=[0,0,1204],ROOMY=9
const views={front:[-.75,.35,-1.25],rear:[.8,.35,1.25],side:[-1.5,.12,0],top:[-.3,1.5,-.5],near:[-.38,.18,-.62]}
export function shapesOf(bytes,known=new Map()){
  for(const s of modelList(bytes)?.list.shapes??[])known.set(s.name,s)
  return known
}
// {count, put, shots}: `put` is code for lab.eval that sets the models up.
// `suffix` is what the page has added to their names.
export function staging({shapes=[],mat=0,color=0xb8b8b4,param=0,at=.5,far=1,suffix=''},known){
  let x=0
  const list=shapes.filter(name=>known.has(name)).map(name=>{
    const {size,range}=known.get(name),wide=size[0]*Math.max(1,range*2),place=x+wide*.5
    x+=wide+.25
    return {name:name+suffix,size,place}
  })
  const width=Math.max(.02,x-.25),tall=Math.max(.02,...list.map(m=>m.size[1])),deep=Math.max(.02,...list.map(m=>m.size[2]))
  const reach=Math.max(width,tall*1.7,deep)*far,stage=reach>ROOMY?field:street
  const middle=[stage[0],tall*.5+.06,stage[2]]
  const standing=list.map(({name,size,place})=>({name,size,p:[middle[0]+place-width*.5,size[1]*.5+.06,middle[2]]}))
  const put=`(()=>{
    const {arena}=run,far=o=>Math.hypot(o.p.x-${stage[0]},o.p.z-${stage[2]})>75
    if(!arena.stage){
      arena.objects=arena.objects.filter(o=>!o.vehicle||far(o))
      arena.cars=arena.cars.filter(far)
      arena.systems.push(arena.stage={name:'stage',list:[],draw(scene){
        for(const {name,size,p,color,mat,param} of this.list)scene.moving.add(name,vec(...p),vec(...size),undefined,color,mat,param)
      }})
      renderer.enter(arena)
    }
    arena.stage.list=${JSON.stringify(standing)}.map(m=>({...m,color:${Number(color)},mat:${Number(mat)},param:${Number(param)}}))
    return arena.stage.list.length
  })()`
  const y=.06+tall*at
  const shots=Object.entries(views).map(([name,[dx,dy,dz]])=>({shot:'model-'+name,
    eye:[stage[0]+dx*reach,Math.max(.1,y+dy*reach),stage[2]+dz*reach],target:[stage[0],y,stage[2]],fov:42}))
  return {count:list.length,put,shots,middle}
}
const known=new Map()
if(process.env.SHAPE&&existsSync(folder))
  for(const file of readdirSync(folder))if(file.endsWith('.bin'))shapesOf(new Uint8Array(readFileSync(join(folder,file))),known)
const {SHAPE='',MAT='0',COLOR='0xb8b8b4',PARAM='0',AT='.5',FAR='1'}=process.env
const own=staging({shapes:SHAPE.split(','),mat:MAT,color:COLOR,param:PARAM,at:Number(AT),far:Number(FAR)},known)
export const model=[{tick:1},{eval:own.put},...own.shots]
