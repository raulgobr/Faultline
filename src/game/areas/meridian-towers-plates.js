import {H,ID,MAT as M,TAU,part,rot,vec} from '../common.js'
import {fitOut,flight,hallRoom,reception} from './meridian-fitout.js'

// Towers whose storeys differ from each other: twisted, leaning, stacked, sloped.
// kit.tower() can only build straight blocks of bays, so these are structures of
// steelwork.js. A tower is a pile of floor plates {x,z,w,d,yaw} in metres, one per
// storey and one for the roof, measured from the middle of the structure. A round
// one is {x,z,r,n,yaw}: n sides, each r away from the middle.
//
// Members, from the ground up:
//   post0..  the columns of the hall at the street
//   core0..  floors, stairs and lift walls of `group` storeys, carried by the last
//   wall..   the glass of these storeys, a sheet of up to 13 m. It breaks alone.
//   roof     with the hut over the stairs, which lead up through all storeys
// What only shows through a broken wall or from inside is `fine`, see steelwork.js.
const SLAB=.32,WALL=.3
const CONCRETE=0x9d978d,LINING=0xcdc7ba,SHAFT=0xaaa49a
export const WELL={x:3,z:6.4},CORE={x:7,z:9.4}
export const BASE=.22

const fine=a=>Object.assign(a,{fine:true})
export const hull=(p,s,q=ID)=>({p,s,q})
// A place in the frame of a plate, `h` metres above the ground of the structure.
export const spot=(a,x,h,z)=>vec(x,0,z).applyQuaternion(rot(0,a.yaw??0)).add(vec(a.x??0,h,a.z??0))

export const sidesOf=a=>a.n??4
// The rectangle that floors, columns and the hall of a round plate keep to.
const square=a=>a.n?{x:a.x,z:a.z,yaw:a.yaw,w:a.r*1.5,d:a.r*1.5}:a
// The middle of a side of a plate: 0 looks to +z, 1 to +x, 2 to -z, 3 to -x.
export function sideOf(a,s){
  const n=sidesOf(a),turn=(a.yaw??0)+s*TAU/n,out=a.n?a.r:(s%2?a.w:a.d)*.5
  return {x:(a.x??0)+Math.sin(turn)*out,z:(a.z??0)+Math.cos(turn)*out,turn,along:a.n?2*a.r*Math.tan(Math.PI/n):s%2?a.d:a.w}
}
// Where the wall of one storey stands: between the edges of its floor and of the
// next one, so it leans and tapers with them. Stepped towers keep upright walls.
function wallOf(a,b,s,y,storeys,stepped){
  const lo=sideOf(a,s),hi=stepped?lo:sideOf(b,s),high=storeys*H
  const lean=(hi.x-lo.x)*Math.sin(lo.turn)+(hi.z-lo.z)*Math.cos(lo.turn)
  const tilt=Math.atan2(lean,high),turn=lo.turn+(stepped?0:turned(lo.turn,hi.turn)*.5)
  return {p:vec((lo.x+hi.x)*.5,y+high*.5,(lo.z+hi.z)*.5),q:rot(tilt,turn),tilt,turn,wide:(lo.along+hi.along)*.5,high:high/Math.cos(tilt)}
}
const turned=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
const same=(a,b)=>a.x===b.x&&a.z===b.z&&a.w===b.w&&a.d===b.d&&a.r===b.r&&a.yaw===b.yaw

