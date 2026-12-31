// Northbank's hospitals and market halls, up close. See hospital-tools.mjs for
// the frame they stand in and src/game/northbank-fronts.js for who shows them.
// While modelling: DRAFT=1 bakes without occlusion, ONLY=Ward,Door some of them.
import {hospitals} from './hospital-front.mjs'
import {market} from './hospital-market.mjs'
import {roof} from './hospital-roof.mjs'
import {stalls} from './hospital-produce.mjs'

const {DRAFT,ONLY}=process.env,wanted=name=>!ONLY||ONLY.split(',').some(part=>name.includes(part))
export default function*(){
  for(const make of [market,hospitals,roof,stalls])for(const entry of make()){
    if(wanted(entry.name))yield DRAFT?{...entry,shade:false}:entry
  }
}
