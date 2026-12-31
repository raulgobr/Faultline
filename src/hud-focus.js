// Moves through a menu without a mouse, with the arrow keys or a gamepad: to the
// nearest thing in that direction, and round to the other end where there is none.
const USABLE='button:not([disabled]),input:not([disabled]),select:not([disabled])'
const WAYS={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}
const SIDEWAYS=3          // how much more a step to the side counts than one ahead
const TOUCHING=4          // pixels that two neighbours may overlap
const ROUND=1e5

const apart=(a0,a1,b0,b1)=>Math.max(b0-a1,a0-b1,0)
// `boxes` are the places on the screen, `from` is the number of the present one.
// Returns the number of the next, or `from` where that way ends.
export function neighbour(boxes,from,way){
  const [dx,dy]=WAYS[way],a=boxes[from]
  const search=shift=>{
    let best=from,least=Infinity
    boxes.forEach((b,i)=>{
      if(i===from)return
      const ahead=dx?(dx>0?b.left-a.right:a.left-b.right):dy>0?b.top-a.bottom:a.top-b.bottom
      if(ahead+shift<-TOUCHING)return
      const beside=dx?apart(a.top,a.bottom,b.top,b.bottom):apart(a.left,a.right,b.left,b.right)
      const off=dx?Math.abs(b.top+b.bottom-a.top-a.bottom):Math.abs(b.left+b.right-a.left-a.right)
      const cost=ahead+SIDEWAYS*beside+.05*off
      if(cost<least){least=cost;best=i}
    })
    return best
  }
  const next=search(0)
  return next===from&&dy?search(ROUND):next
}

const boxOf=node=>node.getBoundingClientRect()
// A step up or down goes from line to line. What stands at the end of a line counts
// with its whole width, or whoever comes down on the other side would step over it.
const lineOf=node=>node.closest('label,.tab-row')??node
function placeOf(node){
  const {left,right}=boxOf(lineOf(node)),{top,bottom}=boxOf(node)
  return {left,right,top,bottom}
}
const middle=node=>{
  const {left,right}=boxOf(node)
  return left+right
}
// Of all that stands in the line that was reached, what is nearest above or below.
function nearest(line,from){
  const at=middle(from),off=node=>Math.abs(middle(node)-at)
  return line.reduce((a,b)=>off(b)<off(a)?b:a)
}
export const reachable=root=>[...root.querySelectorAll(USABLE)].filter(node=>{
  const {width,height}=boxOf(node)
  return width>0&&height>0
})
// Keys and gamepad show where they are. The mouse needs no frame.
export function showFocus(on){
  if(document.body.classList.contains('steering')!==on)document.body.classList.toggle('steering',on)
}
export function focusOn(node){
  if(!node)return
  showFocus(true)
  node.focus({preventScroll:true})
  node.scrollIntoView?.({block:'nearest',inline:'nearest'})
}

// A slider or a list of options takes its next value.
function adjust(node,step){
  if(node.tagName==='SELECT'){
    const n=node.options.length
    if(!n)return false
    node.selectedIndex=(node.selectedIndex+step+n)%n
  }else if(node.type==='range')step>0?node.stepUp():node.stepDown()
  else return false
  for(const type of ['input','change'])node.dispatchEvent(new Event(type,{bubbles:true}))
  return true
}
// `way` is up, down, left, right or press. Returns whether anything happened. The
// shoulder buttons of a gamepad say next and previous, which only the console knows.
export function steer(root,way){
  if(way!=='press'&&!WAYS[way])return false
  const list=reachable(root),now=list.indexOf(document.activeElement)
  if(!list.length)return false
  if(now<0){
    focusOn(way==='up'?list.at(-1):list[0])
    return true
  }
  const node=list[now]
  if(way==='press'){
    if(!adjust(node,1))node.click()
    return true
  }
  const across=way==='left'||way==='right'
  if(across&&adjust(node,way==='right'?1:-1))return true
  const next=list[neighbour(list.map(across?boxOf:placeOf),now,way)]
  focusOn(across||next===node?next:nearest(list.filter(n=>lineOf(n)===lineOf(next)),node))
  return next!==node
}
