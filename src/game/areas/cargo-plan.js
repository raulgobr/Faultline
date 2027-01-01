// Where everything stands in Cargo City, the west of the large airport. World metres,
// see airfield-plan.js for the stands and lanes that all of this keeps clear of.
//
//   z 546..604   north of the road: lorry yard, houses, buses, control tower
//   z 616        FREIGHT RD (line 11), the Dockside road joins it at x=-784
//   z 628..650   the yard of the docks       z 650..700   three freight halls
//   z 652..736   hangars, their doors face the lanes H1 and H2
//   z 750..930   between the lanes: test stand, wash, fuel, wrecks, fire drills, flying club
//
// A wide airliner on a lane reaches 30 m to both sides with its wings, five metres and
// more above the ground, a heavy one 38 m. So what is higher than that keeps away: south
// of lane F between z 864 and 914, and in the middle between the lanes H1 and H2.
export const TOWER={x:-322,z:574}
export const HALLS=[
  {id:'one',name:'FREIGHT 1',x0:-700,bays:8,skin:0xb4b8b6,band:0x9a3a2c,use:'racks'},
  {id:'mail',name:'AIR MAIL',x0:-554,bays:6,skin:0xc4bda9,band:0xd59a2a,use:'mail'},
  {id:'two',name:'FREIGHT 2',x0:-438,bays:6,skin:0xa9b4ba,band:0x2c6386,use:'units'}
]
export const HALL={z0:650,z1:700,bay:15,deep:25,high:14}
// Between the halls stand their offices.
export const OFFICES=[{x:-567,z:668,levels:6},{x:-451,z:668,levels:4}]
export const HANGARS=[
  {id:'a',name:'HANGAR 3',x:-800,z:694,band:0x0f6f78,open:true},
  {id:'b',name:'HANGAR 4',x:-905,z:694,band:0x9c3b22,open:false}
]
export const HANGAR={wide:90,bays:7,bay:12,eaves:19,rise:9}
// Middles of the pairs of tanks, a pair stands `gap` apart along z.
export const FARM={x:[-622,-582,-542],z:889.5,step:40,gap:24}
export const WRECKS={x:-481,z:889}
export const DRILL={x:-416,z:889}
export const STAND={x:-852.5,z:876}           // the engine test stand, its exhaust to the south
export const WASH={x:-750,z:815}
export const CLUB={x:-970,z0:752,z1:914}      // the grass strip of the flying club, beside the ring track
export const JETS={x:-967,z:690}
export const STATION={x:-727,z:675}
