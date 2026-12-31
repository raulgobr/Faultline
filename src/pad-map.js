// The map in the hands of a gamepad: the left stick moves the marker, the cross goes
// from button to button, the shoulder buttons turn from one view to the next.
const FAST=380            // metres a second with the stick at the rim
const $=id=>document.getElementById(id)

// `steer(root,way)` moves the focus, see hud-focus.js.
export function mapControls(map,steer){
  const chart=()=>$('island')
  return {
    move(x,y){
      const {activeElement}=document,island=chart()
      if(activeElement!==island)island.focus({preventScroll:true})
      map.moveTo(map.x+x*FAST,map.z+y*FAST)
    },
    // On a button it is that button, anywhere else the player reappears.
    go(){
      const {activeElement}=document
      if(activeElement&&activeElement!==chart()&&$('city-map').contains(activeElement))steer($('city-map'),'press')
      else map.go()
    },
    close:()=>map.callbacks.close(),
    region(step){
      const views=[...document.querySelectorAll('[data-map-region]')].filter(a=>a.getClientRects().length)
      if(!views.length)return
      const now=views.findIndex(a=>a.getAttribute('aria-pressed')==='true')
      views[now<0?0:(now+step+views.length)%views.length].click()
    },
    steer:way=>steer($('city-map'),way)
  }
}
