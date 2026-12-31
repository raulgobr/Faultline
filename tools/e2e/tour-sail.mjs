// The motor boat at the southern quay: get in, sail round the point and ram a
// pier of the western bridge at full speed.
import {Wheel} from './tour-wheel.mjs'

const SOUTH=234.4 // metres, the edge of the quay is at 236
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
export async function boat(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>'craft' in __tour.run().player),'nothing can be driven yet')
  const ship=await stage.ask(moored,'motorboat')
  stage.need(ship,'no motor boat at a quay')
  await hands.jumpTo(ship.p[0]+3,SOUTH-5)
  await stage.wait(1.3)
  const step=await hands.reachSpot([ship.p[0],0,SOUTH],{near:2})
  if(!step.arrived)stage.note('only '+step.left.toFixed(1)+' m from the edge of the quay')
  await hands.aim([ship.p[0],ship.p[1]+1,ship.p[2]],150)
  await stage.shoot('quay')
  await hands.press('KeyZ')
  const on=await hands.reach(s=>s.craft,1500,'').catch(()=>null)
  stage.must(on,'got into the motor boat with Z')
  stage.note('steering a '+on.craft.name)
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
  await hands.press('KeyZ')
  const out=await hands.reach(s=>!s.craft,1500,'').catch(()=>null)
  stage.check(out,'Z lets the player out')
  await stage.wait(1)
  stage.check((await stage.state()).eye[1]>0,'dry, above the water')
}
