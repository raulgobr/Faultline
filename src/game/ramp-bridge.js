import {ID,MAT as M,UP,quat,rot,vec} from './common.js'
import {TAG} from './tracks.js'
import {FLOOR,UPSTAIRS,bridgeAt,figures,toWorld} from './ramp-plan.js'

// The passenger bridges of the piers. A round house at the wall, two tunnels that slide
// into each other, a cab that turns its hood to the hull, and a bogie that drives it all
// to the door. Near the eye they wear the models of the old terminal (bridge* in
// areas/airport-rich.js), whose floors are at 3.95 m in the round house and 2.92 m in
// the cab, so these stand on what is missing.
const POST=3.95,CAB=2.92,HOOD=1.95,AWAY=8
// Metres of the way from the round house to the cab that are no tunnel, at both ends.
const START=1.5,END=.8
const PACE=.05                 // of the way to the door in a second
const WHITE=0xeef0ee,STEEL=0x3a444a,GALV=0x8f989b,STONE=0xb3afa6
const p=vec(),q=quat(),tilt=quat(),turn=quat(),s=vec(),spot={},face=quat(),SHADE=120
const smooth=t=>t*t*(3-2*t)
const SIDEWAYS=rot(0,0,Math.PI/2)

export class Bridge{
  constructor(stand){
    this.stand=stand
    this.at=bridgeAt(stand)
    this.reach=0            // 0 parked, 1 at the door
    this.wanted=0
    this.type=stand.size
    this.moving=false
    this.held=false         // somebody stands in it
    this.door=vec()
    this.cab={x:0,z:0,y:0,turn:0}
    this.heading=quat().setFromAxisAngle(UP,stand.yaw)
    this.settle()
  }
  // To the door of this type of plane, or away from it.
  serve(type){this.type=type;this.wanted=1;this.settle()}
  withdraw(){this.wanted=0}
  step(dt){
    this.moving=!this.held&&this.reach!==this.wanted
    if(!this.moving)return
    this.reach=this.reach<this.wanted?Math.min(this.wanted,this.reach+dt*PACE):Math.max(this.wanted,this.reach-dt*PACE*1.3)
    this.settle()
  }
  jump(reach){
    if(this.held)return
    this.reach=this.wanted=reach;this.moving=false;this.settle()
    this.solid?.leave()
  }
  // Where the cab is now, in the frame of the stand, and the length of the tunnels.
  settle(){
    const f=figures(this.type),{at,cab}=this,t=smooth(this.reach),far=-(f.r+AWAY),dx=far-at.x,dockX=-(f.r+HOOD),dockZ=f.doors[0]
    // Both tunnels are as long as the way to this door needs, and always overlap.
    const tube=this.tube=Math.max(6.2,.56*(Math.hypot(dockX-at.x,dockZ-at.z)-START-END)),parked=Math.max(13,tube+3.4)
    const parkedZ=at.z+Math.sqrt(Math.max(1,parked*parked-dx*dx))
    cab.x=far+(dockX-far)*t
    cab.z=parkedZ+(dockZ-parkedZ)*t
    // First it finds its height, then it goes in.
    cab.y=f.sill+(UPSTAIRS-f.sill)*.7*(1-Math.min(1,t*1.6))
    this.long=Math.hypot(cab.x-at.x,cab.z-at.z)
    this.yaw=Math.atan2(cab.x-at.x,cab.z-at.z)
    // The hood looks along the tunnel while it is parked and at the hull at the end.
    cab.turn=this.yaw+(Math.PI/2-this.yaw)*Math.min(1,t*1.25)
    this.tip=toWorld(this.stand,cab.x+HOOD*Math.sin(cab.turn),cab.z+HOOD*Math.cos(cab.turn),this.tip??{})
    this.tip.y=FLOOR+cab.y
  }
  put(into,shape,x,y,z,yaw,pitch,w,h,l,color,mat,tag){
    toWorld(this.stand,x,z,spot)
    p.set(spot.x,FLOOR+y,spot.z)
    q.copy(this.heading).multiply(turn.setFromAxisAngle(UP,yaw))
    if(pitch)q.multiply(tilt.copy(ID).set(Math.sin(pitch/2),0,0,Math.cos(pitch/2)))
    into.add(shape,p,s.set(w,h,l),q,color,mat+tag)
  }
  // For whoever takes it apart, see ramp-bridge-solid.js: here begins the next piece.
  piece(into,x,y,z,yaw,pitch,size,hidden=0){
    if(!into.next)return
    toWorld(this.stand,x,z,spot)
    q.copy(this.heading).multiply(turn.setFromAxisAngle(UP,yaw))
    if(pitch)q.multiply(tilt.copy(ID).set(Math.sin(pitch/2),0,0,Math.cos(pitch/2)))
    into.next(p.set(spot.x,FLOOR+y,spot.z),q,size,hidden)
  }
  draw(scene,cast){
    const {eye,moving}=scene,{at,cab,long,yaw,stand}=this
    toWorld(stand,at.x,at.z,spot)
    const dx=spot.x-eye.x,dz=spot.z-eye.z,d2=dx*dx+dz*dz+eye.y*eye.y*.5
    if(d2>520*520)return
    if(cast&&d2<SHADE*SHADE)this.parts(scene.shadowObjects,0,true)
    if(!scene.visible(dx,6-eye.y,dz,26))return
    this.parts(scene.closeTo(d2,16)?moving.close:moving,TAG)
  }
  parts(into,tag,solid=false){
    const {at,cab,long,yaw}=this,drop=UPSTAIRS-cab.y,pitch=Math.atan2(drop,long),c=Math.cos(pitch)
    const along=(d,y=0)=>[at.x+Math.sin(yaw)*d,UPSTAIRS-drop*d/long+y,at.z+Math.cos(yaw)*d]
    // The round house on its pillar, and the short way to the wall.
    this.piece(into,at.x,UPSTAIRS-POST+3.5,at.z,0,0)
    this.put(into,'drum',at.x,(UPSTAIRS-POST)*.5,at.z,0,0,1.3,UPSTAIRS-POST+.04,1.3,STONE,M.CONCRETE,tag)
    this.put(into,'bridgePost',at.x,UPSTAIRS-POST,at.z,0,0,1,1,1,WHITE,M.PLAIN,tag)
    this.put(into,'apronPost',at.x,UPSTAIRS-POST+3.5,at.z,0,0,4.1,7.1,4.1,WHITE,M.PLAIN,tag)
    const gap=Math.abs(this.at.wall-at.z)
    this.put(into,'box',at.x,UPSTAIRS+1.35,(at.z+this.at.wall)*.5,0,0,2.6,2.8,gap,WHITE,M.PLAIN,tag)
    for(const [near,from,to,w,h] of [['bridgeInner',START,START+this.tube,2.5,2.6],['bridgeOuter',long-END-this.tube,long-END,2.85,2.85]]){
      const [x,y,z]=along((from+to)*.5,h*.5-.12),size=(to-from)/c
      this.piece(into,x,y,z,yaw,pitch,[w,h,size],near==='bridgeInner'?(START+2*this.tube-long+END)/c+.1:1.25)
      if(!solid)this.put(into,near,x,y,z,yaw,pitch,1,1,size/(near==='bridgeInner'?10.83:10.2),near==='bridgeInner'?WHITE:0xdfe4e4,M.PLAIN,tag)
      this.put(into,solid?'box':'apronTunnel',x,y,z,yaw,pitch,w,h,size,WHITE,M.PLAIN,tag)
    }
    this.legs(into,along(long*.68),tag)
    this.piece(into,cab.x,cab.y-CAB+4.4,cab.z,cab.turn,0)
    this.put(into,'bridgeCab',cab.x,cab.y-CAB,cab.z,cab.turn,0,1,1,1,WHITE,M.PLAIN,tag)
    this.put(into,'apronCab',cab.x,cab.y-CAB+4.4,cab.z,cab.turn,0,3.8,3.4,4,WHITE,M.PLAIN,tag)
  }
  legs(into,[x,floor,z],tag){
    // The bogie steers the way that it has to go: across the tunnel.
    const {yaw}=this,under=floor-.3,cos=Math.cos(yaw),sin=Math.sin(yaw)
    this.piece(into,x,.95,z,yaw,0)
    this.put(into,'apronBogie',x,.9,z,yaw,0,3.9,1.9,1.5,0xf0b722,M.PLAIN,tag)
    for(const side of [-1,1]){
      this.put(into,'box',x+side*1.6*cos,(1.8+under)*.5,z-side*1.6*sin,yaw,0,.27,under-1.8,.3,GALV,M.METAL,tag)
      toWorld(this.stand,x+side*1.15*cos,z-side*1.15*sin,spot)
      q.copy(this.heading).multiply(turn.setFromAxisAngle(UP,yaw)).multiply(SIDEWAYS)
      into.add('rampWheel',p.set(spot.x,FLOOR+.52,spot.z),s.set(1.04,.42,1.04),q,0x1b1c1d,M.TIRE+tag)
    }
    this.put(into,'box',x,under+.08,z,yaw,0,3.6,.3,.5,STEEL,M.METAL,tag)
  }
}
export {HOOD}
