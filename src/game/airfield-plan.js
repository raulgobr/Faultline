// The plan of the large airport, for everybody who builds or drives there. World
// metres, x to the east, z to the south. A plane with yaw 0 has its nose to the
// north (-Z), -PI/2 to the east, PI/2 to the west, PI to the south.
//
//   z  540..608   car parks, hotel, station: the side of the travellers
//   z  616        the road in front of the terminals (line 11)
//   z  632..700   terminals (old one: 570..612 around x=56), freight halls, hangars
//   z  690..880   the two piers of the new terminal, stands on both sides
//   z  952        taxiway A          z 1064  runway 09L/27R, for take-offs
//   z 1204        taxiway B          z 1344  runway 09R/27L, for landings
//   z 1456        ring road (line 26), also at x=-1008 and x=1008 (lines -18 and 18)
const E=-Math.PI/2,W=Math.PI/2,N=0,S=Math.PI
export const RUNWAYS=[
  {id:'north',z:1064,x0:-920,x1:920,wide:45,names:['09L','27R'],use:'departures'},
  {id:'south',z:1344,x0:-920,x1:920,wide:45,names:['09R','27L'],use:'arrivals'}
]
// Metres from the middle of a runway at which everybody waits for it.
export const HOLD=62
// Centre lines for taxiing, all along x (axis 1) or along z (axis 0) at `at`. Two
// lanes are joined wherever they cross or touch.
const along=(id,axis,at,from,to,wide=23)=>({id,axis,at,from,to,wide})
export const LANES=[
  along('A',1,952,-920,920),along('B',1,1204,-920,920),
  ...[-920,-560,-200,200,560,920].map((x,i)=>along('C'+(i+1),0,x,952,1344)),
  // In front of the old terminal, where the short runway used to be.
  along('N',1,740,-200,290),along('N1',0,-200,740,952),along('N2',0,60,740,952),along('N3',0,290,740,952),
  // Between the piers of the new one.
  along('P1',0,362,716,952),along('P2',0,610,716,952),along('P3',0,870,716,952),
  // Freight and hangars.
  along('F',1,826,-700,-340),along('F1',0,-340,826,952),along('F2',0,-700,826,952),along('H1',0,-800,745,952),along('H2',0,-905,745,952)
]
// Concourses: x of the middle, half the width, from z to z.
export const PIERS=[{id:'A',x:480,half:12,z0:690,z1:880},{id:'B',x:740,half:12,z0:690,z1:880}]
// Length and span of the types, see airliner-models.js.
export const SIZES={bizjet:[20,19],regional:[27,27],narrow:[38,36],wide:[64,60],heavy:[72,76]}
// `x`,`z` is the middle of the parked plane on the ground, `lane` the one it is
// pushed back to. Stands with a bridge have `pier`.
const GAP=5
const atPier=(pier,side,z,size,n)=>({id:pier.id+n,x:pier.x+side*(pier.half+GAP+SIZES[size][0]*.5),z,yaw:side<0?E:W,size,pier:pier.id,
  lane:pier.id==='A'?side<0?'P1':'P2':side<0?'P2':'P3'})
export const STANDS=[
  ...PIERS.flatMap(p=>[-1,1].flatMap((side,k)=>[['wide',731],['wide',798],['narrow',855]].map(([size,z],i)=>atPier(p,side,z,size,k*3+i+1)))),
  // Beside the old terminal.
  {id:'T4',x:256,z:644,yaw:N,size:'narrow',lane:'N'},
  // Without a bridge, for the buses.
  ...[728,772,816,860].map((z,i)=>({id:'R'+(i+1),x:924,z,yaw:E,size:i%2?'regional':'narrow',lane:'P3'})),
  // Freight, and the large hangars.
  ...[-420,-500,-580,-660].map((x,i)=>({id:'F'+(i+1),x,z:746,yaw:N,size:i===3?'heavy':'wide',cargo:true,lane:'F'}))
]
// The gates of the old terminal. The planes that stand there are built with it and stay,
// see GATES in areas/airport.js. So these are no stands for the traffic.
export const OLD_STANDS=[12,56,100].map((x,i)=>({id:'T'+(i+1),x,z:644,yaw:N,size:'narrow',pier:'T',lane:'N'}))
// Planes that wait for a crew or a spare part on the concrete between the piers and
// taxiway A, built with the field (areas/airfield-remote.js). They stay as well. Their
// tails end at z 912.5: the wing tip of the largest type passes at z 914.
const remote=(id,x,size,livery)=>({id,x,z:912.5-SIZES[size][0]*.5,yaw:N,size,livery,lane:'A',still:true})
export const REMOTE=[remote('A7',414,'narrow','vesper'),remote('A8',446,'bizjet','vesper'),remote('A9',520,'narrow','sealark'),
  remote('B7',664,'narrow','crown'),remote('B8',776,'regional','breakwater'),remote('R5',925,'bizjet','meridian')]
