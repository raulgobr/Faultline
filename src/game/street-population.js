import {PITCH,seeded} from './common.js'
import {mainGrid,northGrid} from './world.js'
import {streetAt} from './road-course.js'

// The original cars are landmarks in their own right. Fill the intervening
// city blocks on a separate random stream so their models and addresses
// stay intact. Reserve both stop lines, their crosswalks and every turn-in.
export function fillStreets(city,cars,spawn){
  const rng=seeded(57219)
  const used=new Set()
  const bay=(axis,i,sign,block,moving)=>(((streetAt(axis,i)*2+Number(sign>0))*32+block+14)*2+Number(moving))
  for(const c of cars){
    const i=Math.round((c.axis?c.p.z:c.p.x)/PITCH)
    const block=Math.floor((c.axis?c.p.x:c.p.z)/PITCH)
    used.add(bay(c.axis,i,c.sign,block,!!c.speed))
  }
  for(const grid of city?.expanded?[mainGrid,northGrid]:[mainGrid])for(let axis=0;axis<2;axis++){
    const from=axis?grid.top:grid.left,to=axis?grid.bottom:grid.right
    const lo=axis?grid.left:grid.top,hi=axis?grid.right:grid.bottom
    for(let i=from;i<=to;i++)for(const sign of [-1,1]){
      const available=[]
      for(let j=lo;j<hi;j++){
        if(!used.has(bay(axis,i,sign,j,true))){
          // Room for two cars even when one is a long freight vehicle.
          // Vary both the headway and the speed from block to block.
          const center=(j+.5)*PITCH+rng()*2.5-1.25
          const spacing=6.9+2.35*rng()
          const speed=8.6+2.9*rng()
          spawn(axis,i,center+spacing*sign,sign,speed)
          spawn(axis,i,center-spacing*sign,sign,speed*(.9+.11*rng()),true)
        }
        if(!used.has(bay(axis,i,sign,j,false)))available.push(j)
      }
      // A parking bay along each side is always free for emergency units.
      for(let j=0;j<2;j++){
        const at=Math.floor(rng()*available.length)
        const block=available.splice(at,1)[0]
        spawn(axis,i,(block+.34+.32*rng())*PITCH,sign,0,true)
      }
    }
  }
}

export function fillBridge(spawn){
  const rng=seeded(23840)
  for(const sign of [-1,1]){
    // The north apron continues for another 42 metres to the first light.
    // Keep an alternating stream of through and curb-lane traffic on deck.
    for(let i=0;i<16;i++){
      const z=-244-i*13.9-(sign>0?2.1:0)+(rng()-.5)*3
      const car=spawn(0,1,z,sign,9.3+2.1*rng(),i%8!==5)
      car.outside=i%2===0
    }
    spawn(0,1,-470+sign*2,sign,10.6,true)
    spawn(0,1,-483+sign*1.3,sign,9.2,true)
  }
}
