import {H} from './common.js'

// A solid stretch of wall defines a pyramid extending behind it from the
// eye. Cull only boxes completely enclosed by that pyramid. A damaged floor
// splits the wall, so even small openings continue to reveal street traffic.
export class Sightlines{
  constructor(){
    this.pool=[]
    this.count=0
  }
  add(axis,side,d,x,width,y,height){
    if(d<.24||d>105||Math.abs(x)>width*.5+36+d*2.9||height<3.6)return
    const index=this.count++, plane=this.pool[index]??={}
    plane.axis=axis
    plane.sign=side
    plane.depth=d
    plane.left=(x-width*.5+.37)/d
    plane.right=(x+width*.5-.37)/d
    plane.bottom=(y+.17)/d
    plane.top=(y+height-.17)/d
  }
  update(towers,eye){
    this.count=0
    for(const b of towers){
      if(!b.rows.length)continue
      const x=b.x-eye.x,z=b.z-eye.z
      const dx=Math.abs(x)-b.w*.5,dz=Math.abs(z)-b.d*.5
      if(dx>105||dz>105||dx<.24&&dz<.24)continue
      for(let f=0;f<b.rows.length;){
        if(b.rows[f].scar){f++;continue}
        const start=f
        while(f<b.rows.length&&!b.rows[f].scar)f++
        const y=b.base+start*H-eye.y,h=H*(f-start)
        this.add(0,Math.sign(x),dx+.18,z,b.d,y,h)
        this.add(1,Math.sign(z),dz+.18,x,b.w,y,h)
      }
    }
    return this
  }
  hidden(x,y,z,rx,ry=rx,rz=rx){
    for(let i=0;i<this.count;i++){
      const p=this.pool[i]
      const a=p.axis?z:x, r=p.axis?rz:rx
      const d=a*p.sign
      if(d-r<=p.depth)continue
      const cross=p.axis?x:z, half=p.axis?rx:rz
      if(cross-half<=p.left*d+Math.abs(p.left)*r||cross+half>=p.right*d-Math.abs(p.right)*r)continue
      if(y-ry>p.bottom*d+Math.abs(p.bottom)*r&&y+ry<p.top*d-Math.abs(p.top)*r)return true
    }
    return false
  }
}