// One floor with the opening for the stairs, the walls of the core and a flight up
// to the next floor. `well` is the middle of the core in the frame of the plate.
function floor(out,a,f,y,well,{stairs,open}){
  const q=rot(0,a.yaw??0),{x:hx,z:hz}=well
  // In a fall a storey is a slab, with the walls of the stairs as one block on it.
  out.lumps?.push(hull(spot(a,0,y-SLAB*.5,0),vec(a.w-.4,SLAB,a.d-.4),q))
  if(stairs)out.lumps?.push(hull(spot(a,hx,y+(H-SLAB)*.5,hz),vec(CORE.x,H-SLAB,CORE.z),q))
  const add=(x,h,z,w,high,d,color,mat=M.CONCRETE)=>{
    const p=spot(a,x,y+h,z),s=vec(w,high,d)
    out.parts.push(fine({p,s,q,color,mat,shape:'box',param:0}))
    out.hulls.push(hull(p.clone(),s.clone(),q))
  }
  const [x0,x1,z0,z1]=[-a.w*.5+.2,a.w*.5-.2,-a.d*.5+.2,a.d*.5-.2]
  if(open){
    const [u0,u1,v0,v1]=[hx-WELL.x*.5,hx+WELL.x*.5,hz-WELL.z*.5,hz+WELL.z*.5]
    for(const [b0,b1,c0,c1] of [[x0,u0,z0,z1],[u1,x1,z0,z1],[u0,u1,z0,v0],[u0,u1,v1,z1]])
      if(b1-b0>.1&&c1-c0>.1)add((b0+b1)*.5,-SLAB*.5,(c0+c1)*.5,b1-b0,SLAB,c1-c0,CONCRETE)
  }else add(0,-SLAB*.5,0,x1-x0,SLAB,z1-z0,CONCRETE)
  if(!stairs)return
  const h=H-SLAB,side=CORE.x*.5,end=CORE.z*.5,door=1.9,flank=(CORE.x-door)*.5
  for(const s of [-1,1]){
    add(hx+s*side,h*.5,hz,WALL,h,CORE.z,LINING,M.PLAIN)
    for(const e of [-1,1])add(hx+s*(door+flank)*.5,h*.5,hz+e*end,flank,h,WALL,LINING,M.PLAIN)
  }
  // Flights take turns: one goes up to the front, the next one to the back.
  const way=f%2?-1:1,run=WELL.z,long=Math.hypot(run,H),lean=Math.atan2(H,run)
  const p=spot(a,hx-way*WELL.x*.25,y+H*.5-.12,hz),slope=q.clone().multiply(rot(-way*lean)),s=vec(WELL.x*.5-.06,.2,long)
  out.parts.push(fine({p:p.clone().setY(p.y-.16),s,q:slope,color:SHAFT,mat:M.CONCRETE,shape:'box',param:0}))
  out.hulls.push(hull(p.clone(),s.clone(),slope))
}
function columns(out,a,y){
  const q=rot(0,a.yaw??0),h=H-SLAB
  for(const sx of [-1,1])for(const sz of [-1,1])
    out.parts.push(fine({p:spot(a,sx*(a.w*.5-1.5),y+h*.5,sz*(a.d*.5-1.5)),s:vec(.7,h,.7),q,color:CONCRETE,mat:M.CONCRETE,shape:'box',param:0}))
}

// A sheet of glass in front of `storeys` floors, with the bands of its slabs.
function sheets(t,k,f,storeys,on){
  const {plates,look,stepped}=t,a=plates[f],list=[]
  for(let s=0;s<sidesOf(a);s++){
    const total=sideOf(a,s).along,n=Math.max(1,Math.round(total/12))
    for(let i=0;i<n;i++){
      const out={parts:[],hulls:[]}
      for(let g=0;g<storeys;){
        const from=plates[f+g],style=typeof look==='function'?look(f+g,s):look
        let run=1
        // Equal floors share one sheet.
        while(g+run<storeys&&stepped&&same(from,plates[f+g+run]))run++
        const w=wallOf(from,plates[f+g+run]??from,s,t.base+(f+g)*H,run,stepped),wide=w.wide/n
        const p=vec((i-(n-1)*.5)*wide,0,-WALL*.5).applyQuaternion(w.q).add(w.p),size=vec(wide,w.high,WALL)
        out.parts.push({...part(p.x,p.y,p.z,size.x,size.y,size.z,style.color,M.FACADE+(style.style??0),w.q,'box',f+g+t.storey0),
          suite:1+(style.lot??100)*36+(i*7+s*13)%36})
        out.hulls.push(hull(p,size,w.q))
        if(style.band)for(let r=0;r<run;r++){
          const deep=style.deep??.9,at=vec((i-(n-1)*.5)*wide,(r-run*.5)*H/Math.cos(w.tilt),deep*.5-WALL).applyQuaternion(w.q).add(w.p)
          out.parts.push(part(at.x,at.y,at.z,wide+(n===1||i===0||i===n-1?deep*.5:0),style.thick??.34,deep,style.band,M.PLAIN,rot(0,w.turn)))
        }
        if(style.fins)for(let r=0;r<style.fins;r++){
          const at=vec((i-(n-1)*.5)*wide+((r+.5)/style.fins-.5)*wide,0,style.reach*.5).applyQuaternion(w.q).add(w.p)
          out.parts.push(part(at.x,at.y,at.z,.16,w.high,style.reach,style.fin??0xd8d4ca,M.METAL,w.q))
        }
        g+=run
      }
      const middle=out.hulls[out.hulls.length>>1]
      if(out.hulls.length>1)out.lumps=[hull(out.hulls.reduce((sum,h)=>sum.add(h.p),vec()).divideScalar(out.hulls.length),middle.s.clone().setY(storeys*H),middle.q)]
      list.push({id:`${t.pre}wall${k}-${s}-${i}`,on:[on],mass:1.2+.35*storeys*total/n*.4,hp:58,brittle:true,joint:1,burst:null,...out})
    }
  }
  return list
}

