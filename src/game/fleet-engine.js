import {ID,MAT as M} from './common.js'

// The fire engine of Breakwater City: a ladder truck with a crew cab, a pump
// and four lockers on each side. Its shapes are modelled in
// tools/models/rescue-engine-*.mjs and baked into src/assets/models/rescue.bin.
const RED=0xb51d21,WHITE=0xf0f0ea,GLASS=0x193043,CHROME=0xced0c9
const LAMP=0xffefcb,STOP=0xe4271b,AMBER=0xffa426,FLASH=0xff241d

// The box of every shape in metres, centre and size, with the road at y=0.
// The bake tool scales the models by the same table. Models may reach beyond
// their box, as mirrors and steps do. The pieces of the cab share one.
const CAB=[[0,1.86,-3.445],[2.44,2.48,3.15]]
export const ENGINE={
  engineSkirt:CAB,engineTop:CAB,engineGlass:CAB,
  engineBody:[[0,1.74,1.615],[2.43,2.04,6.93]],
  engineLadder:[[0,3.36,-.3],[1.24,.56,8.98]],
  engineMonitor:[[0,3.546,-5.2],[.42,.4,.84]],
  engineBeams:[[0,1.245,-5.1],[2.2,.18,.06]],
  engineStops:[[0,1.5,5.125],[2.34,1.1,.04]],
  engineAmbers:[[0,1.2,0],[2.5,.6,10.3]],
  engineFlashL:[[0,2.3,0],[2.6,1.8,9.9]],engineFlashR:[[0,2.3,0],[2.6,1.8,9.9]],
  engineFlashW:[[0,3.165,-4.778],[.5,.1,.25]]
}
const TURNTABLE=[0,3.26,3.386],TIP=[0,3.546,-4.94]

export function engine(m,wheel){
  const {u,box,hull,joint,muzzle}=m
  hull(0,.91,.01,2.4,.74,10.56,35)
  hull(0,2.014,-3.407,2.46,1.922,3.139,20)
  hull(0,1.98,1.737,2.43,1.67,6.724,30)
  hull(0,.37,-3.58,2.39,.74,.951,5)
  hull(0,.37,3.32,2.39,.74,2.574,10)
  // The Canvas fallback draws boxes, so it needs one per body only.
  const piece=(name,color,mat,thin=true)=>{
    const [p,s]=ENGINE[name]
    return Object.assign(box(...p,...s,color,mat,ID,name),{thin})
  }
  const flash=(name,color,group)=>u.strobes.push({a:piece(name,color,M.GLOW),c:color,group})
  piece('engineSkirt',RED,M.CAB,false);piece('engineTop',WHITE,M.CAB)
  piece('engineGlass',GLASS,M.GLASS).param=2
  piece('engineBody',RED,M.CAB,false)
  piece('engineBeams',LAMP,M.GLOW);piece('engineStops',STOP,M.GLOW);piece('engineAmbers',AMBER,M.GLOW)
  // Two sets of red lamps take turns, each spread over both sides.
  flash('engineFlashL',FLASH,0);flash('engineFlashR',FLASH,1);flash('engineFlashW',LAMP,3)
  for(const side of [-1,1])for(const z of [-3.58,2.61,4.017])wheel(m,side,1.05,z,.545,.334,CHROME)
  u.ladder=joint(...TURNTABLE,()=>{
    piece('engineLadder',RED,M.CAB,false)
    u.nozzle=joint(...TIP,()=>{
      piece('engineMonitor',RED,M.CAB)
      muzzle(0,3.546,-5.605)
    })
  })
}
