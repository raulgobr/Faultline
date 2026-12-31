import {deck} from '../../src/game/automotive-skin.js'
import {Mesh,merge,sheet,sweep,steps,mix,smooth,vertex,unit,cross} from '../../src/game/automotive-mesh.js'
import {rolled,minus,plus} from './cars-tools.mjs'
import {halved,uv,TAIL} from './cars-body.mjs'

// Bonnet and boot lid: the decks between the shoulder lines, with a power dome
// and a spoiler lip pressed into them, and an inner frame for loose ones.
const lay=f=>(a,q,lift=0)=>{
  const d=.003,n=unit(...cross(minus(f(a+d,q),f(a-d,q)),minus(f(a,q+d),f(a,q-d)))),s=n[1]<0?-lift:lift
  return vertex(plus(f(a,q),n,s),n[1]<0?n.map(x=>-x):n)
}

export function bonnet(fine){
  const {spec,skin,body}=fine,{to,centre,bow=0}=spec.bonnet,top=skin.top,end=skin.find(to)
  const edge=a=>skin.point(a,top),nose=edge(0),crown=body.crown(centre,[nose[2],nose[1]])
  const {at:line,high,fade}=fine.fine.dome,widest=z=>{
    const i=Math.max(0,Math.min(line.length-2,line.findIndex((p,k)=>k&&z<p[0])-1+(z>=line.at(-1)[0]?line.length-1:0)))
    const [a,b]=[line[i],line[i+1]]
    return mix(a[1],b[1],(z-a[0])/(b[0]-a[0]))
  }
  const curve=a=>bow*smooth(end*.35,end,a),power=spec.bonnet.power
  // Inside the two creases the bonnet stands higher, with a crisp upper edge.
  const dome=(x,z)=>high*smooth(fade[0],fade[1],z)*Math.max(0,Math.min(1,(widest(z)+.034-Math.abs(x))/.034))**1.6
  const f=(a,q)=>{
    const [x,y,z]=edge(a+curve(a)*q*q),m=Math.abs(q)
    return [x*q,y+(crown(z,y)-y)*(1-m**power)+dome(x*q,z)*(1-m**14),z]
  }
  fine.frontDeck=f
  // One column of the grid follows the crease on each side of the dome.
  const share=a=>{const [x,,z]=edge(a+curve(a)*.35);return Math.max(.12,Math.min(.9,widest(z)/Math.max(.05,x)))}
  const g=(a,s)=>{
    const sign=Math.sign(s)||1,m=Math.abs(s),k=share(a),w=Math.min(.06,.034/Math.max(.05,edge(a)[0]))
    const q=m<.5?m/.5*k:m<.62?k+(m-.5)/.12*w:mix(Math.min(.97,k+w),1,(m-.62)/.38)
    return f(a,sign*q)
  }
  const last=end-.0055,rows=[0,.02,.05,...fine.us.filter(a=>a>.07&&a<last-.03),last]
  const skinMesh=sheet(rows,[0,.2,.38,.5,.54,.58,.62,.76,.88,.96,1],g,{up:true,uv})
  const on=lay(f)
  // The edge rolls down along the wings and across below the screen.
  const side=rows.slice(1).map(a=>on(a,.9995)),toward=rows.slice(1).map(a=>{const t=a+curve(a);return skin.row(t,fine.topRow(t))})
  const back=steps(1,0,12),rear=back.map(q=>on(last,Math.min(.9995,q))),beyond=back.map(q=>on(last+.02,q))
  const rim=merge(rolled(side,toward,{depth:.02}),rolled(rear,beyond,{depth:.02}))
  return {outer:merge(skinMesh,halved(rim)),inner:frameOf(on,rows,last)}
}
// The inner skin of a bonnet: a stamped frame with an X of ribs.
function frameOf(on,rows,last){
  const panel=sheet(rows.filter((a,i)=>a>0&&(i%2===0||i===rows.length-1)),steps(0,.985,8),(a,q)=>{const v=on(a,q,-.018);return [v[0],v[1],v[2]]},{up:true}).reversed()
  const rib=(from,to)=>{
    const line=steps(0,1,10).map(t=>{const v=on(mix(from[0],to[0],t),mix(from[1],to[1],t),-.019);return vertex([v[0],v[1],v[2]],[-v[3],-v[4],-v[5]])})
    return sweep(line,[[.034,0,1,0],[.024,.02,.6,.8],[-.024,.02,-.6,.8],[-.034,0,-1,0]])
  }
  const a=last*.35,b=last*.96
  return merge(panel,halved(merge(rib([a,.05],[b,.8]),rib([b,.05],[a,.8]),rib([b,.0],[b,.94]),rib([a,.92],[b,.94]))))
}

export function boot(fine){
  const {spec,skin,body,length:L,us}=fine
  if(!spec.deck)return null
  const top=skin.top,edge=a=>skin.point(a,top),tail=edge(L),crown=body.crown(spec.deck.centre,null,[tail[2],tail[1]])
  const back=deck(edge,crown,{power:spec.deck.power}),{high=0,reach=.12}=fine.fine.lip||{}
  // Distance to the trailing edge, measured along the car.
  const behind=new Map(),rearOf=x=>{
    const key=Math.round(Math.abs(x)*500)
    if(!behind.has(key)){
      let lo=L*.7,hi=L
      for(let i=0;i<26;i++){const m=(lo+hi)/2;edge(m)[0]>key/500?lo=m:hi=m}
      behind.set(key,edge(lo)[2])
    }
    return behind.get(key)
  }
  const f=(a,q)=>{
    const p=back(a,q),d=rearOf(p[0])-p[2]
    return [p[0],p[1]+high*(1-smooth(.022,reach,d))*smooth(0,.02,d)*(1-Math.abs(q)**10),p[2]]
  }
  const from=skin.find(spec.deck.from),rows=[from,...us.filter(a=>a>from+.02)]
  const mesh=sheet(rows,[0,.24,.48,.68,.83,.93,1],f,{up:true,uv}),on=lay(f)
  const as=us.filter(a=>a>=fine.lid-1e-6&&a<=L-TAIL+1e-6)
  const rim=rolled(as.map(a=>on(a,.9995)),as.map(a=>skin.row(a,fine.topRow(a))),{depth:.02})
  return merge(mesh,halved(rim))
}