// The hall at the street: columns, clear glass between them and a way in on every
// side that is long enough.
// A column stands in the middle of each side of the hall, so its door is `DOOR_AT` metres
// beside it. There is none where it would open on the wall of the stairs.
const DOOR=3.2,DOOR_AT=3.6
function doorOf(t,a,s,{x,z,turn,along}){
  const c=Math.min(DOOR_AT,along*.5-DOOR*.5-1.2),well=t.wellOf(a),[wide,deep]=s%2?[CORE.z,CORE.x]:[CORE.x,CORE.z]
  const stairs=spot(a,well.x,0,well.z).sub(vec(x,0,z)).applyQuaternion(rot(0,-turn))
  return -stairs.z-deep*.5<2&&Math.abs(stairs.x-c)<(wide+DOOR)*.5?null:c
}
function hallOf(t){
  const a=square(t.plates[t.lobby]),high=t.lobby*H,members=[],q=rot(0,a.yaw??0),{hall={}}=t
  const stone=hall.stone??0xb9b1a4,frame=hall.frame??0x2b3136,glass=hall.glass??0x9fc3c6
  const posts=[]
  for(const [i,[u,v]] of [[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]].entries()){
    const p=spot(a,u*(a.w*.5-1.1),t.base+high*.5,v*(a.d*.5-1.1)),s=vec(1.1,high,1.1)
    posts.push(t.pre+'post'+i)
    members.push({id:t.pre+'post'+i,parts:[part(p.x,p.y,p.z,1.1,high,1.1,stone,M.CONCRETE,q),
      part(p.x,t.base+.35,p.z,1.34,.7,1.34,0x55585a,M.CONCRETE,q)],hulls:[hull(p,s,q)],mass:34,hp:190,brittle:true,joint:1})
  }
  const out={parts:[],hulls:[],lumps:[]}
  for(let f=0;f<t.lobby;f++){
    floor(out,a,f,t.base+f*H,t.wellOf(a),{stairs:true,open:f>0})
    out.parts.push(fine(flight(a,f,t.base+f*H,t.wellOf(a))))
    hallRoom(a,f,t.base+f*H,t.wellOf(a),CORE,out)
  }
  for(const b of out.parts)if(b.s.y<=SLAB+.01&&b.p.y>1)b.fine=true
  reception(a,t.base,t.wellOf(a),CORE,out)
  members.push({id:t.pre+'core-',...out,mass:420,hp:620,joint:1.4,brittle:true,burst:'dust'})
  // Glass set back behind the columns.
  const inner={...a,w:a.w-3.4,d:a.d-3.4}
  for(let s=0;s<4;s++){
    const side=sideOf(inner,s),{x,z,turn,along}=side,qs=rot(0,turn),c=doorOf(t,a,s,side),open=c!==null,parts=[],hulls=[],y=t.base
    const at=(u,h,v)=>vec(u,0,v).applyQuaternion(qs).add(vec(x,y+h,z))
    const pane=(u0,u1,h0,h1)=>{
      const p=at((u0+u1)*.5,(h0+h1)*.5,0),w=u1-u0
      parts.push({p,s:vec(w,h1-h0,.09),q:qs,color:glass,mat:M.GLASS,shape:'box',param:0})
      hulls.push(hull(p.clone(),vec(w,h1-h0,.12),qs))
    }
    const bar=(u,h,w,tall)=>{const p=at(u,h,.02);parts.push({p,s:vec(w,tall,.16),q:qs,color:frame,mat:M.METAL,shape:'box',param:0})}
    if(open){pane(-along*.5,c-DOOR*.5,0,high);pane(c+DOOR*.5,along*.5,0,high);pane(c-DOOR*.5,c+DOOR*.5,3,high)}
    else{pane(-along*.5,0,0,high);pane(0,along*.5,0,high)}
    const n=Math.round(along/3.1)
    for(let i=0;i<=n;i++){const u=(i/n-.5)*along;if(!open||Math.abs(u-c)>DOOR*.5+.2)bar(u,high*.5,.1,high)}
    for(const h of [3,high-.1])bar(0,h,along,.14)
    if(open){
      for(const e of [-1,1])bar(c+e*DOOR*.5,high*.5,.16,high)
      // The canopy, and on it the name of the house in letters of light.
      parts.push({p:at(c,3.25,1.5),s:vec(DOOR+2.6,.22,3.4),q:qs,color:frame,mat:M.METAL,shape:'box',param:0})
      if(t.title)parts.push(Object.assign(t.title(qs),{p:at(c,3.7,3.1)}))
    }
    members.push({id:t.pre+'glass'+s,parts,hulls,mass:3.4,hp:52,brittle:true,joint:0,on:[]})
  }
  return {members,posts}
}

