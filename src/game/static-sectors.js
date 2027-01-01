// Pieces of the world that stay as they are and cost nothing where nobody looks:
// a wood, a hillside, a field of stones, a dam. A system hands them in with
//   sectors(scene)       asked once in a run. The list that it returns is looked
//                        at in every picture, so it may grow or shrink later
// and the builder of a district with `kit.sector(sector)`. One sector is
//   batch    a Batch (batches.js) with everything in world space, rows of any
//            shape, baked ones too. It goes to the card once and stays there.
//            After a change call `mark(from,to)` on the list that has changed,
//            or `all()` for the whole of it, and only that is sent again
//   center   middle of a ball that holds everything in it, and `radius` of it
//   reach    metres between the eye and that ball from which nothing is drawn
//   from     metres below which nothing is drawn. Two sectors with one ball, one
//            that ends where the other begins, are two levels of detail
//   shadow   true if it throws a shadow, or a plainer Batch that does so for it
//   shade    metres up to which it throws one
//   land     true if its batch throws one beyond that, on the map of the whole land,
//            for good: see land-casters.js
//   ground   true for flat ground that craters are cut out of
//   hidden   true for as long as nothing of it shall be seen
// Cut a wide thing into sectors of 60 to 300 m and use few shapes in each: every
// shape of a sector in the picture is one call, which costs eight microseconds.
const SHADE=300
const CLOSE=60       // metres in which a roof keeps the rain off the player
const nearFirst=(a,b)=>a.distance-b.distance

export class StaticSectors{
  constructor(){
    this.lists=[]
    this.seen=[]       // in the picture, the near ones first
    this.cast=[]       // throw a shadow, whether in the picture or not
    this.close=[]      // all around the player
  }
  gather(arena,scene){
    this.lists=[arena.city.sectors??[]]
    for(const system of arena.systems??[]){
      const list=system.sectors?.(scene)
      if(list)this.lists.push(list)
    }
  }
  update(scene,castShadows){
    const {eye}=scene,{seen,cast,close}=this
    seen.length=close.length=0
    if(castShadows)cast.length=0
    for(const list of this.lists)for(const sector of list){
      const {center,radius,reach=Infinity,from=0}=sector
      const x=center.x-eye.x,y=center.y-eye.y,z=center.z-eye.z
      const away=sector.distance=Math.max(0,Math.sqrt(x*x+y*y+z*z)-radius)
      if(sector.hidden||away>=reach||away<from)continue
      if(castShadows&&sector.shadow&&away<(sector.shade??SHADE))cast.push(sector)
      if(away<CLOSE)close.push(sector)
      if(scene.visible(x,y,z,radius))seen.push(sector)
    }
    if(seen.length>1)seen.sort(nearFirst)
  }
}
export const casterOf=({shadow,batch})=>shadow===true?batch:shadow
// Whether the ball around a sector meets the square of an orthographic view.
export function meetsView({center:{x,y,z},radius},m){
  return Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12])<1+radius*Math.hypot(m[0],m[4],m[8])&&
    Math.abs(m[1]*x+m[5]*y+m[9]*z+m[13])<1+radius*Math.hypot(m[1],m[5],m[9])
}
