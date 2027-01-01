// What the player chooses with the keys 1 to 7. TOOLS in common.js keeps its ten
// entries, since models, cooldowns, prices and sounds go by their numbers, and so does
// `player.weapon`. A slot names the entries behind it: close combat has four of them.
export const SLOTS=[
  {id:'impulse',name:'Impulse',icon:'impulse',tools:[0]},
  {id:'cutter',name:'Arc cutter',icon:'cutter',tools:[1]},
  {id:'well',name:'Gravity well',icon:'well',tools:[2]},
  {id:'meteor',name:'Meteor',icon:'meteor',tools:[3]},
  {id:'gun',name:'Machine gun',icon:'auto',tools:[4]},
  {id:'blades',name:'Close combat',icon:'katana',tools:[5,6,7,8]},
  {id:'charges',name:'Charges',icon:'charges',tools:[9]}
]
export const slotOf=weapon=>SLOTS.findIndex(slot=>slot.tools.includes(weapon))
// The tool that the key of a slot brings. The key of the slot in hand goes on to its
// next tool. `last` remembers by slot what was in hand there before.
export function toolOf(slot,weapon,last=[]){
  const tools=SLOTS[slot]?.tools
  if(!tools)return weapon
  const at=tools.indexOf(weapon)
  return at<0?last[slot]??tools[0]:tools[(at+1)%tools.length]
}
