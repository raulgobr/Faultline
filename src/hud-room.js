// Where the words of the HUD are, for texts that move over the screen and have to
// stay off them. Reading the layout of a page is slow, so it happens when one of
// them has changed its size, and once a second in case one has moved.
export const texts=['hud-score','hud-mode','response','mini','armor','player-state','loadout','craft',
  'prompts','toast','hints','collapse-note','banner','place','timer','tally','frame-meter']
const LASTS=1             // seconds

export function makeRoom(){
  const nodes=texts.map(id=>document.getElementById(id))
  let boxes=[],until=-Infinity,length=0,width=0,height=0
  if(globalThis.ResizeObserver){
    const changed=new ResizeObserver(()=>{until=-Infinity})
    for(const node of nodes)changed.observe(node)
  }
  // Is there a free place for `label` with its middle at x and its foot at y?
  // `side` is -1 when it ends at x instead, and 1 when it begins there.
  return (label,x,y,side,time)=>{
    if(time>=until||time<until-LASTS||label.textContent.length!==length){
      until=time+LASTS
      length=label.textContent.length
      width=label.offsetWidth
      height=label.offsetHeight
      boxes=nodes.map(node=>node.getBoundingClientRect()).filter(b=>b.width>0&&b.height>0)
    }
    const left=x+(side-1)*width*.5
    for(const b of boxes)if(left<b.right&&b.left<left+width&&y-height<b.bottom&&b.top<y)return false
    return true
  }
}
