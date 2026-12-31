import {MAT,UP,clamp,part,quat,vec} from './common.js'

// Members of a structure that are carpentry: walls of boards, floors, shingled roofs.
// They break into boards, and they sound like it.
const RAW=0xc39a62      // the inside of a board that broke
const MOST=5            // boards that fly off one member

// The siding of a wall is its first part.
export const isTimber=m=>!!m?.brittle&&!!m.parts?.some((a,i)=>a.mat===MAT.WOOD||!i&&a.mat===MAT.LOUVER)

export function splinters(arena,m,p,dir){
  const color=m.parts[0].color,count=clamp(Math.round(2+Math.sqrt(m.mass)*2),2,MOST)
  for(let i=0;i<count;i++){
    const s=vec(arena.range(.1,.24),.04,arena.range(.7,2.4))
    const v=arena.scatter(arena.range(2,6)).addScaledVector(dir??UP,3)
    v.y=Math.abs(v.y)+1
    const q=quat().setFromAxisAngle(arena.scatter(1).normalize(),arena.range(0,3))
    arena.addRubble({kind:'rubble',active:true,rubble:true,crushed:true,p:p.clone().addScaledVector(v,.1),q,s,
      parts:[part(0,0,0,s.x,s.y,s.z,i%2?RAW:color,MAT.WOOD)],originTower:m.structure,breakUntil:arena.time+.3},v)
  }
}
