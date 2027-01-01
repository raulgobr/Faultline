import {both,tubeMesh} from './kit.mjs'
import {bone,bones,egg,eggs,eye} from './livestock-flesh.mjs'
import {F,Flesh,jointsOf,lowerLeg,lumps,paw,piece,ringOf,skin,upperLeg} from './livestock-kit.mjs'

// The dog of the farm, two dogs of the town, and the cat. One plan of the body in
// four builds: `k` scales the muscles, `fur` is how far the hair stands off.
const smooth=(a,b,t)=>{t=Math.min(1,Math.max(0,(t-a)/(b-a)));return t*t*(3-2*t)}
const clip=x=>Math.max(-1,Math.min(1,x))
const coatOfHair=(high,x0,z0)=>(x,y,z)=>high*(lumps(x*x0,y*x0*.45,z*z0)+.45*lumps(x*x0*2.2+3,y*x0,z*z0*2.1))
// `m` holds the measures of the head in metres: skull, muzzle and where they lie.
function dogHead(m,{fur=0,paint,near=1050,far=78}){
  const {w,l,deep,nose}=m
  const flesh=new Flesh([egg([0,0,-l*.23],[w,w*.92,l*.32],{k:w*.6}),eggs([w*.5,-w*.35,-l*.3],[w*.42,w*.5,l*.2],{k:w*.5}),bone([0,-w*.12,-l*.45],[0,-w*.34,-l*.88],deep,deep*.78,{k:w*.45,flat:.9}),
    eggs([deep*.42,-w*.5,-l*.78],[deep*.55,deep*.62,l*.15],{k:w*.25}),eggs([w*.52,w*.34,-l*.42],[w*.26,w*.2,l*.08],{k:w*.35}),egg([0,-w*.3,-l*.96],[deep*.45,deep*.42,deep*.36],{k:deep*.3})],
    [eggs([w*.56,w*.13,-l*.475],[w*.13,w*.1,l*.05],{k:w*.1})],fur?coatOfHair(fur,60,42):null)
  const eyes=[1,-1].map(side=>[F.HORN,eye([side*w*.53,w*.125,-l*.452],w*.185,[side*.55,.06,-1])])
  const tip=skin(new Flesh([egg([0,-w*.2,-l*.995],[deep*.5,deep*.4,deep*.34],{k:.004}),eggs([deep*.26,-w*.26,-l*.985],[deep*.26,deep*.24,deep*.3],{k:.004})],[eggs([deep*.24,-w*.22,-l*1.02],[deep*.1,deep*.12,deep*.16],{k:.003})]),{cell:deep*.13,goal:200,paint:()=>[-1,1]})
  return piece('head',flesh,{cell:w*.125,near,far,paint,extras:[...eyes,[F.WET_HIDE,tip],
    ...both([[F.GAP,tubeMesh([[w*.4,w*.25,-l*.5],[w*.54,w*.3,-l*.48],[w*.68,w*.22,-l*.42]],w*.035,{n:5})]])],
    extrasFar:[[F.WET_HIDE,skin(new Flesh([egg([0,-w*.22,-l*.995],[deep*.48,deep*.38,deep*.34])]),{cell:deep*.3,goal:12,paint:()=>[-1,1]})]]})
}
// The lower jaw with a tongue and teeth that show while the dog pants.
function dogJaw(m,at,paint){
  const {w,l,deep}=m
  const p=piece('jaw',new Flesh([bone([0,-w*.62,-l*.3],[0,-w*.72,-l*.84],deep*.52,deep*.4,{k:.01}),eggs([w*.36,-w*.45,-l*.28],[w*.2,w*.3,l*.12],{k:w*.2})]),{at,cell:w*.13,near:240,far:16,paint})
  p.near.push([F.SKIN,skin(new Flesh([bone([0,-w*.42,-l*.45],[0,-w*.5,-l*.86],deep*.36,deep*.3,{flat:1})]),{cell:deep*.16,goal:90}).moved(-at[0],-at[1],-at[2])])
  return p
}
const limbs=(j,k,{socks,cells,fur=0,feather=0})=>{
  const {fore,hind}=j,hair=fur?coatOfHair(fur,70,60):null
  const leg=(name,parts,near,far,at)=>piece(name,new Flesh(parts,[],hair),{at,cell:cells,near,far,paint:socks})
  const back=(a,b)=>feather?[bone([a[0],a[1]-.01,a[2]+k*.55],[b[0],b[1]+k*.4,b[2]+k*.5],k*.42*feather,k*.2*feather,{k:k*.3,flat:.5})]:[]
  return [leg('fore',[...upperLeg(fore.at,fore.knee,k*.95,k*.5,{flat:.8}),...back(fore.at,fore.knee)],250,24,fore.at),
    leg('shin',lowerLeg(fore.knee,fore.heel,k*.44,k*.38),200,20,fore.knee),
    leg('hind',[...upperLeg(hind.at,hind.knee,k*1.3,k*.46,{flat:.7,calf:.4}),...back(hind.at,hind.knee),egg([hind.knee[0],hind.knee[1]+k*.35,hind.knee[2]+k*.35],[k*.22,k*.4,k*.25],{k:k*.3})],270,26,hind.at),
    leg('shank',lowerLeg(hind.knee,hind.heel,k*.44,k*.38),200,20,hind.knee)]
}
// Trunk and neck of a dog: `b` half its breadth, `d` the depth of its chest.
function trunkOf(j,{b,d,loin=.72,tuck=.3}){
  const y=j.body[1],z=-j.fore.at[2],top=y+d*.52
  return [egg([0,y-d*.02,-z*.55],[b,d*.52,z*.84],{k:b*.6}),egg([0,y+d*tuck*.35,z*.35],[b*loin,d*.36,z*.85],{k:b*.6}),bone([0,top-b*.42,-z*.7],[0,top-b*.45,z*1.05],b*.42,b*.4,{k:b*.5}),
    egg([0,y+d*.06,z*.98],[b*.82,d*.36,z*.42],{k:b*.6}),eggs([b*.62,y-d*.02,-z*1.02],[b*.42,d*.42,z*.34],{turn:[.3,0,0],k:b*.5}),
    egg([0,y-d*.2,-z*1.16],[b*.62,d*.36,z*.34],{k:b*.7}),eggs([b*.68,y-d*.04,z*.98],[b*.4,d*.42,z*.4],{k:b*.45})]
}
const farther=(j,k)=>j.map((v,i)=>v+k[i])

