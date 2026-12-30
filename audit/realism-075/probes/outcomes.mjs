import {fixture} from './scenario.mjs'
const trials=[]
for(const far of [false,true])for(const [tool,x,y] of [[1,.6,1],[1,.105,.35],[4,.105,.35],[1,0,1.14],[4,0,1.14],[5,0,.37],[6,.105,.46],[7,.3,.5]]){
  const {fire,snapshot,ticks}=fixture(far)
  const aim=fire(tool,x,y,tool>=5?1.33:4)
  const start=snapshot()
  ticks(45)
  const after45=snapshot()
  ticks(405)
  trials.push({far,tool,x,y,aim,start,after45,after450:snapshot()})
}
console.log(JSON.stringify({method:'Real tool contacts with viewer near and far, level clear street. Values at contact, 0.75 s and 7.5 s. One fresh actor per trial.',trials},null,2))
