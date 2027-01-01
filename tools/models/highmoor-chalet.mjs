import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,face,prism,moulding,rod,beam,field,ball,hoop,dice,range,sides} from './hills-tools.mjs'

// What the chalets of Highmoor are made of: a ground floor of field stones under
// plaster, planks as thick as beams above it, a balcony of carved boards. Every
// function gives the plain shape for the far view and, with `fine`, the close-up.

// ---- the stone floor ----
export function stone(fine){
  const bag=new Bag(),w=9,h=2.7,z=.17,roll=dice(41)
  bag.put(F.OWN,box(0,h/2,0,w,h,.34)).put(F.WOOD,box(0,h-.09,z+.02,w+.04,.18,.1,'n'))
  if(!fine)return bag.put(F.STONE,box(0,.36,z+.02,w,.72,.06,'nb'),...sides.map(s=>box(s*(w/2-.21),h/2+.27,z+.012,.42,h-.9,.03,'nb')))
  let y=0
  for(const high of [.3,.25,.21]){
    for(let x=-w/2;x<w/2-.04;){
      let wide=.26+roll()*.5
      if(w/2-x-wide<.2)wide=w/2-x
      bag.put(F.STONE,field(x+wide/2,y+high/2,z,wide-.022,high-.02+roll()*.012,.03+roll()*.04,.045))
      x+=wide
    }
    y+=high
  }
  // The plaster is thin, and the larger stones look out of it.
  for(let i=0;i<24;i++){
    const wide=.18+roll()*.3
    bag.put(F.STONE,field((roll()-.5)*(w-1.6),.95+roll()*1.35,z-.004,wide,.1+roll()*.13,.014,.03))
  }
  for(const s of sides)for(let i=0,v=.78;v<h-.36;i++){
    const high=.22+roll()*.1,wide=i%2?.54:.33
    bag.put(F.STONE,field(s*(w/2-wide/2),v+high/2,z,wide-.02,high-.018,.03,.028))
    v+=high
  }
  return bag.put(F.GAP,...range(9,i=>box(-4+i,h-.09,z+.072,.035,.035,.003,'nlrtb')))
}

// ---- planks ----
export function logs(fine){
  const bag=new Bag(),w=9,h=2.6,z=.12,n=12,s=h/n
  if(!fine)return bag.put(F.OWN,box(0,h/2,0,w,h,.24)).put(F.WOOD,box(0,h-.12,z+.01,w,.22,.05,'nt'))
  bag.put(F.OWN,box(0,h/2,-.01,w,h,.2,'f'))
  for(let i=0;i<n;i++){
    const y=i*s
    bag.put(F.WOOD_TINT,moulding([[z-.035,y+s],[z,y+s-.022],[z+.013,y+s*.5],[z,y+.022],[z-.035,y]],-w/2,w/2))
  }
  // Heads of the joists that carry the floor above, and a carved band over them.
  bag.put(F.WOOD,box(0,h-.06,z+.012,w,.12,.05,'nt'))
  for(let i=0;i<36;i++){
    const x=-w/2+(i+.5)*w/36
    bag.put(F.WOOD,face([x-.11,h-.12,z+.03],[x,h-.25,z+.03],[x+.11,h-.12,z+.03]),face([x-.11,h-.12,z+.012],[x,h-.25,z+.012],[x,h-.25,z+.03],[x-.11,h-.12,z+.03]),
      face([x,h-.25,z+.012],[x+.11,h-.12,z+.012],[x+.11,h-.12,z+.03],[x,h-.25,z+.03]))
  }
  return bag
}
// Where two walls meet the planks cross and show their ends.
export function corner(fine){
  const bag=new Bag(),h=2.6,n=fine?12:4,s=h/n
  for(let i=0;i<n;i++){
    const y=(i+.5)*s,k=i%2
    bag.put(fine?F.WOOD_TINT:F.OWN,box(0,y,0,k?.5:.24,s-(fine?.022:0),k?.24:.5))
  }
  return bag
}
// A small heart is sawn out of the boards, as everywhere up here.
function heart(bag,x,y,z,r){
  const line=range(14,i=>{
    const t=i/14*Math.PI*2
    return [x+r*1.05*Math.sin(t)**3,y+r*(.81*Math.cos(t)-.31*Math.cos(2*t)-.12*Math.cos(3*t)-.06*Math.cos(4*t))]
  }).reverse()
  bag.put(F.GAP,prism(line,z,z+.002,'ns'))
}
// The triangle under the roof: upright boards behind a frame of beams.
export function gable(fine){
  const bag=new Bag(),w=9,h=2.2,z=.12,top=x=>h*(1-Math.abs(x)/(w/2))
  const frame=(z0,z1)=>sides.map(s=>prism(s>0?[[w/2-.75,0],[w/2,0],[0,h],[0,h-.32]]:[[-w/2,0],[-w/2+.75,0],[0,h-.32],[0,h]],z0,z1,'n'))
  if(!fine)return bag.put(F.OWN,prism([[-w/2,0],[w/2,0],[0,h]],-z,z)).put(F.WOOD,...frame(z,z+.05),box(0,.09,z+.03,w-.4,.18,.07,'n'))
  bag.put(F.OWN,prism([[-w/2,0],[w/2,0],[0,h]],-z,z-.03,'s'))
  const n=36,step=w/n
  for(let i=0;i<n;i++){
    const a=-w/2+i*step+.006,b=a+step-.012,out=z-.01+(i%2?.012:0)
    if(Math.max(top(a),top(b))<.06)continue
    bag.put(F.WOOD_TINT,prism([[a,0],[b,0],[b,Math.max(.01,top(b))],[a,Math.max(.01,top(a))]],out-.02,out,'n'))
  }
  bag.put(F.WOOD,...frame(z,z+.05),box(0,.09,z+.035,w-.4,.18,.08,'n'),box(0,1.12,z+.03,w*.46,.15,.07,'n'),box(0,1.62,z+.03,.16,.9,.07,'n'),
    ...sides.map(s=>beam([s*1.9,.18,z+.03],[s*.95,1.06,z+.03],.13,.07)))
  // The ends of the purlins, with their little roofs of board.
  for(const s of sides)for(const t of [.33,.72])bag.put(F.WOOD,box(s*w/2*t,top(w/2*t)-.36,z+.2,.2,.24,.44,'n'))
  for(const s of sides)for(const t of [.2,.42])heart(bag,s*w/2*t,.5+(.42-t),z+.004,.085)
  return bag
}

