// The measures of every kind of animal, in metres and tonnes. The models in
// tools/models/livestock*.mjs are built around the same joints, so nothing here
// can change without baking the set again.
//
// An animal looks along -Z and stands on y=0. `body` is where its trunk hangs, the
// other joints follow from there: neck, head, jaw, ears and tail as offsets from
// the joint before, `muzzle` how far the head reaches. Ears stand to the side, up
// (`upright`) or hang (`flop`). A leg has its joint `at` in the trunk, a `knee` below that, a
// `heel` below the knee and a foot of a certain height. `bend` tells to which side
// the knee goes: 1 forward, -1 backward.
const leg=(at,knee,heel,foot,bend)=>({at,knee,heel,foot,bend})
export const RIGS={
  cow:{height:1.45,long:2.45,wide:.78,nod:-.72,body:[0,1.06,0],neck:[0,.13,-.42],head:[0,.32,-.8],muzzle:.56,jaw:[0,-.07,-.07],ear:[.1,.06,-.05],
    tail:[0,.27,.86],tuft:[0,-.5,.06],fore:leg([.185,-.22,-.5],[0,-.4,.02],[0,-.31,0],.13,1),hind:leg([.19,-.12,.5],[0,-.4,.26],[0,-.41,-.06],.13,-1)},
  sheep:{height:.78,long:1.2,wide:.52,nod:-.55,body:[0,.58,0],neck:[0,.08,-.16],head:[0,.21,-.42],muzzle:.26,jaw:[0,-.035,-.035],ear:[.055,.03,-.005],
    tail:[0,.1,.44],tuft:[0,-.11,.02],fore:leg([.105,-.14,-.27],[0,-.19,.01],[0,-.17,0],.08,1),hind:leg([.11,-.1,.27],[0,-.19,.12],[0,-.21,-.03],.08,-1)},
  goat:{height:.76,long:1.15,wide:.4,nod:-.5,body:[0,.56,0],neck:[0,.08,-.18],head:[0,.28,-.35],muzzle:.27,jaw:[0,-.038,-.04],ear:[.055,.03,0],
    tail:[0,.15,.41],tuft:[0,-.02,.06],fore:leg([.095,-.12,-.26],[0,-.19,.01],[0,-.17,0],.08,1),hind:leg([.1,-.08,.26],[0,-.19,.13],[0,-.21,-.04],.08,-1)},
  horse:{height:1.6,long:2.4,wide:.66,nod:-.78,body:[0,1.17,0],neck:[0,.16,-.46],head:[0,.6,-.66],muzzle:.63,jaw:[0,-.08,-.07],ear:[.055,.115,.02],upright:true,
    tail:[0,.24,.76],tuft:[0,-.4,.14],fore:leg([.155,-.2,-.5],[0,-.45,.02],[0,-.36,0],.16,1),hind:leg([.16,-.1,.46],[0,-.45,.26],[0,-.46,-.07],.16,-1)},
  collie:{height:.56,long:.95,wide:.3,nod:-.22,body:[0,.42,0],neck:[0,.06,-.19],head:[0,.155,-.18],muzzle:.21,jaw:[0,-.024,-.045],ear:[.045,.055,.01],upright:true,
    tail:[0,.06,.28],tuft:[0,-.16,.12],hang:1.03,fore:leg([.075,-.06,-.2],[0,-.16,.02],[0,-.15,-.01],.05,-1),hind:leg([.08,-.02,.2],[0,-.18,.1],[0,-.17,-.03],.05,-1),claws:true},
  labrador:{height:.59,long:1.02,wide:.28,nod:-.2,body:[0,.44,0],neck:[0,.07,-.19],head:[0,.15,-.19],muzzle:.22,jaw:[0,-.028,-.05],ear:[.052,.036,-.012],flop:true,
    tail:[0,.07,.3],tuft:[0,-.14,.14],hang:.66,fore:leg([.08,-.06,-.21],[0,-.17,.02],[0,-.16,-.01],.05,-1),hind:leg([.085,-.02,.21],[0,-.19,.1],[0,-.18,-.03],.05,-1),claws:true},
  terrier:{height:.32,long:.6,wide:.17,nod:-.2,body:[0,.235,0],neck:[0,.045,-.105],head:[0,.095,-.1],muzzle:.13,jaw:[0,-.016,-.03],ear:[.03,.027,-.006],flop:true,
    tail:[0,.05,.165],tuft:[0,.055,.05],fore:leg([.045,-.03,-.115],[0,-.085,.01],[0,-.08,-.005],.04,-1),hind:leg([.048,-.01,.115],[0,-.1,.055],[0,-.085,-.015],.04,-1),claws:true},
  cat:{height:.27,long:.52,wide:.14,nod:-.12,body:[0,.2,0],neck:[0,.026,-.1],head:[0,.05,-.09],muzzle:.075,jaw:[0,-.013,-.022],ear:[.026,.032,.005],upright:true,
    tail:[0,.03,.15],tuft:[0,-.06,.14],hang:.0,fore:leg([.038,-.02,-.1],[0,-.075,.015],[0,-.075,-.01],.03,-1),hind:leg([.042,-.005,.1],[0,-.085,.05],[0,-.08,-.02],.03,-1),claws:true},
  hen:{bird:true,height:.4,long:.42,wide:.22,nod:0,body:[0,.215,0],neck:[0,.055,-.085],head:[0,.125,-.035],muzzle:.05,jaw:[0,0,0],ear:[0,0,0],
    wing:[.085,.045,-.05],fore:leg([.048,-.05,.0],[0,-.05,.03],[0,-.1,-.02],.015,-1)},
  rooster:{bird:true,height:.55,long:.55,wide:.24,nod:0,body:[0,.27,0],neck:[0,.075,-.09],head:[0,.175,-.03],muzzle:.055,jaw:[0,0,0],ear:[0,0,0],
    wing:[.09,.05,-.05],fore:leg([.05,-.06,.0],[0,-.065,.035],[0,-.13,-.025],.015,-1)}
}

