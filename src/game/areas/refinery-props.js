import {vec,rot,MAT as M} from '../common.js'
import {paint,QUARTER,box,can,lying,pipe} from './refinery-parts.js'
import {barrels,pipeStack,crate,heap,container,hydrant,monitor,board,bollard,floodlight,netting} from './refinery-yard.js'
import {FARM,CELLS,middle} from './refinery-plan.js'

// Everything loose at Cinder Point. A car knocks it over, a blast throws it.
// A pump on its foundation, with its motor.
function pump(kit,x,z,turn,color=paint.blue){
  kit.prop('pump',x,z,vec(2.4,1.3,.9),[box(0,.12,0,2.4,.24,.9,paint.concrete,M.CONCRETE),lying(-.55,.72,0,.7,1,color,'x',M.METAL,'drum'),can(.5,.74,0,.84,.8,paint.dull,M.METAL,'drum'),
    ...pipe([[.5,.74,0],[.5,1.5,0]],.3,paint.silver),box(0,.72,0,.5,.3,.3,paint.yellow)],rot(0,turn)).mass=.9
}
// A heat exchanger: a drum on two saddles.
function exchanger(kit,x,z,turn){
  kit.prop('exchanger',x,z,vec(5.6,2.4,1.5),[lying(0,1.5,0,1.3,4.6,paint.silver),lying(2.5,1.5,0,1.55,.5,paint.rust),lying(-2.5,1.5,0,1.55,.5,paint.dull),
    box(-1.5,.5,0,.5,1,1.1,paint.concrete,M.CONCRETE),box(1.5,.5,0,.5,1,1.1,paint.concrete,M.CONCRETE),can(1.4,2.4,0,.4,.6,paint.zinc,M.METAL,'drum')],rot(0,turn)).mass=4
}
// Low pipes from a tank through the bund to the rack.
function run(kit,x0,x1,z){
  const long=x1-x0,parts=[lying(0,.5,-.4,.5,long,paint.silver,'x',M.METAL,'drum'),lying(0,.42,.3,.32,long,paint.rust,'x',M.METAL,'drum')]
  for(let x=-long*.5+1;x<long*.5;x+=4)parts.push(box(x,.12,0,.3,.24,1.6,paint.concrete,M.CONCRETE))
  parts.push(can(long*.28,.95,-.4,.5,.12,paint.red,M.METAL,'drum'),can(long*.28,.75,-.4,.1,.4,paint.iron,M.METAL,'rod'))
  kit.prop('pipes',(x0+x1)*.5,z,vec(long,.8,1.4),parts).mass=1.6
}

