import {smooth} from '../../src/game/automotive-mesh.js'

// What the close-up adds to the drawings in automotive-specs.js. Metres, with
// the nose at -z. Lines are lists of [z,height].
//
// line   the pressed shoulder line on row 8 of the body and how it fades
// low    the light catcher along the foot of the doors
// doors  outline of the doors from the top of the front gap down, along the
//        sill and up again; `split` is the gap between two doors
// frame  where that outline goes on beside the glass, up to row `top`
export const drawings={
  saloon:{
    line:{from:[-1.8,-.95],to:[1.55,2.06],deep:.0075,reach:.12},
    low:{at:[[-.95,.375],[1.05,.465]],from:[-.96,-.6],to:[.7,1.05],deep:.0065,reach:.12},
    doors:{path:[[-.8,.96],[-.83,.74],[-.83,.52],[-.79,.36],[-.72,.255],[.955,.255],[.965,.36],[.985,.52],[1.04,.68],[1.12,.81],[1.15,.99]],split:.25},
    frame:{from:-.8,to:1.182,top:1.34,split:.25},
    trim:'chrome',sill:{from:-.96,to:1.02,low:.172,high:.235,out:.012},
    dome:{at:[[-2.2,.3],[-1.6,.42],[-1,.6]],high:.011,fade:[-2.12,-1.7]},
    lip:{high:.009,reach:.13},quarter:.985,ditch:true
  },
  suv:{
    line:{from:[-1.8,-.95],to:[1.6,2.1],deep:.008,reach:.13},
    low:{at:[[-.95,.49],[1.05,.55]],from:[-.96,-.6],to:[.7,1.05],deep:.007,reach:.12},
    doors:{path:[[-.76,1.08],[-.8,.85],[-.8,.6],[-.765,.44],[-.7,.362],[.93,.362],[.94,.48],[.965,.64],[1.02,.79],[1.1,.93],[1.128,1.1]],split:.25},
    frame:{from:-.76,to:1.126,top:1.3,split:.25},
    trim:'black',ditch:true,gate:{house:.735,top:1.5},sunroof:[-.02,.98,.43],
    dome:{at:[[-2.25,.36],[-1.6,.46],[-1,.62]],high:.014,fade:[-2.14,-1.75]}
  },
  hatch:{
    line:{from:[-1.6,-.85],to:[1.35,1.84],deep:.007,reach:.12},
    low:{at:[[-.86,.385],[.9,.475]],from:[-.88,-.55],to:[.55,.9],deep:.006,reach:.11},
    doors:{path:[[-.72,.99],[-.755,.76],[-.755,.52],[-.715,.36],[-.65,.262],[.815,.262],[.825,.38],[.845,.54],[.9,.7],[1.0,.83],[1.13,.93],[1.17,1.03]],split:.3},
    frame:{from:-.72,to:1.175,top:1.32,split:.3},
    trim:'black',sill:{from:-.86,to:.86,low:.182,high:.245,out:.012},ditch:true,gate:{house:.665,top:1.5},sunroof:[.1,.86,.38],
    dome:{at:[[-1.95,.26],[-1.4,.38],[-.92,.56]],high:.01,fade:[-1.88,-1.5]}
  },
  van:{
    line:{from:[-2.1,-1.35],to:[2.2,2.55],deep:.006,reach:.14},
    low:{at:[[-1.24,.45],[1.1,.47]],from:[-1.26,-.95],to:[.8,1.12],deep:.006,reach:.12},
    doors:{path:[[-1.62,1.25],[-1.6,1.12],[-1.42,.93],[-1.28,.74],[-1.2,.52],[-1.14,.335],[-.62,.335],[-.62,1.25]]},
    slide:{path:[[-.5,1.25],[-.5,.335],[.64,.335],[.64,1.25]],from:-.5,to:.64,rail:[.66,2.05,1.03]},
    frame:{from:-1.63,to:-.62,top:1.08},
    trim:'black',dome:{at:[[-2.6,.36],[-2.2,.5],[-1.9,.66]],high:.009,fade:[-2.55,-2.3]},
    moulding:{y:.6,h:.1,from:-1.24,to:2.45},
    // Pressings in the bare walls, as [z,z,row,row], and swages in the roof.
    pressed:[[-.42,.56,.09,.9],[.74,1.5,.09,.9],[1.58,2.34,.09,.9]],
    ribs:(x,z)=>.009*Math.max(0,Math.cos(Math.PI*x/.13))**3*smooth(-.75,-.6,z)*(1-smooth(2.15,2.3,z))*(1-smooth(.66,.7,Math.abs(x)))
  }
}
