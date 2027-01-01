// The window over the game: Map, Career, Statistics and, in the free sandbox, Sandbox. To
// the player it is one window, opened and closed by Tab. In the page it is two: the map in
// #city-map, behind which the city goes on, and the dialog #console for the other pages,
// see console.js. Both have the same frame and the same head, and main.js turns from one to
// the other, see openPage().
const fmt=new Intl.NumberFormat('en-US')
// Keys of older versions. Each leads to its page, and no text names them.
const keys={KeyM:'map',KeyO:'career',KeyI:'career',KeyB:'statistics',KeyU:'sandbox'}
export const pageOf=code=>keys[code]
// Missions and upgrades used to be pages of their own.
const former={missions:'career',upgrades:'career'}
export const pageNamed=name=>former[name]??name

// On the title page there is no city, and the switches belong to the free sandbox.
const there={
  map:arena=>!!arena&&!arena.score?.ended,
  career:()=>true,
  statistics:arena=>!!arena,
  sandbox:arena=>arena?.score?.mode==='sandbox'
}
export const isOffered=(page,arena)=>!!there[page]?.(arena)

// Marks the open page in one of the two heads and hides the pages that are not to be had.
export function fillHead(head,page,arena,career){
  for(const tab of head.querySelectorAll('[data-page]')){
    tab.hidden=!isOffered(tab.dataset.page,arena)
    tab.setAttribute('aria-selected',String(tab.dataset.page===page))
  }
  const points=head.querySelector('.window-points')
  points.hidden=!career
  if(career)points.innerHTML=`<b>${fmt.format(career.points)}</b> points`
}
// The page to the left (-1) or to the right (1), and round to the other end.
export function pageBeside(head,page,step){
  const list=[...head.querySelectorAll('[data-page]')].filter(tab=>!tab.hidden).map(tab=>tab.dataset.page)
  return list[(list.indexOf(page)+step+list.length)%list.length]
}
