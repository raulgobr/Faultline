import {FINISH as F} from '../../src/game/finishes.js'
import {bar,bend,border,box,disc,done,dome,oval,pane,place,plate,rect,row,tubeMesh,turn} from './kit-core.mjs'
import {bolt,screw} from './kit-fasteners.mjs'

// Windows, doors and what is screwed beside them.

// Window centred on the origin, back of the frame at z=0. kind 'sash' (sliding, upper half in front), 'casement' (two leaves), 'fixed'.
// bars = [columns, rows] of panes in each sash, sill = stone sill in front, d = depth, lift 0 to 1 opens the lower sash.
export function windowFrame({w=1.1,h=1.6,kind='sash',bars=kind==='sash'?[2,1]:[1,2],sill=true,d=.1,f=.055,lift=0,glass=F.WINDOW,finish=F.WHITE,stone=F.STONE,...o}={}){
  const iw=w-f*2,ih=h-f*2,parts=[[finish,border(rect(w,h),rect(iw,ih),{z1:d,bevel:.005})]]
  // Staff bead inside the frame.
  parts.push([finish,border(rect(iw,ih),rect(iw-.024,ih-.024),{z0:d*.62,z1:d*.8,bevel:.004})])
  const sash=(sw,sh,[nx,ny],low=.048)=>{
    const s=.042,gw=sw-s*2,gh=sh-s-low,y=(low-s)/2
    const list=[[finish,border(rect(sw,sh),rect(gw,gh,0,0,0,y),{z1:.036,bevel:.006})],[glass,pane(rect(gw,gh,0,0,0,y),{z:.014})],
      [F.PLASTIC,border(rect(gw,gh,0,0,0,y),rect(gw-.01,gh-.01,0,0,0,y),{z0:.013,z1:.017})]]
    for(let i=1;i<nx;i++)list.push([finish,box(.02,gh,.03,[-gw/2+gw*i/nx,y,.018],.005)])
    for(let i=1;i<ny;i++)list.push([finish,box(gw,.02,.029,[0,y-gh/2+gh*i/ny,.018],.005)])
    return list
  }
  if(kind==='sash'){
    const sh=ih/2+.02
    parts.push(...place(sash(iw-.01,sh,bars,.042),{at:[0,ih/2-sh/2,d*.42]}))
    const y=-ih/2+sh/2+lift*(ih/2-.06)
    parts.push(...place(sash(iw-.01,sh,bars,.07),{at:[0,y,d*.05]}))
    // Horns of the upper sash, fastener on the meeting rail, two lifts.
    for(const s of [-1,1])parts.push([finish,plate([[-.02,0],[.02,0],[.02,-.03],[0,-.05],[-.02,-.035]],{z0:d*.42,z1:d*.42+.034,bevel:.004}).moved(s*(iw/2-.026),ih/2-sh+.002,0)],
      [F.BRASS,box(.06,.012,.014,[s*iw*.24,y-sh/2+.05,d*.05+.042],.004)])
    parts.push([F.BRASS,disc(.013,0,.012,10).turned(0,-Math.PI/2).moved(0,y+sh/2,d*.05+.02)],[F.BRASS,box(.05,.007,.012,[.012,y+sh/2+.013,d*.05+.02],.003)])
  }else if(kind==='casement'){
    const sw=iw/2
    for(const s of [-1,1]){
      parts.push(...place(sash(sw-.004,ih-.006,bars),{at:[s*sw/2,0,d*.35]}))
      for(const y of [-ih*.34,ih*.34])for(const k of [-1,0,1])parts.push([F.BRASS,bar([s*iw/2,y+k*.026-.0125,d*.35+.036],[s*iw/2,y+k*.026+.0125,d*.35+.036],.0065,8)])
    }
    parts.push([finish,box(.045,ih-.01,.02,[0,0,d*.35+.04],.007)],[F.BRASS,plate(rect(.022,.1,.006),{z1:.005,bevel:.0015}).moved(.012,-.02,d*.35+.05)],
      [F.BRASS,tubeMesh(bend([[.012,0,d*.35+.052],[.012,0,d*.35+.08],[.012,-.09,d*.35+.084]],.015,3),.0065,{n:6,caps:'round'})])
  }else parts.push(...place(sash(iw-.002,ih-.002,bars),{at:[0,0,d*.4]}))
  if(sill){
    // Sloping timber sill, then the stone below it with a drip groove.
    parts.push([finish,box(w+.03,.034,.06,[0,-h/2+.012,d+.02],.007)])
    parts.push(...place([[stone,plate([[0,-.075],[.115,-.075],[.115,-.012],[-.001,0]],{z0:-w/2-.06,z1:w/2+.06,bevel:.006,back:true})]],{at:[0,-h/2-.004,d*.75],yaw:-Math.PI/2}))
  }
  return done(parts,o)
}