// ---- flowers ----
const outside=mesh=>{
  for(let i=0;i<mesh.v.length;i+=3){
    const [a,b,c]=mesh.v.slice(i,i+3)
    if(a[5]+a[4]*.4>=0)continue
    for(const v of new Set([a,b,c]))if(!v.turned){v[3]*=-1;v[4]*=-1;v[5]*=-1;v.turned=true}
    mesh.v[i+1]=c;mesh.v[i+2]=b
  }
  return mesh
}
// Geraniums that hang over the edge of a box from x0 to x1.
export function geraniums(bag,x0,x1,y,z,seed,fine,hang=.3){
  const roll=dice(seed),w=x1-x0
  if(!fine){
    const n=Math.max(2,Math.round(w/.42))
    bag.put(F.LEAF,box((x0+x1)/2,y+.02,z+.03,w,.2,.24,'nb'))
    return bag.put(F.RED,...range(n,i=>box(x0+(i+.5)*w/n,y+.06+(i%2)*.05,z+.07,w/n*.72,.17,.24,'nb')))
  }
  bag.put(F.WOOD,box((x0+x1)/2,y,z,w,.17,.2,'t')).put(F.SOIL,box((x0+x1)/2,y+.075,z,w-.03,.01,.17,'nlrb'))
  for(let i=0;i<Math.round(w*34);i++){
    const x=x0+roll()*w,t=roll(),low=y+.18-t*hang,out=z+.03+t*.15+roll()*.05,r=.05+roll()*.035,a=roll()*6.3,c=Math.cos(a)*r,d=Math.sin(a)*r
    bag.put(F.LEAF,outside(face([x-c,low-d*.6,out-.02],[x+d,low-c*.7,out+r*.5],[x+c,low+d*.6,out],[x-d,low+c*.7,out-r*.5])))
  }
  for(let i=0;i<Math.round(w*30);i++){
    const x=x0+roll()*w,t=roll(),up=y+.25-t*hang,out=z+.08+t*.17+roll()*.03,r=.032+roll()*.024,a=roll()*1.5
    bag.put(i%7===3?F.WHITE:F.RED,face(...range(5,k=>[x+Math.cos(a+k*1.2566)*r,up+Math.sin(a+k*1.2566)*r,out])),
      face([x-r,up+.004,out+r*.7],[x+r,up+.004,out+r*.7],[x+r,up+.012,out-r],[x-r,up+.012,out-r]))
  }
  return bag
}

