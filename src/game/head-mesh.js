import {Sculpt,egg,bone,mirror,blend,carve,swell} from './sculpt.js'

// Heads, hair and hats share one frame: the origin is the centre of the head,
// +z is the face. Hair and hats grow out of the same skull, so they always fit.
const {sin,cos,abs,max,sqrt}=Math

const skull=blend(.035,egg(0,.03,-.014,.073,.088,.094),egg(0,-.032,.012,.064,.082,.077))
const skin=carve(.012,blend(.022,skull,
  egg(0,-.09,.05,.027,.024,.026),mirror(bone,.049,-.052,.012,.02,-.09,.048,.02,.018),
  mirror(egg,.038,-.024,.046,.026,.028,.025),bone(-.032,.026,.072,.032,.026,.072,.0115),
  bone(0,.014,.083,0,-.026,.102,.0065,.0105),mirror(egg,.0105,-.03,.092,.0075,.0065,.01),
  bone(-.014,-.0555,.08,.014,-.0555,.08,.0075),bone(-.012,-.0665,.078,.012,-.0665,.078,.0085),
  mirror(egg,.0755,-.004,-.012,.0085,.029,.017),
  bone(0,-.06,-.03,0,-.21,-.042,.05,.056)),
  mirror(egg,.031,.004,.0985,.017,.0105,.0125),mirror(egg,.0865,-.001,-.006,.0065,.017,.0095))

const face=[0,7,14,22,31,42,56,72,84,92,102,122,150,180]
const front=[...face,...face.slice(1,-1).reverse().map(a=>360-a)]
const headRows=[[-.2,0,0,-.04],[-.15,0,0,-.036],[-.118,0,0,-.025],[-.106,-16,0,.0],[-.094,-8,0,.004],[-.08],[-.0665],[-.061],[-.0555],[-.044],[-.034],[-.026],
  [-.01],[.004],[.016],[.027],[.042],[.058],[.07,14],[.07,34],[.07,58],[.07,80]]

// Hair keeps a hairline: below it the surface dips under the skin.
const hairline=[egg(0,-.042,.108,.081,.116,.1),mirror(egg,.092,-.016,-.011,.03,.033,.0215)]
const nape=y=>(px,py)=>py-y
const cut=(volume,...more)=>carve(.014,volume,...hairline,...more)
const tuft=(k,a,b)=>(x,y,z)=>k*(sin(a*x+34*y)*cos(b*z-9*y))
const crop=cut(swell(skull,(x,y,z)=>.0065+max(0,y)*.05+tuft(.0022,70,60)(x,y,z)),nape(-.066))
const parted=cut(blend(.022,swell(skull,(x,y,z)=>.008+tuft(.0032,84,44)(x,y,z)),egg(.02,.094,.016,.06,.03,.078),egg(-.022,.084,.038,.042,.028,.05)),nape(-.07))
const bob=carve(.012,blend(.03,swell(skull,(x,y,z)=>.014+tuft(.002,90,30)(x,y,z)),mirror(egg,.066,-.05,-.022,.03,.085,.058),egg(0,-.045,-.07,.075,.085,.05)),
  egg(0,-.06,.108,.072,.12,.105),nape(-.128))
const long=carve(.012,blend(.03,swell(skull,(x,y,z)=>.013+tuft(.002,90,22)(x,y,z)),mirror(bone,.06,.0,-.03,.066,-.2,-.05,.034,.026),
  egg(0,-.14,-.088,.09,.17,.036)),egg(0,-.06,.106,.07,.12,.103))
const tied=cut(blend(.016,swell(skull,(x,y,z)=>.007+tuft(.001,70,30)(x,y,z)),egg(0,.052,-.122,.032,.034,.03)),nape(-.06))
const curls=cut(blend(.02,swell(skull,(x,y,z)=>.03+max(0,y)*.12+.005*sin(88*x+3)*sin(82*y)*sin(85*z+1)),mirror(egg,.066,.03,-.02,.03,.05,.05)),nape(-.07))

const hairTop=[[.055],[.07,12],[.07,30],[.07,50],[.07,76]]
const hairRows=[[-.07],[-.045],[-.015],[.012],[.036],...hairTop]
const hairColumns=[0,15,30,44,58,74,90,108,132,156,180,204,228,252,270,286,302,316,330,345]
const box=[0,0,0,.16,.25,.2]

// Crown shapes for caps and helmets. The rim is a separate plate.
const above=(volume,rim)=>(x,y,z)=>max(volume(x,y,z),rim-y)
const capDome=above(blend(.02,swell(skull,.013),egg(0,.092,.0,.07,.042,.085)),.038)
const visor=egg(0,.044,.122,.07,.0075,.062)
const hatDome=above(blend(.012,swell(skull,.026),egg(0,.085,-.004,.09,.062,.112),bone(0,.142,-.07,0,.146,.06,.014)),.034)
const brim=egg(0,.037,.012,.118,.0085,.156)