export function collie(){
  const j=jointsOf('collie'),m={w:.05,l:.205,deep:.026},hair=coatOfHair(.006,40,17)
  const trunk=trunkOf(j,{b:.108,d:.27,loin:.82}),ruff=[bone(farther(j.neck,[0,.0,.05]),farther(j.head,[0,-.015,.02]),.1,.066,{k:.05}),egg(farther(j.neck,[0,-.045,-.045]),[.075,.1,.07],{k:.06})]
  const whole=new Flesh([trunk,ruff],[],hair)
  // White collar, chest, socks and tip of the tail; tan is left out.
  const white=(x,y,z)=>[clip((.05-Math.abs(z+.275+.35*(y-.45))+.012*lumps(x*30,y*30,z*9)+(y<.36&&z<-.15?.1:0))*22),0]
  return [piece('body',new Flesh(trunk,[],hair),{at:j.body,cell:.012,near:1900,far:130,shade:whole,paint:white}),
    piece('neck',new Flesh(ruff,[],hair),{at:j.neck,cell:.0095,near:760,far:60,shade:whole,inside:new Flesh(trunk),depth:.03,paint:white}),
    dogHead(m,{fur:.0016,paint:(x,y,z)=>[clip((.0085+.012*smooth(-.1,-.15,z)-Math.abs(x)+.004*lumps(z*60,2,1)+(z<-.155?.05:0))*70),0]}),
    dogJaw(m,[0,-.024,-.045],()=>[1,0]),
    piece('ear',new Flesh([egg([0,.01,.002],[.0225,.035,.0105],{k:.006}),egg([.003,.041,-.008],[.0145,.0085,.0195],{turn:[.45,0,0],k:.007})],[egg([0,.008,-.0125],[.014,.022,.0075],{k:.005})],coatOfHair(.0016,80,60)),{cell:.0042,near:240,far:14,paint:()=>[-1,0]}),
    piece('tail',new Flesh([bone([0,.0,-.03],[0,-.16,.12],.026,.046,{k:.03})],[],hair),{cell:.0095,near:320,far:22,paint:()=>[-1,0]}),
    piece('tuft',new Flesh([bone([0,.02,-.01],[0,-.12,.06],.047,.036,{k:.03}),bone([0,-.12,.06],[0,-.19,.115],.036,.012,{k:.03})],[],hair),{cell:.0095,near:320,far:22,paint:(x,y)=>[clip((-.09-y)*26),0]}),
    ...limbs(j,.038,{socks:(x,y)=>[clip((.21-y+.012*lumps(x*50,y*20,3))*30),0],cells:.0078,fur:.0028,feather:1}),
    paw(.05,.0235,{paint:()=>[1,0]})]
}
export function labrador(){
  const j=jointsOf('labrador'),m={w:.056,l:.22,deep:.036},plain=()=>[-1,0]
  const trunk=trunkOf(j,{b:.115,d:.29}),throat=[bone(farther(j.neck,[0,-.03,.03]),farther(j.head,[0,-.02,.03]),.112,.061,{k:.06}),egg(farther(j.neck,[0,-.085,-.07]),[.075,.1,.07],{k:.07})]
  const whole=new Flesh([trunk,throat])
  return [piece('body',new Flesh(trunk),{at:j.body,cell:.012,near:1500,far:120,shade:whole,paint:plain}),
    piece('neck',new Flesh(throat),{at:j.neck,cell:.01,near:460,far:52,shade:whole,inside:new Flesh(trunk),depth:.03,paint:plain,
      extras:[[F.RED,ringOf(j.neck,j.head,.6,.08,.0125,{flat:.95})],[F.BRASS,tag(farther(j.neck,[0,.035,-.155]),.016)]]}),
    dogHead(m,{paint:plain,near:950}),dogJaw(m,[0,-.028,-.05],plain),
    piece('ear',new Flesh([bone([-.012,0,0],[.012,-.012,0],.014,.014,{k:.02}),egg([.017,-.045,0],[.0085,.05,.034],{k:.016})]),{cell:.0052,near:200,far:16,paint:plain}),
    piece('tail',new Flesh([bone([0,.0,-.04],[0,-.14,.14],.031,.021,{k:.03})]),{cell:.0085,near:170,far:18,paint:plain}),
    piece('tuft',new Flesh([bone([0,.01,-.01],[0,-.1,.13],.0215,.008,{k:.03})]),{cell:.0075,near:130,far:14,paint:plain}),
    ...limbs(j,.041,{socks:plain,cells:.0082}),paw(.05,.0265,{paint:plain})]
}
export function terrier(){
  const j=jointsOf('terrier'),m={w:.034,l:.128,deep:.0185},plain=()=>[-1,0]
  const spots=(x,y,z)=>[clip(Math.max(.042-Math.hypot(x,y-.31,(z-.13)*.8),.05-Math.hypot(x-.06,y-.25,z+.01))*60),0]
  const trunk=trunkOf(j,{b:.066,d:.155,loin:.8}),throat=[bone(farther(j.neck,[0,-.016,.02]),farther(j.head,[0,-.012,.02]),.06,.036,{k:.03}),egg(farther(j.neck,[0,-.045,-.04]),[.04,.054,.038],{k:.04})]
  const whole=new Flesh([trunk,throat])
  return [piece('body',new Flesh(trunk),{at:j.body,cell:.0072,near:1300,far:100,shade:whole,paint:spots}),
    piece('neck',new Flesh(throat),{at:j.neck,cell:.006,near:400,far:44,shade:whole,inside:new Flesh(trunk),depth:.018,paint:plain,
      extras:[[F.BLUE,ringOf(j.neck,j.head,.55,.0452,.0075,{flat:.97})],[F.BRASS,tag(farther(j.neck,[0,.02,-.085]),.01)]]}),
    dogHead(m,{near:900,paint:(x,y,z)=>[clip((Math.abs(x)-.008-.4*Math.max(0,-.09-z))*140)*(z<-.095?-1:1),0]}),dogJaw(m,[0,-.016,-.03],plain),
    piece('ear',new Flesh([bone([-.006,0,0],[.006,.004,-.002],.011,.009,{k:.01}),egg([.012,-.012,-.008],[.005,.018,.014],{k:.01})]),{cell:.0034,near:170,far:14,paint:()=>[1,0]}),
    piece('tail',new Flesh([bone([0,-.005,-.015],[0,.055,.05],.0145,.0085,{k:.01})]),{cell:.0048,near:110,far:12,paint:()=>[1,0]}),
    piece('tuft',new Flesh([bone([0,-.004,-.004],[0,.045,.012],.0088,.0035,{k:.01})]),{cell:.0042,near:80,far:10,paint:plain}),
    ...limbs(j,.0225,{socks:plain,cells:.0052}),paw(.04,.0148,{cell:.0032,paint:plain})]
}
const tag=(p,r)=>skin(new Flesh([egg(p,[r,r,r*.2])]),{cell:r*.28,goal:40})