// ---- a window with shutters and its box of flowers ----
export function window(fine){
  const bag=new Bag(),w=1,h=1.1
  if(!fine){
    bag.put(F.WHITE,box(0,0,.03,w+.16,h+.16,.06,'n')).put(F.WINDOW,box(0,0,.064,w-.06,h-.06,.004,'nlrtb')).put(F.WHITE,box(0,0,.068,.05,h,.008,'ntb'),box(0,.12,.068,w,.04,.008,'nlr'))
    bag.put(F.TINT,...sides.map(s=>box(s*(w/2+.32),0,.03,.44,h+.1,.05,'n'))).put(F.CREAM,...sides.map(s=>box(s*(w/2+.32),0,.057,.2,.2,.004,'nlrtb')))
    return geraniums(bag,-w/2-.05,w/2+.05,-h/2-.14,.14,5,false)
  }
  // A frame of wood, two leaves with six panes each.
  for(const s of sides)bag.put(F.WOOD,box(s*(w/2+.045),0,.035,.09,h+.12,.07,'n'))
  bag.put(F.WOOD,box(0,-h/2-.04,.06,w+.3,.07,.12,'n'),prism([[-w/2-.16,h/2+.03],[w/2+.16,h/2+.03],[w/2+.16,h/2+.13],[0,h/2+.22],[-w/2-.16,h/2+.13]],0,.09,'n'))
  heart(bag,0,h/2+.115,.0915,.04)
  for(const s of sides){
    const x=s*w/4,u=w/2-.02
    for(const e of sides)bag.put(F.WHITE,box(x+e*(u/2-.026),0,.03,.052,h-.02,.04,'n'))
    bag.put(F.WHITE,box(x,-h/2+.04,.03,u-.1,.06,.04,'n'),box(x,h/2-.035,.03,u-.1,.05,.04,'n'),...[-.17,.18].map(y=>box(x,y,.026,u-.1,.024,.028,'nlr')),box(x,0,.026,.022,h-.1,.026,'ntb'))
    bag.put(F.WINDOW,face([x-u/2+.05,-h/2+.05,.014],[x+u/2-.05,-h/2+.05,.014],[x+u/2-.05,h/2-.05,.014],[x-u/2+.05,h/2-.05,.014]))
    // Lace in the upper half, held to the side.
    bag.put(F.WHITE,...range(5,i=>face([x-u/2+.05+i*.075,.02+Math.abs(i-2)*-.05,.0165],[x-u/2+.125+i*.075,.02+Math.abs(i-1)*-.05,.0165],[x-u/2+.125+i*.075,h/2-.06,.0165],[x-u/2+.05+i*.075,h/2-.06,.0165])))
    // The shutter: three boards, two battens, a painted lozenge and its hinges.
    const c=s*(w/2+.33)
    bag.put(F.TINT,box(c,0,.035,.44,h+.12,.026,'n'),...[-.36,.36].map(y=>box(c,y,.056,.42,.09,.018,'n'))).put(F.GAP,...sides.map(e=>box(c+e*.073,0,.0485,.008,h+.1,.002,'nlrtb')))
    bag.put(F.CREAM,prism([[c-.12,0],[c,-.2],[c+.12,0],[c,.2]],.048,.054,'n')).put(F.TINT,prism([[c-.07,0],[c,-.12],[c+.07,0],[c,.12]],.054,.058,'n'))
    bag.put(F.BLACK,...[-.36,.36].map(y=>box(c-s*.1,y,.068,.24,.028,.008,'n')))
  }
  for(const s of sides)bag.put(F.BLACK,rod([s*.4,-h/2-.1,.0],[s*.4,-h/2-.27,.2],.009,4))
  return geraniums(bag,-w/2-.05,w/2+.05,-h/2-.16,.16,5,true)
}
// A door of boards in a frame of stone, with a round head and a lamp beside it.
export function door(fine){
  const bag=new Bag(),w=1.1,h=2.1
  if(!fine)return bag.put(F.STONE,box(0,h/2+.08,.05,w+.44,h+.36,.1,'nb')).put(F.TINT,box(0,h/2,.08,w,h,.06,'nb')).put(F.WINDOW,box(0,1.6,.112,.5,.42,.004,'nlrtb'))
    .put(F.LAMP,box(-.95,1.95,.18,.12,.2,.12)).put(F.STONE,box(0,.05,.35,w+.7,.12,.7,'nb'))
  const arc=(r,from=0,to=Math.PI,n=9)=>range(n,i=>[Math.cos(from+(to-from)*i/(n-1))*r,h-.42+Math.sin(from+(to-from)*i/(n-1))*r*.72])
  const inner=arc(w/2),outer=arc(w/2+.24)
  for(let i=0;i<8;i++){
    const [a,b]=inner[i],[c,d]=inner[i+1],[e,f]=outer[i+1],[g,k]=outer[i]
    bag.put(F.STONE,face([a,b,.12],[g,k,.12],[e,f,.12],[c,d,.12]),face([a,b,0],[a,b,.12],[c,d,.12],[c,d,0]),face([g,k,.12],[g,k,0],[e,f,0],[e,f,.12]))
  }
  for(const s of sides)for(let i=0;i<5;i++)bag.put(F.STONE,box(s*(w/2+(i%2?.12:.15)),(i+.5)*(h-.42)/5,.06,i%2?.24:.3,(h-.42)/5-.012,.12,'n'))
  bag.put(F.TINT,prism([[-w/2,0],[w/2,0],...inner],.0,.05,'ns'))
  for(let i=1;i<7;i++)bag.put(F.GAP,box(-w/2+i*w/7,(h-.3)/2,.0512,.008,h-.36,.001,'nlrtb'))
  // A diamond of battens around a small pane.
  bag.put(F.WOOD,...[.28,1.12].map(y=>box(0,y,.062,w-.08,.12,.024,'n'))).put(F.WINDOW,box(0,1.55,.053,.4,.42,.003,'nlrtb')).put(F.WOOD,...sides.map(s=>box(s*.22,1.55,.062,.05,.5,.024,'n')),...sides.map(s=>box(0,1.55+s*.23,.062,.44,.05,.024,'n')),box(0,1.55,.06,.03,.42,.018,'n'),box(0,1.55,.06,.4,.03,.018,'n'))
  for(const y of [.28,1.12])bag.put(F.BLACK,box(-.2,y,.077,.62,.045,.008,'n'))
  bag.put(F.BLACK,box(w/2-.12,.98,.062,.05,.24,.016,'n'),rod([w/2-.12,1.0,.07],[w/2-.12,1.0,.12],.01,5),rod([w/2-.12,1.0,.12],[w/2-.26,1.0,.12],.011,5))
  // The lamp on its bracket, a step, a wreath of twigs.
  bag.put(F.BLACK,rod([-.95,2.12,0],[-.95,2.12,.26],.012,5),box(-.95,2.08,.24,.2,.03,.2),box(-.95,1.83,.24,.16,.025,.16),...sides.flatMap(a=>sides.map(b=>box(-.95+a*.066,1.95,.24+b*.066,.012,.23,.012))))
    .put(F.LAMP,box(-.95,1.93,.24,.06,.15,.06)).put(F.STONE,box(0,.03,.36,w+.8,.14,.72,'nb'),box(0,-.05,.86,w+1.1,.1,.4,'nb')).put(F.LEAF,hoop(0,1.55,.1,.24,.035,14,5)).put(F.RED,...range(5,i=>ball(Math.sin(i*1.257)*.24,1.55+Math.cos(i*1.257)*.24,.13,.022,5,3)))
  return bag
}

