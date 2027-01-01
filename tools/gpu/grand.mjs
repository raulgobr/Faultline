// The whole world in one run, all districts built: a picture from every part of
// it, to see them together and to compare what they cost (--bench).
const still=(shot,eye,target,fov=68)=>({shot,eye,target,fov})
export const grand=Object.assign([
  {tick:5},
  still('01-plaza',[0,30,96],[0,40,-60]),
  still('02-street',[6,1.8,60],[-20,8,-120]),
  still('03-over-city',[-260,210,420],[60,20,-200]),
  still('04-airport-air',[120,190,1230],[420,0,700]),
  still('05-apron',[330,14,900],[500,6,760]),
  still('06-terminal-road',[560,2.4,604],[640,14,640]),
  still('07-terminal-hall',[610,1.95,642],[560,11,668]),
  still('08-runway',[-120,5,1092],[500,6,1060]),
  still('09-cargo',[-560,26,900],[-700,4,690]),
  still('10-meridian',[1064,1.7,60],[1120,60,-6]),
  still('11-meridian-air',[860,260,330],[1180,60,-10]),
  still('12-reactors',[440,9,-250],[580,24,-410]),
  still('13-forest-edge',[170,2.2,-1190],[150,14,-1330]),
  still('14-highmoor',[84,1.75,-1438],[118,8,-1400]),
  still('15-pinewood',[-881,1.8,-1003],[-885,4,-1040]),
  still('16-goldfield',[716,1.9,-1040],[699,6,-1078]),
  still('17-quarry',[1012,37,-1682],[884,2,-1520]),
  still('18-dam',[512,6,-1252],[505,17,-1355]),
  still('19-summit-south',[-30,402,-1905],[40,60,-400]),
  still('20-all-from-north',[700,560,-2150],[0,0,-500])
],{areas:true,city:true})

// The airport after half a minute of traffic, from the places where the player stands.
// The crews only work where he is, so he is taken along.
const wait=(x,y,z,n)=>Array.from({length:n},()=>[{eval:`(run.player.eye.set(${x},${y},${z}),0)`},{tick:150}]).flat()
export const busy=Object.assign([
  ...wait(470,8,800,8),
  still('01-gates',[500,2.2,830],[430,6,770]),
  still('02-apron-air',[560,70,930],[440,0,740]),
  still('03-remote',[250,16,930],[330,2,780]),
  still('04-taxiway',[300,3,985],[520,4,1010]),
  ...wait(470,2,622,2),
  still('05-kerb',[470,2,622],[560,5,640]),
  ...wait(-480,8,800,5),
  still('06-cargo',[-420,16,800],[-620,4,700]),
  still('07-cargo-near',[-520,2.2,790],[-620,5,720]),
  ...wait(-20,8,820,5),
  still('08-old-terminal',[60,18,900],[-60,3,780]),
  still('09-whole',[-80,260,1380],[300,0,800])
],{areas:true,city:true})