// What an animal is like. `mass` in tonnes. Speeds in metres a second for a walk, a
// trot and a run, `stride` the metres of one round of its legs at each of them.
// `herd` is how far it may be from its own, `shy` how close a stranger may come.
export const NATURE_OF={
  cow:{mass:.6,walk:.85,trot:2.6,run:7,stride:[1.35,2.3,3.5],shy:3.2,herd:16,voice:'moo'},
  sheep:{mass:.075,walk:.6,trot:1.9,run:5.6,stride:[.75,1.25,1.9],shy:7,herd:8,voice:'baa'},
  goat:{mass:.055,walk:.65,trot:2.1,run:6,stride:[.75,1.3,2],shy:4,herd:10,voice:'bleat'},
  horse:{mass:.54,walk:1.2,trot:3.6,run:12.5,stride:[1.7,2.7,5.2],shy:2.6,herd:16,voice:'neigh'},
  collie:{mass:.02,walk:1.1,trot:2.9,run:9.5,stride:[.62,1.05,2.1],shy:0,herd:30,voice:'bark'},
  labrador:{mass:.03,walk:1.1,trot:2.8,run:8.5,stride:[.68,1.1,2.1],shy:0,herd:12,voice:'bark'},
  terrier:{mass:.007,walk:.8,trot:2.2,run:6.8,stride:[.36,.62,1.3],shy:0,herd:12,voice:'yap'},
  cat:{mass:.0045,walk:.55,trot:1.8,run:8.5,stride:[.32,.55,1.35],shy:4.5,herd:14,voice:'meow'},
  hen:{mass:.0025,walk:.35,trot:1.1,run:3.6,stride:[.17,.3,.55],shy:2,herd:7,voice:'cluck'},
  rooster:{mass:.0035,walk:.4,trot:1.2,run:3.8,stride:[.22,.36,.62],shy:1.6,herd:7,voice:'crow'}
}
// Coats: colour of the main coat and the row of the palette in
// src/render/materials/coat.js that holds the second one, the skin and the horn.
export const PALETTE={HOLSTEIN:0,BROWN:1,WOOL:2,BAY:3,CHESTNUT:4,GOAT:5,HEN:6,ROOSTER:7,COLLIE:8,PLAIN:9,TERRIER:10,TABBY:11,SOLID:12,DARK_WOOL:13}
export const COATS={
  cow:[[0xd3c9b8,PALETTE.HOLSTEIN],[0x5c3c2b,PALETTE.BROWN]],
  sheep:[[0xd9d0ba,PALETTE.WOOL],[0xcfc3a8,PALETTE.WOOL],[0x4a3b30,PALETTE.DARK_WOOL]],
  goat:[[0xd2c8b6,PALETTE.GOAT],[0x6b4c36,PALETTE.GOAT],[0xb99468,PALETTE.GOAT]],
  horse:[[0x5a3420,PALETTE.BAY],[0x85502c,PALETTE.CHESTNUT]],
  collie:[[0x1b1816,PALETTE.COLLIE]],
  labrador:[[0xb5986b,PALETTE.PLAIN],[0x221c18,PALETTE.PLAIN],[0x5a3320,PALETTE.PLAIN]],
  terrier:[[0xd6cdbd,PALETTE.TERRIER]],
  cat:[[0x85715a,PALETTE.TABBY],[0xc07a35,PALETTE.TABBY],[0x1a1817,PALETTE.SOLID],[0xddd6c8,PALETTE.SOLID]],
  hen:[[0x8c4a22,PALETTE.HEN],[0xd6cdbf,PALETTE.HEN]],
  rooster:[[0xb0581c,PALETTE.ROOSTER]]
}
