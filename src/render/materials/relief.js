// Depth inside a face. A flat side of a lump becomes a rough break: the view
// ray is followed below the plane until it meets the surface there. A ray
// that leaves the part on the way cuts a notch into its outline.
export const reliefGLSL=`
// Direction of view along t and b for each metre below the face.
vec2 pieceSlide(Piece p){
  vec3 ray=-pieceInto(V);
  return vec2(dot(ray,p.t),dot(ray,p.b))/max(-dot(ray,p.o),.09);
}
bool pieceOutside(Piece p,vec2 shift,float deep){
  if(p.form==SLAB_FACE||p.form==SLAB_RIM)return p.rim<dot(shift,p.rimDir);
  vec3 x=abs(local+p.t*shift.x+p.b*shift.y-p.o*deep)/size;
  // A little slack: points on the face itself count as inside.
  if(p.form==BOX)return max(x.x,max(x.y,x.z))>.501;
  int i=lumpOfTwelve()?0:6;
  float far=max(dot(x,lumpSides[i]),max(dot(x,lumpSides[i+1]),dot(x,lumpSides[i+2])));
  return i>0?max(far,dot(x,lumpSides[9]))>.4619:far>.4539;
}
float pieceLevel(Piece p,float often){return log2(max(p.px*256.*often,1.));}
// Moves every coordinate of the face to the place the ray has reached.
void pieceShift(inout Piece p,vec2 shift){p.m+=shift;p.rim-=dot(shift,p.rimDir);}

// Depth of a break, 0 at the plane to 1. Broad hollows with smaller ones in
// them. The smallest are left to the photograph.
float breakDepth(vec2 m,float level){
  vec4 a=textureLod(turbulence,m*.17,level-2.6),b=textureLod(turbulence,m.yx*.71+.37,level-.5);
  return clamp(1.06-.82*a.g-.42*a.b-.5*b.r-.26*b.g,0.,1.);
}
// Returns the depth in metres at the visible point, after moving p there.
float breakRelief(inout Piece p,float deep){
  float level=pieceLevel(p,1.);
  if(quality<.5||p.px>deep*.4||p.form==ROUND)return breakDepth(p.m,level)*deep;
  vec2 slide=pieceSlide(p)*deep;
  // Glancing rays would need many steps. They get a shallower surface.
  float flatter=min(1.,.34/max(length(slide),1e-4));
  slide*=flatter;deep*=flatter;
  // Seen from straight ahead nothing shifts, so there is nothing to follow.
  if(length(slide)<p.px*2.)return breakDepth(p.m,level)*deep;
  // Hollows are wide. Few steps, moved by noise in every frame, find them all.
  const float STEP=1./7.;
  float z=STEP*ign(gl_FragCoord.xy,frameIndex),before=0.,last=0.;
  for(int i=0;i<7;i++){
    float over=z-breakDepth(p.m+slide*z,level);
    if(over>=0.){z=mix(z,last,over/max(over-before,1e-4));break;}
    before=over;last=z;z+=STEP;
  }
  z=min(z,1.);
  if(pieceOutside(p,slide*z,z*deep))discard;
  pieceShift(p,slide*z);
  return z*deep;
}
vec2 breakSlope(Piece p,float deep){
  float e=max(p.px,.012),level=pieceLevel(p,1.),h=breakDepth(p.m,level);
  return vec2(breakDepth(p.m+vec2(e,0.),level)-h,breakDepth(p.m+vec2(0.,e),level)-h)*deep/e;
}
`
