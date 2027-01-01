import {vec,rot,part,placed,ID,MAT as M} from './common.js'
import {inscriptions} from './labels.js'
import {LINES} from './districts-list.js'
import {ON,DEAD} from './districts.js'

// At the main entries of every district stands a post with one lamp for each of its lines,
// in the color and with the sign of LINES. So whoever comes in reads in the street what
// still works here: a lit lamp works, an empty ring is cut, a crossed out one is dead. In a
// fallen district all of them are dark and the board hangs crooked.
//
// The posts are street furniture like any other: a car or a blast knocks them over. Their
// boards are drawn with the lenses of the traffic lights, see street-props.js, which are
// packed again only when the `state` of a post changes. Nothing is done for them in a step.
//
// Places: x and z in metres, then quarter turns. The board looks at whoever comes in and
// stands on his right, on a free spot of the pavement.
const PLACES={
  central:[[47.4,-210,2],[-210,64.6,3],[64.6,214,0],[210,-64.6,1]],
  north:[[64.6,-484,0],[47.4,-714,2]],
  fort:[[-792.6,-522,2],[-495.4,-182,0]],
  docks:[[-486,47.4,1],[-512.6,-154,2],[-495.4,154,0],[-770,64.6,3]],
  refinery:[[-486,495.4,1],[-775.4,522,0],[-512.6,180,2]],
  power:[[775.4,-522,2],[512.6,-182,0]],
  oldtown:[[486,-47.4,3],[774,-176.6,1],[770,159.4,1],[495.4,-154,2]],
  pier:[[486,512.6,3],[792.6,522,0],[495.4,170,2]],
  airport:[[47.4,486,2],[-266,512.6,3],[266,495.4,1],[-266,624.6,3]],
  concourse:[[775.4,598,2],[318,624.6,3],[1016.6,770,0]],
  cargo:[[-792.6,598,2],[-318,607.4,1],[-999.4,761,0]],
  airfield:[[-1016.6,822,2],[999.4,822,2]],
  meridian:[[966,-159.4,3],[966,176.6,3]],
  hills:[[64.6,-878,0],[-266,-999.4,3],[366,-1017.9,1],[159.4,-1106,2]],
  pinewood:[[-775.4,-966,0],[-742,-1016.6,1]],
  highmoor:[[176.6,-1358,0],[159.4,-1358,0]],
  goldfield:[[630,-999.4,3],[792.6,-912,0],[831.4,-1156,2]],
  quarry:[[848.6,-1414,0],[831.4,-1414,0]]
}
const KERB=.22,CLEAR=2.3      // the pavement, and metres under the board
const WIDE=1.26,STEP=1.13,HEAD=.52 // of the board, from lamp to lamp, and of the name on top
const SIZE=1                  // of a lamp: 16 pixels from 40 m away
const NAME=2.4                // metres that a name may take
const TILT=.27                // how crooked the board of a fallen district hangs
const BATTERY=50              // lamps that shine without the mains, see glowSurface() in metals.js
const DIM=.2                  // what is left of the light in the ring of a line that is cut
const BOARD=0x171d23,FRAME=0xb9c0c4,STEEL=0x7c858b,DARK=0x08090b,SPENT=0x596066,CROSS=0xd9dde0,CREAM=0xf3ead6
const FLAT=rot(Math.PI/2,0,0)

// The signs around the middle of a lamp, in lamp sizes: shape, right, up, width, height, turn
// to the left in degrees. Plain bars and discs, as large as they may be: from 40 m away a
// sign is ten pixels high.
const SIGNS={
  bolt:[['box',-.01,.19,.15,.41,-28],['box',.01,-.18,.15,.41,-28],['box',0,.006,.34,.11,10]],
  drop:[['drum',0,-.1,.52,.52],['box',0,.086,.26,.26,45]],
  pump:[['box',-.08,.04,.34,.55],['box',-.08,-.3,.5,.1],['box',.2,-.06,.08,.38],['box',.16,.2,.08,.25,35]],
  road:[['box',-.21,0,.11,.7,-17],['box',.21,0,.11,.7,17],['box',0,-.24,.1,.17],['box',0,.02,.09,.15],['box',0,.25,.07,.1]],
  dish:[['ball',-.05,.06,.26,.6,45],['box',.09,.16,.08,.3,-45],['ball',.21,.28,.14,.14],['box',-.09,-.19,.11,.25],['box',-.09,-.31,.38,.09]]
}
const WINDOW=['box',-.08,.16,.2,.16]   // of the pump
const BARS=[['box',0,0,.12,1.08,45],['box',0,0,.12,1.08,-45]]

