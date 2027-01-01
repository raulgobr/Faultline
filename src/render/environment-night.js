import {mathGLSL} from './glsl.js'

// The two skies that no photograph shows: a night over a lit city, and a
// thunderstorm in the late afternoon. They are painted by the graphics card
// into the same map that holds the photographs of the other looks, so clouds,
// reflections and the light on the streets all follow from one picture.
//
// The numbers below were read back from the finished pictures with
// tools/gpu/night.mjs (`skylight`): nine harmonics for diffuse light and the
// averages that the haze uses. Change the painting and read them again.
// At night a lamp-lit pavement shines with about .03 and the moon gives a
// white wall .05. The exposure is five times that of daylight.
const unit=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)}
export const paintedSkies={
  night:{
    paint:0,
    sun:unit([-.46,.57,-.68]),
    sunColor:[.0400,.0480,.0640],
    sh:[[.02589,.02147,.02241],[-.00176,.00053,.00401],[-.00192,-.00203,-.00238],[-.00142,-.00152,-.00171],
      [-.00135,-.00136,-.00146],[-.00119,-.00142,-.00182],[.0013,.00089,.00072],[.00075,.00098,.00134],[.00399,.00256,.00177]],
    zenith:[.0179,.0179,.0228],horizon:[.0392,.0303,.0291],ground:[.012,.0105,.0105]
  },
  storm:{
    paint:1,
    sun:unit([.36,.62,.7]),
    sunColor:[.030,.032,.034],
    sh:[[.07945,.08182,.08233],[.0003,.00288,.00748],[.00924,.00872,.00671],[.00946,.00922,.00784],
      [.00121,.00143,.00183],[-.00515,-.0052,-.00484],[.00312,.0029,.00248],[.00229,.00228,.00205],[.00751,.00682,.00564]],
    zenith:[.0604,.0670,.0749],horizon:[.1044,.1050,.1029],ground:[.05,.052,.052]
  }
}

// Fills the first level of the sky map: rgb = radiance, a = how freely the
// stars shine through.
export const paintShader=mathGLSL+`
uniform vec3 moon,groundTone;
uniform float weather; // 0 night, 1 thunderstorm
in vec2 uv;
out vec4 color;
float lattice(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash12(i),hash12(i+vec2(1.,0.)),f.x),mix(hash12(i+vec2(0.,1.)),hash12(i+vec2(1.,1.)),f.x),f.y);
}
float billow(vec2 p,int octaves){
  float sum=0.,size=.5;
  for(int i=0;i<octaves;i++){
    sum+=size*lattice(p);
    p=mat2(1.62,1.18,-1.18,1.62)*p+vec2(11.3,4.7);
    size*=.5;
  }
  return sum;
}
// A layer of cloud overhead, seen in perspective.
vec2 overhead(vec3 d,float curve){return d.xz/(max(d.y,0.)+curve);}

vec4 night(vec3 d){
  float up=max(d.y,0.),angle=57.29578*acos(clamp(dot(d,moon),-1.,1.));
  vec3 c=mix(vec3(.0036,.0062,.0140),vec3(.0100,.0120,.0190),exp(-up*3.2));
  // Light of the city in the haze, all around whoever stands in it.
  c+=vec3(.046,.0275,.0145)*exp(-up*9.)+vec3(.0085,.0058,.0038)*exp(-up*2.6);
  vec3 halo=vec3(.030,.037,.050)*exp(-angle*.21)+vec3(.0060,.0080,.0115)*exp(-angle*.045);
  c+=halo;
  vec2 q=overhead(d,.16)*1.15+vec2(5.3,2.1);
  float bend=billow(q*.55,4),lumps=billow(q*1.25+bend*2.1,7);
  float bank=smoothstep(.30,.62,billow(q*.33+vec2(9.1,3.3),3));
  // Towards the horizon the plane of the clouds would run out in streaks.
  float thick=smoothstep(.44,.74,lumps*mix(.72,1.18,bank))*smoothstep(.015,.13,up);
  // Seen from below: a warm base, darker where the cloud is deep, and a rim of
  // moonlight where it is thin.
  float deep=billow(q*2.3+bend*1.7,5),rim=thick*(1.-thick)*4.;
  vec3 base=vec3(.0190,.0142,.0118)*(.55+.9*deep)+vec3(.030,.0185,.0105)*exp(-up*4.5);
  vec3 lit=(vec3(.055,.068,.090)*exp(-angle*.075)+vec3(.0050,.0064,.0088))*(rim+.25*thick)*(.5+deep);
  c=mix(c,base+halo*.35,thick*.94)+lit;
  return vec4(c,(1.-thick)*(1.-exp(-up*7.)));
}
vec4 storm(vec3 d){
  float up=max(d.y,0.);
  // One side of the horizon is still open. The rest hangs low.
  float gap=.5+.5*dot(normalize(d.xz+1e-5),normalize(vec2(.62,.78)));
  vec2 q=overhead(d,.13)*.62+vec2(2.7,8.9);
  float bend=billow(q*.7,4),roll=billow(q*1.05+vec2(bend*2.6,bend*1.4),7),fine=billow(q*3.1+bend*3.,5);
  float ridge=1.-abs(2.*billow(q*.85+bend*1.6+4.4,6)-.94);
  vec3 dark=vec3(.017,.021,.027),pale=vec3(.142,.152,.162);
  vec3 c=mix(dark,pale,smoothstep(.30,.68,roll)*(.30+.72*fine)+.20*smoothstep(.72,1.,ridge));
  c=mix(c,vec3(.205,.205,.185)*(.55+.45*gap),exp(-up*mix(15.,7.5,gap*gap))*(.35+.65*gap));
  // Shafts of rain hang from the base far away.
  float shafts=billow(vec2(atan(d.x,-d.z)*5.,.6),4);
  c*=1.-.42*smoothstep(.45,.7,shafts)*exp(-up*9.)*(1.-.6*gap);
  c+=vec3(.017,.0105,.006)*exp(-up*4.);
  return vec4(c,0.);
}
void main(){
  float a=(uv.x-.5)*2.*PI,p=uv.y*PI;
  vec3 d=vec3(sin(p)*sin(a),cos(p),-sin(p)*cos(a));
  vec4 c=weather<.5?night(d):storm(d);
  // Under the horizon the haze runs out into the ground.
  float below=max(0.,-d.y);
  color=vec4(mix(groundTone,c.rgb,exp(-sq(below/.42))*(1.-smoothstep(.7,1.,below))),c.a*step(0.,d.y));
}
`