export function cat(){
  const j=jointsOf('cat'),{body}=j,fur=coatOfHair(.0012,120,90)
  // Bars across the back, rings on tail and legs, an M over the eyes.
  const bars=(x,y,z)=>[clip((Math.sin((z*1.05+.12*Math.abs(x)+.012*lumps(x*30,y*24,1))*128)-.35+(y>.245?.7:0)-(y<.17?1.4:0))*1.1),y<.16?.0:0]
  const trunk=trunkOf(j,{b:.046,d:.098,loin:1.02,tuck:.02}),throat=[bone(farther(j.neck,[0,-.008,.022]),farther(j.head,[0,-.008,.018]),.043,.0295,{k:.03}),egg(farther(j.neck,[0,-.028,-.024]),[.03,.036,.028],{k:.03})]
  const whole=new Flesh([trunk,throat],[],fur)
  const head=new Flesh([egg([0,.002,-.028],[.0375,.033,.036],{k:.015}),eggs([.018,-.012,-.034],[.017,.017,.022],{k:.012}),egg([0,-.0095,-.056],[.0145,.0125,.014],{k:.012}),eggs([.0075,-.0135,-.063],[.0085,.0072,.0075],{k:.005})],
    [eggs([.0185,.0055,-.0625],[.0095,.0068,.006],{k:.004})],fur)
  const eyes=[1,-1].map(side=>[F.HORN,eye([side*.0172,.0055,-.0515],.0092,[side*.28,.05,-1],14)])
  const whiskers=both([.0,1,2].map(i=>[F.CREAM,tubeMesh([[.011,-.013+i*.002,-.066],[.032,-.013+i*.006,-.068],[.052,-.017+i*.011,-.06]],.00045,{n:3,caps:false})]))
  const nose=[F.WET_HIDE,skin(new Flesh([egg([0,-.0065,-.0695],[.0042,.0032,.003])]),{cell:.0011,goal:60,paint:()=>[-1,1]})]
  return [piece('body',new Flesh(trunk,[],fur),{at:body,cell:.0062,near:1300,far:100,shade:whole,paint:bars}),
    piece('neck',new Flesh(throat,[],fur),{at:j.neck,cell:.0052,near:420,far:40,shade:whole,inside:new Flesh(trunk),depth:.015,paint:bars}),
    piece('head',head,{cell:.0042,near:1250,far:80,paint:(x,y,z)=>[clip((Math.sin(Math.abs(x)*430+z*60)-.3)*(y>.008&&z<-.0?1.2:.0)-(y>.008?0:.6)+(Math.abs(x)>.026&&y>-.012&&y<.004?.9:0)),0],extras:[...eyes,nose,...whiskers],extrasFar:[]}),
    piece('jaw',new Flesh([bone([0,-.021,-.03],[0,-.0215,-.058],.0085,.0065,{k:.005})]),{at:[0,-.013,-.022],cell:.0032,near:130,far:12,paint:()=>[-1,0]}),
    piece('ear',new Flesh([bone([0,-.008,0],[.003,.0215,.002],.0168,.0026,{k:.004})],[bone([0,-.006,-.015],[.002,.0185,-.0042],.0143,.0012,{k:.003})]),{cell:.0027,near:260,far:12,paint:(x,y,z,n)=>[y>.015?1:-1,n[2]<-.35&&Math.abs(x)<.011?.75:0]}),
    piece('tail',new Flesh([bone([0,.004,-.02],[0,-.062,.145],.0145,.012,{k:.01})],[],fur),{cell:.0046,near:190,far:18,paint:(x,y,z)=>[clip(Math.sin(z*150)*1.4),0]}),
    piece('tuft',new Flesh([bone([0,.0,-.004],[0,-.012,.075],.0122,.0118,{k:.01}),bone([0,-.012,.075],[0,.028,.125],.0118,.0085,{k:.01})],[],fur),{cell:.0046,near:190,far:18,paint:(x,y,z)=>[z>.1?1:clip(Math.sin(z*150)*1.4),0]}),
    ...limbs(j,.0172,{socks:(x,y)=>[clip(Math.sin(y*165)*1.3-.35),0],cells:.0042,fur:.0008}),paw(.03,.0118,{cell:.0026,near:220,paint:()=>[-1,0]})]
}
