import {F,K,crate,letters,panel,pipe,prism,rim,soft,turned} from './petrol-tools.mjs'

// The walls of the shop, seen from outside at +Z. The panes, the brickwork and
// the lamps are parts of their own; this is all that holds them.
const H=3.1
const head=(w)=>[
  soft(F.BLACK,w,.48,.14,0,H-.24,0,.01),rim(F.DARK_STEEL,w-.02,.44,.012,0,H-.24,.068,.078,{r:.008}),soft(F.ALUMINIUM,w,.018,.17,0,H-.49,.004,.004),
  ...[-.25,.25].flatMap(s=>[...K.screw({r:.006,at:[s*w,H-.42,.071]}),...K.screw({r:.006,at:[s*w,H-.06,.071]})])]
// A post with its pressure cap and the seals that press on the panes.
const post=(x,w=.075)=>[soft(F.BLACK,w,H-.02,.12,x,H/2,0,.008),soft(F.DARK_STEEL,w*.62,2.27,.024,x,1.48,.068,.006),...[-1,1].map(s=>crate(F.RUBBER,.007,2.26,.012,x+s*(w/2+.003),1.48,.018,'flrb')),
  ...[.5,1.1,1.7,2.3].flatMap(y=>K.screw({r:.0045,drive:'none',at:[x,y,.08]}))]
function base(w){
  const n=Math.round(w/1.1),step=(w-.12)/n
  return [soft(F.CONCRETE,w,.1,.2,0,.05,.01,.012),soft(F.TINT,w,.25,.12,0,.215,0,.006),...Array.from({length:n},(_,i)=>rim(F.TINT,step-.05,.19,.024,-w/2+.06+(i+.5)*step,.215,.058,.074,{r:.008})),
    [F.ALUMINIUM,K.place([[F.ALUMINIUM,K.plate([[-.07,.012],[.1,-.006],[.1,-.026],[.092,-.026],[.092,-.014],[-.07,-.004]],{z0:0,z1:w-.02,back:true})]],{at:[-w/2+.01,.352,0],out:[1,0,0],up:[0,1,0],scale:[-1,1,1]})[0][1]]]
}
// Dots at the height of the eyes keep people from walking into the glass.
const dots=(x,w,y=1.62)=>Array.from({length:Math.floor(w/.11)},(_,i)=>crate(F.WHITE,.034,.034,.0012,x-w/2+.055+i*.11,y,.0165,'f'))
const stickers=(x,y)=>[F.BLUE,F.WHITE,F.RED,F.YELLOW,F.GREEN,F.WHITE].flatMap((tone,i)=>{
  const at=[x+(i%3)*.078,y-Math.floor(i/3)*.056],ink=tone===F.WHITE?F.BLUE:F.WHITE
  return [panel(tone,.07,.045,...at,.016,.0172,{r:.006,bevel:.0003}),crate(ink,.05,.01,.0006,at[0],at[1]+.006,.0178,'f'),crate(ink,.03,.005,.0006,at[0]-.008,at[1]-.011,.0178,'f')]
})
function hours(x,y){
  const parts=[panel(F.WHITE,.24,.34,x,y,.016,.018,{r:.006,bevel:.0004}),crate(F.TINT,.2,.045,.001,x,y+.125,.0186,'f')]
  for(let i=0;i<7;i++)parts.push(crate(F.BLACK,.07,.009,.0006,x-.055,y+.07-i*.03,.0184,'f'),crate(F.BLACK,.08,.009,.0006,x+.05,y+.07-i*.03,.0184,'f'))
  return parts
}
export function window(w=3.3,posters=true){
  const q=w/4,parts=[...base(w),...head(w),...post(-w/2+.04),...post(w/2-.04),...post(0,.065),
    ...[-1,1].flatMap(s=>[rim(F.BLACK,w/2-.1,2.24,.02,s*q,1.485,-.012,.03,{r:.004}),soft(F.BLACK,w/2-.09,.04,.075,s*q,2.2,.005,.006),...dots(s*q,w/2-.2)])]
  if(!posters)return [...parts,...stickers(-w/2+.2,.62)]
  // Snap frames around the two posters, lines of small print, a leaflet rack.
  parts.push(rim(F.ALUMINIUM,.88,.66,.028,q,1.35,.03,.064,{r:.01}),rim(F.ALUMINIUM,1.16,.4,.028,-q,.86,.03,.064,{r:.01}),
    ...[0,1,2].map(i=>crate(F.WHITE,.5-i*.09,.018,.001,q,1.26-i*.045,.0584,'f')),crate(F.WHITE,.56,.008,.001,q,1.56,.0584,'f'),
    ...hours(-w/2+.26,1.3),...stickers(-w/2+.17,2.0),
    // Behind the pane: a rail of small lamps and a blind that is rolled up.
    pipe(F.BLACK,[[-w/2+.1,2.5,-.2],[w/2-.1,2.5,-.2]],.012),...[-1.2,-.6,.6,1.2].flatMap(x=>[turned(F.BLACK,[[.035,2.36],[.045,2.44],[.02,2.49]],x,0,-.2,12),[F.LAMP,K.place([[F.LAMP,K.disc(.03,0,.002,12)]],{at:[x,2.362,-.2],out:[0,-1,0]})[0][1]]]))
  return parts
}
export const windowFar=(w=3.3)=>[crate(F.TINT,w,.34,.14,0,.17,0),crate(F.BLACK,w,.48,.14,0,H-.24,0),...[-w/2+.04,0,w/2-.04].map(x=>crate(F.BLACK,.07,H-.4,.11,x,H/2,0,'fblr'))]

