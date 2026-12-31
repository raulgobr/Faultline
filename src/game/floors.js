// Boards, sand, aprons and low decks that lie on the pavement of the shores, a
// little higher than it. Whoever walks there stands on them instead of in them.
// Anything taller than one step is a wall, see crowd-solids.js.
const SQUARE=8,LOW=.24,LEAST=1.2
export const STEP=.6
const key=(i,j)=>i*4096+j

export class Floors{
  constructor(){this.squares=new Map()}
  // `a` is a flat piece of ground, {left,right,top,bottom} its outline.
  add({p,s,q},{left,right,top,bottom}){
    const y=p.y+s.y*.5
    if(y<LOW||y>STEP||q&&Math.abs(q.x)+Math.abs(q.z)>.01||right-left<LEAST||bottom-top<LEAST)return
    const floor={left,right,top,bottom,y}
    for(let i=Math.floor(left/SQUARE);i<=Math.floor(right/SQUARE);i++)
      for(let j=Math.floor(top/SQUARE);j<=Math.floor(bottom/SQUARE);j++){
        const list=this.squares.get(key(i,j))
        list?list.push(floor):this.squares.set(key(i,j),[floor])
      }
  }
  // The height of the highest one under a place, or 0.
  at(x,z){
    const list=this.squares.get(key(Math.floor(x/SQUARE),Math.floor(z/SQUARE)))
    let y=0
    if(list)for(let i=0;i<list.length;i++){
      const f=list[i]
      if(f.y>y&&x>f.left&&x<f.right&&z>f.top&&z<f.bottom)y=f.y
    }
    return y
  }
}
