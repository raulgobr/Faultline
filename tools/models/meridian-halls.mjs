import {BARE,boxOf} from '../../src/game/areas/meridian-halls-models.js'
import {F} from './terminal-kit.mjs'
import {opera} from './meridian-halls-opera.mjs'
import {arena} from './meridian-halls-arena.mjs'
import {galleria} from './meridian-halls-galleria.mjs'
import {park} from './meridian-halls-park.mjs'
import {museum} from './meridian-halls-museum.mjs'
import {market} from './meridian-halls-market.mjs'

// The public buildings of Meridian: node tools/models/bake.mjs meridian-halls
// What has panes comes a second time without them.
export default function*(){
  for(const [name,build,options] of [...opera,...arena,...galleria,...park,...museum,...market]){
    const {parts}=build(),shared={box:boxOf(name),shade:{reach:1.6,strength:.8},...options}
    yield {name,parts,...shared}
    if(BARE[name])yield {name:BARE[name],parts:parts.filter(([finish])=>finish!==F.CLEAR),...shared}
  }
}
