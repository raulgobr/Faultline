import {FINISH} from '../../game/finishes.js'

// Bays near the player are models with real depth, see src/game/close-bays.js.
// Their corners say what they are: wall, frame, glass or an open window. Wall
// and glass are painted by the same functions as the flat panels of the far
// view, at the same place of the bay, so both have the same bricks, the same
// rooms and the same blinds. Only what those panels fake is left out.
export const facadePiecesGLSL=`
const int PANE=${FINISH.PANE},FRAME=${FINISH.FRAME},OPENING=${FINISH.OPENING};
#define facadePiece int(finishId+.5)
`
export const facadeCloseGLSL=`
// Masonry around corners: courses and joints of the front run on along the
// sides of a relief, .18 m being the face of the wall.
void closeWall(inout Surface s,Site a){
  Layout l=facadeLayout(a);
  vec2 span=vec2(a.width/l.count,4.),spot=fract(vec2(uv.x*l.count,uv.y))*span,hm=a.h*vec2(a.width,4.);
  vec3 front=cross(a.along,a.up),turn=abs(face);
  float back=.18-local.z;
  if(turn.x>max(turn.y,turn.z)){
    a.metres.x+=back*sign(face.x);
    a.along=-front*sign(face.x);
  }else if(turn.y>turn.z){
    a.metres.y+=back*sign(face.y);
    a.up=-front*sign(face.y);
  }
  facadeWall(s,a,l,spot,span,hm);
}
void facadeClose(inout Surface s,Site a){
  // The side of the wall that the rooms see is as flat as ever.
  if(face.z<-.8&&local.z<0.){readSoil(a);facadeInside(s,a);return;}
  readSoil(a);
  bool glass=facadePiece==PANE||facadePiece==OPENING;
  if(glass&&a.level<.5&&!a.plain)facadeStreet(s,a);
  else if(glass)facadeStorey(s,a);
  else if(facadePiece==FRAME){
    float worn=texture(turbulence,a.metres*vec2(.9,.23)).g;
    s.albedo=frameColour(a)*(.82+.3*worn);
    s.rough=.42+.2*worn;
    s.f0=.045;
  }else closeWall(s,a);
  burnFacade(s,a);
  settleDust(s,s.emit,a);
}
`
