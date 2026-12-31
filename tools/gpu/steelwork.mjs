// Structures that carry themselves, as they come down: a chimney of the refinery, a
// crane on the quay and the fuel tanks of the airport. See src/game/steelwork.js.
const still=(shot,eye,target,fov=60)=>({shot,eye,target,fov})
const run=code=>({eval:`(()=>{const {arena,player}=run,s=arena.structures,named=n=>s.list.find(b=>b.name===n);player.arrival=0;${code}})()`})
// What lies or falls around: members, place and mass of the pieces.
const report=run(`return {pieces:[...s.wrecks].map(w=>[w.structure.name,w.members.length,+w.p.x.toFixed(1),+w.p.y.toFixed(1),+w.p.z.toFixed(1),Math.round(w.mass)]).slice(0,24),
  fires:s.torches.length,fuses:s.fuses.length}`)
const film=(name,steps,...views)=>steps.flatMap((tick,i)=>[{tick},...views.map(([label,...v])=>still(name+i+label,...v)),report])

const side=['',[-500,34,120],[-582,30,214],66],end=['-end',[-560,9,262],[-586,8,214],66]
export const steelstack=Object.assign([
  {tick:4},still('stack-before',...side.slice(1)),
  run(`const b=named('North chimney'),m=b.members.find(m=>m.c.y>9&&m.c.y<22)??b.members[1];
    s.strike(m,1e5,m.p.clone().add(vec(1.5,0,2.4)),vec(-.5,0,-.85));return [m.id,b.members.length,s.wrecks.size]`),
  ...film('stack',[60,110,60,45,45,60],side),...film('stack-down',[240],side,end)
],{areas:['refinery']})

const water=['',[-392,18,-92],[-474,24,-66],68]
export const steelcrane=Object.assign([
  {tick:4},still('crane-before',...water.slice(1)),
  run(`const b=named('CRANE 2');for(const id of ['seaN','landN']){const m=b.ids.get(id);s.strike(m,1e5,m.p.clone().setY(7),vec(0,0,1))};return [b.members.filter(m=>m.standing).length,s.wrecks.size]`),
  ...film('crane',[60,80,50,40,40,60],water),...film('crane-down',[240],water,['-quay',[-476,5,-128],[-478,8,-70],70])
],{areas:['docks']})

// The fuel farm of the airport. One tank is hit, the others are left to the fire.
const yard=['',[178,11,566],[212,6,530],62]
export const steelfire=Object.assign([
  {tick:4},still('fire-before',...yard.slice(1)),
  run(`const b=s.list.filter(b=>b.name.startsWith('Fuel tank'))[1],m=b.members.find(m=>m.fuel);
    s.strike(m,m.maxHp*.5,m.p.clone().add(vec(-3.4,0,3.9)),vec(.66,0,-.75));return [b.name,m.p.x,m.p.z,m.hp,m.fuel]`),
  ...film('fire',[50,240,120,12,20,50,120,300,500],yard),
  still('fire-after',[176,24,574],[212,4,528],58)
],{areas:['airport']})

// What escapes from four boilers that are hit at the same moment.
export const steelburst=Object.assign([
  {eval:`(async()=>{
    const {arena,player}=run,{part,rot,MAT}=await import('/src/game/common.js')
    player.arrival=0
    run.boilers=['steam','gas','dust','water'].map((burst,i)=>arena.structures.add({name:burst,category:'structure',x:i*13-19.5,z:700,members:[
      {id:'shell',mass:14,burst,hollow:.12,parts:[part(0,5,0,4,10,4,0x9aa0a4,MAT.METAL,rot(),'barrel')],hulls:[{p:vec(0,5,0),s:vec(4,10,4),round:true}]}]}))
    arena.physics.sync()
    return run.boilers.map(b=>b.name)
  })()`},{tick:4},
  run(`for(const b of run.boilers)s.strike(b.members[0],900,vec(b.p.x,4.5,702),vec(0,0,-1));return s.wrecks.size`),
  ...film('burst',[30,60,120],['',[0,6,738],[0,7,700],66])
],{areas:['airport']})
