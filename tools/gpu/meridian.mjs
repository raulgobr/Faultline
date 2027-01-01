// Meridian, the new town in the east: its skyline over the channel, from the air,
// at the foot of the towers and from the deck of the needle.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
const group=steps=>Object.assign(steps,{areas:['meridian']})

export const meridian=group([
  {aim:[[1064,30,60],[1120,20,0]]},{tick:20},
  still('mer-skyline',[790,14,40],[1120,92,0],66),
  still('mer-air',[860,260,330],[1180,60,-10],62),
  still('mer-street',[1064,1.7,60],[1120,60,-6],78),
  still('mer-helix',[1190,1.7,-60],[1232,60,-112],80),
  still('mer-net',[1176,1.7,-176],[1232,56,-224],80),
  still('mer-sail',[944,3,-150],[1008,48,-224],76),
  still('mer-twins',[1176,1.7,160],[1232,58,112],80),
  still('mer-wedge',[1290,1.7,168],[1344,48,104],80),
  still('mer-stack',[1290,1.7,-60],[1344,50,-112],80),
  still('mer-terraces',[1296,34,60],[1346,18,2],66),
  still('mer-arcade',[1206,1.7,224],[1250,6,226],78),
  still('mer-exchange',[1080,1.7,262],[1120,12,226],78),
  still('mer-court',[1008,40,290],[1008,4,222],62),
  still('mer-gardens',[1300,40,-170],[1346,8,-222],64),
  still('mer-plaza',[1094,1.7,40],[1124,14,-6],82),
  still('mer-cafe',[1254,1.7,-66],[1265,1.6,-86],72),
  still('mer-metro',[1366,1.7,-68],[1377,2.2,-83],72),
  still('mer-prom',[940,1.9,-64],[946,1.6,-110],78),
  still('mer-screen',[1222,1.7,-168],[1233,3,-148],70),
  still('mer-deck',[1106,210.4,3],[700,40,20],75),
  still('mer-lift',[1134,1.7,-31],[1123,5.4,-6],70),
  still('mer-pod',[1160,222,46],[1120,210,0],52),
  still('mer-food',[1128.5,214.4,-6.5],[1118,213.2,0],82),
  still('mer-hall',[1246,1.9,-98],[1228,2.2,-112],80),
  still('mer-east',[1420,120,330],[1200,60,-40],66)
])
// Four columns of Helix House are blown away. It leans, breaks in the air and is
// crushed storey by storey: after 2, 4, 6, 8 and 20 seconds from the street and from
// the air.
const cut={eval:`(()=>{const {structures}=run.arena,s=structures.list.find(s=>s.name==='Helix House')
  for(const k of [0,1,2,3]){const m=s.ids.get('post'+k);structures.strike(m,1e4,m.p.clone(),vec(0,0,1))}
  return s.members.filter(m=>m.standing).length})()`}
const fall=n=>[still('mer-fall-street-'+n,[1120,2,-169],[1226,46,-136],76),still('mer-fall-air-'+n,[1118,66,-30],[1232,46,-130],70)]
export const meridianFall=group([
  {aim:[[1120,2,-169],[1226,46,-136]]},{tick:60},cut,
  {tick:120},...fall(2),{tick:120},...fall(4),{tick:120},...fall(6),{tick:120},...fall(8),{tick:720},...fall(20)
])
// Inside Helix House: whoever stands there opens the windows of the storeys round him.
export const meridianInside=group([
  {aim:[[1239.6,41.9,-119.4],[1224,41.1,-117.5]]},{tick:70},still('mer-inside',[1239.6,41.9,-119.4],[1224,41.1,-117.5],84),
  still('mer-window',[1236,41.9,-121],[1246,40.6,-132],80),
  still('mer-stairs',[1230.8,1.9,-119.6],[1231.3,2.3,-111.9],74),
  {aim:[[1232,10,-88],[1232,13,-112]]},{tick:70},still('mer-lookin',[1236,9,-90],[1231,14,-112],70)
])
// The skyline at night, with power.
export const meridianNight=group([
  {aim:[[790,14,40],[1120,92,0]]},{tick:20},
  still('mer-night',[790,14,40],[1120,92,0],66,{look:'night'}),still('mer-night-street',[1064,1.7,60],[1120,50,-6],78,{look:'night'}),
  still('mer-night-plaza',[1134,1.7,-31],[1123,5.4,-6],74,{look:'night'})
])