// Where the ground crews leave what they do not need: x0, z0, x1, z1, with a white line
// around it. The rows that stand there are in areas/airfield-remote.js.
export const YARDS=[[462.5,892.5,499.5,916.5],[541.5,883.5,578,916.5],[686,884,724,916.5],[729.5,895.5,757,916.5],[793.5,884,836,916.5],[961.8,811,969.6,891]]
// One more that only needs its lines and its number: what stands there belongs to Cargo City.
// `lead`: metres from the middle of the plane to where its line begins.
export const CARGO_STANDS=[{id:'F6',x:-852,z:771,yaw:N,size:'narrow',lead:21}]
// What a landing or starting plane needs free of buildings, masts and trees: the
// strip itself, and a slope of one in twenty from both of its ends.
export const STRIP=75,SLOPE=.05

// ---- the ground, for the painter of it (areas/airfield-ground.js and the shader in
// render/materials/airfield.js) and for everybody who wants to stay on it ----
// Half the width of a lane. Where two lanes meet, and where one leaves a runway, the
// painted line turns with this radius around the corner: planes that follow it stay
// on the pavement with all their wheels.
export const HALF_LANE=11.5,TURN=40
// Dark asphalt beside a lane and beside a runway, and paving beyond its ends.
export const LANE_SHOULDER=5,RUNWAY_SHOULDER=7.5,APRON_SHOULDER=4,BLAST_PAD=58
// Concrete for parked planes: rectangles, x0 to x1 and z0 to z1.
export const APRONS=[
  {id:'old',x0:-292,x1:318,z0:609,z1:766},
  {id:'piers',x0:334,x1:970,z0:700,z1:935},
  {id:'cargo',x0:-724,x1:-318,z0:698,z1:850},
  {id:'hangars',x0:-968,x1:-744,z0:640,z1:792},
  // The docks for lorries with the halls behind them, the wash, the old airliners, the
  // stand where engines are tested.
  {id:'docks',x0:-706,x1:-342,z0:627,z1:698},
  {id:'jets',x0:-980,x1:-952,z0:640,z1:742},
  {id:'wash',x0:-787,x1:-713,z0:796,z1:852},
  {id:'wrecks',x0:-510,x1:-450,z0:864,z1:914},
  {id:'stand',x0:-869,x1:-836,z0:846,z1:907},
  // Two fighters of the army, ready for the south runway.
  {id:'alert',x0:-545,x1:-512,z0:1238.5,z1:1261.5}
]
// Roads for the vehicles of the field, along x (axis 1) or z (axis 0), with white
// edges. The ring track along the fence is bare asphalt and has none.
export const SERVICE=[
  {axis:1,at:614,from:-60,to:290,wide:7},
  // One from the hangars to the old terminal, one behind the hall of the new one.
  {axis:1,at:705.5,from:-752,to:304,wide:6.5},{axis:1,at:694,from:296,to:964,wide:8},
  {axis:0,at:384,from:694,to:920,wide:7},{axis:0,at:586,from:694,to:920,wide:7},{axis:0,at:634,from:694,to:920,wide:7},
  {axis:0,at:845,from:694,to:920,wide:7},{axis:0,at:957,from:694,to:920,wide:8},
  // Behind the remote stands, from bay to bay around the closed piers.
  {axis:1,at:924.25,from:380,to:984,wide:9},
  // From both ends of taxiway A through the open gates to the ring road, see FENCE.
  {axis:1,at:952,from:-1000.5,to:-930,wide:9},{axis:1,at:952,from:930,to:1000.5,wide:9}
]
export const TRACK={x0:-984,x1:984,z0:640,z1:1432,wide:5}
// The fence of the field: its corners from the old terminal around the south and back.
export const FENCE={x0:-994,x1:994,z1:1442}
// Masts with floods around the large aprons, clear of every wing that rolls past. Who is
// pushed back crosses his lane with the whole tail: none stands behind a stand.
export const MASTS=[
  ...[764.5,828,880].map(z=>[326,z]),...[715,794,872].map(z=>[975,z]),...[434.2,540,684,792].map(x=>[x,911.5]),
  ...[-620,-540,-460,-380].map(x=>[x,866.5]),[-733,745],[-972,745]
]
