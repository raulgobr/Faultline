// The harbour ferry from close by, from its deck, from the wheel and in pieces.
// The cameras are in the frame of the ship: bow at +X, water line at y 0.
const views={
  side:[[-4,2.2,17],[1,4.2,0],62],bow:[[31,3.4,11],[13,4,0],52],stern:[[-33,9,13],[-8,4.5,0],55],
  door:[[-2.5,4.6,10.5],[1.5,4.4,4],60],house:[[17.5,11.6,6.5],[9,9.2,0],55],walk:[[14.6,7.3,4.3],[4,6.6,4.1],70],
  apron:[[22.6,6.6,4.6],[14,3.4,0],62],roof:[[-9,12.5,8.5],[1.5,8.8,-1],62],boat:[[3.5,10.4,-9],[-.4,9,-3],50],lane:[[21.6,4.2,1.2],[8,4,.6],62],
  chase:[[-47,18,0],[10,6,0],60],far:[[-40,6,62],[0,4,0],40],air:[[34,26,34],[0,3,0],50],
  window:[[2.6,7.4,7.2],[1.2,7,3.8],62],wheel:[[13.6,10.1,1.6],[9.6,9.5,0],55]
}
const look=(i,names)=>[{eval:`(()=>{
  const boat=run.arena.boats[${i}],at=v=>boat.p.clone().set(...v).applyQuaternion(boat.q).add(boat.p).toArray()
  run.spots=Object.fromEntries(Object.entries(${JSON.stringify(views)}).map(([k,[eye,target]])=>[k,{eye:at(eye),target:at(target)}]))
  return [boat.near,boat.loose,boat.hp,boat.parts.length]
})()`},...names.map(name=>({shot:'ferry-'+name,spot:name,fov:views[name][2]}))]
const hit=(i,x,y,z,radius)=>({eval:`(()=>{
  const boat=run.arena.boats[${i}]
  run.arena.blast(vec(${x},${y},${z}).applyQuaternion(boat.q).add(boat.p),${radius})
  return +boat.hp.toFixed(1)
})()`})
const named=(name,list)=>list.map(s=>s.shot?{...s,shot:name+'-'+s.shot}:s)
export const ferry=[{tick:20},...look(0,Object.keys(views)),
  ...named('red',look(3,['side'])),
  hit(0,-4,5,6,8),{tick:50},...named('hit',look(0,['side','roof'])),
  hit(0,6,4,5,9),hit(0,0,3,5,9),hit(0,0,3,5,9),{tick:260},...named('sunk',look(0,['side','air']))
]
