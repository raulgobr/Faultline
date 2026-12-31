import {vec} from '../../src/game/common.js'
import {Crowd} from '../../src/game/crowd.js'
import {Response} from '../../src/game/response.js'
import {Score} from '../../src/game/score.js'
import {resolveContact} from '../../src/game/outcomes.js'

// Streets without buildings, with the real crowd, response and road planner.
// Physics only remembers who has a body, so a rescue takes a second to run.
const dt=1/60
const body=()=>({setNextKinematicTranslation(){},setNextKinematicRotation(){},setLinvel(){},setAngvel(){},enableCcd(){},
  setLinearDamping(){},linvel:()=>vec(),angvel:()=>vec(),isSleeping:()=>true,isKinematic:()=>true})

// `areas` are districts from AREAS in world.js.
export function rescueScene(eye=vec(2,3,150),areas=[]){
  const events=[],score=new Score('free')
  const player={eye,yaw:0,pitch:0,dir:vec(0,0,-1),velocity:vec(),arrival:0,vanished:false}
  const arena={time:0,score,areas,city:{towers:[],props:[],areas},cars:[],objects:[],active:new Set(),ruins:[],falling:[],bridges:[],
    fx:{fires:[]},detail:2,craters:null,
    physics:{ray:()=>null,attach(u){u.body=body()},awaken(){}},
    emit(kind,p,size=1,dir,obj){
      events.push(kind)
      arena.response?.event(kind,p,size)
      arena.crowd?.event(kind,p,size,dir,obj)
    },
    activate(u){u.active=true},award(){},kick(){},blast(){},
    remove(u){const i=arena.objects.indexOf(u);if(i>=0)arena.objects.splice(i,1)}}
  const response=arena.response=new Response(arena,player)
  const crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  const step=()=>{
    arena.time+=dt
    response.step(dt)
    crowd.step(dt,player.eye)
  }
  const scene={arena,crowd,response,score,player,events,medics:response.medics,
    walker(x,z){
      const a=crowd.add(vec(x,.16,z))
      a.from=a.dest
      a.dest=a.from.links[0]
      return a
    },
    // A graze lets them limp on, a hard hit does not let them get up.
    wound(a,hard=false){
      if(hard)a.trait=Math.max(a.trait,.6)
      resolveContact(crowd,{person:a,p:a.p.clone(),bodyPart:'leg'},vec(1,0,0),hard?3.4:1.4,'auto')
      return a
    },
    kill(a){crowd.kill(a,vec(1,0,0),2);return a},
    get ambulances(){return response.units.filter(u=>u.kind==='ambulance')},
    get paramedics(){return crowd.people.filter(a=>a.occupation==='ambulance'&&!a.dead)},
    // Runs until `done` says so. Returns the seconds that took, or Infinity.
    run(seconds,done){
      const from=arena.time
      for(let i=Math.round(seconds/dt);i>0;i--){
        step()
        if(done?.())return arena.time-from
      }
      return done?Infinity:seconds
    }}
  return scene
}
