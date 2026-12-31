import {vec,part,placed,rot,TAU,ID,MAT as M} from '../common.js'
import {CORAL,SUN,TEAL,SKY,MINT,ROSE,CREAM,WHITE,WOOD,BULB,cosmetic,hull} from './pier-kit.js'
import {model,withCloseUp} from './pier-models.js'

// A helter skelter, a floor of tea cups and the sails of the food court.
const around=(a,r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r]
const bulb=(...p)=>cosmetic(part(...p,.17,.17,.17,BULB,M.GLOW,ID,'ball'))

// A striped tower with a slide that winds down around it.
export function helterSkelter(kit,x,z){
  const r=y=>2.7-.1*y,ringAt=(y,i)=>part(0,y+.5,0,r(y)*2,1,r(y)*2,i%2?CORAL:CREAM,M.PLAIN,ID,'barrel')
  const foot=[part(0,.2,0,7,.4,7,CREAM,M.CONCRETE,ID,'barrel'),part(0,1.5,r(1)+.02,1.3,2.3,.2,TEAL,M.WOOD)],top=[],slide=[],chute=[]
  for(let i=0;i<5;i++)foot.push(ringAt(.4+i,i))
  for(let i=5;i<11;i++)top.push(ringAt(.4+i,i))
  top.push(part(0,11.5,0,4.6,.24,4.6,WOOD,M.WOOD,ID,'barrel'),part(0,14.2,0,4.4,2.3,4.4,SUN,M.PLAIN,ID,'cone'),part(0,15.7,0,.08,1.6,.08,WHITE,M.METAL,ID,'rod'),part(.45,16.2,0,.86,.46,.03,CORAL,M.PLAIN))
  for(let i=0;i<8;i++){const a=(i+.5)/8*TAU;top.push(part(...around(a,2,12.4),.13,1.7,.13,WHITE,M.WOOD),part(...around(a,2.05,12.1),1.5,.08,.08,WHITE,M.WOOD,rot(0,a)));top.push(bulb(...around(a,2.2,13.1)))}
  const n=44,turns=2.4
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,y=11.1-10.3*t,a=t*turns*TAU,out=r(y)+.62,long=turns*TAU*out/n+.1,q=rot(0,a+Math.PI/2).multiply(rot(Math.atan2(10.3/n,long)))
    slide.push(part(...around(a,out,y),1.05,.09,long,i%2?SKY:0x6b94ba,M.METAL,q),part(...around(a,out+.52,y+.2),.08,.44,long,WHITE,M.METAL,q))
    if(i%2)slide.push(bulb(...around(a,out+.58,y+.46)))
    if(i%4===1)slide.push(part(...around(a,out,y-.5),.09,1,1.1,WHITE,M.METAL,rot(0,a)))
    if(i%5===0)chute.push(hull(...around(a,out,y),1.1,.5,long*4.6,rot(0,a+Math.PI/2)))
  }
  const box=(a,b)=>hull(0,(a+b)/2,0,r((a+b)/2)*1.72,b-a,r((a+b)/2)*1.72)
  kit.structure({name:'Helter Skelter',category:'structure',x,z,yaw:-2.2,members:[{id:'foot',parts:foot,mass:5,on:[],hulls:[box(0,5.4)]},
    {id:'top',parts:top,mass:4.4,on:['foot'],hulls:[box(5.4,11.4),hull(0,13.3,0,3.6,3.6,3.6)]},{id:'slide',parts:slide,mass:1.6,on:['foot','top'],needs:2,hulls:chute}]})
}

// Eight cups on a turning floor around a teapot. The cups are in pier-spinners.js.
export function teacups(kit,x,z){
  const floor=[part(0,.18,0,13,.36,13,CREAM,M.CONCRETE,ID,'barrel'),part(0,.37,0,13.2,.06,13.2,TEAL,M.PLAIN,ID,'barrel')],pot=[part(0,1.7,0,2.5,2.2,2.5,MINT,M.PLAIN,ID,'orb'),
    part(0,.72,0,1.7,.5,1.7,WHITE,M.PLAIN,ID,'barrel'),part(0,2.85,0,1.3,.5,1.3,WHITE,M.PLAIN,ID,'cone'),part(0,3.2,0,.34,.34,.34,CORAL,M.PLAIN,ID,'orb'),part(-1.35,1.75,0,1.5,1.5,1.5,CORAL,M.PLAIN,ID,'ring'),
    part(1.45,1.95,0,.42,1.5,.42,CORAL,M.PLAIN,rot(0,0,-.75),'barrel')]
  for(let i=0;i<10;i++)pot.push(bulb(...around(i/10*TAU,1.27,1.7)))
  withCloseUp(pot,[model('teaPot',MINT)])
  const def=kit.structure({name:'Tea Cups',category:'structure',x,z,yaw:.5,members:[{id:'floor',parts:floor,mass:14,on:[],hulls:[hull(0,.2,0,12,.4,7),hull(0,.2,0,7,.4,12)]},
    {id:'pot',parts:pot,mass:1.8,on:['floor'],hulls:[hull(0,1.8,0,2.2,2.6,2.2)]}]})
  return {kind:'cups',x,z,def,member:'pot',seed:3}
}

// Three sails on masts with round tables below them.
export function foodCourt(kit,x,z){
  const members=[]
  for(let i=0;i<3;i++){
    const at=vec(0,0,(i-1)*13.5),masts=[],sail=[],table=[part(0,.75,0,1.7,.07,1.7,WOOD,M.WOOD,ID,'barrel'),part(0,.37,0,.14,.74,.14,WHITE,M.METAL,ID,'rod')]
    for(const [k,[u,v]] of [[-1,-1],[1,-1],[1,1],[-1,1]].entries())masts.push(part(u*4.6,2.2+(k%2)*.45,v*4.6,.13,4.4+(k%2)*.9,.13,WHITE,M.METAL,rot(v*.06,0,-u*.06),'rod'),part(u*4.6,.24,v*4.6,.5,.48,.5,CREAM,M.CONCRETE,ID,'drum'))
    // The cloth in four fields that hang to the middle.
    for(let k=0;k<4;k++){const a=(k+.5)*TAU/4;sail.push(...placed([part(0,4.35,2.35,k%2?6.2:5.4,.05,4.7,[[CORAL,CREAM],[SUN,CREAM],[TEAL,CREAM]][i][k%2],M.PLAIN,rot(-.14))],vec(),rot(0,a)))}
    for(let k=0;k<4;k++){const a=k*TAU/4;table.push(part(...around(a,1.35,.46),.46,.08,.46,[CORAL,SUN,TEAL,ROSE][k],M.PLAIN,ID,'drum'),part(...around(a,1.35,.22),.07,.44,.07,WHITE,M.METAL,ID,'rod'))}
    const set=(parts)=>placed(parts,at)
    members.push({id:'masts'+i,parts:set(masts),mass:.5,on:[],hulls:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>hull(u*4.6,2.3,at.z+v*4.6,.16,4.6,.16))},
      {id:'sail'+i,parts:set(sail),mass:.12,on:['masts'+i],hulls:[hull(0,4.3,at.z,8.6,.1,8.6)]},{id:'table'+i,parts:set(table),mass:.16,on:[],hulls:[hull(0,.4,at.z,2.6,.8,2.6)]})
  }
  kit.structure({name:'Food court',category:'structure',x,z,yaw:0,members})
}
