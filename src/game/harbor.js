import {EDGE,PITCH} from './common.js'

// Bridges use a common shore-local frame. The city mesh and off-screen
// reflections share their foundation centers, deck span and lane offsets.
export const roads=[PITCH,-PITCH,null,-PITCH]
export const end=462,span=end-EDGE,pylons=[EDGE+PITCH,end-PITCH]
export const footing=[21,4,9],tower=[2.35,54,3.6],deck=[15,1.4,span]
const half=s=>s.map(n=>(n*.5).toFixed(3)).join(',')

// Two 15-panel spans per bridge. Each mask fits into an exactly
// representable float, including on mobile WebGL. Use both deck halves
// and the surviving height of each pier for the off-screen water rays.
export function bridgeLights(out,bridges=[]){
  out.fill(0)
  for(const b of bridges){
    const at=(b.k===3?2:b.k)*8
    for(const u of b.deck){
      if(!u.standing)continue
      const start=at+(u.index<15?0:4),mask=1<<(u.index%15)
      if(u.passMask&3)out[start]|=mask
      if(u.passMask&12)out[start+1]|=mask
    }
    for(const [i,p] of b.pylons.entries()){
      const high=u=>u.standing?Math.round(u.top+3):0
      out[at+i*4+2]=high(p.legs[0])+64*high(p.legs[1])
      out[at+i*4+3]=(p.footing.standing?1:0)+(p.braces[1].standing?2:0)+(p.braces[0].standing?4:0)
    }
  }
}

export const harborReflection=`
uniform highp vec4 crossings[6];
bool supported(int n,float x,float z){
  int i=clamp(int((z-${EDGE.toFixed(1)})*${(30/span).toFixed(7)}),0,29);
  vec4 bits=crossings[n+(i<15?0:1)];
  return (int(x<0.?bits.x:bits.y)&(1<<(i%15)))!=0;
}
float harborBox(vec3 d,vec3 rcp,vec3 halfSize){
  vec3 center=-d*rcp;
  vec3 extent=abs(rcp)*halfSize;
  vec3 first=center-extent, last=center+extent;
  float t=max(max(first.x,first.z),first.y);
  return min(min(last.x,last.z),last.y)>max(.0,t)?max(t,0.):9999.;
}
// Stable rays against the quay and its nearest span fill in areas that
// the screen-space ray cannot reach. Only the water pass pays this cost.
vec3 quayLight(vec3 surface,vec3 p,vec3 ray,float distanceToEye,float chop){
  const float bank=${(EDGE+1.6).toFixed(1)};
  const float halfSpan=${(span*.5).toFixed(1)};
  const float middle=${(end-span*.5).toFixed(1)};
  vec2 ocean=abs(p.x)>abs(p.z)?vec2(sign(p.x),0.):vec2(0.,sign(p.z));
  vec2 across=vec2(-ocean.y,ocean.x);
  float road=ocean.y<0.?${roads[0].toFixed(1)}:ocean.x<0.?${roads[1].toFixed(1)}:${roads[3].toFixed(1)};
  vec3 point=vec3(dot(p.xz,across)-road,p.y,dot(p.xz,ocean));
  if(point.z>489.&&ocean.y>=0.)return surface;
  vec3 r=vec3(dot(ray.xz,across),max(.01,ray.y),dot(ray.xz,ocean));
  vec3 rcp=mix(vec3(-1.),vec3(1.),step(vec3(0.),r))/max(abs(r),vec3(.00005));
  float wall=harborBox(point-vec3(-road,-2.58,bank-1.),rcp,vec3(${EDGE.toFixed(1)},2.42,1.));
  float level=point.z-bank;
  float nearest=wall;
  vec3 tint=vec3(.226,.242,.24);
  float border=abs(level);
  if(ocean.y<0.){
    vec3 other=point-vec3(56.-road,-2.5,601.);
    nearest=min(nearest,harborBox(other,rcp,vec3(180.,2.46,139.)));
    border=min(border,length(max(abs(other.xz)-vec2(180.,139.),vec2(0.))));
  }
  if(ocean.y<.5&&abs(point.x)<137.){
    int n=ocean.y<0.?0:ocean.x<0.?2:4;
    float bridge=harborBox(point-vec3(0.,-.58,middle),rcp,vec3(${half(deck)}));
    if(bridge<nearest&&supported(n,point.x+r.x*bridge,point.z+r.z*bridge)){
      nearest=bridge;
      tint=vec3(.104,.164,.197)+.07*step(7.46,abs(point.x+r.x*bridge));
    }
    for(int i=0;i<2;i++){
      float z=i==0?${pylons[0].toFixed(1)}:${pylons[1].toFixed(1)};
      vec3 a=point-vec3(0.,-2.1,z);
      int piers=int(crossings[n+i].z),flags=int(crossings[n+i].w);
      float base=harborBox(a,rcp,vec3(${half(footing)}));
      if((flags&1)!=0)border=min(border,length(max(abs(a.xz)-vec2(10.5,4.5),0.)));
      if(base<nearest&&(flags&1)!=0){
        nearest=base;
        tint=vec3(.108,.151,.177)+.036*step(10.45,abs(a.x+r.x*base));
      }
      vec3 b=point-vec3(0.,24.,z);
      float right=.5*float(piers>>6),left=.5*float(piers&63);
      float pier=min(right>0.?harborBox(b-vec3(8.,right-27.,0.),rcp,vec3(1.175,right,1.8)):9999.,
                     left>0.?harborBox(b-vec3(-8.,left-27.,0.),rcp,vec3(1.175,left,1.8)):9999.);
      if((flags&2)!=0)pier=min(pier,harborBox(b-vec3(0.,17.,0.),rcp,vec3(8.,1.2,1.775)));
      if((flags&4)!=0)pier=min(pier,harborBox(b+vec3(0.,17.8,0.),rcp,vec3(8.,.675,1.775)));
      if(pier<nearest){
        nearest=pier;
        vec3 hit=b+r*pier;
        float side=step(1.14,abs(abs(hit.x)-8.));
        tint=mix(vec3(.422,.438,.413),vec3(.221,.244,.248),side);
        tint*=.59+.42*smoothstep(-18.,21.,hit.y);
      }
    }
    float shade=1.-smoothstep(6.,11.,abs(point.x));
    if(point.z<462.&&supported(n,point.x,point.z))surface*=1.-shade*.24;
  }
  float weight=(1.-smoothstep(43.,127.,nearest))*(1.-smoothstep(65.,216.,distanceToEye));
  weight*=.28+.61*smoothstep(.011,.31,ray.y);
  vec3 result=mix(surface,tint*vec3(.79,.849,.899),weight);
  result*=.66+.34*smoothstep(.0,1.3,border);
  float foam=1.-smoothstep(.0,.27+.16*chop,border);
  return result+vec3(.46,.51,.51)*foam*(.19+.44*chop);
}
`
