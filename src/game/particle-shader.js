import {seeded} from './common.js'

// Tileable flow field shared by soot, pulverized concrete and flames. Two
// channels advect the smoke lookup, the other two hold independent detail.
export function turbulence(){
  const width=256, height=256, rng=seeded(91201)
  const data=new Uint8Array(width*height*4)
  const values=new Float32Array(data.length)
  const grid=new Float32Array(width*height)
  for(let c=0;c<4;c++){
    const base=4<<c
    for(let n=base;n<=128;n*=2){
      const weight=.52*(base/n)**.74
      for(let i=0;i<n*n;i++)grid[i]=rng()-.5
      for(let y=0;y<height;y++){
        const v=n*y/height, j=v|0, k=j*n, l=(j+1)%n*n
        const sy=(v-j)**2*(3-2*(v-j))
        let dst=4*y*width+c
        for(let x=0;x<width;x++,dst+=4){
          const u=n*x/width, i=u|0, m=(i+1)%n
          const sx=(u-i)**2*(3-2*(u-i))
          const a=grid[k+i]+sx*(grid[k+m]-grid[k+i])
          const b=grid[l+i]+sx*(grid[l+m]-grid[l+i])
          values[dst]+=(a+(b-a)*sy)*weight
        }
      }
    }
  }
  for(let i=0;i<data.length;i++)data[i]=Math.min(255,Math.max(0,128+values[i]*311))
  return {data,width,height}
}

// For camera-facing quads the vertex normal carries age, random offset and
// initial heat. Mesh tracers keep the geometric normal and use material 31.
export const particles=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;

in vec3 w, n, local, face;
in vec2 uv;
flat in vec4 tint;
flat in float id, seed;
uniform mat4 shadowVP;
uniform vec3 eye, sun, rightDir, upDir;
uniform vec4 flash[4],climate;
uniform float quality, time;
uniform sampler2D turbulence, smoke;
uniform highp sampler2D sceneDepth;
uniform sampler2DShadow shadow;
out vec4 color;

float shade(){
  if(quality<.5)return 1.;
  vec3 coord=(shadowVP*vec4(w,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(coord.xy-.5),vec2(.499))))return 1.;
  coord.z-=.00036;
  return texture(shadow,coord);
}

vec3 incandescent(float h){
  vec3 c=mix(vec3(.19,.084,.049),vec3(.83,.176,.027),smoothstep(.08,.51,h));
  c=mix(c,vec3(1.,.56,.087),smoothstep(.45,.81,h));
  return mix(c,vec3(1.,.988,.829),smoothstep(.73,1.128,h));
}

