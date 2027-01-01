// The three scenes in which frame rates are measured: a walk along a street, a tower that comes
// down and a fight at five stars. The play test and rate.mjs share them, so that the numbers of
// one can be held against those of the other. They use only keys that older builds know too.
import {pause} from './wait.mjs'

// Points inside two towers at the plaza, and the pavement between them.
export const north=[25.5,37.5,31.4],south=[20,8,124.4],corner=[10.5,101.5]
const until=async(end,action)=>{while(Date.now()<end)await action()}

export async function street(hands,seconds){
  const end=Date.now()+seconds*1000
  await hands.driver.keyDown('KeyW')
  try{
    for(let turn=0;Date.now()<end;turn++){
      await hands.turn([.9,-.5,1.1,-1.5][turn%4],0,700)
      await pause(Math.min(900,Math.max(0,end-Date.now())))
    }
  }finally{await hands.driver.keyUp('KeyW')}
}
// Bolts into the tower until its floors come off. Returns how many did.
export async function fell(stage,target,seconds){
  const {hands}=stage,end=Date.now()+seconds*1000,{counts}=await stage.state()
  const lost=async()=>(await stage.state()).counts.floors-counts.floors
  await hands.equip(1)
  for(let bolts=0;bolts<8&&Date.now()<end-2500;bolts++){
    await hands.aim(target,bolts?0:150)
    await hands.shots(1)
    if(bolts&&await lost()>=4)break
  }
  await until(end,()=>pause(50))
  return lost()
}
// Bursts at whoever is nearest, always on the move. Returns the most enemies that were there
// at once: a fight against nobody says nothing.
export async function fight(stage,seconds){
  const {hands}=stage,end=Date.now()+seconds*1000
  let most=0
  await hands.equip(5)
  for(let i=0;Date.now()<end;i++){
    await hands.driver.keyDown(i%2?'KeyA':'KeyD')
    try{
      await hands.follow(()=>{
        const {arena,player}=__tour.run(),near=arena.response.units.filter(u=>u.hp>0)
          .sort((a,b)=>a.p.distanceToSquared(player.eye)-b.p.distanceToSquared(player.eye))[0]
        return near?[near.p.x,near.p.y,near.p.z]:null
      },null,120)
      await hands.fire(650)
      most=Math.max(most,(await stage.state()).units)
      await pause(Math.min(350,Math.max(0,end-Date.now())))
    }finally{await hands.driver.keyUp(i%2?'KeyA':'KeyD')}
  }
  return most
}
