// Which square metres of the painted ground have been dug up, for the shaders
// and for the software renderer. Every square of 16 m that holds a crater has a
// page of 17 by 17 texels: one for each square metre, and a last row and column
// for the corners behind them. A table in the first rows says which page belongs
// to which square, so the map reaches over the whole world and stays small. The
// table is folded: its lower half lies beside the upper one.
//   red, green  the two triangles of the square metre are gone
//   blue        depth of the damage at its corner
// See excavated() in render/materials/ground.js for the other end.
export const PAGES={size:1024,table:128,squares:256,page:17,across:60,left:128,top:156}
const {size,table,squares,page,across,left,top}=PAGES
const seat=(u,v)=>((v%table)*size+Math.floor(v/table)*squares+u)*4
const MOST=across*Math.floor((size-table)/page)

export class CraterMap{
  constructor(){
    this.data=null
    this.count=0
  }
  clear(){
    this.data?.fill(0)
    this.count=0
  }
  // Rows from the top that hold anything, so that no more has to be uploaded.
  get rows(){return table+page*Math.ceil(this.count/across)}
  // Where the page of the square (i,j) begins in `data`, or -1 if it has none.
  // The squares are counted from the middle of the world.
  pageOf(i,j){
    const u=i+left,v=j+top
    if(!this.data||u<0||v<0||u>=squares||v>=squares)return -1
    const k=seat(u,v),n=this.data[k]+this.data[k+1]*256-1
    return n<0?-1:((table+Math.floor(n/across)*page)*size+n%across*page)*4
  }
  // The same, but a square without a page gets one as long as there are any.
  open(i,j){
    this.data??=new Uint8Array(size*size*4)
    const old=this.pageOf(i,j),u=i+left,v=j+top
    if(old>=0||this.count>=MOST||u<0||v<0||u>=squares||v>=squares)return old
    const k=seat(u,v),n=++this.count
    this.data[k]=n&255
    this.data[k+1]=n>>8
    return this.pageOf(i,j)
  }
  covers(x,z){
    const i=Math.floor(x),j=Math.floor(z),at=this.pageOf(i>>4,j>>4)
    return at>=0&&!!this.data[at+((j&15)*size+(i&15))*4+Number(x-i+z-j>1)]
  }
}
