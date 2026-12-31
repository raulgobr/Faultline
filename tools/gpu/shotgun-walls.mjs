// One close blast and one from across the street at each material that a wall
// can be made of at street level and on glass towers.
const setup=`(async()=>{
  const {solidWall}=await import('/src/game/wall-bite.js')
  const {arena,camera}=run,list=v=>[v.x,v.y,v.z],spots=run.spots={}
  camera.weapon=8
  const wanted={
    column:[1.6,(hit,wall)=>hit.part.pillar&&wall.kind===1024&&hit.part.s.x>.6],
    board:[3.45,(hit,wall)=>wall.kind===512&&hit.part.s.x>2],
    post:[1.9,(hit,wall)=>hit.part.mat>=10&&hit.part.mat<16&&wall.left+wall.right>.4],
    brickpost:[1.9,(hit,wall)=>hit.obj.residential&&hit.part.mat>=10&&hit.part.mat<16&&wall.left+wall.right>.4],
    pane:[23.6,(hit,wall)=>wall.kind===2048&&wall.down+wall.up>.7&&wall.left>.5&&wall.right>.5],
    steel:[23.5,(hit,wall)=>hit.obj.style===5&&!hit.obj.residential&&wall.kind>=4096&&wall.left>.2&&wall.right>.2],
    pier:[21.8,(hit,wall)=>hit.obj.style===3&&!hit.obj.residential&&wall.kind===128],
    strip:[23.6,(hit,wall)=>hit.obj.style===3&&!hit.obj.residential&&wall.kind>=4096&&wall.left>.25&&wall.right>.25],
    edge:[18.05,(hit,wall)=>wall.kind===0&&wall.left<.07&&wall.right>.5]
  }
  for(const [name,[y,fits]] of Object.entries(wanted))for(const b of arena.city.towers){
    if(spots[name])break
    if(b.rows.length<8)continue
    for(let x=-b.w*.42;x<b.w*.42&&!spots[name];x+=.17){
      const eye=vec(b.x+x,b.base+y,b.z+b.d*.5+4),hit=arena.physics.ray(eye,vec(0,0,-1),12)
      const wall=hit?.obj===b&&hit.tile&&hit.part&&solidWall(hit)
      if(!wall||!fits(hit,wall))continue
      // Seen from the place of the picture too, and not behind a column.
      const p=hit.p.clone(),look=p.clone().add(vec(.3,0,3.2))
      if(arena.physics.ray(look,p.clone().sub(look).normalize(),12)?.part!==hit.part)continue
      spots[name]={eye:list(p.clone().add(vec(.3,0,3.2))),target:list(p)}
      spots[name+'Side']={eye:list(p.clone().add(vec(1.05,.25,1.25))),target:list(p)}
      spots[name+'Far']={eye:list(p.clone().add(vec(3,0,19))),target:list(p)}
    }
  }
  const found=Object.keys(spots).filter(a=>!/Side|Far/.test(a)).join()
  for(const name in wanted)for(const end of ['','Side','Far'])spots[name+end]??=spots['column'+end]
  return found
})()`
const aim=spot=>({eval:`run.spots.${spot}?(lab.aim(run.spots.${spot}.eye,run.spots.${spot}.target),1):0`})
const shoot=ticks=>[{tick:1,fire:1,weapon:8},{tick:ticks-1,weapon:8}]
const view=(name,spot,fov)=>({shot:'wall-'+name,spot,fov})
const names=['column','board','post','brickpost','pane','steel','pier','strip','edge']
export const shotwalls=[
  {tick:6},{eval:setup},
  ...names.flatMap(name=>[aim(name),...shoot(70),view(name,name,62),view(name+'-side',name+'Side',50),
    aim(name+'Far'),...shoot(70),view(name+'-far',name+'Side',50)])
]

// Doors, wings and bonnets that took one, two and four close shells.
const parked=`(()=>{
  const {arena}=run,list=v=>[v.x,v.y,v.z],spots=run.spots??={}
  let n=0
  for(const car of arena.cars){
    if(n>2)break
    if(car.kind!=='car'||car.quay||car.active)continue
    const place=(x,y,z)=>car.p.clone().add(vec(x,y,z).applyQuaternion(car.q)),side=[1,-1].find(s=>{
      const eye=place(s*3.6,.7,-.3),hit=arena.physics.ray(eye,place(0,.05,-.3).sub(eye).normalize(),5,null,true)
      return hit?.obj===car
    })
    if(!side)continue
    const name='car'+n++
    spots[name]={eye:list(place(side*3.4,.7,-.35)),target:list(place(side*.9,.02,-.35))}
    spots[name+'Look']={eye:list(place(side*2.7,.75,-1.9)),target:list(place(side*.85,-.02,-.3))}
    spots[name+'Hood']={eye:list(place(side*.7,1.35,-3.9)),target:list(place(side*.25,.12,-1.7))}
  }
  return n
})()`
const cars=[0,1,2]
export const shotdents=[
  {tick:6},{eval:setup},{eval:parked},
  ...cars.flatMap(i=>[aim('car'+i),...Array.from({length:[1,2,4][i]},()=>shoot(56)).flat(),view('door-'+[1,2,4][i],'car'+i+'Look',46)]),
  aim('car0Hood'),...shoot(60),view('hood-1','car0Hood',50),
  ...['column','board','pane','steel','strip','edge'].flatMap(name=>[aim(name),...shoot(70),view(name,name,62),view(name+'-side',name+'Side',50)])
]
