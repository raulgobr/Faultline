// The city sways in an earthquake while the camera stands still. The vertex
// stage moves what is drawn sideways, by more the higher it is, and every block
// at the pace of its tallest building (src/game/quake.js sends that). Only the
// place on the screen moves: materials go on reading the place in the world, so
// no pattern swims over a wall. Shadow views sway along, or the walls would
// fall into their own shadow.
export const BLOCKS=8
const LEAN=.0115                   // metres to the side per metre of height, at full strength

export const tremorGLSL=`
uniform vec4 quake;       // strength, seconds, first block of the window in x and z
uniform vec4 perch;       // block that stands still for whoever is on its roof, how much
uniform vec4 beats[${BLOCKS*BLOCKS/4}]; // turns of each block in radians per second, 0 for none
vec3 swayed(vec3 p,vec3 middle){
  vec2 block=floor(middle.xz/56.);
  vec2 cell=block-quake.zw;
  if(quake.x<=0.||p.y<.3||any(lessThan(cell,vec2(0.)))||any(greaterThan(cell,vec2(${BLOCKS-1}.))))return p;
  int i=int(cell.x)*${BLOCKS}+int(cell.y);
  float beat=beats[i>>2][i&3];
  if(beat<=0.)return p;
  float phase=fract(sin(dot(block,vec2(12.9898,78.233)))*437.5453)*6.2832,turn=phase*1.7;
  // The upper storeys follow a little late, and a short second swing runs
  // through the building on top of the long one.
  float t=quake.y,y=p.y,long_=sin(beat*t+phase-y*.011),short_=sin(beat*2.9*t+phase*2.3+y*.055);
  float reach=y*${LEAN}*quake.x*(block==perch.xy?1.-perch.z:1.);
  vec2 way=vec2(cos(turn),sin(turn));
  p.xz+=reach*(way*long_+vec2(-way.y,way.x)*cos(beat*.83*t+phase)*.45+way*short_*.16);
  return p;
}
`
const still=new Float32Array(4)

export class Tremor{
  constructor(){
    this.now=new Float32Array(4)
    this.perch=new Float32Array(4)
    this.sway=null
    this.loose=null
  }
  // Once per picture. `loose` are the shadows of what does not belong to a building.
  update(arena,scene,late=0){
    const sway=this.sway=arena.disasters?.sway??null
    this.loose=scene?.shadowObjects??null
    if(!sway)return
    const {now,perch}=this
    now[0]=sway.power;now[1]=sway.time+late;now[2]=sway.x;now[3]=sway.z
    perch[0]=sway.perchX??1e6;perch[1]=sway.perchZ??1e6;perch[2]=sway.perch??0
  }
  // Things on wheels and feet, and whatever falls, do not sway.
  set(program,on){
    const moves=on&&!!this.sway
    if(!moves&&!program.swaying)return
    program.swaying=moves
    if(moves)program.set('quake',this.now).set('perch',this.perch).set('beats',this.sway.beats)
    else program.set('quake',still)
  }
}
