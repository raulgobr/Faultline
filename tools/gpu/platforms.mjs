// The stations of the elevated railway: FOUNTAIN PLAZA from its platform, its stairs and
// the street, without a train in the way. Also with --look=night.
const at=(shot,eye,target,fov=68)=>({shot,eye,target,fov})
export const platforms=Object.assign([{eval:`run.player.arrival=0,run.arena.structures.list.length`},{tick:4},
  at('st-platform',[45,9.77,114.7],[60,9.5,115.3],72),
  at('st-bench',[50.6,9.6,114.2],[54.4,9,116.9],62),
  at('st-clock',[63.4,9.75,114.3],[58,10.4,115.5],60),
  at('st-capital',[53.2,9.9,114.3],[56,10.7,116.4],58),
  at('st-booth',[76.6,9.7,114.2],[81.4,9.3,116.2],62),
  at('st-top',[80,9.8,115.2],[88,8.6,118.6],70),
  at('st-foot',[10.4,1.7,121.6],[17,3.4,120.3],66),
  at('st-climb',[19.2,4.6,120.42],[27,8.4,120.2],72),
  at('st-under',[47,1.7,119.4],[55,8,115],66),
  at('st-street',[40,1.7,103],[57,8.6,115],62),
  at('st-roof',[47,15.5,106],[57,11,115],60),
  at('st-far',[24,1.7,84],[54,8,114],50)],{areas:['rail']})
