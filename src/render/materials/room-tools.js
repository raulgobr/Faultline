import {ROOM,PAINTS,COVER,STOCK,BIT} from '../../game/room-kinds.js'

// What all finishes inside buildings share: the plane of a face in metres,
// joints, grain. Patterns are measured on the part and fade out before they
// get finer than a pixel.
const linear=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4}
const paints=PAINTS.map(c=>`vec3(${[c>>16&255,c>>8&255,c&255].map(v=>linear(v).toFixed(4)).join(',')})`)
const names=(prefix,list)=>Object.entries(list).map(([name,n])=>`const float ${prefix}${name}=${n}.;`).join('\n')

export const roomToolsGLSL=`
${names('R_',ROOM)}
${names('C_',COVER)}
${names('K_',STOCK)}
${names('B_',BIT)}
const vec3 roomPaint[${PAINTS.length}]=vec3[${PAINTS.length}](${paints.join(',')});

struct RoomFace{
  vec2 m,half_;  // metres from the middle of the face, and half its size
  vec3 t,b;      // the two directions of m in the space of the normal
  float px;      // metres under one pixel
  float key;     // a number that belongs to the part, not to its place
};
RoomFace roomFace(){
  RoomFace f;
  vec3 t,b;
  if(abs(face.y)>.5){f.m=local.xz;f.half_=size.xz*.5;t=vec3(1.,0.,0.);b=vec3(0.,0.,1.);}
  else if(abs(face.x)>.5){f.m=vec2(-sign(face.x)*local.z,local.y);f.half_=size.zy*.5;t=vec3(0.,0.,-sign(face.x));b=vec3(0.,1.,0.);}
  else{f.m=vec2(sign(face.z)*local.x,local.y);f.half_=size.xy*.5;t=vec3(sign(face.z),0.,0.);b=vec3(0.,1.,0.);}
  f.t=turned(t);f.b=turned(b);
  f.px=pixelSize();
  f.key=hash12(size.xy*17.31+size.z*7.7+floor(seed/64.)*.37);
  return f;
}
void dent(inout Surface s,RoomFace f,vec2 slope){bump(s,slope,f.t,f.b);}
// A groove along x=0: how much of it covers this pixel, and its slope.
float groove(float x,float halfWidth,float px){return lineAA(abs(x),halfWidth,px);}
float grooveSlope(float x,float halfWidth,float depth,float px){
  return x/halfWidth*depth/halfWidth*exp(-sq(x/halfWidth))*(1.-smoothstep(.5,2.,px/halfWidth));
}
// Noise that is gone once it is finer than a pixel.
float speck(vec2 m,float period,float px){return (noise2(m/period)-.5)*resolved(period,px);}
// Timber: long fibres, growth rings, a little gloss. u runs with the grain.
vec3 timber(inout Surface s,RoomFace f,vec3 tone,vec2 m,float key){
  vec2 at=m+vec2(key*31.7,key*9.3);
  float ring=noise2(vec2(at.x*.8,at.y*11.)+noise2(at*vec2(.7,3.))*2.2),fibre=speck(at*vec2(.06,1.),.0016,f.px);
  float band=.5+.5*sin(ring*19.+noise2(at*vec2(1.1,7.))*4.);
  s.rough=.46+.14*ring;
  dent(s,f,vec2(0.,fibre*.10));
  return tone*(.80+.26*band*ring+.20*ring+.34*fibre);
}
// Stone with cloudy ground and thin branching veins.
vec3 marble(vec3 tone,vec2 m,float px){
  vec2 q=m+.55*vec2(noise2(m*1.3),noise2(m*1.3+7.7));
  float a=abs(noise2(q*vec2(1.5,2.3))-.5),b=abs(noise2(q*vec2(4.1,5.3)+3.1)-.5);
  float vein=(1.-smoothstep(0.,.035+px*2.,a))*.8+(1.-smoothstep(0.,.028+px*4.,b))*.35;
  float cloudy=noise2(m*.9+2.)*.6+noise2(m*3.7)*.4,light=step(.32,luma(tone));
  return mix(tone*(.82+.36*cloudy),mix(vec3(.55,.52,.47),tone*.42,light),vein*(.35+.5*noise2(m*2.3)));
}
// Square or oblong tiles with sunk joints. Returns the number of the tile.
vec2 tiled(inout Surface s,RoomFace f,vec2 m,vec2 tile,float joint,vec3 grout,float shift){
  float row=floor(m.y/tile.y);
  vec2 at=vec2(m.x+shift*tile.x*mod(row,2.),m.y),i=floor(at/tile),d=(fract(at/tile)-.5)*tile;
  vec2 e=tile*.5-abs(d),turnTo=sign(d);
  float line=max(groove(e.x,joint,f.px),groove(e.y,joint,f.px));
  s.albedo=mix(s.albedo,grout,line);
  s.rough=mix(s.rough,.9,line);
  dent(s,f,-turnTo*vec2(smoothstep(joint*3.,joint,e.x),smoothstep(joint*3.,joint,e.y))*.5*(1.-line)*resolved(joint*6.,f.px)
    +(hash22(i+3.1)-.5)*.007);
  return i;
}
`
