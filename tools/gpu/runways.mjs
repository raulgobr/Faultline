// The large airport: its runways, lanes and stands from the tower, from a plane on
// its way down and at eye level, by day and by night. See run.mjs.
const still=(name,eye,target,fov=63)=>({shot:name,eye,target,fov})
const areas=['airfield','airport','concourse','cargo']
export const runways=Object.assign([
  {tick:4},
  still('r-air',[0,420,1620],[0,0,1040],74),
  still('r-top',[-760,300,1210],[-740,0,1200],70),
  still('r-tower',[-52,48,612],[-120,0,1064],70),
  still('r-final',[-1290,52,1344],[-760,0,1344],52),
  still('r-short',[-1010,16,1064],[-700,0,1064],62),
  still('r-eye',[-912,1.9,1064],[-700,.5,1064],66),
  still('r-numbers',[-868,9,1330],[-846,0,1346],66),
  still('r-touch',[-640,3,1330],[-560,0,1347],66),
  still('r-hold',[-560,2.2,985],[-560,0,1012],70),
  still('r-cross',[-240,22,900],[-196,0,950],70),
  still('r-lane',[60,2,770],[60,.6,900],66),
  still('r-stand',[431,30,884],[440,0,790],72),
  still('r-standeye',[524,2,838],[516,.4,820],70),
  still('r-seam',[-262,3,700],[-320,0,760],72),
  still('r-grass',[-420,2,1160],[-380,.3,1130],66),
  still('r-edge',[-420,1.9,1096],[-400,0,1084],70),
  still('r-old',[-150,60,860],[0,0,640],74),
  still('r-cargo',[-520,60,880],[-520,0,740],74),
  still('r-notch',[-938,34,902],[-936,0,950],70),
  still('r-ditch',[-412,2.1,1141],[-396,0,1150],66),
  still('r-ring',[-1004,4,1200],[-960,0,1240],72)
],{areas})
// The same field at night: what a pilot sees on his way down, the lanes, and what is
// left when the power fails. Run it with --look=night, and with --look=rain.
export const runlights=Object.assign([
  {tick:4},
  still('l-final',[-1850,60,1344],[-760,0,1344],46),
  still('l-high',[-1500,70,1344],[-760,0,1344],50),
  still('l-low',[-1500,16,1344],[-760,0,1344],50),
  still('l-short',[-1060,9,1344],[-700,0,1344],62),
  still('l-eye',[-930,1.9,1064],[-700,.5,1064],66),
  still('l-hold',[-560,2.6,975],[-560,0,1010],70),
  still('l-tower',[-52,48,612],[-120,0,1064],70),
  still('l-air',[-300,240,1560],[-40,0,1080],74),
  still('l-apron',[360,26,960],[560,0,800],70),
  still('l-papi',[-930,38,1344],[-600,0,1310],26),
  still('l-pier',[-1330,7,1322],[-1200,0,1344],66),
  still('l-piernear',[-1068,2.7,1344.2],[-1200,2,1344],66)
],{areas})
// What stands on the grass and at the edge of the field.
export const rungear=Object.assign([
  {tick:4},
  still('g-local',[970,3,1362],[990,1.6,1344],70),
  still('g-glide',[-590,3,1408],[-613,6,1424],70),
  still('g-weather',[366,3.2,1190],[381,2.6,1170],66),
  still('g-beacon',[2,3.4,1262],[20,2.6,1241],62),
  still('g-power',[-112,4,832],[-90,2,812],62),
  still('g-hill',[-512,4.6,1458],[-470,2,1476],66),
  still('g-hilltop',[-455,4.6,1474.5],[-560,1,1344],70),
  still('g-gate',[968,2.6,966],[994,1.4,952],66),
  still('g-blast',[966,3,1096],[990,1.5,1064],66),
  still('g-sign',[-556,1.9,985],[-575,1,1001],44),
  still('g-pierday',[-1068,2.9,1344.3],[-1200,1.6,1344],66),
  still('g-pierside',[-1100,6,1290],[-1160,0,1344],66)
],{areas})
// The mains fail: first everything is dark, then the diesels bring the runways back.
const cut={eval:`(()=>{run.arena.power.cut(0,952,Infinity);return run.arena.power.lit(0,952)})()`}
export const rundark=Object.assign([
  {tick:4},cut,{tick:40},
  still('d-dark',[-1010,16,1064],[-700,0,1064],62),
  {tick:640},
  still('d-standby',[-1010,16,1064],[-700,0,1064],62)
],{areas:['airfield']})
// The remote stands and the yards between them, beyond the two piers.
export const runstands=Object.assign([
  {tick:4},
  still('p-air',[590,62,985],[500,0,850],70),
  still('p-a',[388,2.6,921],[470,3,892],72),
  still('p-yard',[579,2.4,916],[545,1.6,886],70),
  still('p-b',[642,9,934],[742,1,886],70),
  still('p-west',[316,3.4,906],[372,3,846],70),
  still('p-east',[944,2.8,824],[966,1.4,862],66),
  still('p-nose',[424,1.8,872],[410,3.2,897],66)
],{areas:['airfield','airport','concourse']})
