// Letters of the bus lane legend as strokes in a unit cell, x0 y0 x1 y1. Six
// strokes each, so the shader can address a letter by its position.
const letters={
  B:[[0,0,0,1],[0,1,.86,1],[0,.52,.86,.52],[0,0,.86,0],[1,.6,1,.93],[1,.07,1,.44]],
  U:[[0,.08,0,1],[1,.08,1,1],[.12,0,.88,0]],
  S:[[.12,1,1,1],[0,.6,0,.93],[.1,.52,.9,.52],[1,.07,1,.45],[0,0,.88,0]],
  O:[[0,.07,0,.93],[1,.07,1,.93],[.13,1,.87,1],[.13,0,.87,0]],
  N:[[0,0,0,1],[1,0,1,1],[0,1,1,0]],
  L:[[0,0,0,1],[0,0,1,0]],
  Y:[[0,1,.5,.5],[1,1,.5,.5],[.5,0,.5,.5]]
}
const word='BUSONLY',perLetter=6
const list=[...word].flatMap(c=>Array.from({length:perLetter},(_,i)=>letters[c][i]??letters[c][0]))
export const strokeCount=list.length
export const strokes=list.map(s=>`vec4(${s.map(v=>v.toFixed(3)).join()})`).join()
