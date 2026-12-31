// Traffic on the new shores: one place in each district, a few seconds after the
// player has come there, and the two trucks from close by. See run.mjs.
const still=(name,eye,target,fov=63)=>[{aim:[eye,target]},{tick:60},{shot:name,eye,target,fov}]
export const streets=Object.assign([
  still('fort',[-498,2,-330],[-508,1.5,-440]),
  still('docks',[-560,2.2,63],[-690,1.5,54]),
  still('refinery',[-677,2.2,420],[-671,1.5,300]),
  still('west-bridge',[-300,3,49],[-470,1,57]),
  still('power',[677,2.2,-200],[671,1.5,-330]),
  still('oldtown',[560,2.2,-49],[690,1.5,-57]),
  still('pier',[511,2.2,400],[503,1.5,270]),
  still('airport',[60,2.2,511],[190,1.5,503]),
  still('hills',[49,2.2,-960],[57,1.5,-1080]),
  still('air',[-430,110,150],[-620,0,0],60)
].flat(),{areas:true})
