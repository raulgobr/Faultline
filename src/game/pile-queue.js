import {RuinBuilder} from './ruin-model.js'

// A pile that grows needs a new model up to fifteen times a second, and the one
// of a large heap takes several milliseconds to build. Many at once made the
// longest frames of a collapse. So they are built in handfuls of fragments,
// only a few per frame, and a pile is drawn as it was a moment ago until its
// next model is ready.
//
// Handfuls per frame, and how many more for a pile close to the player: even
// the largest heap must not be more than two frames late there.
const FEW=8,MANY=26,CLOSE=30**2
// The change of a pile that only got another colour or level of detail, metres.
const SLIGHT=.15
// Close to the player comes first, then what has been begun, then the rest.
const FIRST=1e6,BEGUN=1e3

// An entry carries the pile (`ruin`), the level that suits its `distance`
// (squared) now (`wanted`), and what is drawn of it: `parts`, `lod`, `version`
// and `tall`, how high the pile was then. `ready` gets an entry with new parts.
export class PileQueue{
  constructor(ready){
    this.ready=ready
    this.frame=0
  }
  // Once per frame. `all` builds everything in one go.
  advance(entries,all=false){
    this.frame++
    let spent=0,entry
    while(entry=this.choose(entries)){
      const {ruin,wanted}=entry,most=all?Infinity:entry.distance<CLOSE?MANY:FEW
      const job=entry.job??={lod:wanted,version:ruin.revision,tall:ruin.s.y,work:new RuinBuilder(ruin,wanted)}
      for(let ready=false;!ready;ready=job.work.step())if(spent++>=most)return
      this.show(entry,job,job.work.parts)
    }
  }
  show(entry,{lod,version,tall},parts){
    Object.assign(entry,{lod,version,tall,parts,job:null,since:0})
    this.ready(entry)
  }
  // The largest change in the picture, and nobody waits for ever.
  choose(entries){
    let best=null,most=0
    for(const entry of entries){
      const {ruin,distance}=entry
      if(entry.lod===entry.wanted&&entry.version===ruin.revision){
        entry.job=null
        continue
      }
      entry.since||=this.frame
      const change=(SLIGHT+Math.abs(ruin.s.y-entry.tall))/(CLOSE+distance)
      const weight=change*(1+this.frame-entry.since)*(distance<CLOSE?FIRST:entry.job?BEGUN:1)
      if(weight>most){most=weight;best=entry}
    }
    return best
  }
}
