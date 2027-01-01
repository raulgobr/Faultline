import {both,curve,tubeMesh} from './kit.mjs'
import {bone,bones,egg,eggs,eye} from './livestock-flesh.mjs'
import {F,Flesh,Mesh,jointsOf,locks,lowerLeg,lumps,piece,skin,upperLeg} from './livestock-kit.mjs'

// A riding horse: arched neck, long legs, round quarters, mane to the right.
const smooth=(a,b,t)=>{t=Math.min(1,Math.max(0,(t-a)/(b-a)));return t*t*(3-2*t)}
// One hoof of horn, wider at the ground, its toe to the front.
function solidHoof(high,n){
  const rings=[[.052,-high+.088,-.012],[.0555,-high+.082,-.016],[.061,-high+.04,-.03],[.068,-high+.004,-.045],[.066,-high,-.044],[0,-high,-.04]],mesh=new Mesh()
  const corner=(k,i)=>{
    const [r,y,z]=rings[k],a=i/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a),flat=k>=4
    return [r*s,y+(c<0&&k<2?-.022*-c:0),z-r*c*1.08,flat?0:s*.97,flat?-1:.22,flat?0:-c*.97,0,0,0,0]
  }
  for(let k=0;k<5;k++)for(let i=0;i<n;i++)mesh.quad(corner(k,i),corner(k,i+1),corner(k+1,i+1),corner(k+1,i))
  return mesh
}
export function horse(){
  const j=jointsOf('horse'),{fore,hind}=j,points=(x,y)=>[-1,-smooth(.66,.46,y)],hair=()=>[-1,-1]
  const trunk=[egg([0,1.2,-.17],[.255,.335,.53],{k:.1}),egg([0,1.13,.12],[.265,.285,.44],{k:.12}),bone([0,1.4,-.32],[0,1.42,.42],.1,.125,{k:.12}),eggs([.1,1.34,.52],[.165,.195,.26],{k:.12}),
    egg([0,1.49,-.42],[.05,.095,.2],{k:.13}),eggs([.15,1.2,-.5],[.115,.31,.18],{turn:[.42,0,0],k:.09}),eggs([.085,1.1,-.665],[.105,.17,.11],{k:.07}),
    eggs([.155,1.14,.51],[.12,.29,.235],{k:.1}),eggs([.16,1.01,.39],[.075,.12,.1],{k:.09}),bones([.16,1.05,-.6],[.155,.97,-.5],.1,.085,{k:.08})]
  const throat=[bone([0,1.29,-.52],[0,1.88,-1.05],.215,.108,{flat:.52,k:.1}),bone([0,1.1,-.64],[0,1.74,-1.1],.115,.066,{flat:.55,k:.1}),bone([0,1.56,-.48],[0,2.0,-1.0],.055,.045,{k:.08}),egg([0,1.76,-1.04],[.062,.1,.08],{k:.06})]
  const whole=new Flesh([trunk,throat])
  const crest=curve([[.012,1.6,-.5],[.012,1.8,-.7],[.012,1.96,-.87],[.01,2.035,-1.02]],5)
  const mane=locks(crest,{down:t=>[.115-.04*t,-.33+.1*t,-.02-.035*t],r:.034,tip:.32,spread:.03})
  const fringe=locks([[-.018,.11,-.02],[0,.118,-.03],[.018,.11,-.02]],{down:(t,i)=>[(i-1)*.02,-.075,-.155],r:.02,tip:.3,spread:.012})
  const skull=new Flesh([egg([0,0,-.12],[.088,.105,.15],{k:.05}),egg([0,.075,-.03],[.05,.05,.06],{k:.05}),eggs([.036,-.062,-.14],[.04,.105,.115],{k:.05}),bone([0,.04,-.2],[0,.0,-.52],.064,.044,{k:.05}),
    eggs([.03,-.01,-.36],[.028,.05,.15],{k:.04}),egg([0,-.02,-.575],[.054,.05,.05],{k:.035}),eggs([.074,.046,-.2],[.022,.028,.042],{k:.025}),bones([.052,.012,-.25],[.04,.0,-.4],.014,.01,{k:.025}),eggs([.036,-.0,-.6],[.021,.026,.02],{k:.015})],
    [eggs([.041,.002,-.615],[.0095,.016,.016],{turn:[0,.55,.3],k:.01}),bone([-.05,-.05,-.58],[.05,-.05,-.58],.0045,.0045,{k:.01})])
  // Hair that hangs: ridges that run down and drift apart.
  const strand=(x,y,z)=>.0085*Math.sin(Math.atan2(x,z+y*.12)*8+y*7+2*lumps(x*9,y*5,z*9))+.006*lumps(x*40,y*7,z*40)
  const leg=(name,parts,near,far,at)=>piece(name,new Flesh(parts),{at,cell:.0135,near,far,paint:points})
  const star=(x,y,z)=>Math.max(-1,Math.min(1,(.02+.012*lumps(z*20,3,1)-Math.hypot(x,Math.max(0,Math.abs(z+.3)-.17)*.5))*50))*(y>-.02?1:0)-(y>-.02?0:1)
  const foot=(n,goal)=>[[F.FUR,skin(new Flesh([bone([0,.012,0],[0,-.082,-.02],.038,.041,{k:.02}),egg([0,-.02,.028],[.028,.03,.022],{k:.02})]),{cell:.012,goal,paint:hair})],[F.HORN,solidHoof(.16,n)]]
  return [piece('body',new Flesh(trunk),{at:j.body,cell:.025,near:2200,far:210,shade:whole,paint:(x,y)=>[-1,-.5*smooth(1.0,.84,y)]}),
    piece('neck',new Flesh(throat),{at:j.neck,cell:.022,near:800,far:80,shade:whole,inside:new Flesh(trunk),depth:.05,paint:()=>[-1,0],
      extras:[[F.FUR,skin(new Flesh(mane),{cell:.0145,goal:1500,paint:hair})]],extrasFar:[[F.FUR,skin(new Flesh(mane),{cell:.03,goal:70,paint:hair})]]}),
    piece('head',skull,{cell:.0125,near:1500,far:120,paint:(x,y,z)=>[star(x,y,z),z<-.53?-smooth(-.53,-.58,z)*.9:0],
      extras:[[F.HORN,eye([.081,.04,-.202],.0205,[1,.1,-.4])],[F.HORN,eye([-.081,.04,-.202],.0205,[-1,.1,-.4])],
        ...both([[F.GAP,tubeMesh(curve([[.083,.055,-.226],[.092,.0625,-.203],[.087,.055,-.18]],5),.0032,{n:5})]]),[F.FUR,skin(new Flesh(fringe),{cell:.0095,goal:420,paint:hair})]],
      extrasFar:[[F.FUR,skin(new Flesh(fringe),{cell:.02,goal:14,paint:hair})]]}),
    piece('jaw',new Flesh([bone([0,-.09,-.13],[0,-.068,-.47],.042,.028,{k:.04}),eggs([.036,-.08,-.14],[.028,.07,.08],{k:.04}),egg([0,-.074,-.545],[.036,.024,.034],{k:.025})]),
      {at:[0,-.08,-.07],cell:.0125,near:320,far:28,paint:(x,y,z)=>[-1,-smooth(-.44,-.52,z)]}),
    piece('ear',new Flesh([egg([0,.075,0],[.029,.086,.021],{k:.01}),bone([0,-.02,0],[0,.03,0],.024,.024,{k:.02})],[egg([0,.088,-.02],[.018,.064,.018],{k:.01})]),{cell:.0072,near:280,far:16,paint:(x,y,z,n)=>[-1,y>.12?-.8:n[2]<-.4?-.35:0]}),
    piece('tail',new Flesh([bone([0,.0,-.04],[0,-.1,.07],.044,.05,{k:.03}),bone([0,-.1,.07],[0,-.45,.15],.056,.066,{k:.04})],[],strand),{cell:.0125,near:620,far:28,paint:(x,y,z)=>[-1,-smooth(.02,-.04,y)]}),
    piece('tuft',new Flesh([bone([0,.06,-.012],[0,-.24,.015],.064,.07,{k:.04}),bone([0,-.24,.015],[0,-.6,.0],.066,.026,{k:.05})],[],strand),{cell:.0125,near:640,far:30,paint:hair}),
    leg('fore',[...upperLeg(fore.at,fore.knee,.092,.047,{flat:.74,calf:.35}),egg([fore.knee[0],fore.knee[1]+.01,fore.knee[2]-.012],[.043,.058,.045],{k:.03})],400,42,fore.at),
    leg('shin',lowerLeg(fore.knee,fore.heel,.04,.032,{heel:1.4}),340,38,fore.knee),
    leg('hind',[...upperLeg(hind.at,hind.knee,.13,.047,{flat:.62,calf:.45}),egg([hind.knee[0],hind.knee[1]+.05,hind.knee[2]+.035],[.02,.045,.024],{k:.035})],440,46,hind.at),
    leg('shank',lowerLeg(hind.knee,hind.heel,.043,.033,{heel:1.4}),340,38,hind.knee),
    {name:'foot',near:foot(20,150),far:[foot(7,14)[0],[F.HORN,skin(new Flesh([bone([0,-.092,-.016],[0,-.126,-.03],.047,.05)]),{cell:.022,goal:20})]]}]
}