// A combat helmet: a shell that is high over the face and low over the ears
// and the neck. Its rim turns in, so nobody looks through it from below.
function shell(){
  const out=new Sculpt(),columns=22,rise=[0,.07,.2,.36,.54,.72,.88,1],[rx,ry,rz]=[.112,.128,.134],high=.012
  const at=(i,k,inner=1)=>{
    const a=i*2*Math.PI/columns,side=Math.min(1,max(0,(Math.min(a,2*Math.PI-a)-.82)/.5)),low=.036-.078*side*side*(3-2*side)
    const first=Math.asin((low-high)/ry),e=first+(Math.PI/2-first)*rise[k],wide=(1+.05*(1-rise[k])**6)*inner
    const x=rx*cos(e)*sin(a),y=ry*sin(e),z=rz*cos(e)*cos(a),n=1/sqrt((x/rx/rx)**2+(y/ry/ry)**2+(z/rz/rz)**2)
    return [x*wide,y+high,z*wide,x/rx/rx*n,y/ry/ry*n,z/rz/rz*n,i/columns]
  }
  const under=p=>[p[0],p[1],p[2],0,-1,0,p[6]]
  for(let i=0;i<columns;i++){
    for(let k=0;k<rise.length-1;k++){
      const [p,r,q,s]=[at(i,k),at(i+1,k),at(i,k+1),at(i+1,k+1)]
      out.tri(p,r,q)
      out.tri(q,r,s)
    }
    const [p,r,q,s]=[at(i,0),at(i+1,0),at(i,0,.88),at(i+1,0,.88)].map(under)
    out.tri(p,q,r)
    out.tri(q,s,r)
  }
  return out
}

export function headShapes(){
  const hair=(field,rows=hairRows)=>new Sculpt().wrap(field,rows,hairColumns,{reach:.3,top:'flat'}).finish(box)
  const eye=(cx,cy,w,h)=>s=>(u,v)=>{
    const k=(u-.5)*2
    return [s*(cx)+(u-.5)*w,cy+(v-.5)*h*sqrt(max(.04,1-k*k))]
  }
  const arch=s=>(u,v)=>[s*.033+(u-.5)*.036,.0262+(v-.5)*.0068*(1.25-abs(u-.5))+.004*(1-((u-.5)*2-s*.25)**2)]
  const lash=s=>(u,v)=>[s*.031+(u-.5)*.029,.0092+(v-.5)*.0034-.0052*((u-.5)*2)**2]
  const features=new Sculpt(),whites=new Sculpt()
  for(const s of [-1,1]){
    whites.sheet(skin,eye(.031,.004,.026,.0118)(s),6,2,.0022)
    features.sheet(skin,eye(.031,.004,.0112,.0112)(s),5,2,.0034)
    features.sheet(skin,lash(s),5,1,.0036)
    features.sheet(skin,arch(s),5,1,.0032)
  }
  features.sheet(skin,(u,v)=>[(u-.5)*.037,-.0612+(v-.5)*.0021+.002*((u-.5)*2)**2],6,1,.0036)
  return {
    face:new Sculpt().wrap(skin,headRows,front,{reach:.2,top:'flat'}).finish(box),
    features:features.finish(box),whites:whites.finish(box),
    hairCrop:hair(crop),hairParted:hair(parted),
    hairBob:hair(bob,[[-.128],[-.1],[-.066],[-.032],[.004],[.034],...hairTop]),
    hairLong:hair(long,[[-.29,0,0,-.088],[-.22,0,0,-.088],[-.15,0,0,-.076],[-.09,0,0,-.03],[-.04],[.004],[.034],...hairTop]),
    hairTied:hair(tied),hairCurls:hair(curls),
    combat:shell().finish([0,.055,0,.25,.2,.29]),
    cap:new Sculpt().wrap(capDome,[[.04],[.062],[.075,16],[.075,38],[.075,72]],16,{reach:.2,bottom:'flat',top:'flat'})
      .wrap(visor,[[.043,-50,0,.122],[.044,0,0,.122],[.045,50,0,.122]],14,{reach:.2,bottom:'flat',top:'flat'}).finish([0,.085,.03,.19,.11,.29]),
    helmet:new Sculpt().wrap(hatDome,[[.036],[.062],[.078,18],[.078,40],[.078,72]],18,{reach:.25,bottom:'flat',top:'flat'})
      .wrap(brim,[[.036,-55,0,.012],[.037,0,0,.012],[.038,55,0,.012]],18,{reach:.25,bottom:'flat',top:'flat'}).finish([0,.09,0,.24,.13,.31])
  }
}

export function distantHeads(){
  const eight=[0,30,62,95,140,180,220,265,298,330]
  const low=(field,rows,columns,b=box)=>new Sculpt().wrap(field,rows,columns,{reach:.3,top:'flat'}).finish(b)
  return {
    midHead:low(skin,[[-.19,0,0,-.04],[-.112,0,0,-.012],[-.085],[-.02],[.066,14],[.066,60]],eight),
    midHair:low(cut(swell(skull,.015),nape(-.068)),[[-.06],[-.01],[.036],[.062,16],[.066,60]],eight),
    midHairLong:low(blend(.03,cut(swell(skull,.016)),egg(0,-.07,-.075,.082,.14,.045)),[[-.19,0,0,-.075],[-.09,0,0,-.05],[-.02],[.036],[.062,16],[.066,60]],eight),
    farHead:low(blend(.03,skull,bone(0,-.06,-.03,0,-.2,-.042,.05,.05)),[[-.19,0,0,-.04],[-.1],[.0],[.066,40]],5),
    farHair:low(cut(swell(skull,.02),nape(-.06)),[[-.05],[.03],[.066,40]],5)
  }
}
