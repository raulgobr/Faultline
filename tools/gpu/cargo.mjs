// Cargo City: the west of the large airport. See run.mjs.
const still=(name,eye,target,fov=63)=>({shot:name,eye,target,fov})
export const cargo=Object.assign([
  {tick:4},
  still('air',[-520,150,960],[-660,0,690],72),
  still('west',[-1010,70,860],[-800,5,690],68),
  still('road',[-712,2.2,612],[-560,6,652],70),
  still('docks',[-640,2,633],[-600,4,652],72),
  still('hall',[-690,2,690],[-600,5,672],74),
  still('racks',[-694,2.2,675.2],[-640,5,672],74),
  still('mail',[-548,2.6,688],[-510,2.6,676],72),
  still('units',[-352,2.4,682],[-400,1.4,686],70),
  still('apron',[-560,26,900],[-700,4,690],62),
  still('apronlow',[-553.5,2.1,737.5],[-538,1.2,735],74),
  still('freighter',[-604,2.8,716],[-583,4.8,733],70),
  still('animals',[-388.5,2.1,660.4],[-375,.9,669],70),
  still('hangar',[-822,2.4,740],[-796,9,688],78),
  still('inside',[-771,2,664],[-815,8,712],80),
  still('jacks',[-812,1.9,676],[-799,3.4,692],72),
  still('paint',[-934,2.2,727],[-903,8,690],76),
  still('doors',[-840,3,760],[-905,14,735],74),
  still('tower',[-352,2,628],[-322,46,574],84),
  still('towertop',[-296,84,612],[-322,76,574],52),
  still('cab',[-322,75.4,566.5],[-322,74.6,580],84),
  still('fuel',[-662,14,850],[-590,4,892],72),
  still('stand',[-846,3,838],[-853,3,884],74),
  still('wash',[-732,3,776],[-752,2,806],70),
  still('wrecks',[-508,4,862],[-478,1.5,892],74),
  still('drill',[-440,3,868],[-420,3,892],74),
  still('club',[-990,3,770],[-962,2,812],72),
  still('jets',[-958,2.4,650],[-976,2,690],72),
  still('yard',[-706,8,610],[-640,1,576],72),
  still('north',[-1000,30,626],[-820,0,575],66)
],{areas:['cargo','airfield']})

// The fuel farm goes up: a tank burns, the others follow, and the fuel runs to the apron.
const light={eval:`(()=>{const f=run.arena.fuelfarm;f.light(f.vessels[3],[.4,.6]);return f.alight.length})()`}
export const cargoChain=Object.assign([
  {tick:30},light,{tick:330},
  still('chain-apron-6',[-560,2.4,742],[-580,9,880],62),
  {tick:700},
  still('chain-apron-17',[-560,2.4,742],[-580,9,880],62),
  still('chain-air-17',[-430,78,742],[-590,0,850],66),
  {tick:900},
  still('chain-run-32',[-600,5,742],[-575,2,800],70)
],{areas:['cargo','airfield']})
// The tower goes at its second length of shaft.
const fell={eval:`(()=>{const s=run.arena.structures,m=s.list.find(s=>s.name==='Tower').ids.get('shaft1');return s.strike(m,1e4,m.p.clone(),m.p.clone().set(1,0,0))})()`}
export const cargoFall=Object.assign([
  {tick:30},fell,{tick:150},
  still('fall-tower-2',[-420,3,640],[-318,42,574],74),
  {tick:150},
  still('fall-tower-5',[-420,3,640],[-318,24,574],74)
],{areas:['cargo']})
// By night, whatever the other groups of the same run are drawn in.
const dusk={eval:`(()=>{const {shot}=lab;lab.shot=o=>shot({...o,look:'night'});lab.daylight=()=>{lab.shot=shot};return 'night'})()`},dawn={eval:`(lab.daylight(),'day')`}
export const cargoNight=Object.assign([
  dusk,{tick:40},
  still('night-air',[-470,46,800],[-560,4,670],70),
  still('night-hangar',[-822,2.4,752],[-796,9,690],76),
  still('night-tower',[-380,3,650],[-322,52,574],78),
  still('night-hall',[-690,2,690],[-600,5,672],74),
  dawn
],{areas:['cargo','airfield']})