const lens=a=>Object.assign(a,{signal:true,cosmetic:true})
const light=a=>Object.assign(lens(a),{mat:M.GLOW,param:BATTERY})
const faint=color=>[16,8,0].reduce((all,shift)=>all|Math.round((color>>shift&255)*Math.sqrt(DIM))<<shift,0)
// Goes right through the board, so that it shows on both of its faces.
const shape=([kind,x,y,w,h,turn=0],up,deep,color)=>lens(kind==='drum'?
  part(x*SIZE,up+y*SIZE,0,w*SIZE,deep,h*SIZE,color,M.PLAIN,FLAT,'drum'):
  part(x*SIZE,up+y*SIZE,0,w*SIZE,h*SIZE,deep,color,M.PLAIN,rot(0,0,turn*Math.PI/180),kind))

// One lamp, `up` metres above the top of the board.
function lamp({color,icon},up,state){
  const sign=c=>SIGNS[icon].map(a=>shape(a,up,.3,c)),disc=(size,deep,c)=>shape(['drum',0,0,size,size],up,deep,c)
  if(state===ON)return [light(disc(1,.26,color)),...sign(DARK),...(icon==='pump'?[light(shape(WINDOW,up,.32,color))]:[])]
  const ring=c=>[disc(1,.22,c),disc(.84,.26,BOARD),...sign(c)]
  if(state===DEAD)return [...ring(SPENT),...BARS.map(a=>light(shape(a,up,.36,faint(CROSS))))]
  return state?ring(faint(color)).map(a=>a.color===BOARD?a:light(a)):ring(SPENT)
}
function words(name){
  const text=inscriptions.indexOf(name.toUpperCase())
  if(text<0)return []
  const h=Math.min(.36,NAME/(.607*name.length)),w=h*.607*name.length
  return [1,-1].map(side=>lens(part(0,-HEAD/2,side*.096,w,h,.018,CREAM,M.SIGN,rot(0,side>0?0:Math.PI),'box',text)))
}
// Everything that hangs from the top of the post. `loose` is a board that lies somewhere.
function board({name,lines,down},loose=false){
  const high=lines.length*STEP+.1,wide=Math.min(NAME,.36*.607*name.length)+.16
  const box=(y,w,h,d,color)=>lens(part(0,y,0,w,h,d,color,M.METAL))
  const list=[box(-HEAD/2,wide,HEAD-.04,.17,BOARD),box(-HEAD-high/2,WIDE,high,.18,BOARD),box(-HEAD-high/2,WIDE+.09,high+.09,.1,FRAME),...words(name)]
  lines.forEach((l,i)=>{
    const spent=down||loose,state=l.state===DEAD?DEAD:spent?'':l.state
    for(const a of lamp(LINES.find(row=>row.id===l.id),-HEAD-.05-(i+.5)*STEP,state))list.push(spent&&a.mat===M.GLOW?Object.assign(a,{mat:M.PLAIN}):a)
  })
  return placed(list,vec(),down?rot(0,0,TILT):ID)
}
const stateOf=d=>d.lines.reduce((text,l)=>text+l.state+' ',d.down?'down ':'')

function post(district,x,z,turn){
  const high=CLEAR+HEAD+.1+district.lines.length*STEP,half=high/2
  const foot=[part(0,.03-half,0,.5,.06,.5,STEEL,M.METAL),part(0,.02,0,.15,high-.04,.15,STEEL,M.METAL,ID,'drum')]
  const o={kind:'sign',p:vec(x,KERB+half,z),q:rot(0,turn*Math.PI/2),s:vec(1.3,high,.4),mass:.2,rooted:true,state:'',parts:foot}
  o.hulls=[part(0,CLEAR/2-half,0,.2,CLEAR,.2),part(0,(CLEAR+high)/2-half,0,WIDE,high-CLEAR,.18)]
  o.show=loose=>{
    o.state=stateOf(district)
    o.parts=foot.concat(placed(board(district,loose),vec(0,half,0)))
  }
  // Knocked over: the battery is gone with the cable.
  o.uprooted=()=>{
    o.show(true)
    o.show=o.uprooted=null
  }
  return o
}

export class Lamps{
  constructor(arena){
    this.districts=arena.districts
    this.revision=-1
    this.posts=[]
    for(const d of this.districts.list)for(const [x,z,turn] of PLACES[d.id]??[]){
      const o=post(d,x,z,turn),{mounting}=arena.physics
      arena.objects.push(o)
      if(mounting)mounting.add('prop',o)
      else arena.physics.mount?.(o)
      this.posts.push({o,d})
    }
    this.step()
  }
  step(){
    const {revision}=this.districts
    if(revision===this.revision)return
    this.revision=revision
    for(const {o,d} of this.posts)if(o.show&&!o.removed&&o.state!==stateOf(d))o.show()
  }
}
export const createLamps=arena=>arena.districts&&arena.objects&&arena.physics?new Lamps(arena):null
