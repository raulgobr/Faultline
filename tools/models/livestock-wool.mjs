import {both,curve,tubeMesh} from './kit.mjs'
import {bone,bones,egg,eggs,eye} from './livestock-flesh.mjs'
import {F,Flesh,hoof,jointsOf,locks,lowerLeg,lumps,piece,skin,told,upperLeg} from './livestock-kit.mjs'

// Sheep and goats: the same small frame, one in a thick fleece on thin dark legs,
// the other lean, with horns and a beard.
const smooth=(a,b,t)=>{t=Math.min(1,Math.max(0,(t-a)/(b-a)));return t*t*(3-2*t)}
const curls=(high,per)=>(x,y,z)=>high*(lumps(x*per,y*per,z*per)+.5*lumps(x*per*2.1+5,y*per*2.1,z*per*2.1))
const cloven=(high,r,paint)=>({name:'foot',
  near:[[F.FUR,skin(new Flesh([bone([0,.006,0],[0,-high*.52,-r*.5],r*.72,r*.8,{k:.012})]),{cell:r*.24,goal:90,paint})],[F.HORN,hoof(high,r,{cell:r*.18,near:110})]],
  far:[[F.HORN,hoof(high,r*1.05,{claws:1,cell:r*.4,near:18})]]})
// The head of both, level, the nose to the front. `long` stretches the face.
const skull=long=>new Flesh([egg([0,0,-.055],[.05,.052,.072],{k:.03}),bone([0,.014,-.09],[0,-.006,-.19*long],.036,.027,{k:.03}),eggs([.024,-.018,-.09],[.024,.036,.055],{k:.03}),
  egg([0,-.012,-.225*long],[.032,.027,.026],{k:.02}),eggs([.042,.022,-.082],[.013,.014,.02],{k:.018})],
  [eggs([.017,-.006,-.249*long],[.0065,.0045,.008],{turn:[0,.5,.6],k:.006}),bone([-.03,-.03,-.225*long],[.03,-.03,-.225*long],.0028,.0028,{k:.006})])
const eyes=(x,y,z,r)=>[[F.HORN,eye([x,y,z],r,[1,.15,-.4])],[F.HORN,eye([-x,y,z],r,[-1,.15,-.4])]]
const lower=(long,paint)=>piece('jaw',new Flesh([bone([0,-.034,-.055],[0,-.03,-.185*long],.02,.015,{k:.02}),eggs([.02,-.026,-.06],[.012,.02,.034],{k:.02}),egg([0,-.032,-.208*long],[.021,.011,.019],{k:.012})]),
  {at:[0,-.036,-.037],cell:.0062,near:220,far:16,paint})

export function sheep(){
  const j=jointsOf('sheep'),{fore,hind}=j,dark=()=>[-1,-1],fleece=()=>[-1,0]
  const trunk=[egg([0,.55,-.02],[.235,.225,.4],{k:.1}),egg([0,.57,.27],[.215,.2,.2],{k:.1}),egg([0,.54,-.27],[.19,.215,.18],{k:.1}),bone([0,.69,-.3],[0,.7,.32],.085,.09,{k:.1}),
    eggs([.13,.45,.25],[.09,.14,.13],{k:.08}),eggs([.12,.44,-.25],[.075,.13,.1],{k:.08})]
  const throat=[bone([0,.67,-.3],[0,.82,-.52],.165,.074,{flat:.86,k:.08}),egg([0,.6,-.42],[.1,.12,.1],{k:.08})]
  const whole=new Flesh([trunk,throat]),leg=(name,parts,near,far,at,paint=dark)=>piece(name,new Flesh(parts),{at,cell:.0085,near,far,paint})
  return [piece('body',new Flesh(trunk,[],curls(.014,15)),{at:j.body,cell:.017,near:2300,far:170,hide:F.WOOL,paint:fleece}),
    piece('neck',new Flesh(throat,[],curls(.012,16)),{at:j.neck,cell:.016,near:640,far:60,hide:F.WOOL,inside:new Flesh(trunk),depth:.05,paint:fleece,shade:whole}),
    piece('head',skull(1.05),{cell:.0064,near:1050,far:90,paint:(x,y,z)=>[-1,z<-.215?.4*smooth(-.215,-.24,z)-1+smooth(-.215,-.24,z):-1],
      extras:[...eyes(.0455,.018,-.084,.0112),[F.WOOL,skin(new Flesh([egg([0,.04,-.012],[.05,.034,.052],{k:.03}),egg([0,.01,.01],[.058,.055,.045],{k:.03})],[],curls(.008,30)),{cell:.009,goal:420,paint:fleece})]],
      extrasFar:[[F.WOOL,skin(new Flesh([egg([0,.03,.0],[.056,.05,.055])]),{cell:.02,goal:26,paint:fleece})]]}),
    lower(1.05,dark),
    piece('ear',new Flesh([egg([.056,0,0],[.06,.024,.01],{k:.006}),bone([-.012,0,0],[.02,0,0],.013,.014,{k:.02})],[egg([.062,0,-.012],[.048,.017,.012],{k:.008})]),{cell:.0048,near:240,far:14,paint:(x,y,z,n)=>[-1,n[2]<-.5&&x>.03?.35:-1]}),
    piece('tail',new Flesh([bone([0,.02,-.03],[0,-.12,.02],.045,.036,{k:.03})],[],curls(.008,22)),{cell:.013,near:220,far:20,hide:F.WOOL,paint:fleece}),
    piece('tuft',new Flesh([bone([0,.02,0],[0,-.05,0],.036,.026,{k:.02})],[],curls(.008,24)),{cell:.013,near:130,far:12,hide:F.WOOL,paint:fleece}),
    leg('fore',upperLeg(fore.at,fore.knee,.056,.0235,{flat:.8}),260,26,fore.at),leg('shin',lowerLeg(fore.knee,fore.heel,.021,.0165),240,24,fore.knee),
    leg('hind',upperLeg(hind.at,hind.knee,.07,.024,{flat:.75,calf:.4}),280,28,hind.at),leg('shank',lowerLeg(hind.knee,hind.heel,.022,.017),240,24,hind.knee),
    cloven(.08,.03,dark)]
}

