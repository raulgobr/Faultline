// Stillwater Dam between Highmoor and the quarry: from the valley, from the crest,
// and while it breaks. `--areas=reservoir`, and with goldfield for the farms: without
// it there is a hole where the flat land lies. See run.mjs.
const still=(name,eye,target,fov=63)=>({shot:name,eye,target,fov})
export const reservoir=Object.assign([
  {tick:8},
  still('valley',[512,6,-1252],[505,17,-1355],62),
  still('air',[610,75,-1240],[500,10,-1400],62),
  still('lake',[470,34,-1440],[510,22,-1330],66),
  still('crest',[474,34.4,-1350.5],[505,31,-1362],70),
  still('foot',[519,4.6,-1290],[522,10,-1345],70),
  still('hall',[531,4.7,-1303],[529,5,-1330],72),
  still('road',[505,3.4,-1190],[512,12,-1350],50),
  still('west',[448,38.5,-1322],[500,28,-1365],70),
  still('winch',[499,34,-1359.5],[506,33,-1363.5],66),
  still('door',[536.5,5,-1340],[525.5,4.6,-1346],60),
  still('desk',[527.6,5,-1314.5],[534,4.2,-1311.4],62)
],{areas:['reservoir']})

// The wall cracks, bursts and lets the lake go. Seconds after the first crack.
const seconds=n=>({tick:Math.round(n*60)})
export const reservoirbreak=Object.assign([
  {tick:8},
  {eval:`(()=>{run.camera.at=[590,34,-1250];run.arena.viewer.set(590,34,-1250)})()`},
  {eval:`(()=>{const r=run.arena.reservoir;for(const b of r.blocks)if(Math.abs(b.k)<3&&b.row>1&&b.row<4)b.m.hp*=.35})()`},
  seconds(6),
  still('jets',[540,9,-1290],[503,14,-1360],58),
  seconds(4.2),
  still('burst',[590,34,-1250],[500,8,-1350],62),
  seconds(1.6),
  still('fall',[590,34,-1250],[500,8,-1350],62),
  seconds(2.2),
  still('wave-3',[462,26,-1268],[512,8,-1335],66),
  still('wall',[503,4.2,-1222],[508,7,-1300],66),
  seconds(3),
  still('wave-6',[464,16,-1180],[502,4,-1262],66),
  seconds(6),
  still('wave-12',[472,15,-1052],[480,2,-1140],66),
  seconds(8),
  still('wave-20',[575,7,-1003],[490,1,-1035],60),
  seconds(14),
  still('wave-34',[640,30,-990],[540,-2,-1090],66),
  seconds(9),
  still('village',[846,5.5,-914],[770,.5,-935],62),
  seconds(11),
  still('wave-54',[462,26,-1268],[512,8,-1335],66),
  seconds(50),
  still('after',[610,75,-1240],[500,10,-1400],62),
  still('mud',[491,3.4,-1214],[483,.8,-1236],62),
  still('farm',[846,5.5,-914],[770,.5,-935],62)
],{areas:['reservoir','goldfield']})
