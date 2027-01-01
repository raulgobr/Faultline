import {clamp} from './common.js'
import {TREAD} from './country-cover-kinds.js'

// Where the plants of the open country lie flat: a map of half metres that repeats
// itself every 128 m and is kept around the player. The first two bytes of a
// place are the way that things lie there, the third how flat, the fourth how
// scorched. Rows `from` to `to` have changed since the renderer last looked.
const {size:SIZE,step:STEP}=TREAD,MASK=SIZE-1
const BLOCK=16                 // half metres that the map moves at a time
const byte=v=>v<0?0:v>255?255:Math.round(v)

export class Tread{
  constructor(){
    this.size=SIZE
    this.data=null
    this.from=this.to=0
    this.x=this.z=0            // middle of the part that holds, in half metres
    this.fresh=null            // called with the ends of every part that has come in, in metres
  }
  touch(row){
    if(this.to<=this.from){this.from=row;this.to=row+1;return}
    if(row<this.from)this.from=row
    if(row>=this.to)this.to=row+1
  }
  // Keeps the map around a place. What comes in at one side was left behind at
  // the other and has to be wiped first.
  follow(x,z){
    const i=Math.round(x/STEP/BLOCK)*BLOCK,j=Math.round(z/STEP/BLOCK)*BLOCK,half=SIZE/2,{x:u,z:v}=this
    if(this.data&&i===u&&j===v)return
    const all=!this.data||Math.abs(i-u)>=half||Math.abs(j-v)>=half
    this.data??=new Uint8Array(SIZE*SIZE*4)
    this.x=i
    this.z=j
    if(all){this.clear(i-half,i+half,j-half,j+half);return}
    if(i>u)this.clear(u+half,i+half,j-half,j+half)
    else if(i<u)this.clear(i-half,u-half,j-half,j+half)
    if(j>v)this.clear(i-half,i+half,v+half,j+half)
    else if(j<v)this.clear(i-half,i+half,j-half,v-half)
  }
  clear(i0,i1,j0,j1){
    this.wipe(i0,i1,j0,j1)
    this.fresh?.(i0*STEP,i1*STEP,j0*STEP,j1*STEP)
  }
  wipe(i0,i1,j0,j1){
    const {data}=this
    for(let j=j0;j<j1;j++){
      const row=j&MASK
      this.touch(row)
      for(let i=i0;i<i1;i++){
        const k=(row*SIZE+(i&MASK))*4
        data[k]=data[k+1]=128
        data[k+2]=data[k+3]=0
      }
    }
  }
  // Something passed over (x, z) on its way (dx, dz) and left things flat within
  // `radius` metres. Without a way they fall outwards, as in a blast.
  press(x,z,radius,dx,dz,much=1,scorch=0){
    if(!this.data)return
    const r=radius/STEP,u=x/STEP,v=z/STEP,half=SIZE/2
    if(Math.abs(u-this.x)+r>half||Math.abs(v-this.z)+r>half)return
    const long=Math.hypot(dx,dz),{data}=this
    for(let j=Math.floor(v-r);j<=v+r;j++){
      const row=j&MASK
      let hit=false
      for(let i=Math.floor(u-r);i<=u+r;i++){
        const a=i+.5-u,b=j+.5-v,away=Math.sqrt(a*a+b*b)
        if(away>r)continue
        const k=(row*SIZE+(i&MASK))*4,share=clamp((1-away/r)*2.2,0,1),flat=share*much*255
        if(scorch){const c=byte(share*scorch*255);if(c>data[k+3]){data[k+3]=c;hit=true}}
        if(flat<=data[k+2]*.8)continue
        const wx=long>.01?dx/long:a/Math.max(away,.5),wz=long>.01?dz/long:b/Math.max(away,.5)
        data[k]=byte(128+wx*120);data[k+1]=byte(128+wz*120)
        data[k+2]=Math.max(data[k+2],byte(flat))
        hit=true
      }
      if(hit)this.touch(row)
    }
  }
}
