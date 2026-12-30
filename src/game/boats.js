import {part,ID,MAT as M} from './common.js'
import {FAR} from './far-shore.js'

// Harbour traffic. A boat needs no simulation: its place on a closed course
// follows from the clock, so the vertex stage and the wake in the water
// shader read the same four numbers.
//   x = cx + ax sin(p)   z = cz + az sin(turns p + lead)   p = rate t + start
// `half` holds half the length and half the beam of the hull.
export const courses=[
  {kind:'ferry',cx:0,ax:240,cz:300,az:22,turns:2,lead:0,rate:.024,start:.4,half:[21,5.2]},
  {kind:'launch',cx:-375,ax:88,cz:235,az:110,turns:1,lead:Math.PI/2,rate:.062,start:2.1,half:[9,2.4]},
  {kind:'tug',cx:375,ax:86,cz:-265,az:130,turns:1,lead:Math.PI/2,rate:.030,start:4.4,half:[10,3.6]},
  {kind:'ferry',cx:375,ax:84,cz:180,az:140,turns:1,lead:-Math.PI/2,rate:.042,start:1.2,half:[21,5.2]}
]
// Writes x, z and the velocity in metres per second for every boat.
export function boatsAt(time,out=new Float32Array(courses.length*4)){
  for(const [i,c] of courses.entries()){
    const p=c.rate*time+c.start,q=c.turns*p+c.lead
    out[i*4]=c.cx+c.ax*Math.sin(p)
    out[i*4+1]=c.cz+c.az*Math.sin(q)
    out[i*4+2]=c.ax*c.rate*Math.cos(p)
    out[i*4+3]=c.az*c.rate*c.turns*Math.cos(q)
  }
  return out
}

// Bow along +X, water line at y -3.6. The alpha channel names the course.
const SEA=-3.6,WHITE=0xe4e0d4
export const BOAT_CODE=1000
export function boatParts(){
  const out=[]
  for(const [i,c] of courses.entries()){
    const add=(x,y,z,w,h,d,color,shape='box',style=FAR.BLANK)=>
      out.push({...part(x,SEA+y,z,w,h,d,color,M.FAR,ID,shape,style+.5),canyon:-BOAT_CODE-i})
    if(c.kind==='ferry'){
      const hull=i?0x7c3a26:0x1e3f3c
      add(0,.9,0,42,3.4,10.4,hull,'drum');add(0,2.5,0,42.4,.4,10.8,WHITE,'drum')
      add(0,4.0,0,31,2.8,9.2,WHITE,'box',FAR.CABIN);add(0,5.5,0,33,.25,9.8,0x9aa3a3)
      add(0,6.8,0,24,2.5,7.6,WHITE,'box',FAR.CABIN);add(0,8.15,0,26,.22,8.4,0x9aa3a3)
      for(const s of [-1,1]){
        add(s*9.5,9.35,0,3.6,2.3,4.6,WHITE,'box',FAR.CABIN)
        add(s*15.6,6.1,0,.12,1.0,8.6,0xc9cbc6);add(s*4,8.7,3.2,3.4,.8,1.1,0xd97a35)
        add(0,6.05,s*4.75,32,.9,.1,0xc9cbc6)
      }
      add(0,10,0,2.4,3.6,2,hull,'drum');add(0,11.95,0,2.5,.5,2.1,0x23282a,'drum')
      add(9.5,12.6,0,.14,4.4,.14,WHITE)
    }else if(c.kind==='launch'){
      add(0,.35,0,18,1.8,4.7,0x2c5f77,'drum');add(0,1.3,0,18.2,.25,4.9,WHITE,'drum')
      add(-1,2.3,0,10.4,1.9,3.9,WHITE,'box',FAR.CABIN);add(-1,3.35,0,11.2,.18,4.3,0x2c5f77)
      add(2.2,4.2,0,2.6,1.6,2.5,WHITE,'box',FAR.CABIN);add(2.2,6.0,0,.1,2.2,.1,WHITE)
    }else{
      add(0,.8,0,20,2.9,7.1,0x23282b,'drum');add(0,2.1,0,20.3,.5,7.4,0x3a3633,'drum')
      add(2.4,3.6,0,8.6,2.5,4.6,0xb9512c,'box',FAR.CABIN);add(3.4,6.0,0,3.9,2.3,3.7,WHITE,'box',FAR.CABIN)
      add(-1.2,5.9,0,1.5,3.2,1.5,0x23282b,'drum');add(3.2,9.2,0,.16,4.2,.16,WHITE);add(-6,3,0,1.6,1.4,2.2,0x5b5f5e)
      // A stone barge on a short line.
      add(-37,.9,0,38,2.8,10.4,0x4a3a31);add(-37,2.9,0,33,1.8,8.2,0x81776a,'cabin');add(-14.6,2.3,0,9,.09,.09,0x22262a)
    }
  }
  return out
}
