// The night at every kind of place: a street, a crossing, a roof, over the
// water, at the docks, among police and in front of a helicopter. The same
// cameras show by day, at sunset and after rain that nothing has changed.
const still=(shot,eye,target,fov=66)=>({shot,eye,target,fov})
export const night=[{tick:30},
  still('night-street',[3.2,1.75,74],[-4,6,-60]),
  still('night-crossing',[8,1.75,64],[60,9,44]),
  still('night-roof',[2,89,108],[38,71,-13],64),
  still('night-high',[120,190,330],[-20,20,-80],58),
  still('night-water',[-262,4,60],[-120,34,-60]),
  still('night-docks',[232,3,70],[180,14,-40]),
  still('night-walk',[17.5,1.72,60],[24,1.9,30],60)
]