// Two sliding leaves stand open. The word above them is part of the model.
export function door(){
  const w=3.3,parts=[...head(w),...post(-w/2+.04),...post(w/2-.04)]
  for(const s of [-1,1]){
    const x=s*1.2
    parts.push(rim(F.BLACK,.79,2.4,.05,x,1.24,.008,.056,{r:.006,bevel:.005}),soft(F.ALUMINIUM,.7,.17,.012,x,.17,.056,.004),rim(F.RUBBER,.7,2.3,.007,x,1.24,.03,.05,{r:.004}),soft(F.RUBBER,.014,2.36,.03,s*.81,1.24,.03,.005),
      ...K.grabHandle({w:.52,stand:.055,r:.014,finish:F.CHROME,at:[s*.88,1.12,.056],roll:Math.PI/2}),[F.CHROME,K.disc(.018,.056,.066,16).moved(s*.838,.98,0)],crate(F.GAP,.003,.014,.001,s*.838,.98,.0665,'f'),
      ...K.place(dots(x,.62,1.62),{at:[0,0,.032]}),...K.place(dots(x,.62,.98),{at:[0,0,.032]}))
  }
  parts.push(...K.place(stickers(0,0),{at:[1.12,1.36,.031]}),...K.place(hours(0,0),{at:[-1.2,1.33,.031]}),
    // Track housing with sensor, floor guide and the mat.
    soft(F.ALUMINIUM,w-.1,.13,.17,0,2.53,.06,.012),crate(F.GAP,w-.12,.004,.002,0,2.56,.146,'f'),...[-1.4,-.7,.7,1.4].flatMap(x=>K.screw({r:.006,at:[x,2.5,.145]})),
    soft(F.BLACK,.24,.06,.06,0,2.52,.165,.014),[F.RED_LENS,K.disc(.008,.194,.198,10).moved(.07,2.52,0)],crate(F.GAP,.12,.02,.002,-.03,2.52,.196,'f'),
    soft(F.ALUMINIUM,w-.1,.014,.13,0,.058,.03,.004),...[-.03,.02,.07].map(z=>crate(F.GAP,w-.12,.002,.012,0,.0655,z,'u')),
    soft(F.ALUMINIUM,1.72,.012,1.08,0,.07,.72,.004),soft(F.CARPET,1.62,.014,.98,0,.075,.72,.004),...Array.from({length:15},(_,i)=>crate(F.RUBBER,1.6,.004,.014,0,.083,.26+i*.0655,'ufb')),
    ...K.place(letters('SHOP',1.35,.31,{face:F.WHITE,z1:.05}),{at:[0,H-.24,.078]}))
  return parts
}
export const doorFar=()=>[crate(F.BLACK,3.3,.48,.14,0,H-.24,0),...[-1,1].flatMap(s=>[crate(F.BLACK,.08,H-.4,.12,s*1.61,H/2,0,'fblr'),crate(F.BLACK,.05,2.4,.05,s*.83,1.25,.03,'fblr'),crate(F.ALUMINIUM,.8,.12,.05,s*1.2,.07,.03,'fblru')]),
  crate(F.ALUMINIUM,3.2,.12,.16,0,2.53,.06,'fud'),crate(F.CARPET,1.62,.02,.98,0,.07,.72,'fblru'),...letters('SHOP',1.35,.31,{face:F.WHITE,side:null,z0:.07,z1:.085}).map(([f,m])=>[f,m.moved(0,H-.24,0)])]

