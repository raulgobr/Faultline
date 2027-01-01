import {MAT as M,ID,part,rot} from '../common.js'
import {BAY,COUNT,DECK,LINE,MIDDLE} from './concourse-plan.js'
import {FLOOR,GALV,hull,member,trim} from './airport-parts.js'
import {DRIVE} from './concourse-hall.js'

// The two ramps up to the raised drive. A car climbs one metre in fourteen.
const LONG=74,PIECES=4,THICK=.8,TOP=DECK-.02
const {z0,z1}=DRIVE,MID=(z0+z1)/2,WIDE=z1-z0
export const ENDS=[-1,1].map(s=>({side:s,high:MIDDLE+s*COUNT*BAY/2,low:MIDDLE+s*(COUNT*BAY/2+LONG)}))
export function ramps(kit){
  for(const {side:s,high,low} of ENDS){
    const members=[],add=(id,mass,hp,parts,on,more)=>members.push(member(id,mass,hp,parts,on,more))
    const middle=(high+low)/2,run=LONG/PIECES,rise=TOP/PIECES,q=rot(0,0,-s*Math.atan2(TOP,LONG)),long=Math.hypot(run,rise)+.04
    for(let k=0;k<PIECES;k++){
      const x=low-middle-s*(k+.5)*run,y=(k+.5)*rise,on=k?['post'+k]:[]
      // The lowest piece is a block that goes down into the ground.
      const deep=k?THICK:1.7,at=(up,wide,high,color,mat,z,param)=>part(x,y+up,z,long,high,wide,color,mat,q,'box',param)
      if(k){
        const foot=x+s*run*.42,tall=y-rise*.42-THICK+.1
        add('post'+k,7,190,[-3.2,3.2].map(v=>part(foot,Math.max(.3,tall)/2,MID+v,.85,Math.max(.6,tall),.85,0xd6d4cc,M.CONCRETE,ID,'drum')),[],{crumbles:true,hulls:[-3.2,3.2].map(v=>hull(foot,Math.max(.3,tall)/2,MID+v,.8,Math.max(.6,tall),.8))})
      }
      add('slab'+k,46,270,[at(-deep/2,WIDE,deep,0xc4c0b6,M.CONCRETE,MID),trim(at(.006,WIDE-.7,.02,0x5b5e62,M.ROAD,MID,42)),
        ...[z0+.12,z1-.12].flatMap(v=>[at(.45,.24,.95,0xe6e7e3,M.CONCRETE,v),at(1.12,.07,.07,GALV,M.METAL,v)])],on,
        {whole:true,brittle:true,hulls:[hull(x,y-deep/2,MID,long,deep,WIDE,q),...[z0+.12,z1-.12].map(v=>hull(x,y+.5,v,long,1.2,.26,q))]})
    }
    kit.structure({name:'Drive ramp '+(s<0?'west':'east'),category:'structure',x:middle,y:FLOOR,z:LINE,yaw:0,members})
  }
}
