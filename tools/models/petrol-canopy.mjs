import {F,K,Mesh,crate,panel,pipe,prism,quad,rim,soft,turned} from './petrol-tools.mjs'

// The roof over the pumps: ceiling, edge, columns and what is fixed to them.
const W=4.1,D=6.6,DECK=.015
const down=(parts,x,z,y=DECK)=>K.place(parts,{at:[x,y,z],out:[0,-1,0]})

// Ceiling of folded steel planks with an open joint between each two.
function planks(lengths){
  const flat=new Mesh(),dark=new Mesh(),n=14,pitch=W/n,joint=.016,deep=.022
  for(let i=0;i<n;i++)for(let k=0;k<lengths;k++){
    const a=-W/2+i*pitch+joint/2,b=a+pitch-joint,z0=-D/2+D*k/lengths,z1=z0+D/lengths
    flat.add(quad([a,DECK,z0],[b,DECK,z0],[b,DECK,z1],[a,DECK,z1],[0,-1,0]),
      quad([a,DECK,z0],[a,DECK,z1],[a,DECK+deep,z1],[a,DECK+deep,z0],[-1,0,0]),quad([b,DECK,z0],[b,DECK,z1],[b,DECK+deep,z1],[b,DECK+deep,z0],[1,0,0]))
    dark.add(quad([b,DECK+deep,z0],[b+joint,DECK+deep,z0],[b+joint,DECK+deep,z1],[b,DECK+deep,z1],[0,-1,0]))
  }
  return [[F.WHITE,flat],[F.GAP,dark]]
}
// The lamp itself is a glowing part of the canopy. This is its frame: a bezel
// with screws, hinges and the fins that cut the glare.
function luminaire(){
  const parts=[rim(F.WHITE,1.68,.8,.1,0,0,0,.062,{r:.05,bevel:.018,n:4}),rim(F.ALUMINIUM,1.5,.62,.014,0,0,.02,.05,{r:.02})]
  for(let i=1;i<12;i++)parts.push(crate(F.WHITE,.005,.6,.026,-.74+i*1.48/12,0,.04,'flrb'))
  for(const y of [-.1,.1])parts.push(crate(F.WHITE,1.48,.005,.026,0,y,.04,'fudb'))
  for(const x of [-.76,-.38,0,.38,.76])for(const y of [-.35,.35])parts.push(...K.screw({r:.009,at:[x,y,.061]}))
  for(const y of [-.2,.2])parts.push(soft(F.STEEL,.03,.09,.012,.835,y,.02,.003))
  return parts
}
const sprinkler=()=>[
  [F.CHROME,K.turn([[.034,0],[.032,.004],[.014,.008],[.012,.02],[.007,.024],[.007,.03]],14)],
  ...[-1,1].map(s=>pipe(F.BRASS,[[s*.009,0,.026],[s*.013,0,.04],[s*.003,0,.056]],.0024,{n:5})),
  [F.BRASS,K.disc(.017,.056,.0585,14)],[F.RED_LENS,K.disc(.0035,.028,.054,6)]
]
function speaker(){
  const parts=[[F.WHITE,K.disc(.115,0,.012,24)]]
  for(const [r,n] of [[.02,5],[.045,11],[.07,17],[.093,23]])
    parts.push([F.GAP,K.gather(K.ring([[F.GAP,K.plate(K.circle(.0055,5,0,r),{z0:.012,z1:.0125})]],n))[0][1]])
  return parts
}
const dome=()=>[[F.WHITE,K.turn([[.075,0],[.075,.03],[.068,.04],[.058,.042]],20)],[F.GLOSS_BLACK,K.dome(.057,.05,20,5,.041)]]
export function tray(){
  const conduit=z=>[pipe(F.GALVANISED,[[-W/2,-.004,z],[W/2,-.004,z]],.0125,{n:8,caps:false}),
    ...[-1.7,-.75,.75,1.7].map(x=>soft(F.STEEL,.022,.012,.05,x,.006,z,.003)),soft(F.GREY,.13,.05,.13,0,-.008,z,.008),
    ...down([[F.STEEL,K.disc(.004,0,.003,6)]],.05,z+.05,-.033),pipe(F.GALVANISED,K.bend([[.0,-.004,z],[.0,-.004,z+.75]],.03),.0125,{n:8,caps:false})]
  return [
    ...planks(8),crate(F.WHITE,W,.04,D,0,.055,0,'u'),
    ...[-1,1].flatMap(s=>down(luminaire(),0,s*D*.235)),
    ...conduit(.36),...down(sprinkler(),-1.1,-.3),...down(sprinkler(),1.1,2.75),...down(speaker(),1.15,-.35),...down(dome(),-1.5,2.9),
    // A cover strip over the joint between two trays.
    soft(F.WHITE,W,.012,.07,0,.011,-D/2,.004),soft(F.WHITE,W,.012,.07,0,.011,D/2,.004)
  ]
}
export const trayFar=()=>[crate(F.WHITE,W,.05,D,0,.04,0),...[-1,1].map(s=>crate(F.WHITE,1.68,.04,.8,0,.005,s*D*.235,'fblr'))]

