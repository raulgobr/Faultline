// A gamepad that only exists inside the page: sticks, triggers and buttons in the
// city, on the map and in the menu.
// Numbers of the buttons in the standard layout.
const A=0,Y=3,RT=7,BACK=8,START=9
const press=async(stage,button,seconds=.12)=>{
  await stage.ask(n=>__tour.button(n,1),button)
  await stage.wait(seconds)
  await stage.ask(n=>__tour.button(n,0),button)
  await stage.wait(.1)
}
// By the clock of the page. Y held for more than 260 ms opens the wheel instead, and
// on a busy computer the way there and back takes longer than that.
const tap=async(stage,button)=>{
  await stage.ask(n=>new Promise(done=>{
    __tour.button(n,1)
    setTimeout(()=>{__tour.button(n,0);done()},120)
  }),button)
  await stage.wait(.1)
}
export async function pad(stage){
  const {hands}=stage
  await hands.jumpTo(10.5,101.5)
  await stage.wait(1)
  await stage.ask(()=>__tour.plug())
  await stage.wait(.4)
  const a=await stage.state()
  await stage.ask(()=>__tour.axes(.9,0,0,0))
  await stage.wait(1)
  await stage.ask(()=>__tour.axes(0,0,.8,0))
  const b=await stage.state()
  await stage.wait(.8)
  await stage.ask(()=>__tour.axes(0,0,0,0))
  const c=await stage.state()
  stage.check(stage.distance(a.eye,b.eye)>1.5,'the left stick walks, '+stage.distance(a.eye,b.eye)+' m',stage.distance(a.eye,b.eye)+' m')
  stage.check(Math.abs(c.yaw-b.yaw)>.3,'the right stick turns, '+Math.abs(c.yaw-b.yaw).toFixed(1)+' rad','by '+Math.abs(c.yaw-b.yaw).toFixed(2))
  const {time,weapon}=await stage.state()
  await press(stage,RT,.5)
  stage.check((await stage.events(time,'shoot')).length,'the right trigger fires')
  await tap(stage,Y)
  stage.check((await stage.state()).weapon!==weapon,'Y takes the next tool')
  await press(stage,A)
  const up=await stage.until(s=>s.eye[1]>c.eye[1]+.4,1.5,'')
  stage.check(up,'A jumps')
  await menus(stage)
}
async function menus(stage){
  const {hands}=stage,button=(n,value)=>stage.ask(([n,value])=>__tour.button(n,value),[n,value])
  // The city stands still behind a page, so this waits by the clock.
  const push=async n=>{
    await button(n,1)
    await new Promise(done=>setTimeout(done,160))
    await button(n,0)
    await new Promise(done=>setTimeout(done,160))
  }
  await push(BACK)
  stage.check(await hands.until(h=>h.map,2500,'').catch(()=>null),'Back opens the map')
  await stage.shoot('map')
  await push(BACK)
  await hands.until(h=>!h.map,2500,'Back did not close the map')
  await push(START)
  stage.check(await hands.until(h=>h.screen==='pause',2500,'').catch(()=>null),'Start pauses')
  await stage.shoot('pause')
  await push(START)
  stage.check(await hands.until(h=>h.screen==='playing',2500,'').catch(()=>null),'and goes on')
  await stage.ask(()=>__tour.unplug())
}
