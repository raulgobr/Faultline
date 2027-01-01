// The public buildings of Meridian, see run.mjs.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
export const halls=Object.assign([
  {tick:4},
  still('opera-channel',[884,9,-86],[1006,13,-112],50),still('opera-air',[930,62,-190],[1012,8,-112],58),
  still('opera-front',[966,2,-104],[1002,11,-113],74),still('opera-foyer',[1001,2,-122],[1012,6.5,-104],84),
  still('opera-hall',[1013.5,7.4,-113.5],[1032,6.5,-112],78),still('opera-stage',[1030,3,-110],[1010,8,-114],84),
  still('opera-back',[1062,14,-176],[1024,14,-116],64),still('arena-out',[950,3,64],[996,11,100],72),still('arena-air',[935,70,40],[1008,8,112],60),
  still('arena-in',[985,14.4,86],[1012,15,124],84),still('arena-court',[1012,2,104],[1004,16,130],88),still('arena-hall',[975,2.1,112],[960,3,100],80),
  still('galleria-out',[1064,2,-92],[1090,9,-113],76),still('opera-cloak',[1002.2,1.9,-108.5],[1006.6,1.5,-113],78),still('galleria-in',[1082,2,-113.6],[1130,6.5,-111.4],78),still('galleria-up',[1104,6.9,-106.6],[1134,7,-114],84),
  still('galleria-shop',[1109,2,-109],[1115,1.8,-100],80),still('galleria-air',[1070,45,-170],[1122,6,-112],60),
  still('station',[1072,2.1,-232],[1120,4.2,-222],76),still('station-in',[1086,3,-213],[1130,4.2,-222],76),still('station-air',[1068,34,-180],[1122,2,-226],60),still('market',[1352,2.1,268],[1341,5,232],70),still('market-in',[1340,2,246],[1345,3.4,215],78),still('market-air',[1300,40,275],[1345,2,222],58),
  still('museum-front',[1143,2.2,62],[1116,9,110],74),still('museum-hall',[1124,2,109],[1122,6.5,128],86),still('museum-gallery',[1090,2.1,92],[1090,2.2,120],76),still('museum-air',[1165,42,50],[1118,4,112],60),
  still('cafe-night',[986,2,20],[1000,3.2,32],78,{look:'night'}),still('park-night',[1206,2.2,28],[1234,3.5,-4],74,{look:'night'}),
  // From the old city: what is left of the halls are plain boxes
  still('afar',[262,60,-40],[1060,14,-10],17),still('afar-arena',[250,90,300],[1008,16,112],9),
  still('steps',[973,2.2,28],[1006,6.5,-2],72),still('steps-air',[940,38,48],[1010,3,-4],60),still('park',[1206,2.2,28],[1234,3.5,-4],74),still('park-air',[1186,44,62],[1234,0,-4],62),still('play',[1250,2,-16],[1264,1.8,-33],70),
  still('opera-night',[925,5,-92],[1006,13,-112],56,{look:'night'}),still('hall-night',[1013,6.6,-112],[1036,6,-112],84,{look:'night'}),still('galleria-night',[1082,2,-113.6],[1130,6.5,-111.4],78,{look:'night'}),still('market-night',[1352,2.1,268],[1341,5,232],70,{look:'night'}),
  still('museum-night',[1143,2.2,62],[1116,9,110],74,{look:'night'}),still('station-night',[1086,3,-213],[1130,4.2,-222],76,{look:'night'}),still('steps-night',[973,2.2,28],[1006,6.5,-2],72,{look:'night'}),
  {eval:`(()=>{const {arena}=run,s=arena.structures.list.find(a=>a.def.role==='arena'),m=s.ids.get('ring3');arena.structures.strike(m,900,m.p.clone(),null);return 1})()`},
  {tick:75},still('fall-1',[985,14.4,86],[1010,16,122],88),{tick:50},still('fall-2',[985,14.4,86],[1010,14,122],88),{tick:45},still('fall-3',[985,14.4,86],[1010,12,122],88),
  still('fall-air',[940,60,50],[1008,6,112],56),{tick:200},still('fall-end',[985,14.4,86],[1010,8,122],88)
],{areas:['meridian']})
