import {vec,part,rot,ID,MAT as M} from '../common.js'
import {CORAL,SUN,TEAL,CREAM,SKY,ROSE,MINT,WHITE,STEEL,WOOD,BULB,PAINTS,bulbRow,cosmetic,facing,stripes} from './pier-kit.js'
import {model,propCloseUp} from './pier-models.js'

// The stalls of the fair: a counter under a striped awning, walls of painted
// boards, and what is sold in each. One loose prop each, about 0.85 tonnes.
const over=rot(Math.PI),TAN=0xc98f4e,TIN=0xb9c0c2

// Small things on the counter (y 1.11, z `c`) and on the shelf (y 1.93, z `s`).
const GOODS={
  'HOT CORN':(c,s)=>[
    part(-.75,1.24,c,1,.26,.42,CORAL,M.PLAIN),part(-.75,1.56,c,.86,.42,.34,0xf3dc9a,M.PLAIN,ID,'rock'),part(-.75,2.02,c,1.04,.1,.46,CORAL,M.PLAIN),
    part(-.75,1.95,c,.6,.03,.2,BULB,M.GLOW),...[-1,1].flatMap(x=>[-1,1].map(z=>part(-.75+x*.46,1.68,c+z*.18,.04,.62,.04,SUN,M.METAL))),
    ...[0,1,2,3].map(i=>part(.35+i*.22,1.2,c,.09,.3,.09,SUN,M.PLAIN,rot(Math.PI/2,.3),'drum')),...[0,1,2,3].map(i=>part((i-1.5)*.42,2.1,s,.2,.3,.2,i%2?CORAL:WHITE,M.PLAIN,over,'cone'))],
  'LEMON ICE':(c,s)=>[part(.7,1.29,c,.9,.36,.4,WHITE,M.PLAIN),...[ROSE,SUN,MINT].map((color,i)=>part(.42+i*.28,1.48,c,.22,.08,.3,color,M.PLAIN,ID,'drum')),
    part(-.7,1.2,c,1,.05,.2,WOOD,M.WOOD),...[0,1,2,3].flatMap(i=>[part(-1.06+i*.24,1.3,c,.13,.3,.13,TAN,M.PLAIN,over,'cone'),part(-1.06+i*.24,1.49,c,.17,.16,.17,[ROSE,SUN,MINT,CREAM][i],M.PLAIN,ID,'ball')]),
    ...[0,1,2].map(i=>part((i-1)*.6,2.08,s,.3,.26,.24,[SUN,MINT,ROSE][i],M.PLAIN))],
  'CANDY CLOUD':(c,s)=>[part(.75,1.26,c,.74,.3,.42,TIN,M.METAL,ID,'drum'),...[0,1,2,3,4].flatMap(i=>[part(-1.15+i*.33,1.32,c,.03,.44,.03,WHITE,M.PLAIN,ID,'rod'),
    part(-1.15+i*.33,1.62,c,.3,.36,.3,[ROSE,0xe7b8c6,MINT,ROSE,0xe7b8c6][i],M.PLAIN,ID,'rock')]),...[0,1,2,3].map(i=>part((i-1.5)*.5,2.1,s,.22,.32,.22,PAINTS[i],M.PLAIN,ID,'drum'))],
  'TIN CAN ALLEY':(c,s)=>[...[4,3,2,1].flatMap((n,row)=>Array.from({length:n},(_,i)=>part((i-(n-1)/2)*.27,2.08+row*.25,s,.21,.25,.21,(i+row)%2?CORAL:TIN,M.METAL,ID,'drum'))),
    ...[0,1,2].map(i=>part(.6+i*.18,1.19,c,.15,.15,.15,[SUN,TEAL,CORAL][i],M.PLAIN,ID,'ball')),part(-.8,1.16,c,.5,.1,.3,WOOD,M.WOOD)],
  'FRIED DOUGH':(c,s)=>[part(-.8,1.24,c,.66,.24,.44,STEEL,M.METAL,ID,'drum'),part(-.8,1.37,c,.58,.02,.38,TAN,M.PLAIN,ID,'drum'),part(.5,1.14,c,1.2,.04,.36,WHITE,M.PLAIN),
    ...[0,1,2,3].map(i=>part(.05+i*.3,1.21,c,.26,.09,.26,TAN,M.PLAIN,rot(.1*(i%2),i),'drum')),...[0,1,2].map(i=>part((i-1)*.7,2.06,s,.4,.24,.26,[WHITE,CREAM,SUN][i],M.PLAIN))],
  'RING TOSS':(c,s)=>[...Array.from({length:9},(_,i)=>part((i%3-1)*.34-.4,1.32,c-.45+Math.floor(i/3)*.24,.09,.42,.09,[TEAL,0x3f6d4c,SKY][i%3],M.PLAIN,ID,'drum')),
    ...[0,1,2].map(i=>part(.7+i*.2,1.15+i*.02,c,.34,.34,.34,[CORAL,SUN,WHITE][i],M.PLAIN,rot(Math.PI/2),'ring')),...[0,1,2,3].map(i=>part((i-1.5)*.55,2.14,s,.34,.4,.3,PAINTS[(i+2)%6],M.PLAIN,ID,'ball'))]
}
const MODEL={'HOT CORN':'fairCorn','LEMON ICE':'fairIces','CANDY CLOUD':'fairCandy','TIN CAN ALLEY':'fairCans','FRIED DOUGH':'fairDough','RING TOSS':'fairRings'}
// A wall of upright boards in two colours. `along` is the axis that it runs on.
function boards(along,at,long,h,a,b){
  const n=Math.max(3,Math.round(long/.6)),w=long/n
  return Array.from({length:n},(_,i)=>{const t=(i-(n-1)/2)*w,c=i%2?a:b;return along==='x'?part(t,h/2,at,w,h,.1,c,M.WOOD):part(at,h/2,t,.1,h,w,c,M.WOOD)})
}
export function stall(kit,x,z,yaw,text,color,{w=3.4,d=2.5,floor=.22,second=CREAM}={}){
  const h=2.72,front=d*.5
  const parts=[part(0,.52,front-.1,w,1.04,.14,color,M.WOOD),part(0,1.07,front-.06,w+.1,.08,.5,WOOD,M.WOOD),part(0,.06,0,w-.02,.12,d-.04,WOOD,M.WOOD),
    part(0,h+.05,-.1,w+.1,.1,d+.1,color,M.PLAIN),part(0,h+.5,front-.02,w*.96,.72,.12,color,M.PLAIN),kit.sign(text,0,h+.5,front+.05,Math.min(w*.86,.34*text.length),.42,WHITE),
    ...boards('x',-front+.05,w,h,color,second),...[-1,1].flatMap(s=>boards('z',s*(w*.5-.05),d-.2,h,color,second)),...stripes(w+.3,1.35,h-.12,front+.5,color,second,.42),
    part(0,1.78,-front-.02,w*.7,.56,.05,WHITE,M.PLAIN),kit.sign(text,0,1.78,-front-.055,w*.6,.32,color,rot(0,Math.PI))]
  const detail=[...bulbRow(w*.94,h+.92,front+.02,.36),...bulbRow(w*.94,h+.1,front+.05,.36),part(0,1.9,-front+.25,w*.86,.05,.28,WOOD,M.WOOD),...(GOODS[text]??GOODS['HOT CORN'])(front-.1,-front+.25)]
  const o=kit.prop('stall',x,z,vec(w,3.6,d),parts,facing(yaw),detail.map(a=>a.mat===M.GLOW?a:cosmetic(a)),floor)
  o.mass=.85
  if(w===3.4&&d===2.5)propCloseUp(o,[model('fairStall',color),model(MODEL[text]??'fairCorn',color===CREAM?CORAL:color),...parts.filter(a=>a.mat===M.SIGN)])
  o.hulls=[part(0,-1.27,front-.1,w,1.06,.3,0),part(0,-.44,-front+.05,w,2.72,.12,0),part(0,.98,0,w,.14,d,0),...[-1,1].map(s=>part(s*(w*.5-.05),-.44,0,.12,2.72,d,0))]
  return o
}
