// Listen where the actual X key sends the chosen point to the player. The arc
// cutter needs no lead, so a point can be matched to the exact aircraft or
// rocket even with two in formation. Take the bearings before the view turns.
function watch(){
  const {arena:{response},player}=__tour.run(),{focus,eye}=player
  const log=__tour.locks={presses:0,tracked:0,lost:0,incoming:0}
  let first
  player.focus=function(point,dt,steady){
    const pressed=dt===undefined
    if(pressed)log.presses++
    if(log.presses===1){
      if(pressed){
        first=response.units.find(u=>u.kind==='helicopter'&&point.distanceTo(u.p)<.01)
        log.helicopter=first?.order
      }else if(!first||!point||point.distanceTo(first.p)>.01)log.lost++
      else{
        log.tracked++
        if(response.missiles.some(m=>m.homing&&!m.struck&&m.p.distanceTo(eye)<640))log.incoming++
      }
    }
    if(pressed&&log.presses===2){
      const live=response.missiles.filter(m=>m.homing&&!m.struck&&m.unit?.kind==='fighter').map(m=>{
        const out=m.p.clone().sub(eye),distance=out.length()
        const closing=player.velocity.clone().sub(m.v).dot(out)/distance
        return {m,distance,eta:distance/closing,out:out.normalize()}
      }).filter(a=>a.eta>0&&Number.isFinite(a.eta)).sort((a,b)=>a.eta-b.eta)
      const next=live[0]
      log.salvo=live.length
      log.rival=first?.hp>0&&!first.leaving&&first.p.distanceTo(eye)<198
      if(next){
        log.range=Math.round(next.distance)
        log.behind=next.out.dot(player.dir)<0
        log.rank=live.findIndex(a=>point.distanceTo(a.m.p)<.01)+1
      }
      player.focus=focus
      focus.call(this,point,dt,steady)
      log.aimed=next?.out.dot(player.dir)>.9999
      return
    }
    return focus.call(this,point,dt,steady)
  }
}

export async function missile(stage){
  const {hands,driver}=stage
  // Over the runway, high enough that the first helicopter outranks ground
  // vehicles. Let it see us throughout the fighters' approach.
  await hands.jumpTo(120,740,'air')
  await hands.hold(['ShiftLeft','Space'],0,()=>stage.until(s=>s.eye[1]>175,6,'Could not climb above the airfield'))
  await hands.equip(2)
  await stage.stars(3)
  await stage.until(Boolean,12,'No helicopter in sight',()=>__tour.run().arena.response.units.some(u=>u.kind==='helicopter'))
  await stage.ask(watch)
  const read=()=>__tour.locks
  await driver.keyDown('KeyX')
  const start=await stage.ask(read)
  stage.must(start.helicopter,'X picked a helicopter',JSON.stringify(start))
  await stage.stars(6)
  await stage.until(Boolean,14,'No F-16 launched a missile',()=>__tour.run().arena.response.missiles.length)
  await hands.press('KeyT')
  const held=await stage.until(log=>log.incoming>=2&&log.salvo>=2,3,'No overlapping missile warnings',()=>({
    ...__tour.locks,salvo:__tour.run().arena.response.missiles.filter(m=>m.homing&&!m.struck).length
  }))
  stage.must(!held.lost,'held the same helicopter through '+held.incoming+' frames under attack',JSON.stringify(held))
  await driver.keyUp('KeyX')
  // Look down. The rockets are approaching from above, behind the camera.
  await hands.face((await stage.state()).yaw,-1.546,0)
  await driver.keyDown('KeyX')
  const end=await stage.ask(read)
  stage.must(end.presses===2&&!end.lost&&end.rival&&end.behind&&end.salvo>=2&&end.range>380,
    'the first of several inbound missiles approached from behind with the helicopter still in range',JSON.stringify(end))
  stage.check(end.rank===1&&end.aimed,'fresh X turned to the first to arrive at '+end.range+' m',JSON.stringify(end))
  await hands.frame()
  await stage.shoot('incoming')
  await driver.keyUp('KeyX')
}
