import {vec} from '../../src/game/common.js'
import {Arena} from '../../src/game/arena.js'
import {Physics} from '../../src/game/physics.js'
import {createSystems,hearSystems} from '../../src/game/systems.js'

// Dynamo Flats with a player at `eye`, ready to go up: boom() breaks the first dome and
// skips the countdown, run(seconds,look) goes on from there. A run is over eight seconds
// after the blast, see ending.js. Most tests look at what comes later, and only with `ends`
// it does end.
export async function blast(t,eye,{craft=null,areas=['power'],ends=false}={}){
  await Physics.ready()
  const heard=[]
  const a=new Arena('free',(kind,p,size,dir,obj)=>{
    heard.push(kind)
    if(a.listeners)hearSystems(a,kind,p,size,dir,obj)
  },false,{areas})
  const player={eye,dir:vec(1,0,0),velocity:vec(),arrival:0,grounded:false,craft,orient(){},respawn(){}}
  a.response={hp:100,lastHurt:-9,units:[],hidden:false,fixed:-1,level:2,fix(n){this.level=n},report(n){this.points=n},step(){},dispose(){}}
  createSystems(a,player)
  if(!ends)for(const list of ['systems','listeners'])a[list]=a[list].filter(system=>system!==a.ending)
  t.after(()=>{a.response=null;a.dispose()})
  const {reactor}=a,input={origin:eye,dir:player.dir,weapon:0,fire:false}
  const run=(seconds,look)=>{for(let i=0;i<Math.round(seconds*60);i++){a.step(1/60,input);if(look?.()===false)return}}
  return {a,reactor,player,heard,run,boom(){
    reactor.event('blast',reactor.cooling.domes[0].p.clone().setY(9),17)
    run(.2)
    reactor.left=.01
    run(1/60)
  }}
}