export function furnish(kit){
  south(kit)
  tankFarm(kit)
  process(kit)
  gate(kit)
  gas(kit)
  quay(kit)
}
// The strip behind the last street, at the water.
function south(kit){
  for(const [x,d,h] of [[-756,17,6.2],[-738,14,5],[-722,16,5.8],[-707,11,4]])heap(kit,x,526,d,h)
  for(const [i,x] of [-684,-676.5,-669,-684,-676.5].entries())container(kit,x,i>2?523.4:519.8,kit.rng()*.04,[paint.blue,paint.rust,paint.teal,paint.cream,paint.green][i])
  for(const [x,z,turn] of [[-650,520,0],[-650,526,.05],[-641,520,0],[-641,526,-.04],[-560,521,0],[-551,521,.03]])pipeStack(kit,x,z,turn)
  for(const [x,n] of [[-628,9],[-624,9],[-620,6],[-572,9],[-568,9]])barrels(kit,x,520,n)
  for(const x of [-740,-690,-640,-590,-540])floodlight(kit,x,532,Math.PI,16)
  for(const [i,x] of [-608,-602,-596].entries())exchanger(kit,x,522+i%2,0)
  for(const x of [-590.6,-588,-585.4])crate(kit,x,520+kit.rng()*2,1.2+kit.rng()*.7)
}
function tankFarm(kit){
  for(const [i,j,tanks] of FARM){
    const [x0,x1]=CELLS.x[i],[z0,z1]=CELLS.z[j],cx=middle([x0,x1]),cz=middle([z0,z1]),last=tanks[tanks.length>1&&i?tanks.length-1:0]
    // From the shell to the rack at x -606.5, or to the tank that stands in the way.
    const edge=i?cx+tanks[0][0]-tanks[0][2].d*.5:cx+last[0]+last[2].d*.5,next=!i&&tanks[1]
    const end=next?cx+next[0]-next[2].d*.5-.4:x1-1.4
    if(!i&&end-edge>2.2)run(kit,edge+.4,end,cz+tanks[0][1])
    else if(i===1&&edge-x0>2.4)run(kit,x0+1.4,edge-.4,cz+tanks[0][1])
    monitor(kit,x1+(i===0?1.4:-3),z0+3.4,kit.rng()*6)
    hydrant(kit,x0-.9,z0+6);hydrant(kit,x1+.8,z1-6)
    if(j!==1)board(kit,cx-6,j?z1+1:z0-.9,'NO SMOKING',j?0:Math.PI)
  }
  for(const [x,z,turn] of [[-659.4,392.5,QUARTER],[-612.5,344.8,0],[-517,392.5,-QUARTER],[-659.4,439.5,QUARTER],[-517,489,-QUARTER]])floodlight(kit,x,z,turn,16)
  barrels(kit,-615,392,6);barrels(kit,-560,447,5)
  for(const x of [-652,-641,-575,-566,-549,-528])netting(kit,x,345.6,9.6,0)
}
function process(kit){
  for(let i=0;i<7;i++)pump(kit,-652+i*11.4,243.5,QUARTER,i%2?paint.blue:paint.teal)
  for(let i=0;i<6;i++)exchanger(kit,-650+i*12.6,268.8,0)
  for(let i=0;i<4;i++)pump(kit,-566+i*5,270.5,0,paint.green)
  exchanger(kit,-592,280,QUARTER);exchanger(kit,-588,280,QUARTER);exchanger(kit,-592,290,QUARTER);exchanger(kit,-588,290,QUARTER)
  barrels(kit,-598,264.9,9);barrels(kit,-541,312,8);barrels(kit,-655,213,5)
  pipeStack(kit,-592,303,.1);pipeStack(kit,-592,309,-.05);pipeStack(kit,-540,319,0)
  crate(kit,-585,304);crate(kit,-583,306,1.1);crate(kit,-546,320,1.6)
  for(const [x,z,turn] of [[-660,256,QUARTER],[-600,240.5,0],[-517,268,-QUARTER],[-571,321,Math.PI]])floodlight(kit,x,z,turn,18)
  for(const x of [-654,-644,-554,-544,-534,-524])netting(kit,x,326.4,9.6,0)
  for(let z=186;z<240;z+=9.8)netting(kit,-514.4,z,9.4,QUARTER)
  for(const [x,z] of [[-657,220],[-657,266],[-600,219.5],[-545,266],[-518,300],[-608,298]])hydrant(kit,x,z)
  board(kit,-662,257,'HARD HATS',-QUARTER,paint.blue,0xf4f2e6);board(kit,-516,256,'DANGER GAS',QUARTER)
}
function gate(kit){
  for(const x of [-726.5,-699.5])for(const z of [289.6,292.4])bollard(kit,x,z)
  for(const z of [214,275,307])netting(kit,-682.4,z,9.4,QUARTER)
  barrels(kit,-737,318,9);barrels(kit,-733,318,7)
  pipeStack(kit,-722,314,0);pipeStack(kit,-712,314,.08);pipeStack(kit,-722,319,-.04)
  container(kit,-744,276,0,paint.blue);container(kit,-744,272.5,.05,paint.rust);container(kit,-744,284,QUARTER,paint.teal)
  crate(kit,-733,311);crate(kit,-731,313,1.2);crate(kit,-731.4,310.6,1)
  hydrant(kit,-690,206);hydrant(kit,-686,277)
  board(kit,-684,243,'CINDER POINT',QUARTER,paint.teal,0xf4f2e6);board(kit,-684,305.5,'NO SMOKING',QUARTER)
  floodlight(kit,-740,277,QUARTER);floodlight(kit,-690,305,-QUARTER)
  for(const [x,z] of [[-766,182.5],[-750,182.5],[-734,182.5],[-692,182.5],[-722,242],[-712,242]])kit.tree(x,z,.75+kit.rng()*.3)
}
function gas(kit){
  for(const x of [-767,-757,-727,-717,-697,-687])netting(kit,x,346,9.6,0)
  for(const [x,z] of [[-741,372],[-713,372],[-769,388],[-715,398]])hydrant(kit,x,z)
  monitor(kit,-741,384.8,Math.PI);monitor(kit,-713.5,384.8,Math.PI);monitor(kit,-769,384.8,Math.PI)
  board(kit,-727,386.2,'DANGER GAS',0);board(kit,-684,384,'DANGER GAS',QUARTER);board(kit,-712,425,'NO SMOKING',QUARTER)
  floodlight(kit,-769,391,QUARTER,17);floodlight(kit,-686,395.6,-QUARTER,17);floodlight(kit,-769,470.5,QUARTER)
  barrels(kit,-689,446,9);barrels(kit,-689,450,6);pipeStack(kit,-700,452,0);pipeStack(kit,-700,457,.06)
  container(kit,-692,466,0,paint.rust);crate(kit,-704,464);crate(kit,-706,465.4,1.2)
  exchanger(kit,-690,397.6,0);pump(kit,-709,397.5,0);pump(kit,-705,397.5,0)
}
function quay(kit){
  for(const z of [246,258,439,451])bollard(kit,-464.8,z)
  for(const [x,z,c] of [[-489,214,paint.blue],[-489,217,paint.rust],[-489,220,paint.teal],[-482,215,paint.cream],[-489,412,paint.rust],[-489,415,paint.blue],[-482,414,paint.green]])container(kit,x,z,kit.rng()*.06,c)
  barrels(kit,-490,270,9);barrels(kit,-486,270,6);barrels(kit,-490,462,8);pipeStack(kit,-484,232,0);pipeStack(kit,-484,428,.05);pipeStack(kit,-484,470,0)
  crate(kit,-478,216);crate(kit,-476.4,217.4,1.1);crate(kit,-478,411);crate(kit,-486,476,1.7)
  pump(kit,-478,258.6,0,paint.red);pump(kit,-474,258.6,0,paint.red);pump(kit,-478,451.6,0,paint.red);pump(kit,-474,451.6,0,paint.red)
  for(const [x,z] of [[-494,240],[-494,264],[-494,433],[-494,457]])hydrant(kit,x,z)
  monitor(kit,-466,262,QUARTER);monitor(kit,-466,242,QUARTER);monitor(kit,-466,455,QUARTER);monitor(kit,-466,435,QUARTER)
  board(kit,-495,243,'NO SMOKING',-QUARTER);board(kit,-495,436,'NO SMOKING',-QUARTER);board(kit,-490,520,'DANGER GAS',Math.PI)
  floodlight(kit,-492,262.5,0);floodlight(kit,-492,455.5,0);floodlight(kit,-492,365,QUARTER)
}
