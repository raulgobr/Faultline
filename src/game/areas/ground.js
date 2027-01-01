import {ID,MAT as M,PITCH,rot} from '../common.js'
import {netOf,plotOf,stretches,streetside,linkStretch,linkRoom,ROAD,BEND,JUNCTION} from './plots.js'
import {shoreOf} from './shore.js'
import {streetNames} from './names.js'
import {layField,leftToField} from './airfield-ground.js'

// Streets and pavements of a district, in the quality of the main island. Long
// things are one long part each, so a whole shore takes about as many parts as
// a quarter of the island. Everything stands on the lattice of world.js.
const quarter=Math.PI/2,down=rot(quarter)
const CONCRETE=0x686663,ASPHALT=0x66686e,WALK=0xb7b0a6,KERB=0xbeb9b1,GUTTER=0x343737
const YELLOW=0xe3aa45,WHITE=0xd8d5cd,ZEBRA=0xe0ddd3,TACTILE=0xb8803f,GRATE=0x3b4144,SLOT=0x191c1e,LID=0x33363a
export const TOP=.22             // height of the pavement above the street
// Distances from the middle of a junction: the crossing, the stop line, and
// where the lane markings begin.
const CROSSING=9.05,STOP=11.2,LINES=10.3,TURN=8.2
const DASH=6.8,LONG=70

// What the lots of a district are covered with inside their pavement, where
// the signals stand, and how wide that pavement is. Builders lay their own
// surfaces on top, from .25 m upwards.
const looks={
  fort:{yard:[0x77766f,M.CONCRETE]},
  docks:{yard:[0x5f6166,M.ROAD]},
  refinery:{yard:[0x7f7c74,M.CONCRETE]},
  power:{yard:[0x7f7c74,M.CONCRETE]},
  oldtown:{walk:[0xb3a697,M.PAVING]},
  pier:{walk:[0xbfb5a3,M.PAVING]},
  airport:{yard:[0x72804a,M.GRASS]},
  hills:{yard:[0x6f8248,M.GRASS],walk:[0xb9b4aa,M.PAVING],signals:(i)=>i===1},
  concourse:{yard:[0x72804a,M.GRASS]},
  cargo:{yard:[0x5f6166,M.ROAD]},
  airfield:{yard:[0x72804a,M.GRASS],signals:()=>false},
  meridian:{walk:[0xbfb8ac,M.PAVING]},
  pinewood:{yard:[0x6f8248,M.GRASS],signals:()=>false},
  highmoor:{yard:[0x6f8248,M.GRASS],walk:[0xb3a99a,M.PAVING],signals:()=>false},
  goldfield:{yard:[0x7c8a4a,M.GRASS],signals:()=>false},
  quarry:{yard:[0x8b857a,M.CONCRETE],signals:()=>false}
}
export const lookOf=area=>({pavement:4.6,signals:()=>true,yard:null,walk:[WALK,M.PAVING],...looks[area.id],...area.look})
// Whether cars wait for lights where lines i (along z) and j (along x) meet.
export const hasSignals=(area,i,j)=>lookOf(area).signals(i,j)

// Boxes that lie along a street: `across` from its middle, from one place to
// another along it.
function layer(kit){
  return (axis,at,across,from,to,y,wide,high,color,mat,q=ID,shape='box')=>{
    const middle=(from+to)*.5,long=to-from
    kit.box(axis?middle:at+across,y,axis?at+across:middle,axis?long:wide,high,axis?wide:long,color,mat,q,shape)
  }
}
// The side of the road on which people drive towards the lower end.
const rightOf=(axis,sign)=>axis?-sign:sign

function lanes(lay,{axis,at,low,high,ends}){
  const inset=(end,open)=>end===JUNCTION?LINES:end===BEND?TURN:open
  const a=low+inset(ends[0],0),b=high-inset(ends[1],0)
  if(b-a<1)return
  for(const s of [-1,1]){
    lay(axis,at,.16*s,a,b,.013,.105,.02,YELLOW,M.MARK)
    lay(axis,at,6.8*s,a,b,.015,.11,.015,WHITE,M.MARK)
    const count=Math.floor((b-a-6)/DASH)
    for(let n=0;n<=count;n++){
      const z=(a+b)*.5+(n-count*.5)*DASH
      lay(axis,at,3.45*s,z-1.8,z+1.8,.015,.15,.018,WHITE,M.MARK)
    }
  }
  for(let z=a+17;z<b-6;z+=PITCH)lay(axis,at,-1.8,z-.41,z+.41,.018,.82,.036,LID,M.VENT,ID,'drum')
}
// Everything at the mouth of a street into a junction. `dir` is 1 where the
// junction lies at the lower end.
function mouth(lay,{axis,at},middle,dir){
  const place=d=>middle+dir*d,side=rightOf(axis,dir)
  lay(axis,at,side*3.43,place(STOP)-.21,place(STOP)+.21,.015,6.4,.016,WHITE,M.MARK)
  const [a,b]=[place(CROSSING)-1.33,place(CROSSING)+1.33]
  for(let k=-5;k<=5;k++)lay(axis,at,k*1.22,a,b,.02,.64,.02,ZEBRA,M.MARK)
}
// Raised pads that warn at both ends of a crossing.
function pads(kit,{axis,at},middle,dir){
  const along=middle+dir*CROSSING
  for(const s of [-1,1]){
    const across=at+s*(ROAD+.62)
    kit.box(axis?along:across,TOP+.018,axis?across:along,axis?2.3:.52,axis?.52:2.3,.045,TACTILE,M.LOUVER,down)
  }
}

