import {EDGE,PITCH,seeded,seededChoice} from './common.js'
import {end} from './harbor.js'
import {laneOffset} from './road-course.js'
import {DAM,crossings,isOpen,streetAt,stretches} from './street-net.js'
import {commuter,PAINT} from './automotive-parts.js'

// Who drives in the new districts. `density` is how many cars there are on one
// block of one lane, the island has one and a half. `kerb` is the share of the
// blocks with somebody parked at one side. What `kinds` leaves of the whole are
// private cars.
const TOWNS={
  fort:{density:.8,kerb:.2,kinds:[['armytruck',.5],['suv',.24],['van',.08]],paint:{suv:[0x5c6347,0x6b6a50,0x4c5340]}},
  docks:{density:1.05,kerb:.22,kinds:[['lorry',.44],['tanker',.04],['van',.16]]},
  refinery:{density:.9,kerb:.18,kinds:[['tanker',.32],['lorry',.16],['van',.14]]},
  power:{density:.95,kerb:.25,kinds:[['lorry',.12],['tanker',.06],['van',.2]]},
  oldtown:{density:1.4,kerb:.5,kinds:[['cab',.26],['van',.14],['lorry',.03]]},
  pier:{density:1.1,kerb:.45,kinds:[['cab',.2],['van',.1]]},
  airport:{density:1.1,kerb:.2,kinds:[['cab',.4],['van',.14],['lorry',.05]]},
  hills:{density:.6,kerb:.4,kinds:[['suv',.34],['van',.07]]}
}
const ROAD={density:.8,kinds:[['lorry',.2],['tanker',.05],['cab',.15],['van',.12]]}
const FREIGHT=0x8c3a2a,LIVERY=[FREIGHT,0x31566d,0xb4b0a4,0x45604a,0xa67a2e]
// Cars in each lane of a bridge that leads to a new district.
const DECK=9

function pick(kinds,rng,serial){
  let at=rng()
  for(const [kind,share] of kinds)if((at-=share)<0)return kind
  return commuter(serial)
}
export function paintOf(kind,rng,own){
  return kind==='cab'?0xffba24:kind==='tanker'?0xc7482d:seededChoice(rng,kind==='lorry'?LIVERY:own?.[kind]??PAINT)
}

// A list of everybody who drives on the new shores, or stands at a kerb there with
// a speed of 0. Nobody has a car yet, see traffic-around.js. `serial` is the number
// of the first one. The cars of the island keep their own random numbers.
export function districtDrivers({areas},net,serial){
  const rng=seeded(66103),list=[]
  const put=(town,axis,line,along,sign,speed)=>{
    const kind=pick(town.kinds,rng,serial),lane=line*PITCH+sign*(axis?1:-1)*(speed?laneOffset:5.48)
    const plan={kind,paint:paintOf(kind,rng,town.paint),serial:serial++,axis,sign,street:streetAt(axis,line),speed,
      x:axis?along:lane,z:axis?lane:along}
    list.push(plan)
    return plan
  }
  const lanes=(town,axis,line,from,to)=>{
    for(let n=from;n<to;n++)if(isOpen(net,axis,line,n))for(const sign of [-1,1]){
      const middle=(n+.5)*PITCH,speed=8.6+2.9*rng()
      if(rng()<town.density-1){
        const apart=8.4+rng()*1.6
        put(town,axis,line,middle+apart*sign,sign,speed)
        put(town,axis,line,middle-apart*sign,sign,speed*(.9+.1*rng()))
      }else if(rng()<town.density)put(town,axis,line,middle+rng()*15-7.5,sign,speed)
      if(rng()<(town.kerb??0)*.5)put({...town,kinds:town.kinds.filter(([kind])=>kind!=='tanker'&&kind!=='lorry')},
        axis,line,(n+.34+.32*rng())*PITCH,sign,0)
    }
  }
  for(const {id,streets} of areas)for(const [axis,line,from,to] of streets)lanes(TOWNS[id]??TOWNS.hills,axis,line,from,to)
  for(const {kind,axis,line,from,to} of stretches)if(kind===DAM)lanes(ROAD,axis,line,from,to)
  for(const crossing of crossings)if(crossing.k&&isOpen(net,crossing.axis,crossing.line,crossing.dir*5))crowdDeck(rng,put,crossing)
  return list
}
function crowdDeck(rng,put,{axis,line,dir}){
  const apart=(end-EDGE)/DECK
  for(const sign of [-1,1])for(let i=0;i<DECK;i++){
    put(ROAD,axis,line,dir*(EDGE+(i+.25+.5*rng())*apart),sign,9.3+2.1*rng()).outside=i%2===0
  }
}
