// The container ship from a few metres: along the quay, over the water, on its
// decks. Cameras are given in the frame of the ship, metres from its middle.
const cameras=`(()=>{
  const boat=run.arena.boats.find(b=>b.craft==='freighter'&&!b.gone),p=boat.p,cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw)
  const from=(x,y,z)=>[p.x+cos*x+sin*z,p.y+y,p.z-sin*x+cos*z]
  const s=Math.cos(boat.yaw)<0?-1:1
  run.spots={}
  for(const [name,[eye,target]] of Object.entries(${JSON.stringify({
    anchor:[[38,4.4,11.5],[32.5,3,5]],bowname:[[27,3,15],[30,3.6,5]],side:[[-6,4,14],[-16,3.6,6]],marks:[[2.2,2.4,11.5],[-.4,1.3,7]],
    sternname:[[-52,3.4,7],[-42,4,0]],house:[[-24,9,16],[-33,9.5,5]],back:[[-49,9.5,-8],[-38,10,0]],bridge:[[-22,18,9],[-31,16.4,1]],
    roof:[[-39,21.5,8.5],[-32.4,18.6,-.4]],deck:[[29.5,9.5,4.2],[36,4.6,0]],winch:[[30.4,6.1,-3.4],[34.4,4.4,0]],aft:[[-37.6,8,5.6],[-41.4,4.2,-.6]],
    crane:[[9,18.5,9],[.6,15.5,0]],cargo:[[-13,8.4,14.5],[-8,8,6]],gap:[[3.6,8,9.5],[-1,7.6,3]],boat:[[-28.6,11.4,12.6],[-34.6,10.2,7]],
    whole:[[8,14,60],[-2,7,0]],wide:[[-70,14,44],[-14,7,0]]
  })}))run.spots[name]={eye:from(eye[0],eye[1],eye[2]*s),target:from(target[0],target[1],target[2]*s)}
  return [boat.near,boat.parts.length]
})()`
const shot=(name,fov=60)=>({shot:'ship-'+name,spot:name,fov})
export const ships=[{tick:20},{eval:cameras},...['anchor','bowname','side','marks','sternname','house','back','bridge','roof','deck','winch','aft','crane','cargo','gap','boat','whole','wide'].map(n=>shot(n))]
