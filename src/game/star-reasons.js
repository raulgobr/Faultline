// Why a star has come, in two or three words for the line under the stars. The response
// notes here what is reported to it, and a new star names the weightiest of that.

// One of a kind, and several of them behind their number. The line has room for about 26
// letters, so many of something long are only wrecked or gone.
const WORDS={
  tower:['Building down','buildings down'],floors:['Floor collapsed','floors collapsed'],bridge:['Bridge down','bridges down'],
  structure:['Structure down','structures down'],crane:['Crane down','cranes down'],reactor:['Reactor blown up','reactors blown up'],
  petrol:['Petrol station blown up','petrol stations gone'],tankfarm:['Fuel tank blown up','fuel tanks blown up'],
  traffic:['Car wrecked','cars wrecked'],tanker:['Fuel tanker blown up','tankers blown up'],train:['Train car wrecked','train cars wrecked'],
  patrol:['Police car destroyed','police cars wrecked'],engine:['Fire engine destroyed','fire engines wrecked'],
  ambulance:['Ambulance destroyed','ambulances wrecked'],works:['Repair van destroyed','repair vans wrecked'],truck:['Army truck destroyed','army trucks wrecked'],
  apc:['APC destroyed','APCs destroyed'],tank:['Tank destroyed','tanks destroyed'],
  helicopter:['Helicopter shot down','helicopters down'],fighter:['F-16 shot down','F-16s shot down'],
  aircraft:['Aircraft destroyed','aircraft destroyed'],boat:['Boat sunk','boats sunk'],landing:['Landing craft sunk','landing craft sunk'],
  officer:['Officer killed','officers killed'],trooper:['Soldier killed','soldiers killed'],
  firefighter:['Firefighter killed','firefighters killed'],medic:['Paramedic killed','paramedics killed'],
  civilian:['Civilian killed','civilians killed'],
  meteor:['Meteor strike','meteor strikes'],act:['Nine districts are down','']
}
const NUMBERS=['','','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve']
export const inWords=(kind,n)=>n===1?WORDS[kind][0]:`${NUMBERS[n]??n} ${WORDS[kind][1]}`

export class StarReasons{
  constructor(){this.clear()}
  // A star has faded, or nobody is after the player any more.
  clear(){
    this.reported=new Map()  // since the last star: kind -> {n,weight}
    this.text=''
    this.at=-Infinity
    this.solid=false         // the text names something else than civilians or noise
  }
  // `weight` is what it adds to the pursuit.
  add(kind,n,weight){
    const known=this.reported.get(kind)
    this.reported.set(kind,{n:n+(known?.n??0),weight:weight+(known?.weight??0)})
  }
  // The weightiest of it, apart from civilians and noise. Floors add to the weight of a
  // building that fell. Alone they are those of one that has been counted before.
  get heaviest(){
    const {reported}=this,floors=reported.get('floors')?.weight??0
    let best=null,most=0
    for(const [kind,{n,weight}] of reported){
      if(!WORDS[kind]||kind==='civilian'||kind==='floors'&&reported.has('tower'))continue
      const all=weight+(kind==='tower'?floors:0)
      if(all>most){most=all;best=inWords(kind,n)}
    }
    return best
  }
  // A star has come. Without anything new it is still for what was there before. That
  // also goes for civilians: the player is not blamed for those who stayed in a building,
  // and many of them die only after the star that the building has brought. `cause` is the
  // kind that brought it, whatever was reported.
  explain(at,cause=''){
    const {reported}=this,thing=cause?inWords(cause,1):this.heaviest,civilians=reported.get('civilian')?.n
    if(thing)this.text=thing
    else if(civilians&&!this.solid)this.text=inWords('civilian',civilians)
    else this.text||=reported.has('shots')?'Shots fired':reported.has('damage')?'Damage reported':''
    this.solid||=!!thing
    this.at=at
    this.reported=new Map()
  }
}
