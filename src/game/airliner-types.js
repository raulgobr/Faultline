// The airliners of Breakwater Field, in metres and tonnes. A plane stands with its
// wheels on y=0, the middle of its length at z=0 and its nose to -Z, so its own left
// is -X. Everything that flies, tows, loads or breaks one takes its places from here.
// The curves of hull and wings are in airliner-shape.js.
//
//   r, tall     half the width and half the height of the hull, axis: its middle
//   sill        height of the cabin floor at the doors
//   gear        nose: z of the nose wheels, main: [x, z, wheels in a row, rows] of
//               each leg on the right (the left ones mirror it), tyre: radii
//   engines     [x, y, z of the fan, radius of the cowling] on the right side
//   doors       [z, side, width, height] of passengers, side -1 is the left
//   holds       [z, width, height] of the hold doors on the right, hold: their sill
//   model       whose baked shapes it wears
export const TYPES={
  bizjet:{name:'Business jet',long:20,span:19,high:6.4,mass:14,r:1.14,tall:1.14,axis:2.05,sill:1.45,crew:-7.4,
    gear:{nose:-7,main:[[1.5,1.2,2,1]],tyre:[.24,.36],track:1.5},engines:[[2.02,2.78,2.9,.62]],
    doors:[[-5.1,-1,.8,1.6]],holds:[[6,.8,.7]],hold:1.7,wing:{root:-2.3,y:1.32,tip:2}},
  regional:{name:'Turboprop',long:27,span:27,high:7.7,mass:21,r:1.42,tall:1.42,axis:2.4,sill:1.75,crew:-11.2,propellers:true,
    gear:{nose:-10.9,main:[[2.05,-.1,2,1]],tyre:[.24,.44],track:2.05},engines:[[4.1,3.72,-4.1,.62]],
    doors:[[7.4,-1,.8,1.7]],holds:[[-8.4,1.3,1.4]],hold:1.75,wing:{root:-1.6,y:3.9,tip:4.05}},
  narrow:{name:'Airliner',long:38,span:36,high:11.9,mass:66,r:1.98,tall:2.05,axis:3.85,sill:3.4,crew:-16.6,
    gear:{nose:-13.6,main:[[3.75,.1,2,1]],tyre:[.38,.58],track:3.75},engines:[[5.8,1.82,-6.3,1.18]],
    doors:[[-13.1,-1,.86,1.86],[10.2,-1,.8,1.86],[-13.1,1,.8,1.6],[10.2,1,.8,1.6]],holds:[[-9.4,1.8,1.2],[6.6,1.8,1.2]],hold:2.1,wing:{root:-5.6,y:2.75,tip:4.4}},
  wide:{name:'Wide-body airliner',long:64,span:60,high:17.2,mass:195,r:2.86,tall:2.9,axis:5.5,sill:4.65,crew:-29,
    gear:{nose:-24.6,main:[[5.3,.5,2,2]],tyre:[.52,.7],track:5.3},engines:[[9.5,2.6,-11.4,1.72]],
    doors:[[-24.2,-1,1.07,1.95],[-13.6,-1,1.07,1.95],[18.4,-1,1.07,1.95],[-24.2,1,1.07,1.95],[-13.6,1,1.07,1.95],[18.4,1,1.07,1.95]],
    holds:[[-18.6,2.7,1.7],[11.6,2.7,1.7]],hold:2.85,wing:{root:-10.9,y:4.1,tip:7.2}},
  heavy:{name:'Long-haul airliner',long:72,span:76,high:21,mass:345,r:3.25,tall:3.85,axis:6.35,sill:5.05,crew:-31,
    gear:{nose:-26.6,main:[[5.7,-.2,2,2],[1.95,3.1,2,2]],tyre:[.6,.68],track:5.7},engines:[[12.6,2.75,-12.9,1.6],[22.6,3.55,-6,1.6]],
    doors:[[-26.2,-1,1.07,1.95],[-16.4,-1,1.07,1.95],[19.4,-1,1.07,1.95],[-26.2,1,1.07,1.95],[-16.4,1,1.07,1.95],[19.4,1,1.07,1.95]],
    holds:[[-20.8,2.7,1.7],[12.4,2.7,1.7]],hold:3,wing:{root:-15,y:4.6,tip:8.8}},
  freighter:{name:'Freighter',like:'wide',cargo:true,mass:210}
}
for(const t of Object.values(TYPES))if(t.like){
  const own={...t}
  Object.assign(t,TYPES[t.like],own)
}
Object.assign(TYPES.freighter,{doors:TYPES.wide.doors.filter(([z])=>z===-24.2),bay:[-15.4,3.7,3.05]})
Object.entries(TYPES).forEach(([id,t],index)=>Object.assign(t,{id,index,model:t.like??id,nose:-t.long/2,tail:t.long/2}))

