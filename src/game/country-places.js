import {RUNWAYS} from './airfield-plan.js'
import {BIOME,RESERVOIR,TERRACES,biomeAt} from './terrain.js'

// Names for what no builder has put there: mountains, water, woods and runways.
// The map lists them, travels to them and says where in the open country one is.
const terrace=id=>TERRACES.find(a=>a.id===id)
const on=(id,name,kind,more)=>{const {x,z,r,y}=terrace(id);return {name,kind,x,z,r:r*2.4,y,...more}}
// `step` is where one arrives when the place itself is no ground to stand on, and
// `r` how far around it the name counts. `wide` ones are on the overview as well.
export const SIGHTS=[
  on('summit','Highmoor Summit','summit',{r:150,wide:true,step:{x:-60,z:-1929}}),
  on('shoulder','Halfway Station','cableway'),
  on('lookout','Pinewood Lookout','lookout'),
  on('crag','Crag Tower','lookout'),
  {name:'Larch Lake',kind:'lake',x:-430,z:-1370,r:215,wide:true,step:{x:-404,z:-1180}},
  {name:'Stillwater Dam',kind:'dam',x:RESERVOIR.dam.x,z:RESERVOIR.dam.z,r:80,wide:true,step:{x:RESERVOIR.dam.x+34,z:RESERVOIR.dam.z+66}},
  {name:'Stillwater Reservoir',kind:'lake',x:RESERVOIR.x,z:RESERVOIR.z,r:RESERVOIR.rx*1.15,step:{x:RESERVOIR.x+RESERVOIR.rx*1.2,z:RESERVOIR.z}},
  ...RUNWAYS.map(({id,names,z},i)=>({name:'Runway '+names.join('/'),kind:'strip',x:i?-380:380,z,r:0,area:'airfield',runway:id}))
]

const ways={northDam:'Fernhill Dam',westDam:'Cinder Dam',eastDam:'Brightwater Dam',moorRoad:'Pass Road',woodRoad:'Timber Road',farmRoad:'Orchard Road',
  fortRoad:'Rampart Road',stationRoad:'Terrace Road',quarryRoad:'Quarry Road',northCauseway:'North Causeway',southCauseway:'South Causeway'}
export const wayName=id=>ways[id]??'Dam'

const words={[BIOME.BEACH]:'Shore',[BIOME.MEADOW]:'Meadow',[BIOME.WOOD]:'Forest',[BIOME.ROCK]:'Rocks',[BIOME.SNOW]:'Snowfield',[BIOME.CROP]:'Fields',
  [BIOME.WATER]:'Water'}
const regionAt=(x,z)=>x<-560?'West Woods':x>560?'Greyrock Hills':z<-1640?'Highmoor Range':'Northland'
export function sightAt(x,z){
  let best=null,least=1
  for(const a of SIGHTS){
    const d=a.r?Math.hypot(x-a.x,z-a.z)/a.r:9
    if(d<least){least=d;best=a}
  }
  return best
}
// Like the block and the zone of a street in town.
export const countryName=(x,z)=>({block:words[biomeAt(x,z)]??'Country',zone:sightAt(x,z)?.name??regionAt(x,z)})
