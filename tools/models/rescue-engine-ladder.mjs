import {F,Model,Mesh,cube,block,steps,mix,TAU,Face,right,left,above,pane,tube,drum,ring,disc,barrel,hex,inset,dome} from './rescue-kit.mjs'

// The aerial ladder in three sections that slide into each other, on its
// turntable, and the monitor at the tip. Beams run along z, the tip is ahead.
const SECTIONS=[
  {x:.56,y:[3.13,3.6],z:[4.17,-2.15],beam:.075,top:.034},
  {x:.465,y:[3.17,3.55],z:[2.3,-3.75],beam:.062,top:.029},
  {x:.375,y:[3.21,3.5],z:[1.2,-4.78],beam:.05,top:.024}
]
const BAY=.56

// One side of a section: a box beam below, a tube above, and struts that
// lean to and fro between them.
function truss(model,{x,y:[low,high],z:[back,tip],beam,top},from,fine){
  const l=back-tip,n=Math.round(l/BAY)
  model.both(F.ALUMINIUM,block([x,low,(back+tip)/2],[beam*.62,beam,l],fine?.008:0),tube([[x,high,back],[x,high,tip+.12],[x,low+.03,tip]],top,{n:fine?7:4,turn:fine?.1:0,k:3,caps:fine}))
  for(let i=0;i<n;i++){
    const a=mix(back,tip,i/n),b=mix(back,tip,(i+1)/n),m=(a+b)/2
    if(b>from)continue
    model.both(F.STEEL,tube([[x,low+beam*.4,a],[x,high-top*.6,m]],.0135,{n:fine?4:3,caps:false}),tube([[x,high-top*.6,m],[x,low+beam*.4,b]],.0135,{n:fine?4:3,caps:false}))
    if(fine)model.both(F.ALUMINIUM,cube([x,high-top-.01,m],[.012,.05,.11]),cube([x,low+beam*.5+.012,a],[.012,.045,.11]))
  }
}
function rungs(model,{x,y:[low]},from,to,fine){
  const n=Math.round((from-to)/.355)
  for(let i=0;i<=n;i++){
    const z=mix(from,to,i/n)
    model.add(F.ALUMINIUM,tube([[-x,low,z],[x,low,z]],.0165,{n:fine?5:3,caps:false}))
    if(fine)model.add(F.RUBBER,tube([[-x*.72,low,z],[x*.72,low,z]],.021,{n:6}))
  }
}
function board(model,fine){
  const [z0,z1]=[-.55,2.35],y=[3.2,3.53]
  model.both(F.WHITE,block([.606,(y[0]+y[1])/2,(z0+z1)/2],[.016,y[1]-y[0],z1-z0],fine?.004:0))
  for(const [face,s] of [[right(.6145),-1],[left(.6145),1]]){
    const line=pane(...(s<0?[-z1,-z0]:[z0,z1]),...y,.03,fine?3:1)
    if(fine)model.add(F.RED,face.frame(inset(line,.004),inset(line,.02),0,.003))
    model.add(F.RED,face.text('BREAKWATER CITY',s*.9,3.365,.17,.002,fine?{}:{arc:1}))
  }
}
export function engineLadder(fine){
  const model=new Model(),n=fine?14:6
  truss(model,SECTIONS[0],9,fine);truss(model,SECTIONS[1],-1.9,fine);truss(model,SECTIONS[2],-3.4,fine)
  rungs(model,SECTIONS[0],3.95,-1.9,fine);rungs(model,SECTIONS[1],-2.25,-3.55,fine);rungs(model,SECTIONS[2],-3.9,-4.62,fine)
  board(model,fine)
  // Water main under the rungs, telescoping with the sections.
  model.add(F.RED,barrel([0,3.02,3.4],[0,0,-1],.082,5.0,n));model.add(F.CHROME,barrel([0,3.02,-1.6],[0,0,-1],.068,2.0,n),barrel([0,3.02,-3.6],[0,0,-1],.055,1.12,n))
  model.add(F.CHROME,tube([[0,3.02,-4.7],[0,3.02,-4.94],[0,3.4,-4.94]],.05,{n,turn:.12,k:fine?4:1}))
  if(fine)for(const z of [-1.52,-3.52])model.add(F.DARK_STEEL,ring([0,3.02,z],[0,0,-1],.1,.02,.08,n))
  // Hydraulic rams that lift it, and the foot that they push against.
  model.both(F.DARK_STEEL,barrel([.31,2.92,2.75],[0,.1,-1],.062,1.2,n));model.both(F.CHROME,barrel([.31,3.035,1.6],[0,.1,-1],.036,.5,fine?10:5,0))
  model.both(F.DARK_STEEL,block([.42,3.16,3.4],[.09,.42,.62],fine?.02:0),block([.31,3.06,1.12],[.14,.09,.12],fine?.01:0));model.add(F.STEEL,barrel([-.62,3.26,3.386],[1,0,0],.055,1.24,n))
  // Winch, and cables over their pulleys.
  model.add(F.DARK_STEEL,barrel([-.26,3.3,3.72],[1,0,0],.09,.52,n))
  if(!fine)return model
  model.both(F.STEEL,ring([.25,3.3,3.72],[1,0,0],.115,.05,.014,n))
  model.both(F.DARK_STEEL,tube([[.2,3.385,3.7],[.2,3.25,-1.95]],.006,{n:4}),tube([[.2,3.25,-1.95],[.2,3.27,-3.7]],.006,{n:4}))
  for(const [x,y,z] of [[.2,3.21,-2.05],[.2,3.235,-3.7]])model.both(F.STEEL,ring([x-.015,y,z],[1,0,0],.055,.04,.03,n))
  tip(model)
  return model
}
// Lamps, reflectors and a bar one can hook on to.
function tip(model){
  const z=-4.78
  model.both(F.CHROME,tube([[.375,3.5,-4.6],[.375,3.62,-4.72],[.375,3.62,-4.82],[.2,3.62,-4.84]],.015,{n:8,turn:.05,k:3}))
  for(const s of [-1,1]){
    model.add(F.BLACK,block([s*.47,3.42,z+.12],[.12,.15,.1],.02));model.add(F.REFLECTOR,block([s*.47,3.42,z+.066],[.095,.12,.012],.004))
    model.add(F.STEEL,block([s*.47,3.31,z+.12],[.02,.08,.04],.004))
    new Face([s*.375,0,z-.012],[-1,0,0],[0,0,-1]).stripes(model,[F.RED,F.WHITE],[-.03,.03,3.19,3.46],.05,1,.003)
  }
  model.add(F.ALUMINIUM,block([0,3.21,z],[.78,.055,.05],.01))
}
// Everything below the ladder that does not rise with it: slewing ring, deck
// and the desk that it is worked from.
export function engineTurntable(fine){
  const model=new Model(),c=[0,0,3.386],n=fine?32:14,top=above(2.945)
  model.add(F.DARK_STEEL,drum([0,2.76,c[2]],[0,1,0],.9,.1,n,0))
  if(fine)for(let i=0;i<28;i++){const t=TAU*i/28;model.add(F.DARK_STEEL,cube([0,0,0],[.045,.05,.03]).turned(1,-t).moved(.915*Math.cos(t),2.8,c[2]+.915*Math.sin(t)))}
  model.add(F.RED,drum([0,2.86,c[2]],[0,1,0],1.0,.08,n,fine?.012:0));model.add(F.ALUMINIUM,disc([0,2.9415,c[2]],[0,1,0],.97,n))
  if(fine){
    const plate=top.tread(-.95,.95,-4.34,-2.44,0,.17),keep=new Mesh()
    for(let i=0;i<plate.v.length;i+=3)if(Math.hypot(plate.v[i][0],plate.v[i][2]-c[2])<.93)keep.v.push(...plate.v.slice(i,i+3))
    model.add(F.ALUMINIUM,keep)
  }
  // Rail around the deck, desk with levers and a seat behind it.
  const around=(a,b,r,y)=>steps(a,b,fine?12:4).map(t=>[r*Math.cos(t),y,c[2]+r*Math.sin(t)])
  for(const y of fine?[3.2,3.42]:[3.42])for(const [a,b] of [[.35,TAU/4-.35],[TAU/4+.35,TAU/2-.35]])model.add(F.CHROME,tube(around(a,b,.95,y),.014,{n:fine?6:3,caps:false}))
  for(const t of [.35,.8,TAU/4-.35,TAU/4+.35,TAU/2-.8,TAU/2-.35])model.add(F.CHROME,tube([[.95*Math.cos(t),2.94,c[2]+.95*Math.sin(t)],[.95*Math.cos(t),3.42,c[2]+.95*Math.sin(t)]],.014,{n:fine?6:3,caps:false}))
  model.add(F.RED,block([-.8,3.13,3.2],[.26,.38,.4],fine?.03:0));model.add(F.GLOSS_BLACK,block([-.8,3.335,3.2],[.24,.03,.38],fine?.01:0))
  if(fine){
    for(let i=0;i<5;i++)model.add(F.CHROME,tube([[-.74,3.34,3.06+i*.07],[-.72,3.46,3.06+i*.07]],.007,{n:5})),model.add(i%2?F.BLACK:F.RED,dome([-.72,3.45,3.06+i*.07],[.1,1,0],.016,.022,8,2))
    model.add(F.SCREEN,above(3.351).rect(-.9,-.8,-3.28,-3.1))
  }
  return model
}
export function engineMonitor(fine){
  const model=new Model(),y=3.546,n=fine?14:6,d=[0,0,-1],at=z=>[0,y,z],soft=r=>fine?r:0
  model.add(F.RED,barrel([0,y-.16,-4.94],[0,1,0],.085,.3,n,soft(.02)),barrel(at(-4.87),d,.1,.2,n,soft(.025)),barrel([-.13,y,-4.94],[1,0,0],.075,.26,n,soft(.02)))
  model.add(F.CHROME,barrel(at(-5.06),d,.066,.26,n,soft(.01)))
  if(fine)model.add(F.CHROME,barrel([-.15,y,-4.94],[1,0,0],.045,.3,n),ring(at(-5.08),d,.08,.02,.03,n))
  model.add(F.BLACK,barrel(at(-5.3),d,.088,.17,n,soft(.02)),ring(at(-5.46),d,.108,.045,.05,n),ring(at(-5.555),d,.1,.03,.05,n));model.add(F.STEEL,disc(at(-5.5),d,.07,n))
  if(fine)for(let i=0;i<12;i++){const t=TAU*i/12;model.add(F.BLACK,block([Math.cos(t)*.1,y+Math.sin(t)*.1,-5.54],[.022,.022,.06],.005))}
  if(fine)for(let i=0;i<8;i++){const t=TAU*i/8;model.add(F.STEEL,hex([Math.cos(t)*.082,y+Math.sin(t)*.082,-5.07],d,.009))}
  // Hand wheel, and the hydraulic lines that do its work.
  if(!fine)return model
  model.add(F.DARK_STEEL,ring([.2,y,-4.94],[1,0,0],.075,.014,.014,n),...[0,1,2].map(i=>{const t=TAU*i/3;return tube([[.205,y,-4.94],[.205,y+Math.cos(t)*.068,-4.94+Math.sin(t)*.068]],.006,{n:4})}))
  model.add(F.RUBBER,...[-1,1].map(s=>tube([[s*.05,y-.12,-4.86],[s*.12,y-.02,-4.78],[s*.09,y+.11,-4.9],[s*.03,y+.1,-5.08]],.009,{n:6,turn:.05})))
  return model
}
