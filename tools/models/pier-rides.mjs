import {F,TAU,at,ball,bear,both,bulb,bulbs,bx,cloth,each,egg,framed,gather,kit,panel,pipe,rod,sheet,spin,steps,nut,course,slab} from './pier-tools.mjs'
import {star} from './pier-stalls.mjs'

// The carousel with its horses, the tea cups, chairs and seats of the other rides.
const limb=(f,points,r,n=8,{fine=3,...o}={})=>{const path=kit.curve(points,fine);return pipe(f,path,t=>{const k=t*(r.length-1),i=Math.min(r.length-2,Math.floor(k));return r[i]+(r[i+1]-r[i])*(k-i)},n,{caps:'round',...o})}
const around=(a,r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r]

// ---- A galloper, carved and lacquered. Its feet are above y=0, it looks along -z.
export function mare(){
  const s=[]
  s.push(...limb(F.OWN,[[0,.99,.66],[0,1.01,.5],[0,.97,.22],[0,.95,-.06],[0,.99,-.32],[0,1.06,-.44]],[.1,.215,.235,.23,.235,.15],14),
    ...limb(F.OWN,[[0,1.02,-.3],[0,1.18,-.46],[0,1.4,-.6],[0,1.58,-.7],[0,1.63,-.76]],[.2,.185,.14,.115,.09],12,{flat:1.18}),
    ...limb(F.OWN,[[0,1.65,-.7],[0,1.6,-.83],[0,1.5,-.98],[0,1.4,-1.09],[0,1.355,-1.135]],[.075,.112,.082,.068,.04],12,{flat:1.12}))
  s.push(...both([...egg(F.OWN,.13,.2,.17,[.05,1.54,-.8],1,8,5),...egg(F.OWN,.2,.34,.34,[.11,1.0,.5],1,9,6),...egg(F.OWN,.17,.32,.26,[.11,.98,-.34],1,8,6),
    // An eye with its lid, a nostril, an ear.
    ...egg(F.WHITE,.03,.045,.055,[.09,1.585,-.86],1,7,4),...egg(F.BLACK,.024,.034,.04,[.1,1.583,-.863],1,6,4),...egg(F.BLACK,.012,.03,.02,[.046,1.415,-1.125],1,5,3),
    ...limb(F.OWN,[[.05,1.68,-.72],[.07,1.77,-.735],[.062,1.83,-.75]],[.036,.032,.004],4,{flat:.6,fine:2,caps:false})]),
    ...pipe(F.RED,[[-.04,1.375,-1.13],[0,1.365,-1.15],[.04,1.375,-1.13]],.009,5))
  // The legs in full flight, with knees, fetlocks and shod hooves.
  const leg=(points,r)=>{const e=points.at(-1),p=points.at(-2),d=kit.minus(e,p);return [...limb(F.OWN,points,r,7,{fine:2,caps:false}),...kit.place([[F.BLACK,kit.turn([[.04,-.03],[.052,.0],[.064,.075]],9)],[F.BRASS,kit.turn([[.066,.075],[.066,.09],[0,.09]],9)]],{at:e,out:d})]}
  for(const k of [-1,1])s.push(...leg([[k*.12,.9,-.36],[k*.135,.72,-.56],[k*.135,.6,-.64],[k*.13,.46,-.5],[k*.13,.4,-.46],[k*.13,.31,-.52]],[.095,.066,.056,.037,.04,.043]),
    ...leg([[k*.12,.92,.44],[k*.14,.7,.5],[k*.14,.56,.58],[k*.14,.46,.74],[k*.14,.4,.79],[k*.14,.28,.82]],[.125,.088,.056,.042,.04,.043]))
  // Mane, forelock and tail in carved locks.
  s.push(...each(10,i=>{const t=i/9,p=[0,1.17+.52*t,-.36-.32*t],w=(i%2?1:-1);return limb(F.CREAM,[[0,p[1]+.06,p[2]+.02],[w*.07,p[1]+.05,p[2]+.05],[w*.115,p[1]-.05,p[2]+.05+.02*(i%3)],[w*.12,p[1]-.16,p[2]+.11],[w*.09,p[1]-.2,p[2]+.16]],[.034,.044,.04,.026,.004],5,{flat:.7,fine:2,caps:false})}),
    ...both(limb(F.CREAM,[[0,1.74,-.73],[.03,1.72,-.82],[.05,1.62,-.89],[.035,1.56,-.92]],[.022,.026,.018,.004],4,{fine:2,caps:false})),
    ...each(6,i=>{const a=i*2.4,r=.035*Math.sqrt(i/6);return limb(F.CREAM,[[r*Math.cos(a),1.04,.66],[r*Math.cos(a)*1.6,1.06+r*Math.sin(a),.8],[r*Math.cos(a)*2.4,.9+r*Math.sin(a),.94],[r*Math.cos(a)*2.2,.68,.95+r*Math.sin(a)*1.6],[r*Math.cos(a)*1.2,.5+.03*(i%4),.9+.05*Math.sin(a)]],[.036,.042,.042,.032,.004],5,{fine:2,caps:false})}))
  return gather(s)
}
const jewel=(f,p,out,r=.018)=>kit.place([[F.BRASS,kit.disc(r*1.4,0,.006,7,0)],[f,kit.dome(r,r*.7,6,2,.005)]],{at:p,out})
export function tack(){
  const s=[],wrap=(a,b,z0,z1,r,f)=>[f,sheet(steps(a,b,12),steps(0,1,z1-z0>.1?3:1),(u,v)=>[Math.sin(u)*r,.965+Math.cos(u)*r,z0+(z1-z0)*v],{flip:true})]
  // A blanket with a gilt border, a skirt and a deep saddle.
  s.push(wrap(-1.75,1.75,-.2,.4,.246,F.TINT),wrap(-1.8,1.8,-.215,-.185,.25,F.YELLOW),wrap(-1.8,1.8,.385,.415,.25,F.YELLOW),...both(each(9,i=>{const z=-.18+i*.07;return rod(F.YELLOW,[.243,.93,z],[.25,.85+.012*(i%2),z],.0095,3)})),
    ...both([[F.YELLOW,sheet([0,1],steps(-.2,.4,8),(u,v)=>[.2465,.918+u*.026,v])]]))
  s.push(...egg(F.LEATHER,.32,.13,.5,[0,1.22,.08],.8,12,6),...egg(F.LEATHER,.3,.16,.1,[0,1.29,.3],.7,10,5),...egg(F.LEATHER,.12,.16,.1,[0,1.28,-.14],.8,8,5),...pipe(F.BRASS,kit.curve([[-.14,1.28,.33],[-.09,1.36,.335],[0,1.38,.34],[.09,1.36,.335],[.14,1.28,.33]],3),.012,5),
    ...both([...pipe(F.LEATHER,[[.17,1.2,.02],[.245,1.05,-.02],[.262,.84,-.04]],.016,6,{flat:.4}),...pipe(F.BRASS,kit.curve([[.262,.84,-.04],[.262,.78,-.1],[.262,.73,-.1],[.262,.73,.02],[.262,.78,.02],[.262,.84,-.04]],2),.009,4)]))
  // Breast strap, crupper and bridle, all set with glass.
  s.push(...both(pipe(F.TINT,kit.curve([[.235,1.0,-.2],[.232,.98,-.36],[.14,.96,-.55],[0,.945,-.6]],3),.018,5,{flat:.5})),...both(pipe(F.TINT,kit.curve([[.22,1.08,.42],[.2,1.09,.6],[.05,1.08,.72]],3),.015,5,{flat:.5})),
    ...both([...jewel(F.RED,[.236,.985,-.33],[1,0,-.3]),...jewel(F.BLUE,[.175,.965,-.51],[.8,0,-.6]),...jewel(F.YELLOW,[.222,1.085,.52],[1,.1,.2]),...jewel(F.RED,[.135,1.6,-.79],[1,.2,0],.013)]),...jewel(F.YELLOW,[0,.95,-.625],[0,0,-1],.03))
  s.push(...both([...pipe(F.TINT,kit.curve([[.01,1.76,-.7],[.105,1.68,-.72],[.118,1.55,-.8],[.08,1.44,-1.01]],2),.011,4),...pipe(F.TINT,kit.curve([[.0,1.53,-1.0],[.06,1.5,-1.02],[.077,1.43,-1.03]],2),.01,4),...pipe(F.TINT,kit.curve([[.0,1.71,-.84],[.08,1.68,-.79],[.105,1.67,-.74]],2),.01,4),
    ...pipe(F.BRASS,kit.arc(.026,0,TAU,8).slice(0,-1).map(([a,b])=>[.084,1.425+a,-1.03+b]),.006,5,{closed:true}),...pipe(F.TINT,kit.curve([[.09,1.42,-1.02],[.17,1.33,-.75],[.16,1.34,-.45],[.06,1.36,-.2]],3),.009,4)]))
  // Roses along the neck.
  s.push(...each(5,i=>{const t=i/4;return [[1,1],[-1,1]].flatMap(([k])=>[...egg([F.RED,F.WHITE,F.YELLOW][i%3],.075,.07,.075,[k*(.19-.05*t),1.08+.36*t,-.42-.17*t],1,6,3),...egg(F.GREEN,.05,.09,.03,[k*(.2-.05*t),1.03+.36*t,-.39-.17*t],1,4,3)])}))
  return gather(s)
}
// The pole through a horse: a twist of brass, a grip and two foot rests. 3.7 m.
export function pole(){
  const twist=sheet(steps(0,TAU,9),steps(-1.85,1.85,26),(a,y)=>{const r=.025+.005*Math.cos(a*3-y*9);return [Math.sin(a)*r,y,Math.cos(a)*r]},{flip:false})
  return gather([[F.BRASS,twist],...spin(F.BRASS,[[.028,-.62],[.05,-.58],[.05,-.5],[.028,-.46]],8),...rod(F.BRASS,[-.17,-.93,0],[.17,-.93,0],.016,6),...both(ball(F.BRASS,.026,[.17,-.93,0],6,4))])
}
// ---- The house of the carousel. y=0 is the ground.
export function carouselBase(){
  const s=[]
  s.push(...spin(F.CREAM,[[6.7,0],[6.7,.1],[6.62,.13],[6.62,.4],[6.7,.43],[6.72,.5],[6.6,.5]],72),...spin(F.TINT,[[6.86,.47],[6.88,.5],[6.86,.555],[6.1,.56]],72))
  s.push(...each(16,i=>{const a=(i+.5)/16*TAU;return kit.place([...panel(F.TINT,1.35,.2,0,.018),...framed(F.YELLOW,1.35,.2,.02,0,.024),...at(star(F.YELLOW,.07,.018,.03,8,.45,0),0,0,0),...both(at(star(F.CREAM,.045,.018,.028,4,.45,0),.42,0,0))],{at:around(a,6.625,.265),out:around(a,1,0)})}))
  // Two steps with treads all round, and a ring of studs.
  s.push(...each(8,i=>{const a=i/8*TAU;return kit.place([...bx(F.WOOD,1.7,.05,.4,0,.24,.2,{bevel:.012}),...bx(F.CREAM,1.6,.2,.34,0,.11,.17),...each(3,k=>slab(F.BRASS,1.66,.008,.03,0,.268,.08+k*.11))],{at:around(a,6.7,0),out:around(a,1,0)})}))
  return gather(s)
}
export function carouselColumn(){
  const s=[],n=12
  for(let i=0;i<n;i++){
    // A mirror in a gilt frame, a painted panel below it, a cherub's shell on top.
    const a=(i+.5)/n*TAU,w=.5
    s.push(...kit.place([...panel(F.CHROME,w,2,0,.01).flatMap(m=>at([m],0,3.1,0)),...at(framed(F.BRASS,w,2,.055,0,.05),0,3.1,0),...at(panel(F.RED,w,.92,0,.012),0,1.35,0),...at(framed(F.BRASS,w,.92,.045,0,.035),0,1.35,0),...at(star(F.YELLOW,.17,.012,.04,8,.5,0),0,1.35,0),...at(star(F.CREAM,.085,.03,.055,6,.5,0),0,1.35,0),
      ...at([[F.BRASS,kit.plate(Array.from({length:13},(_,k)=>{const b=Math.PI*k/12;return [Math.cos(b)*.24*(k%2?.86:1),Math.sin(b)*.2*(k%2?.86:1)]}),{z1:.05,bevel:.012})]],0,4.17,0)],{at:around(a,1.13,0),out:around(a,1,0)}))
    const b=i/n*TAU
    s.push(...spin(F.TINT,[[.07,.6],[.07,.75],[.045,.8],[.045,4.2],[.075,4.3],[.075,4.42]],9,around(b,1.2,0)),...ball(F.BRASS,.06,around(b,1.2,4.5),7,4),...bulbs(3,.034,k=>around(b,1.255,1.4+k*1.1),()=>around(b,1,0)))
  }
  s.push(...spin(F.CREAM,[[1.12,.5],[1.12,4.6]],36),...spin(F.TINT,[[1.3,.52],[1.32,.56],[1.32,.7],[1.24,.78]],36),...spin(F.TINT,[[1.2,4.38],[1.42,4.5],[1.46,4.62],[1.42,4.74],[1.1,4.76]],36),...spin(F.BRASS,[[1.43,4.52],[1.5,4.56],[1.5,4.6],[1.45,4.62]],36))
  return gather(s)
}
export function carouselRoof(){
  const s=[],n=12
  // Canvas on its ribs, seen from outside and from below, and the sweeps that bear it.
  const f=(u,v)=>{const a=(u-1/24)*TAU,r=.7+5.95*v,k=Math.abs(Math.sin(u*Math.PI*n)),y=7.35-2.32*Math.max(0,v)**.94-.1*k*Math.sin(v*Math.PI);return around(a,r,y)}
  s.push(...cloth(n,[F.OWN,F.CREAM],f,{across:4,down:6,flip:false,thick:.02}))
  for(let i=0;i<n;i++){
    const a=(i-.5)/n*TAU,b=i/n*TAU,along=t=>around(a,.7+5.9*t,7.31-2.32*t**.94)
    s.push(...pipe(F.CREAM,steps(0,1,8).map(along),.045,7),...rod(F.WOOD,around(a,1.2,4.85),around(a,6.5,4.95),.055,7),...rod(F.STEEL,around(a,2.6,4.86),around(a,3.1,6.3),.016,5),...rod(F.STEEL,around(a,4.7,4.9),around(a,4.9,5.62),.016,5))
    // A rounding board: a mirror between gilt scrolls, a scalloped foot, bulbs.
    const w=3.42,scallop=[...Array.from({length:19},(_,k)=>{const t=k/18;return [w*(t-.5),-.42-.13*Math.abs(Math.sin(t*Math.PI*6))]}),...Array.from({length:7},(_,k)=>{const t=1-k/6;return [w*(t-.5),.36+.12*Math.sin(t*Math.PI)]})]
    s.push(...kit.place([[i%2?F.CREAM:F.YELLOW,kit.plate(scallop,{z0:-.04,z1:.03,back:true})],[F.CHROME,kit.plate(kit.oval(.86,.46,1,18),{z0:.03,z1:.045})],[F.BRASS,kit.border(kit.oval(1.02,.6,1,18),kit.oval(.86,.46,1,18),{z0:.03,z1:.075,bevel:.018})],
      ...both([...pipe(F.BRASS,Array.from({length:13},(_,k)=>{const t=k/12,q=.22*(1-t*.82),c=t*8.6;return [1.02-Math.cos(c)*q,-.02+Math.sin(c)*q,.05]}),.021,3),...pipe(F.BRASS,Array.from({length:9},(_,k)=>{const t=k/8,q=.13*(1-t*.8),c=t*7;return [1.42-Math.cos(c)*q,.1+Math.sin(c)*q,.05]}),.016,3),...at(star(F.RED,.09,.03,.06,5,.55,0),1.45,-.24,0),...at(star(F.TINT,.07,.03,.06,5,.55,0),.66,-.27,0)]),
      ...bulbs(5,.046,k=>[(k-2)*.64,.33+.1*Math.sin((k+.5)/5*Math.PI),.03]),...bulbs(5,.046,k=>[(k-2)*.64,-.4,.03])],{at:around(b,6.5,4.72),out:around(b,1,0)}))
    s.push(...kit.place([...bx(F.BRASS,.14,1.05,.1,0,0,0,{bevel:.03}),...ball(F.BRASS,.09,[0,.6,0],8,5),...at(star(F.RED,.06,.05,.075,5,.6,0),0,.1,0)],{at:around(a,6.74,4.75),out:around(a,1,0)}))
  }
  // The lantern on top.
  s.push(...spin(F.TINT,[[1.25,7],[1.3,7.05],[1.2,7.12],[1.2,7.95],[1.32,8.04],[1.34,8.12]],36),...each(12,i=>{const a=i/12*TAU;return kit.place([...panel(F.CHROME,.4,.56,0,.012,.03),...framed(F.BRASS,.4,.56,.035,0,.03)],{at:around(a,1.17,7.54),out:around(a,1,0)})}),
    ...each(12,i=>{const g=(u,v)=>{const a=(i+u)/12*TAU,r=1.45*Math.max(0,1-v)**1.25+.05;return around(a,r,8.05+1.3*v)};return [[i%2?F.CREAM:F.YELLOW,sheet(steps(0,1,3),steps(0,1,8),g)]]}),...spin(F.BRASS,[[.09,9.3],[.14,9.38],[.05,9.48],[.03,9.6],[.03,10.5],[0,10.52]],12),...ball(F.BRASS,.1,[0,9.62,0],10,7),...bulbs(12,.04,i=>around(i/12*TAU,1.42,8.08),i=>around(i/12*TAU,1,-.2)))
  s.push([F.OWN,sheet(steps(0,1,9),steps(0,1,5),(u,v)=>[.03+u*.8,10.45-v*.45*(1-u*.35)-u*.08,.06*Math.sin(u*6)])],[F.OWN,sheet(steps(0,1,9),steps(0,1,5),(u,v)=>[.03+u*.8,10.45-v*.45*(1-u*.35)-u*.08,.06*Math.sin(u*6)-.004],{flip:true})])
  return gather(s)
}
// The floor that turns: boards from the hub to the rim, brass bands, a lit edge. y=0 is
// the top of the plain disc.
export const turntable=(R,hub)=>()=>{
  const s=[],n=Math.round(R*10)
  s.push(...each(n,i=>{const a=(i+.5)/n*TAU,cut=hub+(R-hub)*(.42+.25*((i*5)%7)/7);return [[hub,cut],[cut,R-.12]].map(([p,q])=>{const w0=TAU*p/n-.008,w1=TAU*q/n-.008,o=[[-w0/2,p],[w0/2,p],[w1/2,q],[-w1/2,q]];return kit.place([[F.WOOD,kit.plate(o.map(([x,y])=>[x,y]),{z0:-.02,z1:.012,bevel:.004})]],{yaw:0,at:[0,0,0],out:[0,1,0],up:around(a,1,0)})[0]})}))
  s.push(...spin(F.GAP,[[R-.05,-.0],[hub,0]],48),...spin(F.TINT,[[R+.04,-.16],[R+.06,-.12],[R+.06,-.02],[R+.03,.02],[R-.12,.022]],64),...spin(F.BRASS,[[R-.13,.02],[R-.15,.026],[R-.18,.026],[R-.2,.01]],64),...bulbs(24,.036,i=>around(i/24*TAU,R+.055,-.07),i=>around(i/24*TAU,1,0)))
  return gather(s)
}
// ---- Tea cups. The origin is the middle of the cup, 0.45 m above its saucer.
const flower=(f,r)=>[...each(6,i=>[[f,kit.dome(r*.42,r*.18,6,1).moved(Math.cos(i*TAU/6)*r*.55,Math.sin(i*TAU/6)*r*.55,0)]]),[F.YELLOW,kit.dome(r*.3,r*.3,7,2)]]
export function cup(){
  const s=[],R=.95,wall=[[.5,-.4],[.62,-.38],[.78,-.24],[.88,-.02],[.94,.24],[1.0,.44],[1.01,.47]]
  s.push(...spin(F.CREAM,[[0,-.44],[1.0,-.44],[1.16,-.4],[1.18,-.385],[1.0,-.41],[.5,-.42]],32),...spin(F.TINT,wall,34),...spin(F.CREAM,wall.map(([r,y])=>[r-.045,y+.02]),30,[0,0,0],{inward:true}),...spin(F.BRASS,[[1.0,.45],[1.02,.47],[1.0,.495],[.965,.49],[.955,.46]],34),...spin(F.BRASS,[[.945,.27],[.962,.285],[.965,.31]],34),...spin(F.BRASS,[[.5,-.41],[.56,-.4],[.56,-.37],[.62,-.37]],28))
  // Garlands of flowers, an ear to hold it by, a door with a chain.
  s.push(...each(10,i=>{const a=(i+.5)/10*TAU;return kit.place(flower(i%2?F.CREAM:F.WHITE,.12),{at:around(a,.915,.1),out:around(a,1,-.25)})}),...each(20,i=>{const a=(i+.25)/20*TAU;return kit.place(egg(F.GREEN,.11,.04,.012,[0,0,0],1,6,3),{at:around(a,.915,.1),out:around(a,1,-.25),roll:i%2?.5:-.5})}),
    ...pipe(F.TINT,kit.curve([[.93,.3,0],[1.16,.36,0],[1.34,.22,0],[1.32,-.02,0],[1.1,-.16,0],[.84,-.14,0]],4),.055,9),...pipe(F.BRASS,kit.curve([[.98,.375,0],[1.17,.42,0],[1.4,.26,0],[1.385,-.05,0]],3),.012,4))
  // A round bench with buttoned cushions and the wheel in the middle.
  s.push(...each(9,i=>{const a=(i+.7)/10*TAU,b=a+TAU/10-.02,f=(u,v)=>{const w=a+(b-a)*u,p=[[.5,-.02],[.47,.02],[.5,.055],[.66,.065],[.82,.06],[.87,.05]],[r,y]=course(p,v);return around(w,r,y+.014*Math.sin(u*Math.PI))},g=(u,v)=>around(a+(b-a)*u,.93-.07*Math.sin(Math.PI*Math.min(1,v+.08))**.7,.07+.34*v);return [[F.RED,sheet(steps(0,1,5),steps(0,1,8),f,{up:true})],[F.RED,sheet(steps(0,1,5),steps(0,1,6),g,{flip:true})]]}),
    ...spin(F.WOOD,[[.5,-.02],[.5,-.38]],32,[0,0,0],{inward:true}),...spin(F.CARPET,[[.6,-.37],[0,-.37]],28))
  s.push(...spin(F.CHROME,[[.12,-.37],[.07,-.3],[.05,-.2],[.05,.42],[.1,.47],[.06,.53],[0,.54]],16),...pipe(F.CHROME,kit.arc(.27,0,TAU,20).slice(0,-1).map(([x,z])=>[x,.5,z]),.02,6,{closed:true}),...each(5,i=>rod(F.CHROME,[0,.48,0],around(i*TAU/5,.27,.5),.013,6)))
  return gather(s)
}
export function pot(){
  const s=[],belly=[[.5,.95],[.62,.92],[.8,1.0],[1.1,1.25],[1.25,1.6],[1.24,1.95],[1.05,2.35],[.78,2.62],[.66,2.7],[.66,2.76]]
  s.push(...spin(F.WHITE,[[1.0,.36],[1.02,.42],[.8,.55],[.66,.8],[.7,.96]],40),...spin(F.TINT,belly,36),...spin(F.BRASS,[[.66,2.74],[.74,2.78],[.74,2.83],[.66,2.86]],36),...spin(F.TINT,[[.68,2.84],[.6,2.96],[.36,3.08],[.14,3.13]],36),...spin(F.BRASS,[[.14,3.12],[.08,3.18],[.17,3.3],[.15,3.42],[0,3.47]],18),...spin(F.BRASS,[[1.235,1.5],[1.262,1.52],[1.262,1.55],[1.24,1.57]],36),...spin(F.BRASS,[[1.2,2.08],[1.215,2.1],[1.19,2.14]],36))
  s.push(...limb(F.TINT,[[1.05,1.35,0],[1.45,1.5,0],[1.72,1.95,0],[1.86,2.42,0],[2.08,2.62,0]],[.26,.2,.14,.105,.1],16),...kit.place([[F.BRASS,kit.turn([[.1,-.03],[.125,0],[.1,.03]],16)],[F.GAP,kit.disc(.085,0,.012,14)]],{at:[2.1,2.635,0],out:[.8,.6,0]}),...limb(F.TINT,[[-1.0,2.35,0],[-1.5,2.55,0],[-1.98,2.2,0],[-1.9,1.6,0],[-1.45,1.25,0],[-1.05,1.3,0]],[.1,.1,.095,.09,.085,.09],14))
  s.push(...each(9,i=>{const a=(i+.5)/9*TAU;return kit.place([...flower(i%2?F.RED:F.WHITE,.24),...each(4,k=>kit.place(egg(F.GREEN,.24,.09,.02,[.3,0,0],1,6,2),{roll:k*TAU/4+.4}))],{at:around(a,1.255,1.8),out:around(a,1,.12)})}),...bulbs(18,.045,i=>around(i/18*TAU,1.262,1.535),i=>around(i/18*TAU,1,-.1)))
  return gather(s)
}
// ---- A chair of the swings under its four chains, hung from the origin.
export function swing(){
  const s=[],y=-6.42
  s.push(...bx(F.TINT,.5,.035,.42,0,y,0,{bevel:.012}),...at(egg(F.TINT,.52,.6,.1,[0,0,0],.35,14,8),0,y+.31,.22,{pitch:-.12}),...both([...pipe(F.CHROME,kit.bend([[.26,y-.02,-.2],[.27,y+.26,-.2],[.27,y+.28,.2],[.26,y,.22]],.06,2),.014,6),...pipe(F.CHROME,[[.25,y-.04,-.2],[.25,y-.04,.22]],.012,6)]),...rod(F.CHROME,[-.27,y+.24,-.21],[.27,y+.24,-.21],.016,7),...pipe(F.STEEL,kit.curve([[-.27,y+.24,-.2],[-.1,y+.1,-.24],[.1,y+.1,-.24],[.27,y+.24,-.2]],4),.006,5),...at(star(F.YELLOW,.1,0,.012,5),0,y+.36,.278,{pitch:.12}))
  s.push(...both([...rod(F.STEEL,[.255,y+.24,.02],[.25,0,0],.011,5),...each(5,i=>ball(F.STEEL,.022,[.2545-.0008*i,y+.5+i*.26,.018-.004*i],6,4))]),...rod(F.STEEL,[-.25,y+1.5,0],[.25,y+1.5,0],.013,6))
  return gather(s)
}
export function swingCrown(){
  const s=[],n=16
  s.push(...cloth(n,[F.TINT,F.CREAM],(u,v)=>{const a=u*TAU,k=Math.abs(Math.sin(u*Math.PI*n));return around(a,.5+5.75*v,2.35-1.55*v-.08*k*Math.sin(v*Math.PI))},{across:4,down:6,flip:false}))
  for(let i=0;i<n;i++){
    const a=i/n*TAU,b=(i+.5)/n*TAU,w=2.42
    s.push(...rod(F.WHITE,around(a,.4,.35),around(a,6.2,.3),.045,7),...kit.place([[i%2?F.TINT:F.CREAM,kit.plate([...Array.from({length:17},(_,k)=>[w*(k/16-.5),-.3-.1*Math.abs(Math.sin(k/16*Math.PI*3))]),[w/2,.3],[-w/2,.3]],{z0:-.03,z1:.03,back:true})],...framed(F.BRASS,1.5,.26,.03,.03,.05),...at(star(F.YELLOW,.12,.03,.06,8,.45,0),0,0,0),...bulbs(3,.05,k=>[(k-1)*.75,.225,.03]),...bulbs(3,.05,k=>[(k-1)*.75,-.23,.03])],{at:around(b,6.24,.5),out:around(b,1,0)}))
  }
  s.push(...spin(F.CREAM,[[6.2,.28],[.45,.32]],48,[0,0,0],{inward:true}),...spin(F.TINT,[[.45,.1],[.62,.2],[.62,2.4],[.4,2.5]],24))
  return gather(s)
}
// Twelve seats round the tower of the drop ride, each with its harness.
export function dropSeats(){
  const s=[]
  s.push(...spin(F.BLUE,[[2.2,-.2],[2.32,-.16],[2.32,.14],[2.2,.2]],36),...spin(F.TINT,[[2.1,2],[2.3,2.02],[2.3,2.2],[2.1,2.24]],36),...spin(F.DARK_STEEL,[[2.1,2.1],[2.1,-.2]],24))
  for(let i=0;i<12;i++){
    const a=i/12*TAU,f=[F.RED,F.YELLOW,F.GREEN,F.BLUE][i%4]
    s.push(...kit.place([...at(egg(f,.54,.16,.5,[0,0,0],.45,10,5),0,.36,.36),...at(egg(f,.52,1.2,.16,[0,0,0],.4,10,6),0,.98,.08),...at(egg(F.BLACK,.3,.26,.13,[0,0,0],.6,8,4),0,1.48,.17),...bx(F.BLACK,.2,.18,.1,0,.42,.58,{bevel:.03}),
      ...both(pipe(F.BLACK,kit.curve([[.16,1.62,.05],[.17,1.68,.24],[.16,1.4,.42],[.15,1,.46],[.13,.72,.44]],2),.052,6)),...rod(F.CHROME,[-.2,.82,.52],[.2,.82,.52],.018,7),...rod(F.CHROME,[-.26,1.7,.02],[.26,1.7,.02],.022,7),...both([...bx(F.STEEL,.03,.9,.12,.29,.6,.12,{bevel:.01}),...nut({r:.016,at:[.306,.95,.12],out:[1,0,0]}),...pipe(F.YELLOW,kit.curve([[.08,.5,.4],[.1,.68,.5],[.1,.8,.5]],4),.014,5,{flat:.4})]),...bulb(.05,[0,2.08,.08],[0,0,1])],{at:around(a,2.28,0),out:around(a,1,0)}))
  }
  return gather(s)
}
export {bear}
