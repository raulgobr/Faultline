// Until 0.16.0 there were 14 upgrades with up to five levels each, 1,811,000 points for all
// of them. Seven have taken their place, and what was spent on the old ones comes back,
// once for every save. This table of old prices is only for that.
const CHEAP=[6000,12000,25000,50000],FAIR=[8000,18000,38000,75000],DEAR=[10000,25000,55000,110000,200000]
const PAID={
  impulse:DEAR.slice(0,4),cutter:FAIR.slice(0,3),well:DEAR.slice(0,3),charges:FAIR,armor:DEAR,flight:FAIR,
  meteor:DEAR.slice(0,3),barrel:CHEAP,shells:FAIR,blades:CHEAP.slice(0,3),repair:CHEAP,grapple:CHEAP.slice(0,3),hull:FAIR,loader:FAIR
}
// These names went on. In a save that has been paid back they are steps of the new ones.
const STAYED=new Set(['impulse','cutter','well','charges','armor','flight'])

// The points that come back for `owned`, and what is left of it.
export function payBack(owned,settled){
  const left={}
  let back=0
  for(const [id,level] of Object.entries(owned)){
    if(!Object.hasOwn(PAID,id)||settled&&STAYED.has(id))left[id]=level
    else for(const price of PAID[id].slice(0,level))back+=price
  }
  return {back,left}
}
