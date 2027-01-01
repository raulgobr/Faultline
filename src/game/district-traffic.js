import {EDGE,PITCH,seeded,seededChoice} from './common.js'
import {end} from './harbor.js'
import {AREAS} from './world.js'
import {laneOffset} from './road-course.js'
import {DAM,STREET,crossings,isOpen,streetAt,stretches} from './street-net.js'
import {commuter,isTruck,PAINT} from './automotive-parts.js'
import {PACE} from './automotive-country.js'
import {SHORES} from './traffic-balance.js'

// The buses of the airport are orange, those of the city blue-green or red.
const SHUTTLE=[0xd9772a]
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
  airport:{density:1.1,kerb:.2,kinds:[['cab',.4],['van',.14],['lorry',.05],['bus',.08]]},
  hills:{density:.6,kerb:.4,kinds:[['suv',.34],['van',.07]]},
  // In front of the new terminal, and around the field. The ring road is long
  // and almost empty.
  concourse:{density:1.4,kerb:.1,kinds:[['cab',.34],['bus',.16],['van',.1],['camper',.02]],paint:{bus:SHUTTLE}},
  cargo:{density:.95,kerb:.15,kinds:[['lorry',.42],['tanker',.08],['van',.2]]},
  airfield:{density:.42,kinds:[['van',.2],['lorry',.14],['tanker',.05],['suv',.18],['bus',.1],['camper',.07]],paint:{bus:SHUTTLE}},
  meridian:{density:1.35,kerb:.4,kinds:[['cab',.26],['bus',.12],['van',.12],['lorry',.04]]},
  // The country: whoever lives or works there, and now and then a visitor.
  pinewood:{density:.5,kerb:.3,kinds:[['logger',.34],['suv',.26],['camper',.1],['van',.06]]},
  highmoor:{density:.5,kerb:.4,kinds:[['suv',.34],['camper',.2],['van',.08],['bus',.08]]},
  goldfield:{density:.5,kerb:.25,kinds:[['tractor',.2],['straw',.18],['suv',.26],['van',.08],['camper',.05]]},
  quarry:{density:.6,kerb:.15,kinds:[['tipper',.56],['suv',.2],['van',.12]]}
}
const ROAD={density:.8,kinds:[['lorry',.13],['tanker',.05],['cab',.15],['van',.12],['bus',.05],['tipper',.04],['camper',.03]]}
// The roads through the open country, by the `k` of their dam in street-net.js.
// They are named after the place whose people drive there.
const WAYS={
  7:{density:.5,kinds:TOWNS.highmoor.kinds},                              // up to Highmoor
  8:{density:.36,kinds:TOWNS.pinewood.kinds},10:{density:.36,kinds:TOWNS.pinewood.kinds},
  9:{density:.38,kinds:TOWNS.goldfield.kinds},11:{density:.42,kinds:TOWNS.goldfield.kinds},
  12:{density:.45,kinds:TOWNS.quarry.kinds},
  13:{density:1.1,kinds:TOWNS.meridian.kinds},14:{density:1.1,kinds:TOWNS.meridian.kinds}
}
const FREIGHT=0x8c3a2a,LIVERY=[FREIGHT,0x31566d,0xb4b0a4,0x45604a,0xa67a2e]
const PAINTS={lorry:LIVERY,logger:[0x35593c,0x9c3b29,0x31566d],tipper:[0xd69a1e,0xc4631f,0xd69a1e],straw:[0x7d2f26,0x3f6a45,0xb4b0a4],
  bus:[0x1f6c78,0x1f6c78,0xad3328],tractor:[0x2f6f36,0xb23327,0x2c5d99,0x2f6f36],camper:[0xf0ede4,0xe2dccb]}
// Nobody leaves one of these at the kerb for the night.
const parks=([kind])=>!isTruck({kind})&&kind!=='tractor'
// Cars in each lane of a bridge that leads to a new district.
const DECK=9

function pick(kinds,rng,serial){
  let at=rng()
  for(const [kind,share] of kinds)if((at-=share)<0)return kind
  return commuter(serial)
}
export function paintOf(kind,rng,own){
  return kind==='cab'?0xffba24:kind==='tanker'?0xc7482d:seededChoice(rng,own?.[kind]??PAINTS[kind]??PAINT)
}

// A list of everybody who drives on the new shores, or stands at a kerb there with
// a speed of 0. Nobody has a car yet, see traffic-around.js. `serial` is the number
// of the first one. The cars of the island keep their own random numbers.
export function districtDrivers({areas},net,serial){
  const rng=seeded(66103),list=[]
  const put=(town,axis,line,along,sign,speed)=>{
    const kind=pick(town.kinds,rng,serial),lane=line*PITCH+sign*(axis?1:-1)*(speed?laneOffset:5.48)
    const plan={kind,paint:paintOf(kind,rng,town.paint),serial:serial++,axis,sign,street:streetAt(axis,line),speed:speed*(PACE[kind]??1),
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
      if(rng()<(town.kerb??0)*.5)put({...town,kinds:town.kinds.filter(parks)},
        axis,line,(n+.34+.32*rng())*PITCH,sign,0)
    }
  }
  for(const {id,streets} of areas)for(const [axis,line,from,to] of streets)lanes(TOWNS[id]??TOWNS.hills,axis,line,from,to)
  for(const {kind,axis,line,from,to,k} of stretches)if(kind===DAM)lanes(WAYS[k]??ROAD,axis,line,from,to)
  for(const crossing of crossings)if(crossing.k&&isOpen(net,crossing.axis,crossing.line,crossing.dir*5))crowdDeck(rng,put,crossing)
  return list
}
// Somebody else from the same place, for one who has lost his car there. He sets
// off in the middle of a block, on a street where cars can go. `shore` is an index
// into SHORES. Null where the city has nothing like it.
const homes=new Map()
export function neighbour(net,shore,serial,rng){
  if(!homes.has(shore))homes.set(shore,stretches.filter(({kind,area})=>kind===STREET&&area>=0&&AREAS[area].land===SHORES[shore]))
  const list=homes.get(shore).filter(({axis,line,from})=>isOpen(net,axis,line,from))
  if(!list.length)return null
  const {area,axis,line,from}=seededChoice(rng,list),town=TOWNS[AREAS[area].id]??TOWNS.hills,sign=rng()<.5?-1:1
  const kind=pick(town.kinds,rng,serial),along=(from+.5)*PITCH,lane=line*PITCH+sign*(axis?1:-1)*laneOffset
  return {kind,paint:paintOf(kind,rng,town.paint),serial,axis,sign,street:streetAt(axis,line),speed:(8.6+2.9*rng())*(PACE[kind]??1),
    x:axis?along:lane,z:axis?lane:along}
}
function crowdDeck(rng,put,{axis,line,dir}){
  const apart=(end-EDGE)/DECK
  for(const sign of [-1,1])for(let i=0;i<DECK;i++){
    put(ROAD,axis,line,dir*(EDGE+(i+.25+.5*rng())*apart),sign,9.3+2.1*rng()).outside=i%2===0
  }
}
