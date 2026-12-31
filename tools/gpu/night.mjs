// The night at every kind of place: a street, a crossing, a roof, over the
// water, at the docks, among police and in front of a helicopter. The same
// cameras show by day, at sunset and after rain that nothing has changed.
const still=(shot,eye,target,fov=66)=>({shot,eye,target,fov})
const near=(shot,spot,fov=66)=>({shot,spot,fov})
export const night=[{tick:30},
  still('night-street',[3.2,1.75,74],[-4,6,-60]),
  still('night-crossing',[8,1.75,64],[60,9,44]),
  still('night-roof',[2,89,108],[38,71,-13],64),
  still('night-high',[120,190,330],[-20,20,-80],58),
  still('night-water',[-262,4,60],[-120,34,-60]),
  still('night-docks',[232,3,70],[180,14,-40]),
  still('night-walk',[17.5,1.72,60],[24,1.9,30],60)
]

// A fight at four stars, in whichever of the two dark looks the run has.
const step=code=>({eval:`(()=>{const {arena,player,fx}=run,r=arena.response,round=v=>v.toArray().map(x=>+x.toFixed(2));
  run.look=(name,target,eye)=>{(run.spots??={})[name]={eye:round(eye),target:round(target)}};${code}})()`})
export const nightfight=[
  {aim:[[3.5,1.7,64],[0,20,-60]]},
  step(`arena.look='night';player.arrival=0;Object.assign(r,{level:4,points:900});r.rng=(s=>()=>((s=s*48271%2147483647)/2147483647))(7);
    const ready=()=>r.units.some(u=>u.kind==='helicopter'&&u.age>9)&&r.units.some(u=>u.kind==='patrol'&&u.p.distanceTo(player.eye)<50);
    let i=0;for(;i<2600&&!ready();i++){lab.tick(1);r.seenAt=arena.time;r.hp=100}
    const u=r.units.find(u=>u.kind==='helicopter'),car=r.units.find(u=>u.kind==='patrol');
    if(u){run.look('up',u.p,player.eye);run.look('side',u.p.clone().lerp(player.eye,.5),u.p.clone().add(vec(38,-6,30)));run.look('close',u.p,u.p.clone().add(vec(9,-2,-9)))}
    if(car)run.look('police',car.p,car.p.clone().add(vec(6,1.4,9)));
    return [i,r.units.map(u=>u.kind+' '+Math.round(u.p.distanceTo(player.eye))).join()]`),
  near('fight-up','up'),near('fight-side','side',72),near('fight-close','close',60),near('fight-police','police'),
  step(`arena.blast(vec(-14,3,30),8);for(let i=0;i<7;i++)lab.tick(1);run.look('blast',vec(-14,5,30),player.eye);return fx.lightCount`),
  near('fight-blast','blast'),
  step(`for(let i=0;i<150;i++){lab.tick(1);r.hp=100}return fx.fires.length`),
  near('fight-after','blast')
]

// Power fails in the blocks around the first crossing and two lamps fall.
export const nightpower=[{tick:4},
  step(`const cells=new Uint8Array(4096).fill(1);for(let x=-2;x<1;x++)for(let z=-3;z<1;z++)cells[(x+32)*64+z+32]=0;
    arena.power={cells,revision:1,lit:(x,z)=>cells[(Math.floor(x/56)+32)*64+Math.floor(z/56)+32]>0};return 'dark'`),
  still('power-street',[3.2,1.75,74],[-4,6,-60]),still('power-high',[120,190,330],[-20,20,-80],58)
]

// Reads the painted sky back and fits the numbers in environment-night.js.
export const skylight=[{tick:1},still('sky-only',[0,300,900],[0,420,0],100),{eval:`(()=>{
  const filter=renderer.environment.filter,[w,h]=filter.into(3),px=new Float32Array(w*h*4)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,px)
  const k=[1,1,1,1,1,1,1,1,1].map((_,i)=>[.0795775,.159155,.159155,.159155,.298416,.298416,.024868,.298416,.074604][i])
  const sh=k.map(()=>[0,0,0]),zenith=[0,0,0,0],horizon=[0,0,0,0],ground=[0,0,0,0]
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=((i+.5)/w-.5)*2*Math.PI,p=(j+.5)/h*Math.PI,x=Math.sin(p)*Math.sin(a),y=Math.cos(p),z=-Math.sin(p)*Math.cos(a)
    const solid=2*Math.PI*Math.PI/(w*h)*Math.sin(p),o=(j*w+i)*4,t=[1,y,z,x,x*y,y*z,3*z*z-1,x*z,x*x-y*y]
    for(let n=0;n<9;n++)for(let c=0;c<3;c++)sh[n][c]+=k[n]*t[n]*px[o+c]*solid
    const into=y>.8?zenith:y>0&&y<.2?horizon:y<-.3?ground:null
    if(into){for(let c=0;c<3;c++)into[c]+=px[o+c]*solid;into[3]+=solid}
  }
  const f=v=>+v.toFixed(5),mean=v=>v.slice(0,3).map(x=>f(x/v[3]))
  return {sh:sh.map(r=>r.map(f)),zenith:mean(zenith),horizon:mean(horizon),ground:mean(ground)}
})()`}]

// All shores in both dark looks, the lamp of the player's own helicopter, and
// what the graphics card pays for the night. Run it without --look.
const dark=(shot,eye,target,fov,look='night')=>({shot,eye,target,fov,look})
const cost=`(async()=>{const out={lamps:renderer.lamps.count}
  for(const quality of ['high','low'])for(const look of ['day','night','storm']){
    const r=await lab.bench({eye:[3.2,1.75,74],target:[-4,6,-60],fov:66,look,quality,w:1879,h:922,frames:12})
    out[quality+' '+look]=[r.cached.gpu,r.shadowed.gpu,r.cached.cpu]
  }
  return out})()`
export const nightshore=Object.assign([{tick:20},
  dark('shore-docks',[-628.5,1.9,2],[-628,6,-100],66),dark('shore-pier',[430,150,470],[620,0,300],62),
  dark('shore-midway',[569,2,240],[606,7,236],70),dark('shore-airport',[56,150,430],[40,0,640],66),
  dark('shore-power',[430,150,-120],[640,10,-350],62),dark('shore-fort',[-478,8,-240],[-560,5,-254],66),
  dark('shore-high',[120,190,330],[-20,20,-80],58),dark('shore-high-storm',[120,190,330],[-20,20,-80],58,'storm'),
  dark('shore-street-storm',[3.2,1.75,74],[-4,6,-60],66,'storm'),
  {eval:`(async()=>{const {arena,player}=run,{buildUnit}=await import('/src/game/fleet.js'),u=buildUnit('helicopter')
    Object.assign(u,{hp:100,military:true,active:false,p:vec(4,24,58),q:run.camera.q.clone().identity(),v:vec()})
    arena.objects.push(u);player.craft={obj:u,eye:vec(4,28,72),handler:{}};player.dir.set(.05,-.42,-.9).normalize()
    arena.look='night';return 'own helicopter'})()`},
  dark('own-craft',[22,17,76],[0,9,26],70),
  {eval:cost}
],{areas:true})
