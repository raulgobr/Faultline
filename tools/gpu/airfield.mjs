// Breakwater Field from two to fifteen metres: engines, wheels, cockpit, small
// planes and hangars. See run.mjs.
const near=(name,eye,target,fov=58)=>({shot:name,eye,target,fov})
export const airfield=Object.assign([
  {tick:4},
  near('engine',[59.9,1.9,634.4],[61.9,1.9,639.4]),
  near('cockpit',[59.6,3.7,622.6],[56.2,3.75,627.4]),
  near('door',[62.4,3.4,656.6],[57.9,3.9,652.6]),
  near('nosegear',[58.9,1.25,628.2],[56,1.3,630.9]),
  near('maingear',[62.7,1.3,648.6],[58.9,1.25,645.3]),
  near('under',[66.5,1.8,649],[60,3,643],70),
  near('kite',[-147.4,1.75,645.6],[-152,1.45,641],62),
  near('cabin',[-149.7,1.95,642.4],[-152,1.55,641.2]),
  near('ramp',[197.2,1.75,616.4],[196,2.2,628],62),
  near('prop',[203.4,2.2,652.6],[200.6,4.6,645],62),
  near('hangar',[-252,1.9,613],[-264,4.6,594],70),
  near('hangarin',[-249,1.9,600],[-273,3.6,580],74),
  near('hangarwall',[-238.6,1.8,603],[-241.6,3.2,592],66),
  near('clubin',[-150,1.8,606],[-160,3,588],70)
],{areas:['airport']})