// One side of the edge, l metres long: cassettes in the colour of the brand, a
// drip edge above, a rail with the light strip below. z=0 is the middle of the
// sheet behind it all.
export function fascia(l){
  const n=Math.round(l/1.37),step=l/n,parts=[
    soft(F.WHITE,l,.92,.1,0,.46,0,.008),crate(F.GAP,l-.01,.42,.008,0,.626,.054,'fud'),
    [F.ALUMINIUM,K.place([[F.ALUMINIUM,K.plate([[-.07,0],[.125,0],[.125,-.05],[.118,-.05],[.118,-.008],[-.07,-.008]],{z0:0,z1:l,back:true})]],{at:[-l/2,.945,0],out:[1,0,0],up:[0,1,0],scale:[-1,1,1]})[0][1]],
    soft(F.ALUMINIUM,l,.014,.07,0,.158,.08,.003),soft(F.ALUMINIUM,l,.014,.07,0,.042,.08,.003),soft(F.WHITE,l,.03,.13,0,.006,.02,.006)
  ]
  for(let i=0;i<n;i++){
    const x=-l/2+(i+.5)*step
    parts.push(panel(F.TINT,step-.01,.4,x,.626,.052,.1,{r:.008,bevel:.012}),panel(F.WHITE,step-.01,.19,x,.262,.048,.062,{r:.006,bevel:.004}))
    for(const s of [-1,1])for(const y of [.2,.325])parts.push(...K.rivet({r:.006,at:[x+s*(step/2-.05),y,.062]}))
    for(const s of [-.3,.3])for(const y of [.158,.042])parts.push(...K.screw({r:.005,drive:'none',at:[x+s*step,y,.1145]}))
  }
  for(let x=-l/2+.2;x<l/2;x+=.4)parts.push(...K.rivet({r:.006,at:[x,.945,.07],out:[0,1,0]}))
  return parts
}
export const fasciaFar=l=>[crate(F.WHITE,l,.92,.1,0,.46,0),crate(F.TINT,l,.4,.06,0,.626,.07,'flrud')]

