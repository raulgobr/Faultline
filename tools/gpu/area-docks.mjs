// Ironside Docks: from the bridge, along the quay, between the stacks and from the
// air, and what happens when somebody shoots at it. See run.mjs.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
const counts='[run.arena.city.towers.length,run.arena.city.props.length,run.arena.structures.list.length,run.arena.boats.length]'
const views=[
  still('bridge',[-330,8.4,57],[-466,21,42],63),
  still('ashore',[-452,2.2,59],[-520,14,20],70),
  still('quay',[-478,1.9,34],[-480,12,-90],66),
  still('under',[-473,1.9,-20],[-464,27,-74],72),
  still('stacks',[-628.5,1.9,2],[-628,6,-100],66),
  still('yard',[-534,7,-4],[-630,5,-96],62),
  still('gate',[-585,2,58],[-603,5,20],66),
  still('air',[-400,120,190],[-560,0,-10],60),
  still('island',[-214,14,20],[-470,28,-10],38),
  still('customs',[-500,2,58],[-533,11,82],66),
  still('halls',[-560,3,56],[-640,7,76],62),
  still('court',[-560,2.4,112],[-650,5,112],66),
  still('market',[-466,2,96],[-480,5,132],66),
  still('slip',[-500,3,-172],[-478,6,-136],70),
  still('south',[-440,12,190],[-480,10,130],60),
  still('ship',[-420,5,-128],[-462,9,-62],62),
  still('rail',[-744,3,40],[-764,3,-60],64)
]
export const docks=Object.assign([{eval:counts},{tick:3},...views],{areas:['docks']})