// Outside of a brick wall: plinth, coping, downpipe and a lamp in a cage. The
// outer side of a back wall looks to -Z.
export function back(){
  return K.place([soft(F.CONCRETE,3.3,.3,.1,0,.15,.07,.02),soft(F.CONCRETE,3.3,.07,.12,0,2.62,.07,.014),
    pipe(F.GALVANISED,K.bend([[1.38,3.05,.16],[1.38,.32,.16],[1.38,.2,.24]],.06),.04,{n:14}),...[.9,1.8,2.7].flatMap(y=>K.clamp({r:.04,stand:.07,at:[1.38,y,.09]})),
    ...K.wallLamp({kind:'bulkhead',size:1.3,at:[0,2.3,.09]}),...K.louvre({w:.6,h:.4,at:[-.9,2.1,.09]}),...K.louvre({w:.3,h:.2,at:[.75,.6,.09]}),
    pipe(F.GALVANISED,K.bend([[0,2.42,.105],[0,2.55,.105],[1.1,2.55,.105],[1.1,1.4,.105]],.05),.011),soft(F.GREY,.24,.34,.13,1.1,1.25,.155,.014),panel(F.GREY,.2,.3,1.1,1.25,.22,.226),...K.hinge({h:.05,at:[1.0,1.33,.222]})],{yaw:Math.PI})
}
// The side towards the lot carries a sign in a frame, meters and a tap.
export function signWall(){
  return [soft(F.CONCRETE,3,.3,.1,0,.15,.06,.02),soft(F.CONCRETE,3,.07,.1,0,2.72,.06,.014),
    panel(F.TINT,2.4,.72,0,2.1,.075,.1,{r:.03,bevel:.008}),rim(F.ALUMINIUM,2.46,.78,.03,0,2.1,.075,.108,{r:.035}),...[-1,1].flatMap(s=>[-1,1].flatMap(t=>K.bolt({r:.012,at:[s*1.14,2.1+t*.3,.1]}))),
    ...[-.8,.8].flatMap(x=>[pipe(F.BLACK,K.bend([[x,2.55,.08],[x,2.66,.12],[x,2.66,.36],[x,2.6,.42]],.06),.011),...K.place([[F.BLACK,K.turn([[.03,-.06],[.045,-.03],[.075,.03]],16)],[F.LAMP,K.disc(.066,.015,.02,16)]],{at:[x,2.58,.44],out:[0,-.75,-.66]})]),
    soft(F.GREY,.42,.62,.2,-1.05,1.2,.17,.014),panel(F.GREY,.37,.57,-1.05,1.2,.268,.276,{r:.012}),...K.louvre({w:.22,h:.1,d:.01,frame:.01,screws:false,finish:F.GREY,at:[-1.05,1.02,.276]}),[F.YELLOW,K.plate([[-1.11,1.3],[-.99,1.3],[-1.05,1.4]],{z0:.276,z1:.2775})],[F.BLACK,K.plate([[-1.045,1.38],[-1.062,1.345],[-1.05,1.345],[-1.054,1.315],[-1.036,1.353],[-1.048,1.353],[-1.04,1.38]],{z0:.2775,z1:.278})],
    ...[-1.15,-1.05,-.95].map(x=>pipe(F.GALVANISED,[[x,.88,.13],[x,.3,.13]],.014)),
    pipe(F.COPPER,K.bend([[.95,.3,.1],[.95,.62,.1],[.95,.62,.2]],.03),.011),...K.valveWheel({r:.03,body:false,at:[.95,.68,.16],out:[0,1,0]}),pipe(F.BRASS,K.bend([[.95,.62,.16],[.95,.62,.25],[.95,.55,.27]],.03),.012),
    ...K.hose({path:K.curve([[.95,.56,.27],[.97,.35,.3],[1.05,.2,.32]],5),r:.012,ribs:0,finish:F.GREEN}),...[0,1,2].map(k=>[F.GREEN,K.tubeMesh(K.arc(.15-k*.012,0,K.TAU,20).slice(0,-1).map(([a,b])=>[1.12+a,.18+k*.02,.3+b]),.012,{n:7,closed:true})])]
}
export const signWallFar=()=>[crate(F.CONCRETE,3,.3,.17,0,.15,.02),crate(F.TINT,2.4,.72,.02,0,2.1,.085,'flrud'),crate(F.GREY,.42,.62,.2,-1.05,1.2,.17,'flrud')]
export const backFar=()=>[crate(F.CONCRETE,3.3,.3,.18,0,.15,-.03),crate(F.GALVANISED,.08,2.8,.08,-1.38,1.6,-.16,'blr')]

