// The animals of the farms: a herd from two, eight and thirty metres, the pasture
// from above, and what happens when something frightens them.
const setup=`(()=>{
  const {arena,player}=run,farm=arena.livestock
  player.arrival=0
  run.spots={}
  const h=farm.ground
  // The animals wake where the player is, so he goes along.
  const put=(name,eye,target)=>{player.eye.set(...eye);return run.spots[name]={eye,target}}
  run.look=(name,x,z,up,tx,tz,tup)=>put(name,[x,h(x,z)+up,z],[tx,h(tx,tz)+tup,tz])
  // The animal of a kind that has the most of its own around it, and a view of it.
  run.find=(kind,test=()=>true)=>{
    let best=null,most=-1
    for(const a of farm.list)if(a.kind===kind&&!a.loose&&test(a)){
      const n=farm.list.filter(b=>b!==a&&b.p.distanceTo(a.p)<14).length
      if(n>most){most=n;best=a}
    }
    return best
  }
  run.by=(name,kind,far,side,up=1.6,aim=.55,test)=>{
    const a=run.find(kind,test)
    if(!a)return null
    const w=a.yaw+side,x=a.p.x-Math.sin(w)*far,z=a.p.z-Math.cos(w)*far
    put(name,[x,h(x,z)+up,z],[a.p.x,a.p.y+a.rig.height*aim,a.p.z])
    return [a.kind,a.state,Math.round(a.p.x),Math.round(a.p.z)]
  }
  run.only=ms=>{for(let i=0;i<ms*60;i++){arena.time+=1/60;arena.physics.steps++;farm.step(1/60)}}
  return farm.list.length
})()`
const see=(name,spot,fov=50,extra={})=>({shot:name,spot,fov,...extra})
const at=(name,...rest)=>({eval:`run.by('${name}',${rest.join(',')})`})
const close=[at('cow2',"'cow'",3.1,'1.15',1.5,.62,"a=>a.stance.lie<.2&&a.row===0"),{tick:20},see('cow-02m','cow2',62),
  at('cow8',"'cow'",8,'.9',1.65,.5),{tick:20},see('cow-08m','cow8',52),at('cow30',"'cow'",30,'.8',3.2,.4),{tick:4},see('cow-30m','cow30',46),
  at('sheep2',"'sheep'",2.1,'.9',1.1,.6),{tick:20},see('sheep-02m','sheep2',60),at('sheep8',"'sheep'",8,'.7',1.6,.4),{tick:10},see('sheep-08m','sheep8',50),
  at('horse2',"'horse'",3.4,'1',1.6,.66),{tick:20},see('horse-02m','horse2',62),at('horse8',"'horse'",8,'.9',1.65,.5),{tick:10},see('horse-08m','horse8',52),
  at('goat2',"'goat'",2.2,'.9',1.2,.6),{tick:20},see('goat-02m','goat2',58),
  at('hen2',"'hen'",1.5,'.9',.75,.5),{tick:20},see('hen-02m','hen2',58),at('cock2',"'rooster'",1.4,'1.1',.7,.5),{tick:20},see('rooster-02m','cock2',58),
  at('dog2',"'collie'",2.2,'.8',1.1,.5),{tick:20},see('collie-02m','dog2',52)]
// A shot beside a herd that stands at its fence, and the next seconds.
const run=[{eval:"run.look('rush',719,-1290,1.7,719,-1318,1)"},{eval:`(()=>{const f=run.arena.livestock.pastures.find(f=>f.id==='north'),{members}=f.herds[0]
  members.forEach((a,i)=>{a.p.x=700+i%7*5.5;a.p.z=-1288-Math.floor(i/7)*4.5;a.lie=a.stance.lie=0;a.stance.down=1;a.state='graze'})})()`},{tick:8},see('rush-0','rush',64),
  {eval:"run.arena.livestock.scare(vec(716,2,-1276),90,1.25)"},{tick:130},see('rush-1','rush',64),{tick:110},see('rush-2','rush',64)]
export const livestock=Object.assign([{eval:setup},{tick:2},...close,{eval:"run.look('north',655,-1205,9,735,-1275,0)"},{tick:6},see('north','north',60),...run],{areas:['goldfield']})
// The meadows below Highmoor, and the pets of Fernhill and the Lantern Quarter.
export const livestockalm=Object.assign([{eval:setup},{tick:2},
  at('bell2',"'cow'",3.2,'1',1.55,.66,"a=>a.bells&&a.stance.lie<.2"),{tick:20},see('bell-02m','bell2',60),{eval:"run.look('alm',214,-1222,4,262,-1262,-2)"},{tick:6},see('alm','alm',58),
  at('alm8',"'cow'",9,'.6',1.8,.5,"a=>a.bells"),{tick:10},see('alm-08m','alm8',56)],{areas:['highmoor','hills']})
const pet=(name,kind,far,up,test='true')=>[{eval:`(()=>{const a=run.find('${kind}',a=>!a.hidden&&(${test}));if(a)run.by('${name}','${kind}',${far},.9,${up},.5,b=>b===a);return a&&[a.kind,a.high,a.leads,a.p.x,a.p.z]})()`},{tick:16},see(name,name,54)]
export const livestockpets=Object.assign([{eval:setup},{eval:"run.look('fern',60,-1000,6,100,-1030,2)"},{tick:200},{eval:"run.only(20)"},see('fern','fern',60),
  ...pet('cat','cat',1.6,.5),...pet('dog','labrador',2.4,1,'!a.leads'),...pet('lead','terrier',2.6,1.1,'a.leads'),...pet('lead8','labrador',5,1.6,'a.leads')],{areas:['hills','oldtown']})
