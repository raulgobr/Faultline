import {both,box,curve,spin,tubeMesh} from './kit.mjs'
import {bone,bones,egg,eggs,eye,patches} from './livestock-flesh.mjs'
import {F,Flesh,hoof,jointsOf,lowerLeg,lumps,piece,skin,told,upperLeg} from './livestock-kit.mjs'

// A dairy cow: straight back, hip bones that show, a deep belly and a full udder.
// The numbers of its paint are the black patches (first) and the white face, socks
// and tuft of the brown breed (second, below zero).
const smooth=(a,b,t)=>{t=Math.min(1,Math.max(0,(t-a)/(b-a)));return t*t*(3-2*t)}
const spots=patches([[.33,1.26,-.42,.27],[.36,.98,-.2,.16],[.34,1.2,.32,.2],[.2,1.42,.62,.22],[-.34,1.2,-.1,.29],[-.33,1.02,.14,.17],[-.25,1.34,.58,.2],
  [-.2,1.42,-.5,.13],[.05,1.42,.02,.13],[-.24,.98,.72,.1]])

export function cow(){
  const j=jointsOf('cow'),{fore,hind}=j
  const trunk=[egg([0,1.06,-.2],[.32,.37,.6],{k:.1}),egg([0,.99,.18],[.365,.36,.5],{k:.12}),bone([0,1.29,-.35],[0,1.31,.6],.12,.125,{k:.12}),
    egg([0,1.18,.63],[.25,.23,.27],{k:.1}),eggs([.175,1.315,.47],[.055,.05,.09],{k:.12}),eggs([.11,1.27,.85],[.045,.05,.05],{k:.08}),
    egg([0,1.37,.8],[.042,.036,.12],{k:.07}),egg([0,1.35,-.5],[.06,.1,.25],{k:.14}),eggs([.2,1.08,-.54],[.115,.31,.17],{turn:[.28,0,.1],k:.1}),
    bones([.22,.99,-.63],[.19,.84,-.52],.115,.1,{k:.08}),egg([0,.83,-.64],[.13,.17,.2],{k:.12}),eggs([.195,1.04,.6],[.115,.3,.22],{turn:[-.2,0,0],k:.09}),
    eggs([.215,.9,.45],[.08,.13,.11],{k:.1})]
  const udder=[egg([0,.7,.4],[.165,.16,.2],{k:.08}),...[[.07,.33],[.07,.47]].flatMap(([x,z])=>bones([x,.58,z],[x*1.1,.495,z],.022,.013,{k:.025}))]
  const throat=[bone([0,1.17,-.56],[0,1.46,-1.15],.225,.112,{flat:.62,k:.12}),bone([0,1.35,-.58],[0,1.52,-1.1],.07,.05,{k:.1}),
    bone([0,.9,-.7],[0,1.34,-1.13],.095,.05,{flat:.4,k:.12})]
  const whole=new Flesh([trunk,udder,throat])
  const body=piece('body',new Flesh([trunk,udder]),{at:j.body,cell:.026,near:2300,far:210,shade:whole,
    paint:(x,y,z)=>[spots(x,y,z),.95*smooth(.8,.7,y)*smooth(.17,.25,z)*smooth(.68,.6,z)-.5*smooth(.74,.66,y)*smooth(.1,-.1,z)]})
  const neck=piece('neck',new Flesh(throat),{at:j.neck,cell:.022,near:760,far:80,shade:whole,inside:new Flesh(trunk),depth:.05,
    paint:(x,y,z)=>[Math.max(-1,Math.min(1,(z+.86+.1*lumps(y*5,x*7,2))*-8)),-.8*smooth(-1.1,-1.2,z)]})
  // The head lies level here, its nose to the front.
  const skull=new Flesh([egg([0,0,-.11],[.098,.1,.15],{k:.05}),egg([0,.075,-.05],[.055,.045,.055],{k:.05}),eggs([.068,.06,-.175],[.04,.034,.05],{k:.04}),
    bone([0,.04,-.2],[0,.008,-.46],.066,.048,{k:.05}),eggs([.045,-.03,-.19],[.042,.068,.11],{k:.05}),eggs([.03,-.012,-.4],[.035,.045,.09],{k:.04}),
    egg([0,-.014,-.505],[.076,.055,.052],{k:.035}),eggs([.088,.04,-.198],[.02,.03,.034],{k:.02})],
    [eggs([.046,.002,-.552],[.018,.011,.018],{turn:[0,.5,.5],k:.012}),bone([-.07,-.062,-.5],[.07,-.062,-.5],.006,.006,{k:.012})])
  const face=(x,y,z)=>[Math.max(-1,Math.min(1,(Math.abs(x)-.026-.03*smooth(-.2,-.44,z)+(z<-.42?-.2:0))*14)),
    z<-.455?smooth(-.455,-.485,z):-smooth(.03,-.02,z)]
  const head=piece('head',skull,{cell:.0125,near:1500,far:130,paint:face,
    extras:[[F.HORN,eye([.094,.036,-.198],.0205,[1,.12,-.42])],[F.HORN,eye([-.094,.036,-.198],.0205,[-1,.12,-.42])],
      // Lashes: a dark rim over the eye.
      ...both([[F.GAP,tubeMesh(curve([[.097,.05,-.222],[.106,.06,-.2],[.1,.052,-.176]],5),.0032,{n:5})]])]})
  const jaw=piece('jaw',new Flesh([bone([0,-.082,-.11],[0,-.07,-.42],.042,.033,{k:.04}),eggs([.045,-.06,-.12],[.025,.045,.07],{k:.04}),egg([0,-.078,-.47],[.05,.024,.042],{k:.03})]),
    {at:[0,-.07,-.07],cell:.0125,near:300,far:30,paint:(x,y,z)=>[Math.max(-1,Math.min(1,(Math.abs(x)-.03)*14)),z<-.43?smooth(-.43,-.46,z):-1]})
  const ear=piece('ear',new Flesh([egg([.09,0,.002],[.092,.047,.017],{k:.01}),bone([-.02,0,0],[.04,0,0],.024,.026,{k:.03})],[egg([.1,0,-.02],[.075,.034,.02],{k:.012})]),
    {cell:.008,near:330,far:16,paint:(x,y,z,n)=>[1,n[2]<-.4&&x>.04?.6:0],
      extras:[[F.YELLOW,box(.042,.05,.003,[.115,-.012,.021],.001)],[F.BLACK,box(.026,.005,.0044,[.115,-.008,.0215],0)]]})
  const tail=piece('tail',new Flesh([bone([0,.02,-.03],[0,-.1,.045],.036,.027,{k:.03}),bone([0,-.1,.045],[0,-.52,.06],.026,.017,{k:.03})]),
    {cell:.012,near:200,far:24,paint:(x,y)=>[y<-.2?-1:1,0]})
  const tuft=piece('tuft',new Flesh([bone([0,.02,0],[0,-.2,0],.017,.02,{k:.03}),egg([0,-.32,0],[.04,.17,.04],{k:.04})],[],
    (x,y,z)=>y<-.14?.007*Math.sin(Math.atan2(x,z)*7+y*9):0),{cell:.011,near:330,far:26,paint:()=>[-1,-1]})
  const leg=(l,name,parts,near,far,paint,at,extra)=>piece(name,new Flesh(parts),{at,cell:.0125,near,far,paint,shade:null,...extra})
  const socks=(x,y)=>[-1,-smooth(.62,.4,y)]
  return [body,neck,head,jaw,ear,tail,tuft,
    leg(fore,'fore',upperLeg(fore.at,fore.knee,.098,.05,{flat:.72,calf:.35}),420,44,socks,fore.at),
    leg(fore,'shin',lowerLeg(fore.knee,fore.heel,.045,.035),380,40,socks,fore.knee),
    leg(hind,'hind',[...upperLeg(hind.at,hind.knee,.135,.05,{flat:.62,calf:.5}),egg([hind.knee[0],hind.knee[1]+.045,hind.knee[2]+.035],[.024,.045,.026],{k:.04})],460,48,socks,hind.at),
    leg(hind,'shank',lowerLeg(hind.knee,hind.heel,.047,.036),380,40,socks,hind.knee),
    {name:'foot',near:[[F.FUR,skin(new Flesh([bone([0,.01,0],[0,-.07,-.03],.04,.043,{k:.02}),eggs([.02,-.045,.045],[.012,.016,.012],{k:.01})]),{cell:.011,goal:130,paint:()=>[-1,-1]})],[F.HORN,hoof(.13,.056)]],
      far:[[F.FUR,told(skin(new Flesh([bone([0,.01,0],[0,-.07,-.035],.042,.05)]),{cell:.02,goal:18}),-1,-1)],[F.HORN,hoof(.13,.06,{claws:1,cell:.02,near:18})]]}]
}
// What the cows of the mountain wear: horns, and a bell on a broad strap.
export function cowThings(){
  const horn=curve([[.045,.085,-.035],[.12,.1,-.03],[.185,.135,-.05],[.215,.21,-.075],[.2,.27,-.07]],6)
  const ring=Array.from({length:28},(_,i)=>{const a=i/28*Math.PI*2;return [.137*Math.sin(a),.205*Math.cos(a)-.035,-.26-.09*Math.cos(a)]})
  const bell=[[.004,.1],[.03,.1],[.046,.085],[.052,.05],[.06,.012],[.072,0],[.066,0],[.055,.014],[.045,.05],[.036,.082],[.004,.088]]
  const hang=[0,-.37,-.17]
  return [{name:'horns',near:both([[F.HORN,told(tubeMesh(horn,t=>.027*(1-t*.8)+.0012*Math.sin(t*60)*(1-t),{n:12,caps:'round'}),0,0)]])},
    {name:'bell',near:[[F.LEATHER,tubeMesh(ring,.021,{n:8,closed:true,flat:.24,normal:[0,.9,-.4]})],[F.BRASS,spin(bell,22).moved(...hang)],
      [F.DARK_STEEL,box(.05,.03,.012,[hang[0],hang[1]+.112,hang[2]])],[F.DARK_STEEL,spin([[0,-.012],[.011,-.008],[.012,.004],[.004,.012],[.004,.08]],8).moved(...hang)],
      [F.BRASS,box(.05,.045,.006,[.128,.02,-.27],.002)]]}]
}
