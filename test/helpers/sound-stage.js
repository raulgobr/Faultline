import {vec,seeded,FORWARD} from '../../src/game/common.js'
import {AudioFX} from '../../src/game/audio.js'
import {FakeAudioContext,installAudio} from './fake-audio.js'

export const dt=1/60
// The mixer of the game on a stand-in device, with a player in an empty city.
// Tests move `player` and `arena` by hand, as the simulation would. Chance is
// the same in every run.
export function stage(t,seed=Number(process.env.SOUND_SEED||11)){
  const chance=Math.random
  Math.random=seeded(seed)
  const {ctx,restore}=installAudio(new FakeAudioContext()),audio=new AudioFX(),eye=vec(0,1.7,0),view=FORWARD.clone()
  t.after(()=>{audio.pause();restore();Math.random=chance})
  audio.configure({volume:1})
  audio.unlock()
  audio.paint()
  const player={eye,velocity:vec(),craft:null,mask:false,grounded:true,flying:false,vanished:false}
  const arena={city:{towers:[]},cars:[],falling:[],rubble:new Set(),response:{units:[],shots:[],player}}
  const fx={fires:[],chips:[],contacts:[]}
  const frame=()=>{ctx.advance(dt);audio.update(eye,view,0,false,false,false,arena,fx)}
  // Everything that began to sound since the last call to run().
  let seen=0
  const strikes=[],strike=audio.strike.bind(audio)
  audio.strike=(e,at)=>{
    const before=new Set(audio.voices.live),ok=strike(e,at)
    if(ok)for(const voice of audio.voices.live)if(!before.has(voice))strikes.push({kind:e.kind,voice,level:e.level,size:e.size,parts:[...voice.parts],
      at:Math.min(...[...voice.parts].map(p=>p.node.began))})
    return ok
  }
  const run=seconds=>{
    for(let i=0;i<Math.round(seconds/dt);i++)frame()
    const fresh=strikes.slice(seen)
    seen=strikes.length
    return fresh
  }
  frame()
  return {ctx,audio,arena,player,eye,frame,run,
    loop:name=>{const l=audio.loops?.live.get(name);return l&&l.silent===null?l:null},
    texture:loop=>Object.keys(audio.bank).find(k=>audio.bank[k]===loop?.node.buffer),
    names:parts=>parts.map(p=>Object.keys(audio.bank).find(k=>[audio.bank[k]].flat().includes(p.node.buffer)))}
}