export function column(){
  const parts=[
    [F.CONCRETE,prism(F.CONCRETE,.58,.58,0,.02,{bevel:.01})[1]],prism(F.STEEL,.5,.5,.02,.045,{r:.012,bevel:.004}),
    ...[-1,1].flatMap(x=>[-1,1].flatMap(z=>[...K.bolt({r:.021,h:.022,at:[x*.215,.045,z*.215],out:[0,1,0]}),turned(F.STEEL,[[.0095,.06],[.0095,.095],[0,.097]],x*.215,0,z*.215,8)])),
    prism(F.TINT,.38,.38,.045,1.24,{r:.035,bevel:.012}),prism(F.RUBBER,.4,.4,.3,.42,{r:.045,bevel:.01}),prism(F.CHROME,.386,.386,1.19,1.2,{r:.036,bevel:.001}),
    prism(F.GAP,.284,.284,1.3,4.3,{r:.012}),prism(F.WHITE,.44,.44,4.2,4.26,{r:.03,bevel:.02}),prism(F.WHITE,.46,.46,4.26,4.45,{r:.03,bevel:.01}),
    crate(F.GAP,.442,.006,.442,0,4.262,0,'fblr')
  ]
  // Four lengths of cladding with open joints, screwed at their corners.
  for(let i=0;i<4;i++){
    const y=1.31+i*.725
    parts.push(prism(F.WHITE,.3,.3,y,y+.717,{r:.018,bevel:.004}))
    for(const s of [-1,1])for(const t of [.03,.687])for(const q of [-1,1])parts.push(...K.rivet({r:.006,at:[s*.12,y+t,q*.15],out:[0,0,q]}))
  }
  for(const s of [-1,1])parts.push(crate(F.GAP,.0015,2.9,.005,s*.1505,2.76,.0,'flrb'))
  // Downpipe with a shoe on one side, the cable of the pumps on the other.
  parts.push(pipe(F.GALVANISED,K.bend([[-.232,4.25,-.06],[-.232,.2,-.06],[-.31,.1,-.06]],.09,5),.036,{n:14}),
    ...[1.6,2.7,3.8].flatMap(y=>K.clamp({r:.036,stand:.082,at:[-.15,y,-.06],out:[-1,0,0]})),
    pipe(F.GALVANISED,[[.172,1.3,.05],[.172,4.22,.05]],.0125),...[1.9,2.9,3.9].map(y=>soft(F.STEEL,.012,.03,.05,.158,y,.05,.003)),
    soft(F.GREY,.07,.13,.1,.185,1.52,.05,.008),crate(F.GAP,.002,.09,.06,.2205,1.52,.05,'r'))
  // Number discs, the extinguisher under its sign, and the emergency stop.
  for(const s of [-1,1])parts.push(...K.place([[F.TINT,K.disc(.135,0,.008,28)],[F.WHITE,K.disc(.118,.008,.0105,28)]],{at:[0,1.75,s*.15],yaw:s>0?0:Math.PI}))
  parts.push(...K.extinguisher({h:.52,r:.075,at:[0,.5,.19+.079]}),panel(F.RED,.13,.17,0,1.09,.19,.196,{r:.01}),
    [F.WHITE,K.plate(K.rect(.028,.072,.01,3),{z0:.196,z1:.1975}).moved(.012,1.075,0)],[F.WHITE,K.plate([[-.045,1.13],[-.012,1.105],[-.008,1.112],[-.04,1.138]],{z0:.196,z1:.1975})],
    crate(F.WHITE,.034,.008,.0015,.012,1.118,.197,'f'))
  parts.push(...K.place([soft(F.YELLOW,.12,.17,.075,0,0,.0375,.012),rim(F.BLACK,.1,.1,.012,0,.02,.075,.077,{r:.03}),[F.RED,K.turn([[.018,.07],[.018,.094],[.036,.096],[.036,.108],[.028,.114],[0,.116]],18).moved(0,.02,0)],
    ...K.screw({r:.005,at:[.045,-.068,.075]}),...K.screw({r:.005,at:[-.045,-.068,.075]}),crate(F.BLACK,.07,.012,.001,0,-.055,.0755,'f')],{at:[0,.98,-.19],yaw:Math.PI}))
  return parts
}
export const columnFar=()=>[crate(F.WHITE,.3,4.44,.3,0,2.22,0),crate(F.TINT,.38,1.24,.38,0,.62,0),crate(F.WHITE,.46,.22,.46,0,4.32,0),crate(F.STEEL,.52,.045,.52,0,.0225,0),
  turned(F.RED,[[.07,.5],[.075,.52],[.075,.88],[.03,.93],[0,.94]],0,0,.27,8),crate(F.RED,.13,.17,.006,0,1.09,.193,'f')]

