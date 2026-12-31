// Roofs from as near as one stands on them, and from a helicopter 80 m away.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
export const roofs=[
  still('roof-tank',[-27.2,34.1,72.6],[-35,36.6,78],72),
  still('roof-foot',[-31.2,33.9,80.6],[-35,34.2,77],60),
  still('roof-rim',[-17.6,33.9,89.2],[-15.4,32.7,92.6],60),
  still('roof-plant',[-16.4,34.1,79],[-23,33.3,86],66),
  still('roof-office',[93.5,58.1,73.5],[80,57.2,88],68),
  still('roof-top',[72,60.5,97.5],[86,57,84],64),
  still('roof-crane',[35,114.6,-26.5],[42,113,-19],66),
  still('roof-air',[30,78,142],[-28,36,84],58),
  still('roof-field',[2,89,108],[38,71,-13],58)
]
