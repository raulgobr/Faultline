import {curve,tubeMesh} from './kit.mjs'
import {bone,egg,eggs,eye} from './livestock-flesh.mjs'
import {F,Flesh,Mesh,jointsOf,lumps,piece,skin,told} from './livestock-kit.mjs'

// Hen and rooster. Feathers lie over a round body, comb and wattles are bare skin.
const smooth=(a,b,t)=>{t=Math.min(1,Math.max(0,(t-a)/(b-a)));return t*t*(3-2*t)}
// One long feather along a curve: a thin leaf with a ridge. Four corners around, so
// that none of its faces spans the sharp edge: Mesh.tri would turn half of it over.
function quill(path,wide,n=6,round=false){
  const c=curve(path,Math.max(2,Math.round(n/(path.length-1))))
  return tubeMesh(c,t=>wide*(round?(.5+.5*t)*(t>.93?.72:1):(.35+.9*Math.sin(Math.PI*Math.min(1,t*.86+.1)))*(t>.93?.6:1)),{n:4,flat:.16,normal:[1,0,0],caps:true})
}
function bird(kind,k,{comb,sickles}){
  const j=jointsOf(kind),{body,fore}=j,y=body[1],ruffle=(x,Y,z)=>.0022*k*lumps(x*46/k,Y*34/k,z*24/k)
  const trunk=[egg([0,y+.005*k,.0],[.083*k,.08*k,.122*k],{turn:[.24,0,0],k:.03}),egg([0,y-.012*k,-.062*k],[.07*k,.072*k,.068*k],{k:.03}),egg([0,y+.03*k,.1*k],[.05*k,.05*k,.075*k],{turn:[.75,0,0],k:.03}),
    egg([0,y-.045*k,.05*k],[.062*k,.045*k,.07*k],{k:.03})]
  const tail=[]
  // The two halves of the tail lean together like a roof, each a fan that overlaps.
  for(const side of [1,-1])for(let i=0;i<(sickles?3:5);i++){
    const t=i/(sickles?2:4),w=1.28-.72*t,far=(.1+.018*Math.sin(Math.PI*t))*k,x=(.004+.024*t)*k*side,bend=(at,out)=>[x*(.4+out*.9),y+.05*k+Math.sin(w)*far*at,.098*k+Math.cos(w)*far*at+.01*k*out]
    tail.push(quill([bend(0,0),bend(.55,.5),bend(1,1)],.0195*k,4,true))
  }
  if(sickles)for(const [x,up,back] of [[.012,.27,.31],[-.014,.25,.33],[.03,.2,.3],[-.032,.19,.29],[.02,.14,.27],[-.022,.13,.26]])
    tail.push(quill([[x*k*.4,y+.05*k,.1*k],[x*k*.8,y+(up*.82)*k,.17*k],[x*k*1.2,y+up*k,.25*k],[x*k*1.6,y+(up*.62)*k,back*k],[x*k*1.8,y+(up*.25)*k,(back+.02)*k]],.0145*k,14))
  // uv.x above 1 says to the shader that this is a long feather, see coats.js.
  const vane=told(new Mesh().add(...tail),2,0)
  const throat=[bone([0,-.012*k,.02*k],[0,j.rig.head[1]*.9,j.rig.head[2]*.9],.052*k,.0245*k,{k:.03}),egg([0,-.015*k,-.012*k],[.055*k,.045*k,.05*k],{k:.03})]
  const crown=[bone([0,.022*k,-.036*k],[0,.03*k,.008*k],.0072*k,.0072*k,{k:.004*k}),...Array.from({length:5},(_,i)=>bone([0,.026*k,(-.034+.0115*i)*k],[0,(.03+comb*(1-.16*(i-2)**2))*k,(-.037+.0135*i)*k],.0062*k,.0026*k,{k:.003*k}))]
  const thin=f=>{const at=f.at.bind(f);f.at=(x,Y,z)=>at(x*2.6,Y,z)*.55;return f}
  const lobes=eggs([.0105*k,-.021*k,-.03*k],[.004*k,.0165*k*(sickles?1.25:1),(sickles?.0135:.0095)*k],{k:.004*k})
  const beak=[bone([0,.0055*k,-.03*k],[0,-.001*k,-.054*k],.0085*k,.0016*k,{k:.003*k}),bone([0,-.003*k,-.03*k],[0,-.0045*k,-.047*k],.006*k,.0016*k,{k:.002*k})]
  const l=fore,heel=j.rig.fore.heel,toes=[]
  for(const [a,long] of [[-.55,.043],[0,.05],[.55,.043],[Math.PI-.15,.024]]){
    const s=Math.sin(a)*long*k,c=-Math.cos(a)*long*k
    toes.push(bone([0,heel[1]+.001,heel[2]],[s*.55,heel[1]-.0065,heel[2]+c*.55],.0052*k,.0042*k,{k:.004}),bone([s*.55,heel[1]-.0065,heel[2]+c*.55],[s,heel[1]-.0115,heel[2]+c],.0042*k,.0018*k,{k:.003}))
  }
  const spur=sickles?[bone([0,heel[1]+.03,heel[2]+.004],[0,heel[1]+.034,heel[2]+.024],.0045,.0012,{k:.004})]:[]
  const shank=new Flesh([bone([0,.004,0],heel,.0082*k,.0066*k,{k:.006}),...toes,...spur])
  const dark=sickles?(x,Y,z)=>[Math.min(1,(-.03-z+.2*(y-.03-Y)+.02*lumps(x*40,Y*40,1))*30),-smooth(y+.02,y+.07,Y)*smooth(-.02,.04,z)]:(x,Y,z)=>[Math.min(1,(z-.09*k)*20),0]
  return [piece('body',new Flesh(trunk,[],ruffle),{at:body,cell:.0074*k,near:1200,far:80,hide:F.FEATHER,paint:dark,extras:[[F.FEATHER,vane]],
      extrasFar:[[F.FEATHER,told(skin(new Flesh([bone([0,y+.03*k,.09*k],[0,y+(sickles?.22:.13)*k,(sickles?.24:.17)*k],.03*k,.034*k,{flat:.4})]),{cell:.016*k,goal:26}),1,0)]]}),
    piece('neck',new Flesh(throat,[],(x,Y,z)=>.0016*k*lumps(x*80/k,Y*16/k,z*80/k)),{cell:.0056*k,near:620,far:36,hide:F.FEATHER,paint:sickles?()=>[-1,-1]:(x,Y)=>[Math.min(1,(.075*k-Y)*22),0]}),
    piece('head',new Flesh([egg([0,.008*k,-.012*k],[.0195*k,.0205*k,.0245*k],{k:.008}),bone([0,-.02*k,.004*k],[0,.0,-.004*k],.024*k,.019*k,{k:.01})]),{cell:.0031*k,near:620,far:34,hide:F.FEATHER,paint:(x,Y,z)=>[-1,z<-.004*k&&Y<.02*k?1:sickles?-1:0],
      extras:[[F.SKIN,skin(thin(new Flesh(crown)),{cell:.0019*k,goal:560,paint:()=>[-1,1]})],[F.SKIN,skin(new Flesh(lobes),{cell:.0023*k,goal:260,paint:()=>[-1,1]})],
        [F.HORN,skin(new Flesh(beak),{cell:.0017*k,goal:220,paint:()=>[0,0]})],[F.HORN,eye([.0178*k,.0115*k,-.0185*k],.0046*k,[1,.05,-.35])],[F.HORN,eye([-.0178*k,.0115*k,-.0185*k],.0046*k,[-1,.05,-.35])]],
      extrasFar:[[F.SKIN,skin(thin(new Flesh(crown)),{cell:.005*k,goal:18,paint:()=>[-1,1]})],[F.HORN,skin(new Flesh(beak),{cell:.004*k,goal:10,paint:()=>[0,0]})]]}),
    piece('wing',new Flesh([egg([.006*k,-.018*k,.062*k],[.0125*k,.048*k,.09*k],{turn:[-.16,.06,0],k:.01}),bone([.01*k,-.03*k,.08*k],[.0*k,.0*k,.158*k],.013*k,.006*k,{k:.012})],[],(x,Y,z)=>.0021*k*Math.sin((z+Y*.55)*330/k)),
      {cell:.0062*k,near:520,far:30,hide:F.FEATHER,paint:(x,Y,z)=>[sickles?Math.min(1,(.035-Math.abs(z-.075))*40):Math.min(1,(z-.1*k)*30),0]}),
    piece('fore',new Flesh([bone([0,.012,-.004],[0,j.rig.fore.knee[1],j.rig.fore.knee[2]],.036*k,.0125*k,{k:.02})],[],ruffle),{cell:.0058*k,near:260,far:18,hide:F.FEATHER,paint:()=>[sickles?1:-1,0]}),
    piece('shin',shank,{cell:.0031*k,near:620,far:26,hide:F.HORN,paint:()=>[0,0]})]
}
export const hen=()=>bird('hen',1,{comb:.0105,sickles:false})
export const rooster=()=>bird('rooster',1.22,{comb:.021,sickles:true})