// Six airlines, all of them made up. Colours: hull, belly, tail, a second and a
// third one for the shapes on it, engines, letters. `look` is the number of their
// shapes in src/render/materials/airliner.js, `marks` are painted on the hull.
export const LIVERIES={
  sealark:{name:'SEALARK',look:0,hull:0xf3f4f1,belly:0x0f6f78,tail:0x0f6f78,mark:0xf3f4f1,accent:0xe9b23a,engine:0x0f6f78,letters:0x0f5f68},
  breakwater:{name:'BREAKWATER AIR',look:1,hull:0xf5f1e6,belly:0x24364a,tail:0xd9552a,mark:0xfff3dd,accent:0x24364a,engine:0xd9552a,letters:0x24364a},
  crown:{name:'NORTHERN CROWN',look:2,hull:0xe9edf0,belly:0x8d99a3,tail:0x3a2466,mark:0xe3c15a,accent:0x6b4fa0,engine:0xe9edf0,letters:0x3a2466},
  ironside:{name:'IRONSIDE CARGO',look:3,hull:0xc9ccca,belly:0x4a5358,tail:0x9c2f22,mark:0xf0e2c8,accent:0x33393d,engine:0x4a5358,letters:0x7f281d},
  vesper:{name:'VESPER',look:4,hull:0x1e2438,belly:0x141827,tail:0x1e2438,mark:0xff9d6b,accent:0xe2557b,engine:0x1e2438,letters:0xffe3cf},
  meridian:{name:'MERIDIAN PACIFIC',look:5,hull:0xf4f6f6,belly:0xf4f6f6,tail:0x14513a,mark:0x8fd0a8,accent:0x2f8f63,engine:0x14513a,letters:0x14513a}
}
export const REGISTRATIONS=['BF-SKL','BF-NVA','BF-QRE','BF-TOM','BF-JUN','BF-WEX','BF-LYD','BF-HAZ']
// Which types an airline flies.
export const FLEETS={
  sealark:['narrow','regional','wide'],breakwater:['narrow','wide','regional'],crown:['heavy','wide','narrow'],
  ironside:['freighter'],vesper:['bizjet','narrow'],meridian:['heavy','wide']
}
// The paint of a plane is one number, the param of all its painted parts.
export const PAINT={CODE:2000,LOOKS:8,TYPES:8}
export const paintOf=(type,livery,number=0)=>PAINT.CODE+LIVERIES[livery].look+PAINT.LOOKS*(TYPES[type].index+PAINT.TYPES*(number%REGISTRATIONS.length))
// What a painted corner belongs to: its texture coordinates are [region, place].
//   HULL: metres up from the widest line. WING, FIN, TAIL: share of the chord.
//   COWL: share of its length. The others need no place.
export const REGION={HULL:1,WING:2,FIN:3,TAIL:4,COWL:5,TIP:6,FLAP:7,BELLY:8,TRACK:9,PLAIN:10}
export const isPainted=a=>a.mat===0&&a.param>=PAINT.CODE&&a.param<PAINT.CODE+PAINT.LOOKS*PAINT.TYPES*REGISTRATIONS.length
