// Light, shadows and horizon of the large world: the land map beyond 260 m, the
// shadow of the mountains under a low sun, the window of the light between the
// houses after it has moved, and lamps in the new districts. See run.mjs.
const still=(name,eye,target,look='day')=>({shot:'scene-'+name,eye,target,look,fov:72,settle:120})
export const scene=Object.assign([
  still('over',[0,190,260],[0,20,-60]),
  still('apron',[-420,14,1120],[120,4,820]),
  still('field',[-700,90,1300],[200,0,800]),
  still('summit',[-60,398,-1930],[100,100,-900]),
  still('meridian',[1176,2,190],[1176,20,0]),
  still('over-gold',[0,190,260],[0,20,-60],'gold'),
  still('north-gold',[0,60,-900],[-60,250,-1955],'gold'),
  still('meridian-gold',[900,120,260],[1180,30,0],'gold'),
  still('meridian-night',[1176,2,190],[1176,20,0],'night'),
  still('summit-night',[-52,394,-1928],[-60,394,-1975],'night')
],{areas:true})
