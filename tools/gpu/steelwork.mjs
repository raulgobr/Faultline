// Structures that carry themselves: a stack, a harbour crane and tanks on the empty
// lots of Cinder Point. Cameras are in metres from the middle of the scene.
const O=[-588,0,420]
const at=(x,y,z)=>[O[0]+x,y,O[2]+z]
const build=`(async()=>{
  const {arena,player}=run,B=await import('/src/game/steelwork-parts.js'),{part,rot,MAT}=await import('/src/game/common.js')
  player.arrival=0
  const o=vec(${O.join()}),here=(x,z)=>({x:o.x+x,y:.23,z:o.z+z}),s=arena.structures
  run.at=(x,y,z)=>vec(o.x+x,y,o.z+z)
  run.stack=s.add({name:'Stack',category:'structure',...here(0,0),members:B.chimney('ring',0,0,64)})
  const deck=B.join(B.platform(0,12,0,13,11),{parts:[part(0,11.2,0,13.4,1.3,11.4,0xc8892b,MAT.METAL)],hulls:[],mass:30})
  const house={parts:[part(0,15.1,-1.5,5.4,4.6,8.4,0xd39a35,MAT.METAL),part(2.75,15.6,1.5,.08,1.3,1.6,0x20313a,MAT.GLASS),part(0,15.4,2.75,3.4,1.5,.08,0x20313a,MAT.GLASS),part(0,14.8,-7.3,5,3,3.2,0x6d6a64,MAT.CONCRETE)],
    hulls:[{p:vec(0,15.1,-1.5),s:vec(5.4,4.6,8.4)},{p:vec(0,14.8,-7.3),s:vec(5,3,3.2)}],mass:60}
  run.crane=s.add({name:'Crane 1',category:'crane',...here(-44,14),yaw:.5,members:[
    ...B.legs('leg',11,9,10.6,{thick:.8,color:0xc8892b}),
    {id:'portal',on:['leg0','leg1','leg2','leg3'],needs:3,...deck},
    {id:'house',on:['portal'],...house},
    {id:'mast',on:['house'],...B.lattice(vec(0,17.4,-2.4),vec(0,30,-2.4),2.6,{top:.5,color:0xc8892b})},
    {id:'boom',on:['house','mast'],needs:2,...B.join(B.lattice(vec(0,15.4,3),vec(0,37,33),2.4,{top:.42,color:0xc8892b}),
      {parts:[[-.5,30,-2.4],[.5,30,-2.4]].map(p=>({...B.pipe([vec(...p),vec(p[0],36.6,32.4)],.05,{color:0x2c2d2e}).parts[0]})),hulls:[],mass:.4})},
    {id:'hook',on:['boom'],joint:0,parts:[...B.pipe([vec(0,36.6,33),vec(0,14,33)],.05,{color:0x2c2d2e}).parts,part(0,13.4,33,.9,1.4,.6,0xd8b13a,MAT.METAL)],
      hulls:[{p:vec(0,13.4,33),s:vec(.9,1.4,.6)}],mass:.9}
  ]})
  run.tanks=[[36,-18,7,10],[56,-16,7,10],[45,3,8,9],[66,6,5,12]].map(([x,z,r,h],i)=>
    s.add({name:'Tank '+(i+1),category:'tankfarm',...here(x,z),members:B.fuelTank('tank',0,0,r,h)}))
  run.rack=s.add({name:'Pipe rack',category:'structure',...here(20,24),members:[0,1,2,3].flatMap(i=>[
    {id:'post'+i,...B.join(B.beam(vec(i*12,0,-1.6),vec(i*12,6,-1.6),.4),B.beam(vec(i*12,0,1.6),vec(i*12,6,1.6),.4),B.beam(vec(i*12,6,-2),vec(i*12,6,2),.4))},
    ...i?[{id:'run'+i,on:['post'+(i-1),'post'+i],needs:2,...B.join(...[-1.2,-.4,.5,1.3].map((z,k)=>B.pipe([vec(i*12-12,6.5,z),vec(i*12,6.5,z)],.2+.06*(k%3),{color:[0x9a9d9f,0xb08a3c,0x7d8a6e,0x8c5a48][k]})))}]:[]
  ])})
  arena.physics.sync()
  return s.list.map(a=>[a.name,a.members.length,a.members.reduce((n,m)=>n+m.parts.length,0),Math.round(a.mass)])
})()`
const still=(shot,eye,target,fov=58)=>({shot,eye:at(...eye),target:at(...target),fov})
const run=code=>({eval:`(()=>{const {arena}=run,s=arena.structures;${code}})()`})
const report=run(`return [...s.wrecks].map(w=>[w.members.length,+w.p.x.toFixed(1),+w.p.y.toFixed(1),+w.p.z.toFixed(1),+w.mass.toFixed(1)])`)
export const steelwork=Object.assign([
  {eval:build},{tick:4},
  still('all',[10,24,92],[4,18,0],64),still('crane',[-70,6,52],[-42,19,14],62),still('tanks',[62,9,34],[48,5,-6],60),
  still('stack-top',[14,60,16],[0,58,0],40),still('far',[-10,30,260],[0,20,0],40)
],{areas:['refinery']})
const film=(name,ticks,...views)=>[{tick:ticks},...views.map(v=>({...v,shot:name+'-'+v.shot}))]
export const steelstack=Object.assign([
  {eval:build},{tick:4},
  run(`s.strike(run.stack.ids.get('ring1'),5000,run.at(-3.2,13,1.6),vec(1,0,-.3).normalize());return s.wrecks.size`),
  ...[[40],[90],[70],[60],[50],[40],[60],[240]].flatMap(([n],i)=>[...film('stack'+i,n,still('side',[-14,14,86],[-14,26,0],70)),report]),
  still('stack-stump',[-12,14,20],[0,10,0],52),still('stack-end',[-40,9,30],[-22,2,4],62)
],{areas:['refinery']})
export const steelcrane=Object.assign([
  {eval:build},{tick:4},
  run(`for(const i of [1,2])s.strike(run.crane.ids.get('leg'+i),900,run.crane.ids.get('leg'+i).p.clone(),vec(0,0,-1));return s.wrecks.size`),
  ...[60,60,50,40,40,60,240].flatMap((n,i)=>[...film('crane'+i,n,still('side',[-78,9,58],[-40,14,18],66)),report])
],{areas:['refinery']})
export const steelfire=Object.assign([
  {eval:build},{tick:4},
  run(`const m=run.tanks[0].members[0];s.strike(m,m.hp*.55,run.at(32.5,4,-12),vec(0,0,-1));return m.hp`),
  ...film('fire0',50,still('near',[24,4,16],[38,6,-14],60)),
  ...film('fire1',200,still('near',[24,4,16],[38,6,-14],60)),
  run(`const m=run.tanks[0].members[0];if(m.standing)s.strike(m,900,run.at(32.5,4,-12),vec(0,0,-1));return s.fuses.length`),
  ...[14,20,40,80,200,500].flatMap((n,i)=>[...film('fire'+(i+2),n,still('wide',[-14,20,72],[46,10,-6],62)),report]),
  still('fire-after',[30,16,30],[48,2,-6],62)
],{areas:['refinery']})
