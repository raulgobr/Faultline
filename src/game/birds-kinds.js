// The kinds of birds, in metres, seconds and radians. Three places have to agree
// on these numbers: the models (tools/models/birds.mjs), the vertex stage that
// beats their wings (src/render/materials/plumage.js) and the flock itself.
//
// Every bird is one instance of the material BIRD, a number like those of MAT and no
// finish: its corners name FEATHER, HORN and GLOSS_BLACK like those of any animal.
// The param holds the kind, whether it sits and its coat, and from these follows the
// colour of each spot. The four numbers of the tint are free for how it moves:
//   in the air    phase of the beat, strength of the beat, wings drawn in, braking (feet out, tail spread)
//   on its feet   phase of the walk, length of the steps, head down to the ground, head turned (.5 is ahead)
export const BIRD=58,SITS=16,COAT=32
//   joint   where the wing turns: x and y of the shoulder, x and z of the wrist
//   beat    angles of a full beat: arm, hand behind it, hand drawn in on the way up, twist
//   hold    wing in a glide: arm, hand, half the span, how far the body rides up and down
//   stand   on its feet: y and z of the hip, y and z of the foot of the neck
//   peck    pitch of the body and bend of the neck that bring the beak to the ground
//   legs    y and z of the hip in flight, length of a step, width of a feather on the back
const kind=(name,look,flight)=>({name,shape:'bird'+name[0].toUpperCase()+name.slice(1),...look,...flight})
export const KINDS=[
  kind('pigeon',{joint:[.034,.012,.150,-.075],beat:[.98,.42,.80,.34],hold:[.16,-.04,.33,.012],stand:[.100,.012,.166,-.082],peck:[.62,.95],legs:[-.026,.030,.055,.011]},
    {cruise:13,slow:4,rate:6.4,turn:3.2,climb:4.2,step:.34,near:24}),
  kind('gull',{joint:[.052,.016,.320,-.140],beat:[.62,.34,.52,.20],hold:[.17,-.26,.70,.030],stand:[.150,.020,.215,-.160],peck:[.52,.98],legs:[-.045,.050,.085,.020]},
    {cruise:11,slow:4,rate:2.9,turn:1.5,climb:2.4,step:.42,near:42}),
  kind('crow',{joint:[.044,.014,.215,-.108],beat:[.74,.32,.58,.24],hold:[.08,.05,.475,.018],stand:[.135,.018,.222,-.112],peck:[.60,.90],legs:[-.036,.040,.075,.017]},
    {cruise:11,slow:4,rate:3.8,turn:2,climb:2.8,step:.36,near:32}),
  kind('starling',{joint:[.019,.007,.085,-.042],beat:[.92,.34,.80,.30],hold:[.06,-.03,.19,.006],stand:[.060,.007,.108,-.046],peck:[.72,.80],legs:[-.016,.018,.034,.007]},
    {cruise:14,slow:4,rate:11,turn:5,climb:5,step:.3,near:15}),
  // The same small bird in brown.
  kind('sparrow',{shape:'birdStarling',joint:[.019,.007,.085,-.042],beat:[.92,.34,.80,.30],hold:[.06,-.03,.19,.006],stand:[.060,.007,.108,-.046],peck:[.72,.80],legs:[-.016,.018,.034,.007]},
    {cruise:9,slow:3,rate:13,turn:6,climb:4,step:.3,near:15,size:.76}),
  kind('goose',{joint:[.078,.022,.380,-.168],beat:[.58,.32,.42,.18],hold:[.06,-.08,.82,.034],stand:[.190,.030,.285,-.225],peck:[.30,1.75],legs:[-.070,.070,.120,.030]},
    {cruise:16,slow:6,rate:3.7,turn:.7,climb:2,step:.4,near:55}),
  kind('eagle',{joint:[.074,.022,.500,-.195],beat:[.52,.26,.40,.16],hold:[.10,.14,1.07,.030],stand:[.210,.060,.440,-.115],peck:[.45,.85],legs:[-.060,.080,.100,.034]},
    {cruise:12,slow:6,rate:2.1,turn:.6,climb:2,step:.3,near:80}),
  // Blue above and pale below, with a fork for a tail. It never sits down.
  kind('swallow',{joint:[.015,.006,.066,-.046],beat:[.80,.34,.80,.30],hold:[.08,-.06,.17,.006],stand:[.060,.007,.108,-.046],peck:[.72,.80],legs:[-.016,.018,.034,.007]},
    {cruise:12,slow:6,rate:7.5,turn:7,climb:5,step:.3,near:18}),
  // Ten starlings that keep together, for the cloud at dusk: one instance, far away only.
  kind('swarm',{joint:[.019,.007,.085,-.042],beat:[0,0,0,0],hold:[0,0,1,.05],stand:[0,0,0,0],peck:[0,0],legs:[-.016,.018,.034,.007]},
    {cruise:14,slow:6,rate:3,turn:5,climb:6,step:.3,near:0})
]
export const KIND=Object.fromEntries(KINDS.map((k,i)=>[k.name,i]))
