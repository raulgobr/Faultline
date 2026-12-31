// The outer ends of the roads, where land vehicles come into the world.
const still=(name,eye,target,fov=63)=>({shot:name,eye,target,fov})
export const roads=[
  {aim:[[-440,20,80],[-520,0,56]]},
  still('west-pad',[-464,1.7,60],[-560,1.5,56]),
  still('west-high',[-410,55,130],[-530,0,56]),
  still('west-deck',[-300,1.8,52],[-560,2,56],40),
  still('east-high',[410,55,20],[530,0,-56]),
  still('north-street',[58,1.7,-680],[56,2,-780]),
  still('north-high',[56,70,-640],[56,0,-790]),
  still('north-wide',[56,160,-560],[56,0,-800],75)
]
