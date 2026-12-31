// The motor boat and freighter leave the south quay. The armed cutter casts off
// from Fort Calder and fires across the channel.
import {Wheel} from './tour-wheel.mjs'
import {CENTRAL,WEST} from '../../src/game/world.js'
import {quarterAt} from '../../src/game/navigation.js'

const moored=craft=>{
  const {arena}=__tour.run(),b=(arena.boats??[]).find(b=>b.craft===craft&&b.afloat!==false)
  return b?{...__tour.thing(b),craft:b.craft}:null
}
// The pier of this bridge that is nearest to the boat, and how sound it is.
const pier=k=>{
  const {arena,player}=__tour.run(),from=player.craft?.obj.p??player.eye,b=arena.bridges.find(b=>b.k===k)
  const u=b.units.filter(u=>u.role==='pier').sort((a,b)=>Math.hypot(a.p.x-from.x,a.p.z-from.z)-Math.hypot(b.p.x-from.x,b.p.z-from.z))[0]
  return {p:[u.p.x,u.p.y,u.p.z],condition:u.condition,standing:!!u.standing}
}
const drivable=()=>'craft' in __tour.run().player
// To the edge of the quay beside a vessel, and aboard with Z.
async function board(stage,vessel,label){
  const {hands}=stage,fort=vessel.craft==='cutter',[x,,z]=vessel.p
  const quay=fort?[WEST.right-2,0,z]:[x,0,CENTRAL.bottom-1.6]
  if(fort)stage.check(quarterAt(quay[0],z)?.id==='fort'&&Math.abs(x-WEST.right)<10,'the cutter waits at Fort Calder')
  await hands.jumpTo(quay[0]+(fort?-5:3),quay[2]+(fort?3:-5))
  await stage.wait(1.3)
  const step=await hands.reachSpot(quay,{near:2})
  if(!step.arrived)stage.note('only '+step.left.toFixed(1)+' m from the edge of the quay')
  await hands.aim([vessel.p[0],vessel.p[1]+1,vessel.p[2]],150)
  if(label)await stage.shoot(label)
  await hands.press('KeyZ')
  const on=await hands.reach(s=>s.craft,1500,'').catch(()=>null)
  stage.must(on?.craft.craft===vessel.craft,'got aboard with Z, steering a '+on?.craft.name,'wanted a '+vessel.craft)
  return on.craft
}
async function goAshore(stage){
  await stage.hands.press('KeyZ')
  stage.check(await stage.hands.reach(s=>!s.craft,1500,'').catch(()=>null),'Z lets the player out')
}
export async function boat(stage){
  const {hands}=stage
  stage.need(await stage.ask(drivable),'nothing can be driven yet')
  const small=await stage.ask(moored,'motorboat')
  stage.need(small,'no motor boat at a quay')
  await board(stage,small,'quay')
  const wheel=new Wheel(stage)
  // Along the quay, round the south-western point and north to the bridge.
  for(const [i,[x,z]] of [[-60,266],[-232,268],[-288,226]].entries()){
    const how=await wheel.to([x,0,z],{near:26,seconds:20,boost:true})
    if(how!=='there'){stage.note('leg '+(i+1)+': '+how);break}
    if(!i)await stage.shoot('sailing')
  }
  stage.check(wheel.metres>40,'sailed '+Math.round(wheel.metres)+' m at up to '+Math.round(wheel.fastest*3.6)+' km/h')
  const before=await stage.state(),was=await stage.ask(pier,1)
  if(!stage.check(before.craft,'still at the helm'))return
  await wheel.to(was.p,{near:1,seconds:16,boost:true,stop:c=>c.hp<before.craft.hp*.985})
  await stage.shoot('rammed')
  await stage.wait(.6)
  const now=await stage.state(),is=await stage.ask(pier,1)
  stage.check(!now.craft||now.craft.hp<before.craft.hp*.985,'the boat took damage at the pier',
    'still at '+Math.round(now.craft?.hp)+' of '+Math.round(before.craft.hp)+', '+Math.round(Math.hypot(now.eye[0]-was.p[0],now.eye[2]-was.p[2]))+' m from it')
  // A pier shrugs off a motor boat. Only a ship breaks one.
  stage.note('pier at '+Math.round(is.condition*100)+' %')
  if(!now.craft){stage.note('the boat was lost');return}
  await goAshore(stage)
  await stage.wait(1)
  stage.check((await stage.state()).eye[1]>0,'dry, above the water')
}

export async function ship(stage){
  const {hands}=stage
  stage.need(await stage.ask(drivable),'nothing can be driven yet')
  const big=await stage.ask(moored,'freighter'),grey=await stage.ask(moored,'cutter')
  stage.need(big&&grey,'no ships at a quay')
  // 4200 tonnes gather way slowly.
  const helm=await board(stage,big),wheel=new Wheel(stage)
  await wheel.to([helm.p[0]+helm.forward[0]*150,0,helm.p[2]+26],{near:20,seconds:16,boost:true,patience:9})
  stage.check(wheel.metres>=8,'sailed '+Math.round(wheel.metres)+' m, '+(wheel.fastest*3.6).toFixed(0)+' km/h after 16 s')
  await stage.shoot('freighter')
  await goAshore(stage)
  const bridge=await board(stage,grey,'cutter'),{time}=await stage.state(),own=new Wheel(stage)
  await own.to([bridge.p[0]+30,0,bridge.p[2]+bridge.forward[1]*60],{near:12,seconds:7,boost:true})
  stage.check(own.metres>=8,'the cutter sailed '+Math.round(own.metres)+' m')
  // Out over the water. The gun follows the crosshair.
  await hands.face(-Math.PI/2,.02,250).catch(()=>{})
  await stage.wait(1)
  await hands.fire(0,()=>stage.wait(1.2))
  await stage.shoot('gun')
  const shots=(await stage.events(time,'rifle')).filter(e=>e.of==='boat').length
  stage.check(shots>=4,'the deck gun fired '+shots+' shells')
  await goAshore(stage)
}