// The hoop that keeps cars off the end of an island.
export function guard(){
  const path=K.bend([[0,.03,-.4],[0,.9,-.4],[0,.9,.4],[0,.03,.4]],.16,8)
  const band=(y0,y1,z)=>[F.BLACK,K.tubeMesh([[0,y0,z],[0,y1,z]],.0465,{n:20,caps:false})]
  return [
    pipe(F.YELLOW,path,.045,{n:20}),...[-.4,.4].flatMap(z=>[band(.44,.56,z),band(.2,.3,z),
      ...K.place([[F.STEEL,K.disc(.105,0,.014,24)],[F.DARK_STEEL,K.turn([[.056,.013],[.047,.024]],20)],...K.ring(K.bolt({r:.013,at:[.08,0,.014]}),4,{from:.785,to:.785+K.TAU})],{at:[0,0,z],out:[0,1,0]})]),
    pipe(F.YELLOW,[[0,.62,-.4],[0,.62,.4]],.024,{n:12,caps:false})
  ]
}
export const guardFar=()=>[pipe(F.YELLOW,[[0,0,-.4],[0,.9,-.4],[0,.9,.4],[0,0,.4]],.05,{n:6}),...[-.4,.4].map(z=>crate(F.BLACK,.1,.12,.1,0,.5,z,'fblr'))]

// The service point between the pumps: litter bin, towels, bucket and wiper.
export function bin(){
  const parts=[
    prism(F.BLACK,.46,.38,0,.05),prism(F.DARK_STEEL,.48,.4,.05,.94,{r:.03,bevel:.008}),prism(F.TINT,.5,.42,.94,1.0,{r:.035,bevel:.02}),
    ...[-1,1].flatMap(s=>K.place([panel(F.DARK_STEEL,.42,.56,0,.36,0,.008,{r:.012}),panel(F.GAP,.36,.15,0,.79,-.001,.003,{r:.03}),rim(F.STEEL,.38,.17,.014,0,.79,0,.012,{r:.035}),
      [F.BLACK,K.place([[F.BLACK,K.plate(K.rect(.34,.135,.025),{z0:0,z1:.006,bevel:.002})]],{at:[0,.795,-.012],pitch:.2})[0][1]],
      ...K.hinge({h:.07,at:[-.205,.5,.006]}),...K.hinge({h:.07,at:[-.205,.2,.006]}),[F.CHROME,K.disc(.012,.008,.014,14).moved(.17,.4,0)],
      panel(F.TINT,.2,.2,0,.4,.008,.011,{r:.02}),[F.WHITE,K.plate([[-.035,.45],[.035,.45],[.026,.35],[-.026,.35]],{z0:.011,z1:.012})],crate(F.WHITE,.084,.01,.001,0,.462,.0115,'f')],
      {at:[0,0,s*.2],yaw:s>0?0:Math.PI})),
    // Bucket with a wiper in dark water, and the towel box.
    turned(F.BLUE,[[.07,1.0],[.082,1.15],[.088,1.152],[.088,1.16],[.078,1.16]],.13,0,0,20),[F.GAP,K.place([[F.GAP,K.disc(.078,0,.002,20)]],{at:[.13,1.12,0],out:[0,1,0]})[0][1]],
    pipe(F.STEEL,K.arc(.086,0,Math.PI,10,[.13,1.155,0]),.0032,{n:5}),
    pipe(F.BLACK,[[.12,1.1,-.02],[.06,1.42,.05]],.011,{n:8,caps:'round'}),soft(F.RUBBER,.2,.022,.03,.125,1.1,-.02,.006),
    prism(F.WHITE,.2,.17,1.0,1.21,{r:.015,x:-.125}),panel(F.GAP,.12,.02,-.125,1.045,.085,.0865,{r:.004}),crate(F.WHITE,.09,.05,.002,-.125,1.02,.089),
    ...K.place([panel(F.TINT,.13,.07,0,0,0,.002,{r:.008})],{at:[-.125,1.14,.085]})
  ]
  return parts
}
export const binFar=()=>[crate(F.DARK_STEEL,.48,.94,.4,0,.47,0),crate(F.TINT,.5,.06,.42,0,.97,0),...[-1,1].map(s=>crate(F.GAP,.36,.15,.01,0,.79,s*.2)),
  crate(F.BLUE,.16,.16,.16,.13,1.08,0,'fblru'),crate(F.WHITE,.2,.21,.17,-.125,1.105,0,'fblru')]