// The kerb between a street and what lies beside it, seen from the pavement:
// `s` is the side of the street on which it stands.
export function kerb(kit,axis,at,s,from,to){
  if(to-from<.6)return
  const lay=layer(kit)
  lay(axis,at,s*(ROAD+.18),from,to,.19,.36,.139,KERB,M.CONCRETE)
  if(to-from>8)lay(axis,at,s*(ROAD-.08),from,to,.022,.15,.042,GUTTER,M.PLAIN)
  for(let z=from+13.5;z<to-3;z+=PITCH){
    const x=at+s*(ROAD-.35)
    kit.box(axis?z:x,.023,axis?x:z,axis?.98:.36,axis?.36:.98,.024,GRATE,M.LOUVER,down)
    lay(axis,at,s*(ROAD-.01),z-.5,z+.5,.118,.03,.127,SLOT,M.PLAIN)
  }
}

// Lamps: at a junction each approach has its signals on the far side, as on
// the island. Between junctions a plain lamp stands every 34 m.
const corner=[[8.42,9.81],[9.81,-8.42],[-8.42,-9.81],[-9.81,8.42]]
function lamps(kit,look,names,{axis,at,low,high,ends}){
  for(const [n,middle,k] of [[0,low,axis?2:1],[1,high,axis?0:3]]){
    if(ends[n]!==JUNCTION)continue
    const i=Math.round((axis?middle:at)/PITCH),j=Math.round((axis?at:middle)/PITCH),signals=look.signals(i,j)
    // Without signals one lamp a corner is enough.
    if(!signals&&k!==(i+j&1?1:2))continue
    kit.lamp(i*PITCH+corner[k][0],j*PITCH+corner[k][1],k,{signals:signals?(i+j+k)%2===0:null,
      names:k%2||!signals?[names[1]?.[j],names[0]?.[i]]:null})
  }
  const from=low+(ends[0]?26:12),to=high-(ends[1]?26:12)
  if(high-low<LONG)return
  const count=Math.max(1,Math.round((to-from)/34))
  for(let n=0;n<=count;n++){
    const along=from+(to-from)*n/count,s=n%2?-1:1
    kit.lamp(axis?along:at+s*8.42,axis?at+s*8.42:along,axis?s>0?3:1:s>0?0:2)
  }
}

function lots(kit,look){
  const [walk,mat]=look.walk
  for(const lot of kit.lots){
    const {x0,x1,z0,z1,street}=lot,w=x1-x0,d=z1-z0,field=leftToField(kit.area,lot)
    if(!field)kit.box((x0+x1)*.5,.095,(z0+z1)*.5,w,.25,d,walk,mat)
    for(const [n,axis,at,s] of [[0,0,x0,1],[2,0,x1,-1],[3,1,z0,1],[1,1,z1,-1]])
      for(const [from,to] of streetside(kit.area,lot,n))kerb(kit,axis,at-s*ROAD,s,from,to)
    if(!look.yard||field)continue
    const p=look.pavement,a=x0+(street[0]?p:0),b=x1-(street[2]?p:0),c=z0+(street[3]?p:0),e=z1-(street[1]?p:0)
    kit.box((a+b)*.5,TOP+.005,(c+e)*.5,b-a,.03,e-c,...look.yard)
  }
}

export function layGround(kit){
  const {area}=kit,{land}=area,net=netOf(land),plot=plotOf(area),look=lookOf(area),lay=layer(kit)
  const x=(plot.x0+plot.x1)*.5,z=(plot.z0+plot.z1)*.5,w=plot.x1-plot.x0,d=plot.z1-plot.z0
  kit.box(x,-2.04,z,w,4,d,CONCRETE,M.CONCRETE)
  kit.box(x,-.04,z,w,.08,d,ASPHALT,M.ROAD)
  const links=net.links.filter(l=>l.area===area.id),roads=links.filter(l=>l.to!=='slip')
  const runs=[...area.streets.flatMap(s=>stretches(net,s)),...roads.map(l=>linkStretch(net,l))]
  for(const run of runs){
    lanes(lay,run)
    for(const [middle,dir,end] of [[run.low,1,run.ends[0]],[run.high,-1,run.ends[1]]])if(end===JUNCTION){
      mouth(lay,run,middle,dir)
      pads(kit,run,middle,dir)
    }
    lamps(kit,look,streetNames[land.id]??[],run)
  }
  for(const l of roads){
    const {low,high}=linkRoom(l)
    for(const s of [-1,1])kerb(kit,l.axis,l.line*PITCH,s,low,high)
  }
  lots(kit,look)
  layField(kit)
  shoreOf(kit,look)
}
