// What grows and lies on the ground of the open country, at eye level. One area
// is enough: --areas=hills. See run.mjs.
// name: where he stands, the way he looks (degrees, 0 is north, 90 is east), down in degrees
const PLACES={
  meadow:[232,-1196,338,8],'meadow-down':[232,-1196,338,36],'meadow-high':[604,-1909,20,9],wood:[-664,-1290,20,9],'wood-down':[-664,-1290,20,36],
  log:[-884,-1444,40,13],heath:[-605,-1971,160,10],scree:[1224,-2033,300,12],boulders:[1162,-2126,200,9],
  wheat:[666,-731,150,9],'wheat-edge':[599,-760,115,10],maize:[976,-793,90,5],sunflower:[852,-742,320,4],cabbage:[534,-906,75,14],stubble:[1038,-1103,40,7],
  lake:[-316,-1452,265,12],reeds:[-460,-1524,20,9],'lake-shore':[-319,-1150,230,8],beach:[-1300,-640,120,9],edge:[-700,-1230,200,7]
}
// What feet, wheels, a blast, a fire and a rotor leave behind.
const MARKS={trail:[666,-720,150,13],blast:[232,-1196,338,13],burnt:[418,-1568,20,9],rotor:[666,-720,150,13]}
const settle=`(()=>{const P=${JSON.stringify({...PLACES,...MARKS})},up=1.72
  run.spots??={}
  for(let [name,[x,z,way,down]] of Object.entries(P)){
    const a=way*Math.PI/180,b=down*Math.PI/180
    // Out of the water, backwards.
    for(let n=0;n<80&&run.arena.streetHeight({x,z})<-3;n++){x-=Math.sin(a);z+=Math.cos(a)}
    const y=run.arena.streetHeight({x,z})+up
    run.spots[name]={eye:[x,y,z],target:[x+Math.sin(a)*Math.cos(b)*10,y-Math.sin(b)*10,z-Math.cos(a)*Math.cos(b)*10]}
  }
  return Object.keys(run.spots).length})()`
// Runs `code` with c, the cover, and ahead(metres, aside), a place before the eye.
const at=(name,code)=>{
  const [x,z,way]=MARKS[name],a=way*Math.PI/180,dx=Math.sin(a),dz=-Math.cos(a)
  return {eval:`(()=>{const c=run.arena.cover,ahead=(far,aside=0)=>({x:${x}+(${dx})*far-(${dz})*aside,z:${z}+(${dz})*far+(${dx})*aside})
    c.tread.follow(${x},${z});${code};return 1})()`}
}
const way=([,,turn])=>`${Math.sin(turn*Math.PI/180)},${-Math.cos(turn*Math.PI/180)}`
const marks=[
  at('trail',`for(let s=-3;s<50;s+=.25){const a=ahead(s,1.5+Math.sin(s*.2));c.tread.press(a.x,a.z,.66,${way(MARKS.trail)},.82);for(const w of [-5.6,-3.9]){const b=ahead(s,w);c.tread.press(b.x,b.z,.75,${way(MARKS.trail)},.97)}}`),
  {shot:'trail',spot:'trail',fov:66},
  at('blast',`const a=ahead(13);c.wear.blast({...a,y:run.arena.streetHeight(a)},8)`),
  {shot:'blast',spot:'blast',fov:66},
  at('burnt',`const f=run.arena.wildfire,l=f.land;for(let k=0;k<f.cells.length;k++){const a=Math.hypot(l.x(k)-(${MARKS.burnt[0]})-20,l.z(k)-(${MARKS.burnt[1]})+25);if(a<42)f.cells[k]=255}f.revision++;c.wear.looked=-9`),
  {shot:'burnt',spot:'burnt',fov:66},
  at('rotor',`const a=ahead(16,2);c.wear.stir=function(){};c.wear.wind=()=>c.downwash.set([a.x,a.z,13,1])`),
  {shot:'rotor',spot:'rotor',fov:66}
]
export const undergrowth=Object.assign([
  {tick:4},{eval:settle},
  ...Object.keys(PLACES).map(name=>({shot:name,spot:name,fov:66})),
  ...marks,
  {eval:`run.arena.cover.batch.lists.filter(a=>a.count).map(a=>a.shape+' '+a.count).join(', ')`}
],{areas:['hills']})
