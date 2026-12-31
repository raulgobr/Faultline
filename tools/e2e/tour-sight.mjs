// The vision mask: stand in the dust of a tower that has just come down, and
// compare what can be seen with it and without it.
import {clarity} from './tour-image.mjs'

// The avenue beside the first tower north of the plaza, and a point inside it.
const avenue=[3,62],tower=[25.5,12,31.4]
const THICK=.4 // from here on the display recommends the mask
const HIDDEN=.55 // share of the detail in clear air that is left in thick dust

export async function mask(stage){
  const {hands}=stage
  stage.need((await stage.state()).mask!==null,'no vision mask')
  await hands.jumpTo(...avenue)
  await stage.wait(1.4)
  await hands.face(0,.03)
  const clear=clarity((await stage.shoot('clear')).image)
  const floors=await stage.fell(tower,{seconds:12})
  stage.must(floors>0,'a tower came down',floors+' floors')
  const dust=await stage.until(d=>d>THICK,12,'',()=>__tour.dust())
  if(!stage.check(dust,'dust reached the player'))stage.note('strongest '+(await stage.ask(()=>__tour.dust())).toFixed(2))
  // Its first wisps hide nothing yet. Wait for the thick of it.
  await hands.face(0,.03)
  for(let looks=0;looks<8&&clarity(await stage.peek()).detail>clear.detail*HIDDEN;looks++)await stage.wait(.7)
  // The cloud nearly stands still in slow motion, so the pictures compare.
  await hands.press('KeyT')
  const before=clarity((await stage.shoot('dust')).image)
  await hands.press('KeyN')
  const on=await hands.reach(s=>s.mask&&(s.visor===null||s.visor>.99),1800,'').catch(()=>null)
  stage.check(on,'N puts the mask on')
  await hands.frame(4)
  const worn=clarity((await stage.shoot('mask')).image)
  await hands.press('KeyN')
  const off=await hands.reach(s=>!s.mask&&!(s.visor>.01),1800,'').catch(()=>null)
  stage.check(off,'N takes it off')
  await hands.frame(4)
  const after=clarity((await stage.shoot('without')).image)
  // The cloud thins out all the time. The clearer of the two is the fair rival.
  const rival={contrast:Math.max(before.contrast,after.contrast),detail:Math.max(before.detail,after.detail)}
  stage.note('detail '+[clear,before,worn,after].map(c=>c.detail).join(' / ')+', contrast '+[clear,before,worn,after].map(c=>c.contrast).join(' / ')+
    ', brightness '+[clear,before,worn,after].map(c=>Math.round(c.mean)).join(' / ')+' (clear air / dust / mask / dust)')
  stage.check(before.detail<clear.detail*.7,'the dust hides the street')
  stage.check(worn.detail>rival.detail*1.35,'the mask shows more detail',worn.detail+' against '+rival.detail)
  stage.check(worn.contrast>rival.contrast*1.1,'and more contrast',worn.contrast+' against '+rival.contrast)
}