// The members of a tower. `t`: plates, lobby (storeys of the hall), look (style 0 to 5
// of the facades, color, lot, band, fins) or a function of storey and side, core
// {x,z} in the frame of the structure, stepped, crown(add) for the roof.
export function plateTower(t){
  t={pre:'',base:BASE,lobby:2,group:2,storey0:1,stepped:false,core:{x:0,z:0},...t}
  const {plates,group}=t,top=plates.length-1
  t.wellOf=a=>{
    const p=vec(t.core.x-(a.x??0),0,t.core.z-(a.z??0)).applyQuaternion(rot(0,-(a.yaw??0)))
    return {x:p.x,z:p.z}
  }
  const {members,posts}=hallOf(t)
  let last=null
  for(let f=t.lobby,k=0;f<top;f+=group,k++){
    const storeys=Math.min(group,top-f),out={parts:[],hulls:[],lumps:[],rooms:[],solids:[]},id=t.pre+'core'+k
    let area=0
    for(let g=0;g<storeys;g++){
      const a=square(plates[f+g])
      floor(out,a,f+g,t.base+(f+g)*H,t.wellOf(a),{stairs:true,open:true})
      columns(out,a,t.base+(f+g)*H)
      fitOut({a,f:f+g,y:t.base+(f+g)*H,well:t.wellOf(a),core:CORE,kind:t.rooms,out})
      area+=a.w*a.d
    }
    members.push({id,on:last?[last]:[t.pre+'core-',...posts],needs:last?1:6,...out,mass:Math.round(area*.85),hp:420+Math.round(Math.sqrt(area)*6),joint:1.4,brittle:true,burst:'dust'})
    members.push(...sheets(t,k,f,storeys,id),...t.extra?.(k,f,storeys,id)??[])
    last=id
  }
  members.push(roof(t,plates[top],last))
  return members
}
// The roof with the hut over the stairs and a parapet.
function roof(t,plate,last){
  const a=square(plate),out={parts:[],hulls:[]},y=t.base+(t.plates.length-1)*H,q=rot(0,a.yaw??0),well=t.wellOf(a)
  floor(out,a,0,y,well,{stairs:false,open:true})
  const add=(x,h,z,w,high,d,color,mat=M.CONCRETE,solid=true)=>{
    const p=spot(a,x,y+h,z),s=vec(w,high,d)
    out.parts.push({p,s,q,color,mat,shape:'box',param:0})
    if(solid)out.hulls.push(hull(p.clone(),s.clone(),q))
  }
  // The covering, a step above the slab, around the hut.
  for(let s=0;s<sidesOf(plate);s++){
    const e=sideOf(plate,s),turn=rot(0,e.turn),p=vec(e.x-Math.sin(e.turn)*.15,y+.4,e.z-Math.cos(e.turn)*.15),size=vec(e.along,1.4,.3)
    out.parts.push({p,s:size,q:turn,color:t.rim??0xb7b2a8,mat:M.PLAIN,shape:'box',param:0})
    out.hulls.push(hull(p.clone(),size.clone(),turn))
    // At night a line of light runs round the edge.
    const line=vec(e.x+Math.sin(e.turn)*.03,y+.98,e.z+Math.cos(e.turn)*.03)
    out.parts.push(part(line.x,line.y,line.z,e.along,.1,.05,t.crest??0xffe3b4,M.GLOW,turn))
  }
  for(const s of [-1,1])add(well.x+s*(WELL.x*.5+.3),1.5,well.z,.3,3,WELL.z+3,0x8d9092,M.LOUVER)
  add(well.x,3.08,well.z,WELL.x+1.2,.2,WELL.z+3.4,0x6c7073,M.METAL)
  for(const b of out.parts)b.fine=b.s.y<=SLAB+.01&&b.color===CONCRETE?undefined:b.fine
  t.crown?.({add,a,plate,y,out,q,at:(x,h,z)=>spot(a,x,y+h,z)})
  return {id:t.pre+'roof',on:[last],...out,mass:Math.round(a.w*a.d*.5),hp:360,joint:1.2,brittle:true}
}
