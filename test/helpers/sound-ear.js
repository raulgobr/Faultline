import {stage} from './sound-stage.js'

const fx={fires:[],chips:[],contacts:[]}
// The mixer of the game over a simulation that runs by itself. It hears the events
// and reads the state of the real thing, so whatever is called differently there
// falls silent in a test. `events` grows while the simulation runs.
export function listen(t,{arena,player,events}){
  const {audio,ctx}=stage(t),heard=new Set(),strike=audio.strike.bind(audio)
  audio.later.complete(ctx,audio.bank)
  audio.strike=(e,at)=>{const ok=strike(e,at);if(ok)heard.add(e.kind);return ok}
  let told=events.length
  const tick=()=>{
    for(;told<events.length;told++){const e=events[told];audio.play(e.name,e.p,e.size,e.obj,e.dir)}
    ctx.advance(1/60)
    audio.update(player.eye,player.dir,player.velocity?.length()??0,false,false,false,arena,fx)
  }
  // Loops that fade out for good do not count.
  const live=name=>{const l=audio.loops.live.get(name);return l&&l.silent===null?l.last:null}
  return {audio,heard,tick,level:name=>live(name)?.level??0,pan:name=>live(name)?.pan??0}
}
