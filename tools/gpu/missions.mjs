// The rings of the flight and of the boat course, as the player meets them.
const still=(shot,eye,target,fov=72)=>({shot,eye,target,fov})
const begin=id=>({eval:`run.arena.missions.start(${JSON.stringify(id)})`})
// Flies through the first `n` rings, forty metres at a time, without the way there.
const skip=n=>({eval:`(()=>{
  const {arena,player}=run,goal=arena.missions.run.goals.find(a=>a.course)
  for(const {p,normal} of goal.course.slice(0,${n}))for(const to of [-3,3].map(side=>p.clone().addScaledVector(normal,side))){
    const way=to.clone().sub(player.eye),steps=Math.ceil(way.length()/40)
    for(let i=0;i<steps;i++){player.eye.addScaledVector(way,1/steps);goal.look(.1)}
  }
  return goal.text
})()`})
export const missions=[{tick:16},
  begin('rings'),{tick:12},still('mission-rings-start',[0,32,190],[0,29,40]),
  skip(3),{tick:2},still('mission-rings-street',[4,31,-104],[70,27,-160]),
  still('mission-rings-bridge',[56,24,-230],[56,15,-330]),
  begin('slalom'),{tick:12},still('mission-gates',[-6,3,262],[-120,-1,285])
]
missions.areas=true