vec4 aerosol(vec2 p,float radius){
  float age=n.x;
  bool mineral=n.z<0.;
  vec2 origin=fract(vec2(n.y*13.72,n.y*5.88));
  vec2 cell;
  float cloud,grain,mass,alpha;
  if(mineral){
    // Shared wind-borne folds span neighbouring layers. A local curl gives
    // the front its smaller eddies as the material expands and cools.
    vec3 travel=w-vec3(1.22,.56,-.63)*time;
    vec2 plane=vec2(travel.x+.49*travel.z,travel.y-.26*travel.z);
    vec4 body=texture(turbulence,plane*.014);
    vec2 curl=(body.rg-.5)*.23;
    cell=origin+uv*.61+curl+vec2(.072,-.237)*age;
    vec4 folds=texture(turbulence,cell);
    vec2 edge=p+curl*1.73+(folds.rg-.5)*.37;
    float thickness=1.-dot(edge,edge);
    grain=(folds.b-.5)*.73+(body.b-.5)*.46;
    if(quality>.5){
      vec4 grit=texture(turbulence,cell*1.71+body.ba*.09-vec2(.09,.12)*age);
      grain+=(grit.b-.5)*.31+(grit.r-.5)*.58;
      thickness+=(grit.g-.5)*.26;
    }
    // Optical depth falls gradually at the boundary. The last fade only
    // protects the quad edge, so the curling field defines the silhouette.
    cloud=clamp(.24+body.g*.45+folds.r*.39+grain*.3,.03,1.);
    mass=max(0.,cloud+.34*grain);
    float column=smoothstep(-.13,.91,thickness+grain*.31);
    alpha=(1.-exp2(-2.87*mass*column))*(1.-smoothstep(.48,1.,dot(p,p)));
  }else{
    vec2 advection=vec2(.081,-.24)*age;
    vec4 flow=texture(turbulence,origin+uv*.76+advection);
    vec2 drift=(flow.rg-vec2(.56,.51))*(.16+.14*age);
    cell=uv+drift+(.5-uv)*(.043*sin(n.y*25.+age*4.));
    cloud=texture(smoke,cell).r;
    grain=flow.b-.5;
    if(quality>.5){
      vec4 breakup=texture(turbulence,origin.yx+.355*uv-drift*.67-advection);
      grain+=(breakup.a-.5)*.57;
      cloud*=.77+.47*breakup.g;
    }
    // Let fire smoke feather into a translucent penumbra rather than
    // clipping a high-contrast cutout into the sky.
    mass=cloud*(.92+grain*.36)+.18*(flow.g+.27)*max(0.,1.-dot(p,p));
    alpha=smoothstep(.01,.71,mass)*(1.-smoothstep(.38,1.,dot(p,p)));
  }
  if(alpha<.006)discard;

  // Finite differences along the projected sunlight give small lobes a
  // lit edge and a shadowed side independent of the sprite's orientation.
  float light=shade(), facing=0.;
  float altitude=dot(p,vec2(sin(seed),cos(seed)));
  if(quality>.5){
    vec2 l=vec2(dot(sun,rightDir),dot(sun,upDir));
    vec2 along=mat2(cos(seed),-sin(seed),sin(seed),cos(seed))*l;
    if(mineral){
      float blocker=texture(turbulence,cell+along*.037).r;
      facing=clamp(cloud-blocker,-.23,.29)*.59+dot(p,along)*.18;
    }else{
      float blocker=texture(smoke,cell+along*.043).r;
      facing=clamp(cloud-blocker,-.24,.32)*1.12+dot(p,along)*.225;
      if(quality>1.5)facing+=.4*(texture(smoke,cell-along*.026).r-cloud);
    }
  }
  vec3 ambient=vec3(.55,.604,.679)*(.89+.255*altitude+.3*cloud);
  vec3 direct=mix(vec3(1.,.956,.917),vec3(1.,.782,.544),climate.x)*light*climate.w*max(.016,.195+facing+mass*.23);
  vec3 c=tint.rgb*(ambient*(1.+.137*climate.y)+direct);
  if(mineral){
    float scatter=pow(max(0.,dot(normalize(w-eye),sun)),4.);
    c*=.81+.19*smoothstep(.04,4.2,w.y);
    c+=mix(vec3(.266,.253,.237),vec3(.29,.197,.102),climate.x)*climate.w*scatter*light*(1.-alpha*.71);
  }
  float warm=max(n.z,0.)*pow(1.-age,3.8)*(.74-altitude*.54+grain*.36);
  c+=vec3(.49,.158,.037)*warm;
  for(int i=0;i<4;i++){
    vec3 toLight=flash[i].xyz-w;
    float atten=clamp(abs(flash[i].w)/(dot(toLight,toLight)+radius*.37+1.5)-.013,0.,1.4);
    vec3 hue=flash[i].w<0.?vec3(.43,.29,1.):vec3(1.,.435,.119);
    c+=hue*atten*(.28+cloud*.29+grain*.15);
  }
  return vec4(c,alpha);
}

vec4 flame(vec2 p){
  float age=n.x;
  float torch=step(1.325,n.z);
  float heat=max(.42,n.z-torch);
  vec2 origin=fract(vec2(n.y*19.27,n.y*11.41));
  vec2 scroll=vec2(-.18,-.86)*age;
  vec2 cell=origin+uv*vec2(.73,.38)+scroll;
  vec4 flow=texture(turbulence,cell);
  vec2 distortion=(flow.rg-vec2(.56,.5));
  vec4 folds=texture(turbulence,cell*.615+distortion*.229+scroll*.54);
  float rough=(flow.b-.5)*.27+(folds.b-.5)*.23+(folds.a-.5)*.17;
  vec2 flamePos=p+distortion*vec2(.58,.46)+vec2(0.,.19*torch);
  flamePos.x*=1.+torch*max(-.17,p.y*.82+.32);
  float cloud=texture(smoke,uv*.84+.08+distortion*.26).r;
  float core=1.-length(flamePos)*.94;
  float density=core*.68+cloud*.36+rough+(folds.g-.48)*.35;
  float value=.1+density*.91+heat*.405-age*.48;
  value-=torch*.22*p.y;
  float alpha=smoothstep(.099+age*.104,.36+age*.114,density);
  alpha*=1.-smoothstep(.686,1.,dot(p,p));
  return vec4(incandescent(value),alpha);
}

