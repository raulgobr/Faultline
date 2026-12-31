// Breakwater Field: from the bridge, along the kerb, over the apron, down the
// runway and from the air. See run.mjs.
const still=(name,eye,target,fov=63)=>({shot:name,eye,target,fov})
export const airport=Object.assign([
  {tick:4},
  still('air',[56,150,430],[40,0,640],66),
  still('bridge',[59.4,1.9,470],[50,8,580]),
  still('kerb',[14,1.7,577.6],[60,4.2,574.6],70),
  still('front',[56,2.2,545],[56,7,585],72),
  still('hall',[46,1.95,586],[62,4.4,604],78),
  still('apron',[36,1.9,672],[62,4,612],70),
  still('gate',[40,6,664],[56,3.5,636],62),
  still('wing',[44,1.9,652],[60,3.2,636],62),
  still('freighter',[222,2.6,612],[192,4,644],66),
  still('hangars',[-176,3,664],[-232,5,606],66),
  still('club',[-139,2,650],[-162,2,612],62),
  still('tower',[-20,2,640],[-58,22,592],70),
  still('fire',[-112,3,640],[-96,5,592],60),
  still('runway',[-276,3,740],[-120,0,740],62),
  still('taxiway',[-40,2.2,692],[-150,3,680],62),
  still('south',[90,60,800],[-20,0,620],66),
  still('west',[-300,70,720],[-120,0,590],64),
  still('east',[300,55,700],[150,0,580],64),
  still('fuel',[170,7,556],[216,4,526],62),
  still('carpark',[-52,6,556],[0,1,530],66)
],{areas:['airport']})
