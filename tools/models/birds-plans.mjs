// Measures of the birds, in metres. A bird looks to -Z with its body around the
// origin in flight, and stands on y=0 with its feet around the origin at rest.
// Where the wings turn is in src/game/birds-kinds.js, because the flock and the
// vertex stage need it as well.
//   body  length without neck and tail, half width, half height
//   neck  length in flight, radius   head  half width, half height, length
//   air   it has no model on its feet
//   beak  length, half width, half height, how far the tip hooks down
//   eye   radius, forward, up        tail  length, half angle of the fan, half width of a feather, feathers, shape
//   stand tilt of the body, height of its middle, head: y and z of the middle, curve of the neck
//   leg   half stance, length and radius of the shank, length of a toe, radius of a toe, webbed, feathered
//   wing  leading edge from the shoulder over elbow and wrist to the end of the hand as [x,z], chord and thickness there,
//         arm: feathers of the arm and the line of their tips, hand: the same for the fingers, finger: how narrow they end
export const plans={
  pigeon:{body:[.200,.046,.050],neck:[.024,.0185],head:[.0168,.0190,.043],beak:[.021,.0046,.0044,.10],eye:[.0050,-.004,.004],
    tail:[.118,.36,.0135,10,'square'],stand:{tilt:.40,middle:.122,head:[.243,-.110],back:.014},
    leg:{stance:.021,shank:.032,thick:.0028,toe:.027,claw:.0021},
    wing:{edge:[[.026,-.050],[.085,-.062],[.150,-.088],[.215,-.072]],chord:[.088,.080,.066,.022],thick:[.014,.011,.008,.003],
      arm:9,trail:[[.034,.066],[.090,.080],[.150,.078]],hand:10,fan:[[.170,.080],[.225,.074],[.288,.040],[.322,-.006],[.328,-.036]],finger:.72}},
  gull:{body:[.340,.066,.070],neck:[.050,.036],head:[.027,.031,.074],beak:[.050,.0070,.0095,.16],eye:[.0062,-.008,.006],
    tail:[.160,.34,.0230,10,'round'],stand:{tilt:.12,middle:.180,head:[.306,-.206],back:.012},
    leg:{stance:.030,shank:.060,thick:.0052,toe:.050,claw:.0036,web:true},
    wing:{edge:[[.040,-.075],[.170,-.108],[.320,-.158],[.455,-.128]],chord:[.140,.130,.108,.036],thick:[.025,.019,.013,.005],
      arm:13,trail:[[.050,.105],[.180,.104],[.320,.074]],hand:10,fan:[[.352,.068],[.470,.046],[.602,.000],[.684,-.046],[.702,-.078]],finger:.62}},
  crow:{body:[.270,.057,.060],neck:[.030,.034],head:[.024,.0275,.066],beak:[.053,.0082,.0105,.12],eye:[.0054,-.008,.005],
    tail:[.178,.30,.0225,11,'round'],stand:{tilt:.34,middle:.165,head:[.298,-.150],back:.012},
    leg:{stance:.028,shank:.054,thick:.0042,toe:.044,claw:.0034},
    wing:{edge:[[.034,-.064],[.120,-.086],[.215,-.122],[.300,-.102]],chord:[.134,.122,.100,.034],thick:[.019,.015,.011,.004],
      arm:10,trail:[[.044,.112],[.130,.126],[.220,.120]],hand:10,fan:[[.250,.122],[.318,.112],[.388,.078],[.446,.016],[.472,-.034],[.436,-.084]],finger:.46}},
  starling:{body:[.122,.027,.029],neck:[.012,.0165],head:[.0125,.0140,.034],beak:[.026,.0030,.0032,.02],eye:[.0030,-.004,.002],
    tail:[.060,.26,.0085,8,'square'],stand:{tilt:.62,middle:.071,head:[.137,-.064],back:.007},
    leg:{stance:.013,shank:.022,thick:.0016,toe:.018,claw:.0013},
    wing:{edge:[[.015,-.030],[.048,-.035],[.085,-.050],[.122,-.040]],chord:[.048,.043,.035,.011],thick:[.008,.006,.004,.002],
      arm:7,trail:[[.020,.034],[.052,.039],[.086,.035]],hand:9,fan:[[.098,.035],[.128,.022],[.165,-.003],[.190,-.030]],finger:.55}},
  swallow:{air:true,body:[.104,.0215,.0235],neck:[.008,.0140],head:[.0115,.0118,.030],beak:[.011,.0042,.0026,.12],eye:[.0026,-.003,.002],
    tail:[.058,.26,.0062,8,'fork'],stand:{tilt:.35,middle:.048,head:[.083,-.060],back:.004},
    leg:{stance:.010,shank:.012,thick:.0014,toe:.012,claw:.0010},
    wing:{edge:[[.013,-.026],[.038,-.034],[.066,-.050],[.094,-.044]],chord:[.042,.038,.030,.010],thick:[.007,.005,.0035,.0015],
      arm:7,trail:[[.017,.026],[.040,.026],[.064,.014]],hand:9,fan:[[.074,.012],[.100,.006],[.130,-.002],[.156,-.012],[.176,-.018]],finger:.50}},
  goose:{body:[.460,.098,.104],neck:[.235,.031],head:[.026,.030,.082],beak:[.056,.0125,.0125,.06],eye:[.0056,-.004,.006],
    tail:[.125,.46,.0220,12,'round'],stand:{tilt:.10,middle:.250,head:[.600,-.300],back:.050},
    leg:{stance:.050,shank:.080,thick:.0080,toe:.078,claw:.0050,web:true},
    wing:{edge:[[.056,-.110],[.210,-.140],[.380,-.194],[.532,-.160]],chord:[.208,.188,.152,.050],thick:[.034,.026,.018,.007],
      arm:14,trail:[[.074,.160],[.220,.160],[.380,.124]],hand:10,fan:[[.420,.120],[.550,.094],[.694,.034],[.790,-.040],[.808,-.088]],finger:.52}},
  eagle:{body:[.400,.094,.092],neck:[.050,.050],head:[.036,.041,.100],beak:[.048,.0120,.0190,.52],eye:[.0078,-.014,.008],
    tail:[.300,.44,.0380,12,'round'],stand:{tilt:.92,middle:.290,head:[.545,-.158],back:.020},
    leg:{stance:.050,shank:.070,thick:.0150,toe:.062,claw:.0085,feathered:true},
    wing:{edge:[[.056,-.110],[.270,-.154],[.500,-.224],[.690,-.186]],chord:[.248,.246,.222,.076],thick:[.036,.030,.020,.008],
      arm:14,trail:[[.080,.200],[.280,.238],[.500,.220]],hand:10,fan:[[.570,.220],[.716,.192],[.866,.116],[1.004,-.006],[1.062,-.084],[1.010,-.214]],finger:.40}}
}
