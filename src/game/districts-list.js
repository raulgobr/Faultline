// The five lines on which the city hangs. Each has one heart, which stays dead for the
// run, and a branch in every district that is named below. A branch can be repaired. Its
// lamp has the same color and sign in the street, on the map and on the screen.
export const LINES=[
  {id:'power',name:'Power',icon:'bolt',color:0xffc24a,heart:'the switchyard at Dynamo Flats'},
  {id:'water',name:'Water',icon:'drop',color:0x4aa8ff,heart:'Stillwater Dam'},
  {id:'fuel',name:'Fuel',icon:'pump',color:0xff6a3a,heart:'the tanks at Cinder Point'},
  {id:'roads',name:'Roads',icon:'road',color:0xdfe6ee,heart:'the four harbor bridges'},
  {id:'command',name:'Command',icon:'dish',color:0xb58cff,heart:'the radar and the radio mast of Fort Calder'}
]
export const lineOf=id=>LINES.find(line=>line.id===id)

// The 18 districts. `needs` is how many of its lines have to be cut, more than half of
// them. `heart` names the line whose heart lies here: with it the district falls too.
// `weak` ends the sentence "Hit ..." on the screen. `operation` is a mission, see
// missions-list.js. The ids are those of AREAS in world.js, and `central` and `north`
// for the two pieces of land that have no entry there.
export const DISTRICTS=[
  {id:'central',name:'Breakwater',lines:['power','water','fuel','roads','command'],needs:3,
    weak:'the two petrol stations and the bridges',operation:'clean'},
  {id:'north',name:'Northbank',lines:['power','water','roads'],needs:2,weak:'the substation and the bridge to the island',operation:'neighbor'},
  {id:'fort',name:'Fort Calder',lines:['command','power','fuel'],needs:2,heart:'command',weak:'the search radar and the radio mast',operation:'fort'},
  {id:'docks',name:'Ironside Docks',lines:['power','fuel','roads'],needs:2,weak:'the gantry cranes at the quay',operation:'convoy'},
  {id:'refinery',name:'Cinder Point',lines:['fuel','water'],needs:2,heart:'fuel',weak:'the storage tanks',operation:'tanks'},
  {id:'power',name:'Dynamo Flats',lines:['power','water'],needs:2,heart:'power',weak:'the switchyard',operation:'dark'},
  {id:'oldtown',name:'Lantern Quarter',lines:['power','water'],needs:2,weak:'the old main under the market hall',operation:'lanterns'},
  {id:'pier',name:'Brightwater Pier',lines:['power','roads'],needs:2,weak:'the ride cables and the shore road',operation:'wheel'},
  {id:'airport',name:'Breakwater Field',lines:['power','fuel','roads'],needs:2,weak:'the old hangars and the fuel point',operation:'wings'},
  {id:'concourse',name:'Breakwater International',lines:['power','fuel','command'],needs:2,weak:'the two piers with the parked aircraft',operation:'lastcall'},
  {id:'cargo',name:'Cargo City',lines:['fuel','command','roads'],needs:2,weak:'the control tower and the fuel farm',operation:'blindsky'},
  {id:'airfield',name:'The Runways',lines:['roads','command','power'],needs:2,weak:'both strips: one deep crater in each',operation:'ground'},
  {id:'meridian',name:'Meridian',lines:['power','water','command','roads'],needs:3,weak:'the Needle, which carries the radio',operation:'needle'},
  {id:'hills',name:'Fernhill',lines:['power','water','command'],needs:2,weak:'the television mast and the water tower',operation:'deadair'},
  {id:'pinewood',name:'Pinewood',lines:['power','roads'],needs:2,weak:'the fire watch tower and the sawmill road',operation:'wind'},
  {id:'highmoor',name:'Highmoor',lines:['power','roads'],needs:2,weak:'the cable car and the pass road',operation:'cabin'},
  {id:'goldfield',name:'Goldfield',lines:['water','fuel','roads'],needs:2,weak:'the grain silos and the farm road',operation:'highwater'},
  {id:'quarry',name:'Greyrock Quarry',lines:['power','fuel','roads'],needs:2,weak:'the explosives store',operation:'bigbang'}
]
// So many of them down, and the city has nothing left to send but Goliath.
export const LAST_ACT=9
