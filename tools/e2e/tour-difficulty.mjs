// The label, the saved choice and the difficulty of the live city must agree.
const limits={easy:[2,3,2],medium:[3,4,3],hard:[4,5,4]}
const current=()=>__tour.run()?.arena.difficulty
const selection=()=>{
  const choice=document.querySelector('#panel select[name="difficulty"]')
  if(!choice)return null
  const caps=['patrol','tank','fighter'].map(kind=>parseInt(document.getElementById(kind+'-limit')?.textContent,10))
  const saved=JSON.parse(localStorage.getItem('faultline.prefs.v1'))?.difficulty
  return {value:choice.value,label:choice.selectedOptions[0]?.textContent.trim(),saved,caps}
}

async function pause(hands){
  await hands.press('Escape')
  await hands.until(h=>h.screen==='pause',2500,'Escape did not pause')
}
async function choose(stage,menu,from,to){
  const {hands}=stage
  await hands.click('#'+menu+'-list [data-command="settings"]')
  await hands.until(h=>h.panel,2500,'Settings did not open')
  const before=await stage.ask(selection)
  stage.must(before?.value===from,'Settings shows '+from,JSON.stringify(before))
  await hands.choose('#panel select[name="difficulty"]',to)
  const picked=await stage.ask(selection)
  stage.check(picked.value===to&&picked.label.toLowerCase()===to&&picked.saved===to&&picked.caps.join()===limits[to].join(),
    to+' saved, limits '+picked.caps.join('/'),JSON.stringify(picked))
  if(to==='hard')await stage.shoot('settings')
  await hands.press('Escape')
  await hands.until(h=>!h.panel,2500,'Settings did not close')
}
async function check(stage,level,when){
  const actual=await stage.ask(current)
  stage.check(actual===level,level+' in the city '+when,'got '+actual)
}
async function change(stage,from,to){
  const {hands}=stage
  await pause(hands)
  await choose(stage,'pause',from,to)
  await hands.click('[data-command="resume"]')
  await hands.until(h=>h.screen==='playing',2500,'Resume did not continue')
  await hands.capture(0)
  await check(stage,to,'on resume')
}
async function ready(stage){
  await stage.wall(()=>stage.ask(()=>window.__e2e.playAt&&__tour.state()?.time>0),40,'No city to play in')
  await stage.hands.capture(0)
}
export async function difficulty(stage){
  const {hands}=stage
  stage.need(await stage.ask(current),'no difficulty setting')
  await check(stage,'easy','at first start')
  await pause(hands)
  await hands.click('#pause-list [data-command="menu"]')
  await hands.until(h=>h.screen==='menu',2500,'Main menu did not open')
  await choose(stage,'main','easy','medium')
  await hands.click('[data-command="free"]')
  await ready(stage)
  await check(stage,'medium','after Play sandbox')
  await change(stage,'medium','hard')
  stage.must(await stage.again(),'Restart starts a fresh city')
  await ready(stage)
  await check(stage,'hard','after Restart')
  await change(stage,'hard','easy')
}
