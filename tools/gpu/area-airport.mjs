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
  still('final',[-470,42,748],[-120,0,739],58),
  still('south',[90,60,800],[-20,0,620],66),
  still('west',[-300,70,720],[-120,0,590],64),
  still('east',[300,55,700],[150,0,580],64),
  still('fuel',[170,7,556],[216,4,526],62),
  still('carpark',[60,5,556],[112,1,530],66),
  still('garden',[36,2,512],[0,5,533],64),
  still('welcome',[57.8,1.9,456],[74,3,484],66),
  still('apron-bays',[-236,3,652],[-250,2,618],66),
  still('pads',[-100,3,664],[-100,2,636],66),
  still('ramp',[42,1.7,560],[60,9,575],72),
  still('gear',[63,1.7,656],[56,2.4,640],60)
],{areas:['airport']})

// The airliner in the middle is shot at the root of its wing, then the control
// tower loses its shaft. The code runs in the page, see lab.js.
const act=code=>({eval:`(()=>{const {arena}=run,{structures}=arena,find=n=>structures.list.find(s=>s.name===n);${code};return structures.wrecks.size})()`})
const bolt=(ship,id)=>act(`const m=find('${ship}').ids.get('${id}');for(let i=0;i<4&&m.standing;i++)arena.blast(m.p.clone().setY(m.p.y+.4),9.65,vec(0,-1),null)`)
const film=(name,eye,target,fov=60)=>still(name,eye,target,fov)
export const airportFire=Object.assign([
  {tick:4},bolt('BREAKWATER AIR','wingR'),{tick:14},
  film('fire0',[92,7,668],[58,3,642]),{tick:40},
  film('fire1',[92,7,668],[58,3,642]),{tick:20},
  film('fire2',[92,7,668],[58,3,642]),{tick:70},
  film('fire3',[92,7,668],[58,3,642]),{tick:330},
  film('fire4',[92,7,668],[58,3,642]),film('fire4near',[74,2,654],[58,2,640],64),
  act(`const m=find('Control tower').ids.get('shaft1');structures.strike(m,m.maxHp+80,m.p.clone(),vec(.8,0,.6))`),{tick:70},
  {tick:120},
  film('tower1',[-20,3,664],[-48,22,596],72),{tick:100},
  film('tower2',[-20,3,664],[-44,16,598],72),{tick:240},
  film('tower3',[-20,3,664],[-34,5,606],72),
  bolt('IRONSIDE CARGO','wingR'),{tick:45},
  film('cargo1',[222,5,612],[194,4,642],66),{tick:300},
  film('cargo2',[222,5,612],[194,3,642],66)
],{areas:['airport']})
