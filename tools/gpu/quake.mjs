// The earthquake and the tornado: from the street, from a roof and from afar.
const still=(shot,eye,target,fov=66,extra={})=>({shot,eye,target,fov,...extra})
const near=(shot,spot,fov=66)=>({shot,spot,fov})
const step=code=>({eval:`(async()=>{const {arena,player,fx}=run,round=v=>v.toArray().map(x=>+x.toFixed(2));
  run.look=(name,target,eye)=>{(run.spots??={})[name]={eye:round(eye),target:round(target)}};${code}})()`})

// The strong part of the quake, and the streets when it is over.
export const quake=[{tick:4},
  {aim:[[3.2,1.75,74],[-4,6,-60]]},
  step(`return arena.disasters.start('quake')`),
  {tick:560},
  still('quake-street',[3.2,1.75,74],[-4,9,-60],68),
  still('quake-roof',[2,89,108],[38,60,-13],64),
  {tick:45},
  still('quake-roof-later',[2,89,108],[38,60,-13],64),
  still('quake-far',[120,190,330],[-20,20,-80],58),
  {tick:515},
  step(`const c=arena.disasters.cracks?.list??[],near=[...c].sort((a,b)=>Math.hypot(a.x-3,a.z-74)-Math.hypot(b.x-3,b.z-74))[0];
    if(near){const [x,z]=near.lines[0][Math.floor(near.lines[0].length/2)],[x0,z0]=near.lines[0][0];
      run.look('crack',vec(x,0,z),vec(x0+2.6,1.7,z0-3))}
    return {cracks:c.length,falls:run.counts.collapse,active:arena.active.size}`),
  near('quake-crack','crack',62),
  still('quake-street-late',[3.2,1.75,74],[-4,9,-60],68),
  still('quake-late',[60,120,230],[-10,10,-20],60)
]

// The funnel walks by, down the avenue and past the camera.
export const tornado=[{tick:4},
  {aim:[[3.2,1.75,74],[-4,6,-60]]},
  step(`arena.disasters.start('tornado',{at:{x:-6,z:-190},passes:16,wide:34});arena.disasters.run.age=5;return arena.disasters.run.p.toArray()`),
  {tick:60},
  // One picture so that the shader is made, and time for the driver.
  still('tornado-forming',[3.2,1.75,74],[-4,40,-190],70,{settle:2}),
  step(`await renderer.ctx.compiled(()=>new Promise(done=>setTimeout(done,8)));return 'compiled'`),
  {tick:360},
  still('tornado-street',[3.2,1.75,74],[-4,38,-100],72),
  still('tornado-roof',[2,89,108],[-4,60,-100],64),
  still('tornado-far',[300,120,860],[0,110,-90],46),
  {tick:300},
  step(`const s=arena.disasters.run,{x,z}=s.p;run.look('near',vec(x,20,z),vec(4,1.75,z+58));run.look('air',vec(x,50,z),vec(x+95,120,z+150));
    return {held:s.catch.count,cars:s.catch.cars,thrown:s.catch.thrown,lifted:s.lifted,p:s.p.toArray(),active:arena.active.size}`),
  near('tornado-near','near',80),near('tornado-air','air',62)
]
// Over the harbour it is white.
export const waterspout=[{tick:4},
  {aim:[[-226,3,40],[-420,30,60]]},
  step(`arena.disasters.start('tornado',{at:{x:-350,z:30},passes:14,wide:32});const s=arena.disasters.run;s.age=8;s.walk=()=>{s.wet=1;s.p.y=-3.6};return s.p.toArray()`),
  {tick:120},still('spout-forming',[-228,4,60],[-350,60,30],70,{settle:2}),
  step(`await renderer.ctx.compiled(()=>new Promise(done=>setTimeout(done,8)));return 'compiled'`),
  {tick:60},still('spout-shore',[-228,4,60],[-350,60,30],70)
]