// A third of the roof with its edge to the street, gutter, ceiling and lamps.
export function shopRoof(){
  const front=.3+3.65,parts=[
    soft(F.WHITE,3.3,.6,.12,0,.3,front,.01),panel(F.GAP,3.29,.34,0,.36,front+.058,front+.063,{r:.004}),
    soft(F.ALUMINIUM,3.3,.03,.2,0,.61,front-.01,.008),soft(F.WHITE,3.3,.03,.18,0,-.005,front-.02,.006),
    soft(F.ALUMINIUM,3.3,.012,.05,0,.085,front+.075,.003),soft(F.ALUMINIUM,3.3,.012,.05,0,.015,front+.075,.003),crate(F.WHITE,3.3,.02,1.25,0,-.01,front-.66,'d')]
  for(const x of [-.825,.825])parts.push(panel(F.TINT,1.64,.32,x,.36,front+.06,front+.1,{r:.008,bevel:.01}))
  for(let i=1;i<9;i++)parts.push(crate(F.GAP,3.3,.002,.012,0,-.021,front-.66-.625+i*.139,'d'))
  for(const x of [-1.1,0,1.1])parts.push(...K.place([[F.STEEL,K.border(K.circle(.085,24),K.circle(.062,24),{z0:0,z1:.012,bevel:.004})],[F.LAMP,K.disc(.064,0,.004,20)]],{at:[x,-.02,front-.62],out:[0,-1,0]}))
  // Gravel stop, vent pipes and a skylight on top.
  parts.push(turned(F.GALVANISED,[[.06,.25],[.06,.62],[.1,.64],[.1,.7],[0,.76]],-1.1,0,-1.9,14),turned(F.GALVANISED,[[.05,.25],[.05,.5],[.08,.52],[0,.58]],-1.25,0,.8,14))
  return parts
}
export function shopRoofFar(){
  const front=.3+3.65
  return [crate(F.WHITE,3.3,.6,.12,0,.3,front),crate(F.TINT,3.3,.32,.06,0,.36,front+.07,'flrud'),crate(F.ALUMINIUM,3.3,.03,.2,0,.61,front-.01)]
}