const handles={
  lever:(m,s)=>[[m,plate(rect(.046,.2,.014),{z1:.007,bevel:.002})],[m,tubeMesh(bend([[0,.045,.006],[0,.045,.05],[-s*.12,.045,.052]],.018,4),.0095,{n:8,caps:'round'})],
    [F.GAP,plate(rect(.007,.022,.003,2,0,-.05),{z0:.007,z1:.0076})],[m,turn([[.011,.007],[.0105,.0095],[.0045,.0095]],10).moved(0,-.045,0)],...[-1,1].flatMap(k=>screw({r:.0038,finish:m,at:[0,k*.087,.007]}))],
  knob:m=>[[m,turn([[.032,0],[.031,.006],[.014,.01],[.011,.03],[.022,.042],[.028,.055],[.024,.066],[0,.07]],16)],[F.GAP,plate(rect(.007,.022,.003,2,0,-.075),{z0:0,z1:.004})],[m,border(oval(.03,.048,1,12,0,-.075),oval(.016,.032,1,12,0,-.075),{z1:.004,bevel:.001})]],
  pull:m=>[[m,tubeMesh(bend([[0,-.3,0],[0,-.3,.062],[0,.3,.062],[0,.3,0]],.012,3),.0125,{n:10,caps:false})],...[-.3,.3].map(y=>[m,turn([[.021,0],[.02,.006],[.0125,.007]],12).moved(0,y,0)])],
  bar:(m,s,w)=>[[m,box(w*.8,.045,.035,[-s*w*.31,0,.06],.008)],...[0,-s*w*.62].map(x=>[m,box(.07,.075,.06,[x,0,.03],.01)]),[F.RED,box(w*.4,.02,.002,[-s*w*.31,0,.078],.0005)]],
}
// Door with frame, foot at the origin, front at +Z. style 'panel' (six raised panels), 'glazed' (big pane, kick plate), 'steel' (flush, louvre, rivets),
// 'plank'. handle 'lever'|'knob'|'pull'|'bar'; side = 1 handle on the right. slot = letter slot, frame = false leaves the leaf alone.
export function doorLeaf({w=.92,h=2.08,t=.045,style='panel',handle={panel:'knob',glazed:'pull',steel:'lever',plank:'lever'}[style],side=1,frame=true,slot=false,finish={panel:F.WOOD_TINT,glazed:F.DARK_STEEL,steel:F.GREY,plank:F.WOOD}[style],metal=style==='panel'?F.BRASS:F.STEEL,casing=style==='panel'?F.WHITE:finish,...o}={}){
  const y=h/2+.006,z=t,parts=[]
  if(style==='panel'){
    const s=.11,rows=[[.24,.62],[.96,.66],[1.72,.24]],k=h/2.08,pw=(w-s*3)/2,holes=[]
    for(const [y0,ph] of rows)for(const x of [-1,1])holes.push(rect(pw,ph*k,0,0,x*(pw/2+s/2),(y0+ph/2)*k-h/2))
    parts.push([finish,plate(rect(w,h),{z1:t,bevel:.004,holes}).moved(0,y,0)],[finish,plate(rect(w-.02,h-.02),{z1:t*.45}).moved(0,y,0)])
    for(const [y0,ph] of rows)for(const x of [-1,1]){
      const at=[x*(pw/2+s/2),(y0+ph/2)*k+.006,0]
      parts.push([finish,plate(rect(pw-.05,ph*k-.05),{z0:t*.45,z1:t*.88,bevel:.016}).moved(...at)],[finish,border(rect(pw,ph*k),rect(pw-.022,ph*k-.022),{z0:t*.45,z1:t*.8,bevel:.007}).moved(...at)])
    }
  }else if(style==='glazed'){
    const s=.075,gh=h-s-.26
    parts.push([finish,border(rect(w,h),rect(w-s*2,gh,0,0,0,(.26-s)/2),{z1:t,bevel:.005}).moved(0,y,0)],[F.WINDOW,pane(rect(w-s*2,gh),{z:t*.5,inset:.07}).moved(0,y+(.26-s)/2,0)],
      [F.RUBBER,border(rect(w-s*2,gh),rect(w-s*2-.014,gh-.014),{z0:t*.5,z1:t*.72}).moved(0,y+(.26-s)/2,0)],[F.STEEL,plate(rect(w-.1,.18,.006),{z0:t,z1:t+.0015}).moved(0,.13,0)])
    for(const x of [-1,1])for(const q of [.06,.2])parts.push(...screw({r:.004,at:[x*(w/2-.065),q,t+.0015]}))
  }else if(style==='steel'){
    parts.push([finish,plate(rect(w,h),{z1:t,bevel:.004}).moved(0,y,0)],[finish,border(rect(w-.09,h-.09,.01),rect(w-.12,h-.12,.01),{z0:t,z1:t+.002,bevel:.001}).moved(0,y,0)],[F.GAP,plate(rect(w*.5,.2),{z0:t,z1:t+.001}).moved(0,.42,0)])
    for(let i=0;i<6;i++)parts.push([finish,box(w*.5,.026,.005,[0,.335+i*.034,t+.007],.0015).turned(0,0)])
    parts.push([finish,border(rect(w*.56,.26,.008),rect(w*.5,.2),{z0:t,z1:t+.01,bevel:.002}).moved(0,.42,0)])
  }else{
    const m=Math.round(w/.14)
    for(let i=0;i<m;i++)parts.push([finish,box(w/m-.004,h,t*.6,[-w/2+w*(i+.5)/m,y,t*.7],.006)])
    parts.push([F.GAP,plate(rect(w-.01,h-.01),{z1:t*.45}).moved(0,y,0)])
    for(const q of [.22,.82])parts.push([F.DARK_STEEL,plate([[-side*w*.48,-.028],[side*w*.3,-.016],[side*w*.36,0],[side*w*.3,.016],[-side*w*.48,.028]],{z0:t,z1:t+.005,bevel:.0015}).moved(0,h*q,0)],
      ...row(bolt({r:.009,washer:false,finish:F.DARK_STEEL,at:[-side*w*.08,h*q,t+.005]}),4,w*.2,{centre:true}))
  }
  const back={pull:.055,bar:.075}[handle]??.062
  parts.push(...place(handles[handle](metal,side,w),{at:[side*(w/2-back),handle==='pull'?1.1:1.02,z]}))
  if(slot)parts.push(...letterBox({kind:'slot',finish:metal,at:[0,style==='panel'?.88:1.08,z]}))
  for(const q of [.2,h/2,h-.2])parts.push([metal,bar([-side*(w/2+.004),q-.05,z-.002],[-side*(w/2+.004),q+.05,z-.002],.0075,8)])
  if(frame){
    const j=.07,W=w+.012,parts2=[[-1,1].map(s=>[casing,box(j,h+.012+j,t+.05,[s*(W/2+j/2),(h+.012+j)/2,(t+.05)/2-.01],.008)]),[[casing,box(W,j,t+.05,[0,h+.012+j/2,(t+.05)/2-.01],.008)],[F.ALUMINIUM,box(W,.012,t+.08,[0,.004,t/2],.004)],[F.GAP,box(W,h,.004,[0,h/2,-.004],.001)]]]
    parts.push(...parts2.flat())
  }
  return done(parts,o)
}
// Overhead door closer with folding arm. Its back on z=0, w = length of the body, side = direction of the arm.
export function doorCloser({w=.26,side=1,finish=F.ALUMINIUM,...o}={}){
  const x=side*w*.22,far=[x+side*w*.75,.05,.15]
  return done([[finish,box(w,.062,.05,[0,0,.025],.009)],[F.PLASTIC,box(.006,.056,.046,[side*w*.505,0,.025],.004)],
    [F.STEEL,disc(.012,0,.03,10).turned(0,-Math.PI/2).moved(x,.03,.028)],[F.STEEL,tubeMesh([[x,.052,.028],far],.011,{n:4,flat:.35})],[F.STEEL,tubeMesh([[far[0],.058,far[2]],[x-side*w*.12,.062,.012]],.009,{n:4,flat:.4})],
    [F.STEEL,disc(.011,-.008,.014,10).turned(0,-Math.PI/2).moved(...far)],[F.STEEL,plate(rect(.09,.03,.004),{z1:.004,bevel:.001}).moved(x-side*w*.12,.064,0)],
    ...[-1,1].flatMap(s=>screw({r:.004,at:[x-side*w*.12+s*.034,.064,.004]}))],o)
}
// Letters: kind 'slot' (flap in a door, w=.26), 'box' (single box with sloping lid on a wall, w=.36), 'bank' (columns x rows of locked doors, w=.3 each).
export function letterBox({kind='box',w={slot:.26,box:.36,bank:.3}[kind],columns=2,rows=4,finish={slot:F.BRASS,box:F.GREEN,bank:F.ALUMINIUM}[kind],...o}={}){
  if(kind==='slot')return done([[finish,plate(rect(w,.068,.01),{z1:.005,bevel:.0015})],[F.GAP,plate(rect(w*.82,.041,.004),{z0:.005,z1:.0055})],[finish,box(w*.81,.037,.004,[0,.0,.009],.0015).turned(0,.12)],
    [finish,bar([-w*.42,.021,.007],[w*.42,.021,.007],.0035,6)],...[-1,1].flatMap(s=>screw({r:.0042,finish,at:[s*w*.455,0,.005]}))],o)
  if(kind==='box'){
    const h=w*.92,d=w*.36,parts=[[finish,box(w,h*.8,d,[0,-h*.1,d/2],.008)]]
    parts.push(...place([[finish,plate([[0,h*.3],[d*1.14,h*.3],[d*1.16,h*.325],[d*.3,h*.48],[0,h*.48]],{z0:-w*.52,z1:w*.52,bevel:.004,back:true})]],{yaw:-Math.PI/2}))
    parts.push([F.GAP,plate(rect(w*.78,.034),{z0:d,z1:d+.0008}).moved(0,h*.2,0)],[finish,plate(rect(w*.8,.04,.004),{z0:d+.002,z1:d+.007,bevel:.002}).moved(0,h*.215,0)],[finish,border(rect(w*.82,h*.5,.008),rect(w*.8,h*.48,.007),{z0:d,z1:d+.0025,bevel:.001}).moved(0,-h*.17,0)],
      [F.CREAM,plate(rect(w*.34,.024),{z0:d,z1:d+.002}).moved(0,h*.06-.03,0)],[F.STEEL,disc(.009,d,d+.006,10).moved(w*.33,-h*.1,0)],[F.GAP,box(.0018,.008,.001,[w*.33,-h*.1,d+.0062],.0003)])
    return done(parts,o)
  }
  const bh=.115,d=.03,W=w*columns,H=bh*rows,parts=[[finish,box(W+.03,H+.03,d,[0,0,d/2],.004)]]
  const door=[[F.GAP,plate(rect(w-.004,bh-.004),{z0:d,z1:d+.0006})],[finish,plate(rect(w-.012,bh-.012,.003),{z0:d,z1:d+.005,bevel:.0015})],[F.GAP,plate(rect(w*.6,.016,.003,1,-w*.08,bh*.22),{z0:d+.005,z1:d+.0054})],
    [F.CREAM,plate(rect(w*.3,.02,.002,1,-w*.2,-bh*.16),{z0:d+.005,z1:d+.0058})],[F.STEEL,disc(.0085,d+.005,d+.01,10).moved(w*.34,-bh*.12,0)],[F.GAP,box(.0016,.008,.001,[w*.34,-bh*.12,d+.0102],.0003)]]
  for(let i=0;i<columns;i++)parts.push(...row(door,rows,[0,bh,0],{centre:true}).map(([f,m])=>[f,m.moved((i-(columns-1)/2)*w,0,0)]))
  return done(parts,o)
}
// Door phone: steel plate, speaker holes, lit name strips with buttons, camera eye. rows and columns of bells.
export function intercom({rows=5,columns=1,camera:eye=true,w=.075+columns*.06,finish=F.STEEL,...o}={}){
  const step=.024,h=.13+rows*step,top=h/2,parts=[[finish,plate(rect(w,h,.008),{z1:.006,bevel:.0018})]]
  for(let j=0;j<4;j++)for(let i=0;i<6-(j%2);i++)parts.push([F.GAP,disc(.0018,.006,.0062,6,0).moved((i-(5-(j%2))/2)*.0075,top-.066-j*.0065,0)])
  if(eye)parts.push([F.GLOSS_BLACK,disc(.013,.006,.009,14).moved(0,top-.032,0)],[F.CLEAR,dome(.0065,.004,10,2,.009).moved(0,top-.032,0)],[F.CHROME,turn([[.0155,.006],[.0145,.0085],[.013,.0085]],14).moved(0,top-.032,0)])
  for(let c=0;c<columns;c++)for(let i=0;i<rows;i++){
    const x=(c-(columns-1)/2)*.062,y=top-.112-i*step
    parts.push([F.SCREEN,plate(rect(.034,.013,.002),{z0:.006,z1:.0072}).moved(x-.01,y,0)],[F.CHROME,disc(.0062,.006,.0095,10).moved(x+.019,y,0)])
  }
  for(const x of [-1,1])for(const y of [-1,1])parts.push(...screw({r:.003,drive:'hex',at:[x*(w/2-.008),y*(h/2-.008),.006]}))
  return done(parts,o)
}
