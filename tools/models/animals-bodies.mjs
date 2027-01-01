// The flesh of an animal of four legs, hung on its joints: trunk, neck and head as
// tubes, the big muscles that show under a coat, and feet.
import {BONE,KINDS} from '../../src/game/wildlife-kinds.js'
import {TABLES} from './animals-tables.mjs'
import {fieldOf,sweep,lump} from './animals-sculpt.mjs'

const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const at=([f,y,x=0])=>[x,y,-f]

function trunk(j,t){
  const bone=f=>f<j.pelvis[0]?BONE.pelvis:f<j.chest[0]?BONE.loin:BONE.chest
  return sweep(t.trunk.map(([f,top,low,w,egg=0])=>[0,(top+low)/2,-f,(top-low)/2,w,bone(f),egg]),{k:t.soft,steps:6})
}
function neckAndHead(j,t){
  const neck=t.neck.map(([f,y,a,b])=>[0,y,-f,a,b,f<j.neck[0]?BONE.chest:f<j.nape[0]?BONE.neck:BONE.nape,-.1])
  const line=list=>list.map(([f,y,a,b,egg=0])=>[0,y,-f,a,b,BONE.head,egg])
  return [sweep(neck,{k:t.soft*1.1,steps:6}),sweep(line(t.head),{k:t.soft*.5,steps:6}),
    sweep(t.jaw.map(([f,y,a,b])=>[0,y,-f,a,b,BONE.jaw]),{k:t.lips??t.eye*1.1,steps:4})]
}
function foreleg(j,t,paw){
  const r=t.fore,{bladeR,armR,foreR,cannonR,hoofR}=BONE,o=k=>[r[k][0],r[k][1]]
  const [B,S,E,W,F,T]=[j.blade,j.shoulder,j.elbow,j.wrist,j.fetlock,j.toe].map(at)
  const seg=(a,b,u)=>mix(a,b,u)
  const shoulder=sweep([[...B,...o(0),bladeR],[...seg(B,S,.5),...o(1),bladeR],[...S,...o(2),bladeR]],{k:t.soft})
  const arm=sweep([[...seg(S,E,.08),...o(2),armR],[...seg(S,E,.55),...o(3),armR],[...E,...o(4),armR]],{k:t.soft*.8})
  const end=paw?seg(F,T,.35):seg(F,T,.62)
  const leg=sweep([[...seg(E,W,-.08),r[4][0]*.8,r[4][1]*.85,armR],[...seg(E,W,.14),...o(5),foreR],[...seg(E,W,.5),...o(6),foreR],[...seg(E,W,.86),...o(7),foreR],
    [...seg(E,W,.975),...o(8),foreR],[...seg(W,F,.03),r[8][0]*.97,r[8][1]*.97,cannonR],[...seg(W,F,.17),...o(9),cannonR],[...seg(W,F,.5),...o(10),cannonR],[...seg(W,F,.84),...o(11),cannonR],
    [...seg(W,F,.97),...o(12),cannonR],[...seg(F,T,.10),r[12][0]*.95,r[12][1]*.97,hoofR],[...end,...o(13),hoofR]],{k:t.soft*.6,steps:4})
  return [shoulder,arm,leg]
}
function hindleg(j,t,paw){
  const r=t.rear,{thighR,shankR,metaR,footR}=BONE,o=k=>[r[k][0],r[k][1]]
  const [H,K,A,F,T]=[j.hip,j.knee,j.hock,j.ankle,j.hindToe].map(at),seg=(a,b,u)=>mix(a,b,u)
  const thigh=sweep([[...H,...o(0),thighR],[...seg(H,K,.5),...o(1),thighR],[...seg(H,K,.95),...o(2),thighR]],{k:t.soft})
  const shank=sweep([[...seg(K,A,-.02),r[2][0]*.9,r[2][1]*.95,thighR],[...seg(K,A,.2),...o(3),shankR],[...seg(K,A,.52),...o(4),shankR],[...seg(K,A,.84),...o(5),shankR],[...seg(K,A,.98),r[6][0]*.86,r[6][1]*.92,shankR]],{k:t.soft*.6})
  const end=paw?seg(F,T,.35):seg(F,T,.62)
  const low=sweep([[...seg(A,F,-.02),...o(6),shankR],[...seg(A,F,.12),...o(7),metaR],[...seg(A,F,.5),...o(8),metaR],[...seg(A,F,.84),...o(9),metaR],[...seg(A,F,.97),...o(10),metaR],
    [...seg(F,T,.10),r[10][0]*.95,r[10][1]*.97,footR],[...end,...o(11),footR]],{k:t.soft*.35,steps:4})
  // The heel bone with the tendon that pulls at it.
  const back=A.map((v,i)=>v+(K[i]-v)*.0+(i===2?r[6][0]*.75:i===1?r[6][0]*.55:0)),up=mix(A,K,.34)
  const heel=sweep([[...back,r[6][0]*.36,r[6][1]*.62,metaR],[up[0],up[1],up[2]+r[4][0]*.75,r[5][0]*.35,r[5][1]*.5,shankR]],{k:t.soft*.3})
  return [thigh,shank,low,heel]
}
// Muscles. `s` is the height of the animal, `m` how much of them is seen.
function muscles(j,t,s){
  const m=t.muscle,{pelvis,chest,neck,nape,head,bladeR,armR,thighR,shankR}=BONE
  const [B,S,E,H,K,A]=[j.blade,j.shoulder,j.elbow,j.hip,j.knee,j.hock].map(at),tail=at(j.tail),N=at(j.neck),U=at(j.head)
  const wide=t.rear[0][1],r=t.neck,k=t.soft*.55,G=mix(K,A,.42)
  const list=[
    // Rump, seat and the long muscle down to the gaskin.
    lump([H[0]*.72,H[1]+.045*s,H[2]-.045*s],[wide*1.02,.085*s,.125*s],pelvis,{k:t.soft,turn:-.25}),
    sweep([[H[0]*.5,tail[1]-.05*s,tail[2]-.035*s,.045*s*m,wide*.52,pelvis],[H[0]*.92,H[1]-.07*s,H[2]+.075*s,.055*s*m,wide*.62,thighR],[A[0]*1.02,G[1]+t.rear[4][0]*.45,G[2]+t.rear[4][0]*.6,t.rear[4][0]*.62,wide*.36,shankR]],{k}),
    // The long head of the triceps behind the shoulder.
    lump([E[0]*.93,E[1]+.075*s,E[2]+.012*s],[.036*s*m,.095*s,.052*s*m],armR,{k,turn:.45}),
    lump([B[0]*1.45,(B[1]*.42+S[1]*.58),(B[2]+S[2])*.5],[.022*s*m,.115*s,.05*s*m],bladeR,{k:k*.8,turn:-.62}),
    // Breast, and the muscle from the head to the shoulder.
    lump([.045*s,S[1]+.005*s,S[2]+.03*s],[.045*s*m,.075*s,.052*s],chest,{k:t.soft}),
    sweep([[S[0]*.75,S[1]+.05*s,S[2]+.01*s,.03*s*m,.024*s*m,bladeR],[r[1][3]*.72,N[1]-.02*s,N[2]-.05*s,.03*s*m,.02*s*m,neck],[r.at(-1)[3]*.62,U[1]-.035*s,U[2]+.05*s,.018*s*m,.014*s*m,nape]],{k:k*.7}),
    // Hip bone under the skin.
    lump([t.trunk[3][3]*.60,t.trunk[3][1]-.062*s,at(j.pelvis)[2]+.01*s],[.024*s*m,.030*s*m,.052*s*m],pelvis,{k:k*1.9})
  ]
  return {list,cuts:[
    lump([t.trunk[4][3]*1.18,t.trunk[4][1]-.16*s,at(j.pelvis)[2]-.10*s],[.028*s*m,.06*s,.05*s],pelvis,{k:.06*s}),
    lump([E[0]*1.42,E[1]+.16*s,E[2]+.085*s],[.014*s,.10*s,.018*s],chest,{k:.045*s})
  ]}
}
// Where the eye sits: as deep in the head as `sunk` says, wherever the cheek is.
export function eyeOf(kind){
  const {joints:j,tall:s}=KINDS[kind],t=TABLES[kind],[,y,z]=at(j.eye),field=fieldOf({shapes:neckAndHead(j,t)})
  let x=.3*s
  while(x>0&&field(x,y,z)>0)x-=.0004
  return [x-t.eye*(t.sunk??.2),y,z]
}
function face(j,t,[x,y,z]){
  const e=t.eye,{head}=BONE,nose=t.head.at(-2),tip=t.head.at(-1),c=at(j.jaw)
  const bump=[
    // Brow, cheekbone and the chewing muscle.
    lump([x*.86,y+e*1.05,z+e*.2],[e*.75,e*.62,e*1.75],head,{k:e*.9,turn:-.35}),
    lump([x*.9,y-e*1.25,z-e*.3],[e*.8,e*.55,e*1.9],head,{k:e*.9,turn:-.45}),
    lump([t.jaw[0][3]*.92,c[1]+e*.4,c[2]+e*.2],[e*.95,e*2,e*1.9],head,{k:e*1.3,turn:-.3}),
    // Lips.
    lump([nose[3]*.42,nose[1]-nose[2]*.25,-nose[0]+e*.2],[nose[3]*.72,nose[2]*.62,e*1.5],head,{k:e*.7,turn:-.5})
  ]
  const cuts=[
    lump([x+e*.62,y,z],[e*1.02,e*.98,e*1.18],head,{k:e*.35}),
    lump([tip[3]*.95,tip[1]+tip[2]*.28,-tip[0]-tip[2]*.1],[tip[3]*.4,tip[2]*.28,tip[2]*.62],head,{k:tip[2]*.25,yaw:.5})
  ]
  return {bump,cuts}
}
function paws(j,t,s,flat){
  const {hoofR,footR}=BONE,out=[]
  for(const [F,T,bone,b] of [[at(j.fetlock),at(j.toe),hoofR,t.fore[13][1]],[at(j.ankle),at(j.hindToe),footR,t.rear[11][1]]]){
    const h=flat?.05*s:.032*s,long=Math.hypot(T[1]-F[1],T[2]-F[2])
    out.push(lump([F[0],h*.72,F[2]-long*.12],[b*1.08,h*.72,long*.55],bone,{k:h*.6}))
    const n=flat?5:4
    for(let i=0;i<n;i++){
      const u=n===5?(i-2)/2:(i-1.5)/1.5,q=1-Math.abs(u)*.55
      out.push(lump([F[0]+u*b*.78,h*.52,T[2]+long*(.36-.2*q)],[b*(flat?.27:.34),h*.52,long*(flat?.24:.34)],bone,{k:h*.16,yaw:-u*.18}))
    }
  }
  return out
}
export function bodyOf(kind){
  const {joints:j,tall:s,cloven,flat}=KINDS[kind],t=TABLES[kind],muscle=muscles(j,t,s),front=face(j,t,eyeOf(kind))
  const tail=sweep(t.tail.map(([f,y,a,b],i)=>[0,y,-f,a,b,i===0?BONE.pelvis:f>j.brush[0]?BONE.tail:BONE.brush]),{k:t.soft*.4,steps:5})
  const shapes=[trunk(j,t),...neckAndHead(j,t),...foreleg(j,t,!cloven),...hindleg(j,t,!cloven),...muscle.list,tail,...front.bump,...cloven?[]:paws(j,t,s,flat)]
  return {shapes,cuts:[...muscle.cuts,...front.cuts]}
}