// ---- the balcony ----
// Its floor is y=0. The posts carry the roof that reaches over it.
// `high` is the height of its posts, which carry the edge of the roof or the
// next balcony, `beds` the middles of the boxes with flowers.
export function balcony(fine,{w=8.6,high=2.3,posts=[-w/2+.09,-w/6,w/6,w/2-.09],beds=[-2.86,0,2.86]}={}){
  const bag=new Bag(),d=1.3,edge=d-.07,gaps=Math.round(w/.43),beams=Math.max(3,Math.round(w/1.75))
  bag.put(F.WOOD,box(0,-.05,d/2,w,.1,d,'n'))
  for(const x of posts)bag.put(F.WOOD_TINT,box(x,high/2-.02,edge,.15,high,.15,'b'))
  if(!fine){
    bag.put(F.OWN,box(0,.52,edge,w,.86,.06),...sides.map(s=>box(s*(w/2-.03),.52,d/2,.06,.86,d-.1)))
    bag.put(F.WOOD,box(0,.98,edge,w+.06,.09,.13)).put(F.GAP,...range(gaps,i=>box(-w/2+(i+.5)*w/gaps,.5,edge+.0315,.09,.44,.002,'nlrtb')))
    for(const x of beds)geraniums(bag,x-1.15,x+1.15,.86,d+.12,3,false)
    return bag.put(F.WOOD,...range(beams,i=>box(-w/2+.4+i*(w-.8)/(beams-1),-.18,d*.45,.16,.18,d*.9,'n')))
  }
  for(let i=0;i<gaps;i++)bag.put(F.GAP,box(-w/2+(i+.5)*w/gaps,.0015,d/2,.012,.001,d-.02,'nlrbf'))
  // Beams out of the wall with braces under them.
  for(let i=0;i<beams;i++){
    const x=-w/2+.4+i*(w-.8)/(beams-1)
    bag.put(F.WOOD,box(x,-.19,d*.5-.02,.16,.18,d,'n'),beam([x,-.95,.02],[x,-.27,.92],.12,.12))
  }
  // Boards with a waist: two broad ends, a narrow middle, a round hole between two.
  const board=(put,n,long)=>{
    const p=long/n
    for(let i=0;i<n;i++){
      const x=-long/2+(i+.5)*p,k=p*.93
      put(F.WOOD_TINT,box(x,.24,0,k,.2,.034),box(x,.52,0,k*.46,.36,.034,'tb'),box(x,.8,0,k,.2,.034),box(x,.385,0,k*.74,.09,.034),box(x,.655,0,k*.74,.09,.034))
    }
    put(F.WOOD,box(0,.1,0,long,.08,.09),box(0,.99,0,long+.04,.075,.15),box(0,.92,0,long,.06,.08))
  }
  board((f,...m)=>bag.put(f,...m.map(a=>a.moved(0,0,edge))),Math.round(w/.195),w-.1)
  for(const s of sides)board((f,...m)=>bag.put(f,...m.map(a=>a.turned(1,Math.PI/2).moved(s*(w/2-.07),0,d/2-.05))),6,d-.16)
  for(const x of posts)for(const s of sides)if(Math.abs(x+s*.6)<w/2)bag.put(F.WOOD,beam([x,high-.68,edge],[x+s*.5,high-.1,edge],.09,.09))
  bag.put(F.WOOD,box(0,high-.02,edge,w>6?w+.3:w,.16,.18))
  for(const x of beds)geraniums(bag,x-1.2,x+1.2,.84,d+.1,Math.round(x*10)+61,true,.38)
  return bag
}

