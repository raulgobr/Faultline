// The animals of the open country: how their bones lie, how large they are and
// how they move. tools/models/animals.mjs builds the bodies around the same
// joints, src/render/beasts.js bends them, wildlife-pose.js moves the bones.
//
// A joint is [forward, up, sideways] in metres on an animal that stands still on
// flat ground, sideways to the right. In the world it looks along -z.
export const BONES=['pelvis','loin','chest','neck','nape','head','jaw','earL','earR','tail','brush',
  'bladeL','armL','foreL','cannonL','hoofL','bladeR','armR','foreR','cannonR','hoofR',
  'thighL','shankL','metaL','footL','thighR','shankR','metaR','footR']
export const BONE=Object.freeze(Object.fromEntries(BONES.map((name,i)=>[name,i])))

const scaled=(joints,s)=>Object.fromEntries(Object.entries(joints).map(([k,p])=>[k,p.map(v=>v*s)]))
const deer={
  loin:[-.06,.93],pelvis:[-.30,.98],chest:[.10,.95],
  neck:[.40,.94],nape:[.62,1.205],head:[.785,1.41],nose:[1.095,1.215],jaw:[.85,1.345],
  ear:[.785,1.465,.052],earTip:[.735,1.625,.175],tail:[-.645,1.0],brush:[-.69,.92],tailTip:[-.70,.83],
  blade:[.245,1.04,.06],shoulder:[.455,.80,.115],elbow:[.29,.665,.115],wrist:[.32,.37,.10],fetlock:[.32,.105,.095],toe:[.385,0,.095],
  hip:[-.455,.875,.10],knee:[-.285,.695,.135],hock:[-.585,.475,.105],ankle:[-.55,.115,.10],hindToe:[-.475,0,.10],
  eye:[.888,1.408,.056]
}
// Gait: metres per second for walk, trot and flight, `gather` how far the back
// bends in a gallop, `leap` metres that it rises, `flight` its fastest gait.
export const KINDS={
  hind:{joints:deer,tall:1.12,mass:105,walk:1.15,trot:3.6,run:12.5,gather:.10,leap:.34,flight:'gallop',cloven:true,
    alert:[.42,-.10,-.16],graze:[-1.22,-.52,.34],drink:[-1.30,-.52,.30]},
  stag:{joints:{...scaled(deer,1.17)},tall:1.31,mass:190,walk:1.2,trot:3.8,run:12.5,gather:.08,leap:.30,flight:'gallop',cloven:true,
    alert:[.34,-.06,-.12],graze:[-1.18,-.50,.32],drink:[-1.28,-.50,.28]},
  roe:{joints:{...scaled(deer,.64),head:[.485,.885],nose:[.665,.79],jaw:[.53,.85],ear:[.487,.925,.034],earTip:[.455,1.045,.115],eye:[.552,.885,.036],
      nape:[.385,.755],tail:[-.405,.645],brush:[-.415,.63],tailTip:[-.42,.61]},
    tall:.72,mass:24,walk:1.0,trot:3.0,run:12,gather:.14,leap:.55,flight:'bound',cloven:true,
    alert:[.40,-.08,-.14],graze:[-1.22,-.50,.34],drink:[-1.3,-.5,.3]},
  boar:{joints:{loin:[-.06,.58],pelvis:[-.28,.60],chest:[.10,.60],
      neck:[.36,.62],nape:[.48,.64],head:[.58,.655],nose:[1.05,.375],jaw:[.68,.53],
      ear:[.60,.80,.085],earTip:[.575,.95,.15],tail:[-.565,.64],brush:[-.60,.55],tailTip:[-.61,.38],
      blade:[.20,.74,.08],shoulder:[.385,.50,.135],elbow:[.245,.395,.135],wrist:[.275,.215,.115],fetlock:[.275,.075,.11],toe:[.335,0,.11],
      hip:[-.37,.53,.11],knee:[-.23,.385,.145],hock:[-.455,.265,.11],ankle:[-.425,.075,.105],hindToe:[-.36,0,.105],eye:[.765,.635,.083]},
    tall:.86,mass:110,walk:1.0,trot:2.8,run:9.5,gather:.10,leap:.16,flight:'gallop',cloven:true,
    alert:[.10,.02,.06],graze:[-.30,-.20,-.10],drink:[-.40,-.22,-.05]},
  fox:{joints:{loin:[-.02,.325],pelvis:[-.12,.34],chest:[.05,.325],
      neck:[.165,.33],nape:[.235,.385],head:[.295,.425],nose:[.477,.367],jaw:[.335,.39],
      ear:[.303,.462,.030],earTip:[.2938,.5443,.0485],tail:[-.245,.335],brush:[-.36,.27],tailTip:[-.64,.15],
      blade:[.085,.365,.028],shoulder:[.185,.285,.046],elbow:[.105,.215,.046],wrist:[.125,.085,.042],fetlock:[.135,.022,.042],toe:[.165,0,.042],
      hip:[-.175,.30,.04],knee:[-.10,.205,.052],hock:[-.25,.115,.042],ankle:[-.225,.022,.042],hindToe:[-.19,0,.042],eye:[.362,.424,.027]},
    tall:.39,mass:7,walk:.8,trot:2.4,run:10,gather:.34,leap:.16,flight:'gallop',
    alert:[.28,-.04,-.10],graze:[-.95,-.42,.30],drink:[-1.02,-.42,.30]},
  hare:{joints:{loin:[-.03,.19],pelvis:[-.10,.195],chest:[.03,.18],
      neck:[.12,.18],nape:[.155,.205],head:[.18,.23],nose:[.305,.19],jaw:[.215,.205],
      ear:[.185,.262,.016],earTip:[.125,.385,.045],tail:[-.225,.15],brush:[-.245,.165],tailTip:[-.265,.185],
      blade:[.075,.205,.025],shoulder:[.145,.145,.038],elbow:[.085,.11,.038],wrist:[.115,.045,.034],fetlock:[.122,.014,.034],toe:[.142,0,.034],
      hip:[-.135,.155,.038],knee:[-.045,.115,.052],hock:[-.215,.045,.042],ankle:[-.11,.014,.042],hindToe:[-.075,0,.042],eye:[.238,.234,.0265]},
    tall:.25,mass:4,walk:.5,trot:1.6,run:13,gather:.55,leap:.26,flight:'bound',hops:true,rise:[.95,-.02],
    alert:[.30,.05,-.05],graze:[-.45,-.25,.20],drink:[-.5,-.25,.2]},
  bear:{joints:{loin:[-.06,.72],pelvis:[-.32,.74],chest:[.12,.74],
      neck:[.46,.78],nape:[.60,.835],head:[.72,.87],nose:[1.10,.715],jaw:[.82,.77],
      ear:[.755,.985,.10],earTip:[.745,1.075,.135],tail:[-.70,.72],brush:[-.735,.68],tailTip:[-.75,.62],
      blade:[.235,.92,.11],shoulder:[.47,.63,.19],elbow:[.28,.50,.20],wrist:[.34,.16,.17],fetlock:[.42,.045,.17],toe:[.53,0,.17],
      hip:[-.45,.68,.15],knee:[-.25,.45,.20],hock:[-.53,.115,.17],ankle:[-.36,.04,.17],hindToe:[-.24,0,.17],eye:[.885,.885,.073]},
    tall:1.07,mass:260,walk:1.1,trot:2.8,run:10.5,gather:.20,leap:.14,flight:'gallop',flat:true,rise:[1.2,.09],
    alert:[.24,.04,.02],graze:[-.75,-.40,.20],drink:[-.85,-.40,.2]},
  wolf:{joints:{loin:[-.05,.665],pelvis:[-.24,.685],chest:[.08,.67],
      neck:[.30,.67],nape:[.44,.755],head:[.545,.815],nose:[.86,.715],jaw:[.62,.755],
      ear:[.553,.888,.052],earTip:[.545,1.01,.088],tail:[-.475,.655],brush:[-.545,.50],tailTip:[-.59,.20],
      blade:[.15,.745,.05],shoulder:[.335,.585,.085],elbow:[.19,.455,.085],wrist:[.22,.185,.075],fetlock:[.24,.045,.075],toe:[.305,0,.075],
      hip:[-.36,.625,.075],knee:[-.215,.435,.095],hock:[-.50,.225,.075],ankle:[-.46,.045,.075],hindToe:[-.385,0,.075],eye:[.672,.822,.050]},
    tall:.81,mass:44,walk:1.1,trot:3.0,run:12,gather:.28,leap:.18,flight:'gallop',
    alert:[.22,-.02,-.06],graze:[-.95,-.45,.32],drink:[-1.05,-.45,.30]}
}
export const NAMES=Object.keys(KINDS)
// The joint around which each bone turns, in the order of BONES, as x, y, z in
// the space of the model.
const JOINT={pelvis:'pelvis',loin:'loin',chest:'chest',neck:'neck',nape:'nape',head:'head',jaw:'jaw',ear:'ear',tail:'tail',brush:'brush',
  blade:'blade',arm:'shoulder',fore:'elbow',cannon:'wrist',hoof:'fetlock',thigh:'hip',shank:'knee',meta:'hock',foot:'ankle'}
export function restJoints(kind){
  const {joints}=KINDS[kind]
  return BONES.map(name=>{
    const side=name.endsWith('L')?-1:name.endsWith('R')?1:0,[f,y,x=0]=joints[JOINT[side?name.slice(0,-1):name]]
    return [x*side,y,-f]
  })
}