export function goat(){
  const j=jointsOf('goat'),{fore,hind}=j,tan=(x,y)=>[-1,-smooth(.4,.28,y)]
  const trunk=[egg([0,.565,-.1],[.145,.175,.27],{k:.07}),egg([0,.53,.1],[.165,.175,.25],{k:.07}),bone([0,.68,-.22],[0,.7,.3],.06,.065,{k:.07}),egg([0,.62,.29],[.12,.115,.13],{k:.06}),
    eggs([.1,.69,.23],[.026,.022,.04],{k:.05}),eggs([.1,.58,-.27],[.055,.15,.09],{turn:[.3,0,0],k:.05}),egg([0,.47,-.32],[.075,.1,.09],{k:.06}),eggs([.1,.53,.28],[.06,.15,.11],{k:.05}),
    egg([0,.36,.2],[.07,.07,.085],{k:.05}),bones([.032,.31,.18],[.036,.27,.18],.013,.008,{k:.015})]
  const throat=[bone([0,.66,-.27],[0,.9,-.5],.105,.058,{flat:.72,k:.06}),bone([0,.54,-.34],[0,.83,-.5],.055,.035,{flat:.6,k:.05})]
  const whole=new Flesh([trunk,throat]),shag=(x,y,z)=>.004*lumps(x*60,y*16,z*34),spine=(x,y,z)=>[-1,y>.7&&Math.abs(x)<.035?-.8:.9*smooth(.36,.31,y)*smooth(.05,.1,z)]
  const leg=(name,parts,near,far,at)=>piece(name,new Flesh(parts),{at,cell:.0085,near,far,paint:tan})
  const bow=[[.026,.05,-.03],[.034,.105,-.018],[.05,.155,.025],[.07,.18,.085],[.09,.17,.135]],horn=curve(bow,7)
  const horns=n=>both([[F.HORN,told(tubeMesh(n>6?horn:bow,t=>.0165*(1-t*.78)+(n>6?.0011*Math.sin(t*95)*(1-t):0),{n,flat:.72,caps:'round'}),0,0)]])
  const beard=locks(Array.from({length:5},(_,i)=>[(i-2)*.007,-.036,-.13-.012*Math.abs(i-2)]),{down:()=>[0,-.12,.012],r:.0095,tip:.25,spread:.006})
  return [piece('body',new Flesh(trunk,[],shag),{at:j.body,cell:.0165,near:2100,far:170,shade:whole,paint:spine}),
    piece('neck',new Flesh(throat,[],shag),{at:j.neck,cell:.0135,near:560,far:56,shade:whole,inside:new Flesh(trunk),depth:.035,paint:(x,y)=>[-1,0]}),
    piece('head',skull(1.12),{cell:.0064,near:1100,far:84,paint:(x,y,z)=>[-1,z<-.235?.9*smooth(-.235,-.262,z):-Math.max(smooth(.017,.006,Math.abs(x)),smooth(.012,.004,Math.abs(Math.abs(x)-.03+(z+.09)*.16)))*smooth(-.05,-.075,z)]
      ,extras:[...eyes(.0455,.018,-.084,.0112),...horns(12)],extrasFar:horns(5)}),
    (()=>{const m=lower(1.12,(x,y,z)=>[-1,-.3]);m.near.push([F.FUR,skin(new Flesh(beard),{cell:.0052,goal:260,paint:()=>[-1,0]}).moved(0,.036,.037)]);m.far.push([F.FUR,skin(new Flesh([bone([0,-.036,-.14],[0,-.15,-.13],.016,.005)]),{cell:.012,goal:12,paint:()=>[-1,0]}).moved(0,.036,.037)]);return m})(),
    piece('ear',new Flesh([egg([.062,0,0],[.066,.023,.009],{k:.006}),bone([-.012,0,0],[.02,0,0],.012,.013,{k:.02})],[egg([.068,0,-.011],[.052,.016,.011],{k:.008})]),{cell:.0048,near:240,far:14,paint:(x,y,z,n)=>[-1,n[2]<-.5&&x>.03?.6:0]}),
    piece('tail',new Flesh([bone([0,0,-.03],[0,.0,.05],.024,.017,{k:.02}),egg([0,-.01,.05],[.026,.014,.05],{k:.02})]),{cell:.008,near:150,far:14,paint:()=>[-1,-.6]}),
    piece('tuft',new Flesh([bone([0,0,-.01],[0,-.012,.05],.018,.006,{k:.02})]),{cell:.008,near:70,far:8,paint:()=>[-1,-.6]}),
    leg('fore',upperLeg(fore.at,fore.knee,.052,.0245,{flat:.75}),260,26,fore.at),leg('shin',lowerLeg(fore.knee,fore.heel,.0215,.017),240,24,fore.knee),
    leg('hind',[...upperLeg(hind.at,hind.knee,.075,.0245,{flat:.65,calf:.45}),egg([hind.knee[0],hind.knee[1]+.02,hind.knee[2]+.017],[.012,.022,.013],{k:.02})],280,28,hind.at),
    leg('shank',lowerLeg(hind.knee,hind.heel,.0225,.0175),240,24,hind.knee),cloven(.08,.029,()=>[-1,-1])]
}