// ---- firewood under its own little roof ----
export function firewood(fine){
  const bag=new Bag(),w=2.4,h=1.5,d=.5,roll=dice(19)
  for(const s of sides)bag.put(F.WOOD,box(s*(w/2-.04),h/2-.05,d/2,.08,h-.1,d,'n'))
  bag.put(F.WOOD,box(0,.04,d/2,w,.08,d,'n'),beam([0,h+.06,0],[0,h-.1,d+.16],w+.3,.05))
  if(!fine){
    bag.put(F.WOOD,box(0,h/2-.06,d/2-.04,w-.16,h-.26,d-.08,'n'))
    return bag.put(F.CREAM,...range(24,i=>box(-w/2+.2+(i%8)*.285,.25+Math.floor(i/8)*.4+(i%2)*.08,d-.045,.17,.17,.02,'nlrtb')))
  }
  bag.put(F.GAP,box(0,h/2-.06,.1,w-.16,h-.26,.02,'nlrtb'))
  for(let row=0,y=.16;y<h-.26;row++,y+=.125)for(let x=-w/2+.13+(row%2)*.07;x<w/2-.1;x+=.142){
    const r=.058+roll()*.012,z=d-.03+roll()*.05,n=5+Math.floor(roll()*3),t=roll()*6,cx=x+(roll()-.5)*.015
    const ring=range(n,i=>[cx+Math.cos(t+i/n*6.283)*r,y+Math.sin(t+i/n*6.283)*r])
    bag.put(F.CREAM,prism(ring,z-.001,z,'ns')).put(F.WOOD,prism(ring,z-.26,z,'nf'))
  }
  return bag
}
