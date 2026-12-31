// Where everything stands in Ironside Docks, in world metres. The quay runs
// north to south, the bridge comes ashore at z=56 and cuts it in two.
export const TOP=.22                       // paving of the lots and the quay
export const EDGE=-462                     // face of the quay wall
export const quay={left:-496.5,right:EDGE,top:-168,bottom:168}
// The rails of the big cranes, and where the cranes stand on them. `up` lifts
// the boom so that ships can pass below. The first two unload the ship at the quay.
export const RAILS={sea:-466.5,land:-492.5}
export const cranes=[
  {name:'CRANE 1',z:-80.7},{name:'CRANE 2',z:-39,out:12.9},{name:'CRANE 3',z:14,up:true},{name:'CRANE 4',z:97,up:true}
]
// Runs of crane rail along z. The road to the bridge stays free.
export const railRuns=[[-108,36],[77,113]]
// The yard is four blocks of six rows each. A portal crane spans a block and the
// lane of the lorries on its east side.
export const yard={blocks:[-645,-616,-587,-552],row:2.92,rows:6,slot:12.95,
  // Middles of the slots along z, with a cross lane in between.
  slots:[-147,-134,-121,-108,-95,-66,-53,-40,-27,-14],lane:4.6}
export const portals=[{x:-645,z:-114},{x:-587,z:-45},{x:-552,z:-101}]
export const gate={x:-598,z:33}
export const sidings=[-770,-764.4,-756.4,-750.8]    // tracks along z
export const customs={x:-529.5,z:81}
export const sheds={
  // West to east, two long halls of three houses each.
  north:{z:83.4,x:[-647.4,-615.8,-584.2]},south:{z:141,x:[-647.4,-615.8,-584.2]},
  market:{x:-483.6,z:131},depot:{x:-703,z:85}
}
// Middle of the ship at the quay, bow to the north.
export const berth={x:-453.6,z:-58.6}
export const slip={x:-481,z:-138,long:52,beam:11.4,high:9.6}
export const light={x:-471,z:159}