// What stands in front of the painted sky at any size of the picture: sharp
// stars and the disc of the moon. Needs frameBlock, mathGLSL, environmentGLSL.
export const starsGLSL=`
// One star in some of the cells of a cube around the eye, no wider than two
// pixels, so it neither swims nor turns into a disc.
vec3 starLayer(vec3 d,float cells,float share,float pixel){
  vec3 a=abs(d);
  float face=a.x>a.y&&a.x>a.z?0.:a.y>a.z?1.:2.;
  vec3 q=face<.5?d.yzx:face<1.5?d.zxy:d;
  vec2 st=q.xy/abs(q.z)*cells,cell=floor(st);
  float side=face*7.+step(0.,q.z)*31.;
  vec2 dice=hash22(cell+side*17.3),spot=cell+.2+.6*hash22(cell+side*5.1+3.7);
  if(dice.x>share)return vec3(0.);
  float away=length(st-spot)/(cells*pixel*.8),bright=pow(dice.y,9.);
  float twinkle=.82+.18*sin(time*(2.+3.*dice.x/share)+dice.y*90.);
  vec3 hue=mix(vec3(1.,.80,.62),vec3(.72,.84,1.),fract(dice.y*37.));
  return hue*((.006+.5*bright)*twinkle*exp(-away*away));
}
vec3 nightSky(vec3 d){
  float clear=textureLod(skyMap,skyUV(d),0.).a*hour.x*(1.-hour.y);
  if(clear<=.003||d.y<=0.)return vec3(0.);
  float pixel=2.*tanY*screen.w;
  vec3 c=starLayer(d,34.,.34,pixel)+.5*starLayer(d.zxy,71.,.30,pixel);
  // The moon: twice its real width, with its plains and a soft edge.
  vec3 east=normalize(cross(vec3(0.,1.,0.),sun)),north=cross(sun,east);
  vec2 q=vec2(dot(d,east),dot(d,north))/.0098;
  float r2=dot(q,q);
  if(dot(d,sun)>0.&&r2<1.2){
    float n=0.,s=.5;
    vec2 g=q*1.7+vec2(3.1,8.2);
    for(int i=0;i<4;i++){
      vec2 k=floor(g),f=smoothstep(0.,1.,fract(g));
      n+=s*mix(mix(hash12(k),hash12(k+vec2(1.,0.)),f.x),mix(hash12(k+vec2(0.,1.)),hash12(k+1.),f.x),f.y);
      g=g*2.1+5.3;s*=.5;
    }
    // While night falls this is still the place of the sun.
    float disc=(1.-smoothstep(.94,1.06,r2))*smoothstep(.58,.95,hour.x);
    c=mix(c,vec3(1.25,1.22,1.12)*mix(.42,1.,smoothstep(.36,.58,n))*sqrt(max(.15,1.-r2*.6)),disc);
  }
  return c*clear;
}
`
