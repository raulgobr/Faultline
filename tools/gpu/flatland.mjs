// The flat land of the larger world: seams where two pieces touch, soft edges in
// the open country, its roads and causeways, and the sea around it. See run.mjs.
const still=(name,eye,target,fov=66)=>({shot:name,eye,target,fov})
export const seams=Object.assign([
  {tick:4},
  still('sw-air',[-640,150,430],[-640,0,640],74),
  still('se-air',[640,150,430],[640,0,640],74),
  still('sw-road',[-779,2,500],[-784,1.5,600]),
  still('se-road',[779,2,500],[784,1.5,600]),
  still('sw-verge',[-600,3,520],[-590,1,560]),
  still('se-verge',[600,3,520],[610,1,560]),
  still('south-w',[-280,3,600],[-320,1,640]),
  still('south-w-air',[-300,90,560],[-300,0,720],74),
  still('field-air',[-300,120,760],[-300,0,900],78),
  still('field-road',[-1004,2,770],[-1010,1.5,860]),
  still('field-shore',[-1010,4,1000],[-1030,-2,1060]),
  still('field-shore-sea',[-1070,6,980],[-1022,0,1040]),
  still('cargo-quay',[-900,5,560],[-880,0,530]),
  // The lanes for landing craft on the quay of Meridian, the turf behind Fernhill.
  still('slip-air',[890,46,-330],[944,0,-262],70),
  still('slip-eye',[912,3,-292],[944,1,-278]),
  still('slip-south',[966,3,262],[930,0,284]),
  still('lid-air',[110,38,-1100],[56,6,-1165],70),
  still('lid-side',[96,12,-1150],[56,8,-1170],70),
  still('lid-mouth',[62,3,-1098],[55,4,-1140])
],{areas:['refinery','cargo','airport','concourse','pier','airfield','meridian','oldtown','hills']})
export const softedges=Object.assign([
  {tick:4},
  still('pine-air',[-868,150,-800],[-868,0,-1050],74),
  still('pine-edge',[-700,3,-990],[-712,0,-1050]),
  still('pine-corner',[-698,5,-920],[-712,0,-940]),
  still('pine-inside',[-724,2,-980],[-700,1,-1000]),
  still('hills-north',[-100,3,-1120],[-120,2,-1160]),
  still('hills-north-out',[-60,6,-1170],[-80,0,-1138]),
  still('hills-west',[-280,14,-1110],[-310,-1,-1150]),
  still('hills-tunnel',[80,16,-1100],[56,2,-1165]),
  still('hills-tunnel-out',[110,22,-1210],[56,2,-1165])
],{areas:['pinewood','hills']})
export const roadsout=Object.assign([
  {tick:4},
  still('wood-air',[-430,60,-930],[-470,0,-1010],70),
  still('wood-bridge',[-380,4,-960],[-330,-2,-1004]),
  still('wood-eye',[-520,2,-1005],[-620,1.4,-1010]),
  still('farm-bridge',[470,5,-960],[440,-2,-1004]),
  still('farm-eye',[500,2,-1005],[600,1.4,-1010]),
  still('moor-air',[230,50,-1160],[168,0,-1240],70),
  still('moor-eye',[171,2,-1170],[165,1.5,-1260]),
  still('fort-bridge',[-740,7,-620],[-784,-2,-570]),
  still('fort-eye',[-781,2,-700],[-788,1.5,-800]),
  still('station-bridge',[740,7,-620],[784,-2,-570]),
  still('quarry-eye',[843,2,-1210],[838,1.5,-1300]),
  still('cause-air',[850,40,-90],[870,0,-168],70),
  still('cause-side',[845,1,-120],[880,-1,-165]),
  still('cause-eye',[812,2,170],[930,2.5,166]),
  still('cause-far',[790,9,230],[900,0,168]),
  still('cause-under',[866,-2.4,-146],[870,-2.6,-168])
],{areas:['pinewood','hills','goldfield','highmoor','quarry','meridian','power','fort']})
// The quay of Dynamo Flats at the channel, the lanes of Meridian, the turf in the north.
export const quays=Object.assign([
  {tick:4},
  still('quay-air',[846,32,-176],[796,0,-290],70),
  still('quay-eye',[803,2.2,-184],[797,1.2,-250]),
  still('lid-air',[110,38,-1100],[56,6,-1165],70),
  still('lid-side',[96,12,-1150],[56,8,-1170],70),
  still('slip-air',[890,46,-330],[944,0,-262],70),
  still('slip-eye',[912,3,-292],[944,1,-278])
],{areas:['power','meridian','hills']})
// What closes the view: the skylines in the west and the east, the open sea in
// the south, and the edge of the water from the air.
export const farview=Object.assign([
  {tick:4},
  still('east-eye',[1396,2,120],[1700,16,60]),
  still('east-air',[1150,120,60],[1900,30,-40],74),
  still('east-high',[900,420,900],[1900,0,-300],74),
  still('south-eye',[0,3,1478],[-60,3,2600]),
  still('south-air',[0,90,1300],[0,20,3000],74),
  still('south-high',[0,500,700],[0,0,2600],74),
  still('approach-w',[-900,60,1200],[-2600,20,1200],74),
  still('approach-e',[900,60,1200],[2600,20,1200],74),
  still('west-eye',[-560,8,-20],[-900,30,-60],74),
  still('west-high',[-300,420,900],[-1800,0,-200],74),
  still('north-high',[0,500,-600],[-1400,0,-2400],74),
  still('all',[1700,1500,2300],[0,0,-100],64)
],{areas:['docks','oldtown','meridian','airfield','concourse','cargo','airport','hills']})
// Where the roads leave the larger world.
export const tunnels=Object.assign([
  {tick:4},
  still('north-mouth',[62,3,-1098],[55,4,-1140]),
  still('north-air',[110,38,-1100],[56,6,-1165],70),
  still('north-side',[96,12,-1150],[56,8,-1170],70),
  still('north-top',[74,62,-1232],[56,8,-1130],70),
  still('east-mouth',[768,3,-60],[806,4,-55]),
  still('east-air2',[900,34,-10],[842,3,-56],70),
  still('east-water',[905,-1.6,-86],[866,4,-58]),
  still('east-bank',[806,4,-20],[830,5,-56],70)
],{areas:['hills','oldtown','power','pier','meridian']})
// Craters with their soot on the new land, where pieces touch and on the roads.
const blows=`(()=>{const {arena:a,fx}=run
  return [[-299,804],[-640,545],[168,-1230],[-520,-1008],[870,-168],[-900,1140],[0,40]].map(([x,z])=>{
    fx.history.scorch(vec(x,0,z),21,1,fx.time)
    return !!a.craters.hit(vec(x,0,z),17,true)
  })})()`
