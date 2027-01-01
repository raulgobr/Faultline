import {ID,MAT as M,part,rot} from '../common.js'
import {inscriptions} from '../labels.js'

// The words on the boards in the hall: seven flights with their time, where they go,
// who flies, the gate and how it stands. A row belongs to one gate and follows what
// happens there, see arena.airtraffic.
const TIMES=['0615','0640','0705','0730','0755'],PLACES=['GREYHAVEN','SOLVANE','OSTERVIK','PORT AMBER','SALTMARSH','KESTREL ISLE','TERNWAY']
const OWNERS=['BREAKWATER AIR','SEALARK'],AMBER=0xffc24a,PALE=0xe9eef0,GREEN=0x8fe08a,RED=0xff6a4a,BLUE=0x8cc8ff
const word=text=>inscriptions.indexOf(text)
const ROWS=7,PITCH=.392,HIGH=.235
// Columns from the left end of the board as one reads it: middle, width of a letter.
const COLUMN={time:-4.75,place:-2.35,owner:.35,gate:2.35,state:4.15}
const LETTER=.15
const SHOWS={docked:['BOARDING',GREEN],leaving:['BOARDING',GREEN],arriving:['LANDED',BLUE],free:['ON TIME',PALE],blocked:['CANCELLED',RED]}
const back=rot(0,Math.PI)

// Two sides of one board at `o`, the middle of its frame. `n` tells the boards apart.
export function flightsOn(o,n){
  const parts=[],states=[]
  for(const s of [1,-1]){
    const q=s>0?ID:back
    const put=(text,u,y,color,size=1)=>{
      const a=part(o.x+u*s,o.y+y,o.z+s*.185,text.length*LETTER*size,HIGH*size,.012,color,M.SIGN,q,'box',word(text))
      parts.push(a)
      return a
    }
    put('DEPARTURES',-3.9,1.43,0xffffff,1.35)
    for(let k=0;k<ROWS;k++){
      const y=1.75-.62-.2-k*PITCH,id=k+n*3,pier='AB'[(k+n)%2],gate=1+(id*5+n)%6,far=PLACES[(k*3+n*2)%PLACES.length]
      put(TIMES[Math.min(4,k*5/ROWS|0)],COLUMN.time,y,AMBER)
      put(far,COLUMN.place,y,PALE)
      put(OWNERS[id%2],COLUMN.owner,y,id%2?0x7fd6d0:0xf0a070,.85)
      put(pier,COLUMN.gate-.09,y,AMBER)
      put(String(gate),COLUMN.gate+.09,y,AMBER)
      states.push({a:put('ON TIME',COLUMN.state,y,PALE),gate:pier+gate,late:(k*7+n)%5===0})
    }
  }
  const say=(a,[text,color])=>{
    const at=word(text)
    if(a.param===at)return
    a.param=at
    a.color=color
    a.s.x=text.length*LETTER
  }
  return {list(arena,closed){
    const stands=arena.airtraffic?.stands
    for(const {a,gate,late} of states){
      const state=stands?.get(gate)?.state??'free'
      say(a,closed?late?DIVERTED:CANCELLED:state==='free'&&late?DELAYED:SHOWS[state]??SHOWS.free)
    }
    return parts
  }}
}
const DIVERTED=['DIVERTED',RED],CANCELLED=['CANCELLED',RED],DELAYED=['DELAYED',AMBER]