vec4 singularity(vec2 p,float r){
  vec2 u=mat2(.97,-.243,.243,.97)*p;
  float disk=length(u*vec2(1.,3.86));
  float a=time*(2.34-r)+r*7.31;
  vec2 cell=mat2(cos(a),-sin(a),sin(a),cos(a))*p;
  vec4 dust=texture(turbulence,cell*vec2(.54,.84));
  float halo=exp(-19.*abs(r-.364))*(.18+dust.b);
  float stream=exp(-4.3*abs(disk-.546))*(.16+dust.g+dust.a*.44);
  float ring=exp(-135.*abs(r-.348));
  vec3 c=tint.rgb*(.43+halo+stream)+vec3(.77,.74,1.)*ring;
  float opacity=min(1.,halo+stream+ring);
  if(r<.338){
    c=vec3(.016,.009,.029)+.34*ring*tint.rgb;
    opacity=1.;
  }
  return vec4(c,opacity*(1.-smoothstep(.79,1.,r)));
}

void main(){
  // The opaque depth attachment is sampled here after being detached from
  // the color target. This also keeps thin rods and streaks behind walls.
  float d=texelFetch(sceneDepth,ivec2(gl_FragCoord.xy),0).r;
  if(gl_FragCoord.z>d)discard;
  if(id==32.){
    // Droplets stream down the parabolic hose trajectory, with more light
    // scattering at the edges of the jet than through the clear center.
    float glint=1.-clamp(dot(normalize(n),normalize(eye-w)),0.,1.);
    vec2 sampleAt=vec2(uv.x,uv.y-time*2.37+w.y*.223);
    vec4 spray=texture(turbulence,sampleAt);
    float sheen=smoothstep(.35,.76,spray.b+.36*glint);
    vec3 c=mix(tint.rgb*.71,vec3(.99,1.,1.),sheen);
    color=vec4(c,tint.a*(.37+.41*glint+.42*spray.a));
    return;
  }
  if(id==37.){
    // Thin laminated glass has a transparent face, a coloured cut edge
    // and a strong glint only as a facet crosses the solar reflection.
    vec3 V=normalize(eye-w),N=normalize(n);
    vec3 R=reflect(-V,N);
    float edge=pow(1.-clamp(abs(dot(N,V)),0.,1.),2.7);
    float light=pow(max(0.,dot(R,sun)),78.);
    vec3 env=mix(vec3(.16,.18,.19),vec3(.76,.868,.97),smoothstep(-.4,.48,R.y));
    color=vec4(mix(tint.rgb,env,.43+edge*.38)+light*vec3(1.,.79,.57),
       tint.a*clamp(.19+.55*edge+.7*light,.12,.87));
    return;
  }
  if(id<40.){
    color=tint;
    return;
  }
  vec2 p=uv*2.-1.;
  float r=length(p);
  if(r>1.)discard;
  float z=1./gl_FragCoord.w;
  float radius=length(local.xy)/max(.001,r);
  float gap=.12/max(1.-d*(1.-.12/2300.),.12/2300.)-z;
  vec4 f=vec4(tint.rgb,1.);
  if(id==40. || id==41.){
    f=id==40.?aerosol(p,radius):flame(p);
    f.a*=smoothstep(0.,n.z<0.?clamp(radius*.19,.12,2.4):clamp(radius*.37,.12,3.45),gap);
    f.a*=smoothstep(.15,.64+radius*.62,z);
    f.rgb=mix(f.rgb,vec3(.46,.555,.651),smoothstep(56.,430.,z)*.48);
  }else if(id==42.){
    f.a=exp(-6.3*r*r)*(1.-smoothstep(.71,1.,r));
    f.a*=smoothstep(0.,min(radius*.14,.38)+.009,gap);
  }else if(id==43.){
    f.a=1.-smoothstep(.19,.96,r);
    f.rgb=mix(f.rgb,vec3(1.,.989,.897),1.-smoothstep(.12,.73,r));
  }else if(id==44.){
    f=singularity(p,r);
  }else if(id==45.){
    float warp=texture(turbulence,uv+vec2(n.y,n.x*.09)).r-.5;
    f.a=exp(-24.*abs(r-.776+.131*warp))*(.64+warp);
  }else if(id==46.){
    f.a=pow(1.-r,1.5)*exp(-9.*abs(p.y));
  }
  f.a*=tint.a;
  if(f.a<.004)discard;
  color=f;
}
`