export const dents=Object.assign([
  {tick:4},{eval:blows},{tick:2},
  still('dent-corner',[-280,13,780],[-300,-1,806]),
  still('dent-seam',[-622,12,566],[-640,-1,544]),
  still('dent-moor',[184,11,-1210],[168,-1,-1231]),
  still('dent-wood',[-500,10,-994],[-521,-1,-1009]),
  still('dent-cause',[850,9,-150],[871,-1,-169]),
  still('dent-field',[-880,12,1160],[-901,-1,1139]),
  still('dent-home',[20,12,62],[0,-1,40])
],{areas:['refinery','cargo','airport','airfield','pinewood','hills','highmoor','meridian']})
// The flood wave on new land: over the runways, into the new town, up a valley.
const wave=(from,x,z)=>`(async()=>{
  const {createSystems}=await import('/src/game/systems.js'),{arena,player}=run
  if(!arena.flood)createSystems(arena,player)
  player.arrival=0
  player.eye.set(${x},34,${z})
  arena.viewer=player.eye
  const f=run.flood=arena.flood
  f.stop()
  f.start({from:'${from}'})
  run.until=(a,b,late=0)=>{while(f.active&&f.time<f.field.arrival(a,b)+late)lab.tick(1);return +f.time.toFixed(1)}
  while(!f.field.ready)lab.tick(1)
  return f.from
})()`
export const newflood=Object.assign([
  {tick:4},{eval:wave('east',1200,0)},{eval:'run.until(1400,0,1)'},still('wave-town',[1290,26,60],[1420,2,-30]),
  {eval:'run.until(1200,0,4)'},still('wave-town-in',[1180,22,70],[1260,3,-30]),
  {eval:wave('south',0,1260)},{eval:'run.until(0,1380,1)'},still('wave-field',[-60,9,1250],[40,2,1420]),still('wave-field-air',[-420,90,1160],[60,0,1420])
],{areas:['meridian','airfield','airport','cargo']})
