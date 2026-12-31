import {rainLightGLSL,readDepthGLSL} from './rain-shaders.js'
import {frameBlock} from './glsl.js'

// Water that the wheels throw up. Puffs hang behind the rear wheels of every car
// that drives fast enough. They are worked out from where the car is now and how
// fast it goes, so nothing has to be remembered from one picture to the next.
const CARS=20,PUFFS=34
const REACH=75                // metres
const SLOW=3.5                // m/s, below that the tyres only roll
const AIRBORNE=new Set(['helicopter','fighter','drone','boat'])
const PAUSE=.25               // seconds between two looks through the whole city
const DRIVE=18                // metres that car and camera close up in that time
const NEAR=192
const NONE=[]
const onWheels=o=>(o.vehicle||o.military)&&!AIRBORNE.has(o.kind)
const speedOf=o=>o.active&&o.beforeV?Math.hypot(o.beforeV.x,o.beforeV.z):Math.abs(o.velocity||(o.military?o.speed:0)||0)
const within=(p,eye,reach)=>!!p&&(p.x-eye.x)**2+(p.z-eye.z)**2<reach*reach&&Math.abs(p.y-eye.y)<reach

const vertex=rainLightGLSL+`
uniform vec4 cars[${CARS}];   // middle of the car on the road, speed
uniform vec4 ways[${CARS}];   // heading, half the length, half the width
uniform vec2 breeze;
uniform float now;
flat out vec4 tint;
out vec2 at;
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  tint=vec4(0.);
  vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1);
  at=corner*2.-1.;
  vec4 car=cars[gl_InstanceID/${PUFFS}],way=ways[gl_InstanceID/${PUFFS}];
  if(car.w<=0.)return;
  float n=float(gl_InstanceID),life=mix(.45,.95,hash12(vec2(n,2.7))),clock=now/life+hash12(vec2(n,9.1))*7.,t=fract(clock);
  vec2 h=hash22(vec2(n,mod(floor(clock),997.)));
  float fast=smoothstep(${SLOW.toFixed(2)},15.,car.w),age=t*life,side=(gl_InstanceID&1)==0?-1.:1.;
  // The wake drags the water along behind the car for a moment.
  float behind=way.z*.62+car.w*age*mix(.42,.8,h.x),off=way.w*.78+(h.y-.35)*.9*t;
  vec3 p=car.xyz-vec3(way.x,0.,way.y)*behind+vec3(-way.y,0.,way.x)*(side*off);
  p.xz+=breeze*(age*.7);
  p.y+=.08+(.35+1.5*fast*h.y)*t*(1.45-t);
  float size=mix(.16,.75+.75*fast,sqrt(t))*mix(.7,1.2,h.x);
  vec3 d=p-eye,ahead=cross(upDir,rightDir);
  float deep=dot(d,ahead);
  if(deep<.4)return;
  float strong=fast*rainfall.x*(1.-t)*smoothstep(0.,.08,t)*.24*smoothstep(${REACH}.,${REACH-20}.,length(d))*smoothstep(.4,1.6,deep);
  // The tail lights shine into it.
  vec3 light=dropLight(p)+vec3(.55,.030,.012)*(hour.x*.5*exp(-max(behind-way.z,0.)*.8));
  tint=vec4(light*strong,strong);
  gl_Position=vec4(vec2(dot(d,rightDir)/tanX,dot(d,upDir)/tanY)+at*size/vec2(tanX,tanY),0.,deep);
}`
const fragment=frameBlock+readDepthGLSL+`
flat in vec4 tint;
in vec2 at;
out vec4 color;
void main(){
  float r=dot(at,at);
  if(r>1.)discard;
  color=tint*((1.-r)*(1.-r)*clamp((roomBehind()-1./gl_FragCoord.w)*2.5+.15,0.,1.));
}`

export class Spray{
  constructor(ctx){
    this.ctx=ctx
    this.program=ctx.program(vertex,fragment,'rain spray')
    this.cars=new Float32Array(CARS*4)
    this.ways=new Float32Array(CARS*4)
    this.count=0
    this.near=new Uint16Array(NEAR)
    this.nearby=0
    this.looked=-Infinity
  }
  // The cars that throw up water near the camera. Most cars stand at the kerb, and
  // asking each of them in every picture costs as much as the rest of the rain. So
  // all are asked four times a second, and in between only those that drove. Only
  // places in the list are remembered, never the cars: nothing here may keep a
  // finished game alive. A place that has got another car meanwhile does no harm,
  // for each one is checked again.
  gather({arena,eye}){
    const {cars=NONE,time=0}=arena,units=arena.response?.units??NONE
    if(!(Math.abs(time-this.looked)<PAUSE))this.scan(cars,time,eye)
    this.count=0
    for(let i=0;i<this.nearby;i++)this.look(cars[this.near[i]],eye)
    for(let i=0;i<units.length;i++)this.look(units[i],eye)
  }
  scan(cars,time,eye){
    this.looked=time
    this.nearby=0
    for(let i=0;i<cars.length&&this.nearby<NEAR;i++){
      const o=cars[i]
      if(onWheels(o)&&speedOf(o)>SLOW*.5&&within(o.p,eye,REACH+DRIVE))this.near[this.nearby++]=i
    }
  }
  look(o,eye){
    if(!o||this.count>=CARS||!onWheels(o)||!o.q||!o.s||!within(o.p,eye,REACH)||o.p.y<-1)return
    const speed=speedOf(o)
    if(speed>SLOW)this.add(o,speed)
  }
  add(o,speed){
    const {p,q,s}=o,k=this.count++*4,x=-2*(q.x*q.z+q.w*q.y),z=2*(q.x*q.x+q.y*q.y)-1,flat=Math.hypot(x,z)||1
    this.cars[k]=p.x;this.cars[k+1]=p.y-s.y*.5;this.cars[k+2]=p.z;this.cars[k+3]=speed
    this.ways[k]=x/flat;this.ways[k+1]=z/flat;this.ways[k+2]=s.z*.5;this.ways[k+3]=s.x*.5
  }
  // Blended into the layer of the rain, with a program that knows light, depth
  // and rain already. Without cars it draws one empty puff, see Rain.rehearse().
  draw(p,now,air,cars){
    const {gl}=this.ctx
    p.set('cars',this.cars).set('ways',this.ways).set('breeze',air?.x??0,air?.z??0).set('now',now)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,cars*PUFFS||1)
  }
}
