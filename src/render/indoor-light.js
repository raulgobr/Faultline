import {H} from '../game/common.js'
import {CLEAR} from '../game/floor-plan.js'
import {LAMPS,STOREYS,roomLight,lampHarm,lampPower,glazing} from '../game/room-light.js'

// Light inside the storeys that are open around the player. A room is a box:
// its windows are areas of sky and street seen from every point of it, its
// lamps shine only on its own walls, and the rest is one level of light that
// bounces about. Outside of open storeys this costs four texel reads.
//
// The table is a float texture of WIDTH texels a row. Row 0 holds two texels
// for every storey, each other row one room.
const ROOMS=33
export const WIDTH=16+2*LAMPS

export const indoorGLSL=`
uniform sampler2D indoorMap;
struct RoomPlace{int row;float share,power;}; // share: 0 in the street, 1 behind the front wall
vec4 roomCell(int x,int y){return texelFetch(indoorMap,ivec2(x,y),0);}
RoomPlace roomPlace(vec3 p){
  RoomPlace none=RoomPlace(-1,0.,1.);
  for(int s=0;s<${STOREYS};s++){
    vec4 box=roomCell(2*s,0),more=roomCell(2*s+1,0);
    if(more.z<.5)return none;
    if(p.x<box.x||p.z<box.y||p.x>box.z||p.z>box.w||p.y<more.x-.27||p.y>more.x+${(H-.27).toFixed(2)})continue;
    float rim=min(min(p.x-box.x,box.z-p.x),min(p.z-box.y,box.w-p.z)),least=.7;
    int first=int(more.y),best=-1;
    for(int i=0;i<int(more.z);i++){
      vec4 r=roomCell(0,first+i);
      vec2 q=max(max(r.xy-p.xz,p.xz-r.zw),vec2(0.));
      if(q.x+q.y<least){least=q.x+q.y;best=first+i;if(least<=0.)break;}
    }
    if(best<0)return none;
    return RoomPlace(best,smoothstep(.03,.37,rim),more.w);
  }
  return none;
}
vec3 roomSide(int side){return side==0?vec3(0.,0.,1.):side==1?vec3(1.,0.,0.):side==2?vec3(0.,0.,-1.):vec3(-1.,0.,0.);}
// Light on a small plane from a flat opening (Lambert), as a vector. The fit
// for one edge is by S. Hill and E. Heitz.
vec3 roomEdge(vec3 a,vec3 b){
  float x=dot(a,b),y=abs(x);
  float v=(.8543985+(.4965155+.0145206*y)*y)/(3.417594+(4.1616724+y)*y);
  return cross(a,b)*(x>0.?v:.5*inversesqrt(max(1.-x*x,1e-7))-v);
}
vec3 roomOpening(vec3 to,vec3 along,float half_,float high){
  vec3 a=along*half_,u=vec3(0.,high,0.);
  vec3 p0=normalize(to-a-u),p1=normalize(to+a-u),p2=normalize(to+a+u),p3=normalize(to-a+u);
  vec3 sum=roomEdge(p0,p1)+roomEdge(p1,p2)+roomEdge(p2,p3)+roomEdge(p3,p0);
  return dot(sum,to)<0.?-sum:sum;
}
// The same with the part behind the plane cut off.
float roomSees(vec3 f,vec3 n){float l=length(f);return max((l*l+dot(f,n))/(l+1.),0.);}
// Diffuse light at p. Radiance of a white surface, like cityIrradiance.
vec3 roomIrradiance(RoomPlace at,vec3 p,vec3 n){
  vec4 room=roomCell(1,at.row),bounce=roomCell(2,at.row),probe=roomCell(3,at.row);
  vec3 out_=roomSide(int(probe.w));
  // A floor sees the sky through a window, a ceiling the street.
  vec3 day=cityIrradiance(probe.xyz+out_*1.4,normalize(out_+vec3(0.,.55*n.y,0.)));
  vec3 sum=vec3(0.);
  float seen=0.;
  for(int i=0;i<int(room.z);i++){
    vec4 a=roomCell(4+2*i,at.row),b=roomCell(5+2*i,at.row);
    vec3 o=roomSide(int(a.w)),along=vec3(o.z,0.,-o.x),to=a.xyz-p;
    if(dot(to,o)<.02)to+=o*(.02-dot(to,o));
    vec3 f=roomOpening(to,along,b.x,b.y);
    float part_=roomSees(f,n)*b.z;
    seen+=length(f)*b.z;
    if(part_<.0008)continue;
    if(b.w>.5){sum+=day*part_;continue;}
    // What stands across the street differs along a wide front.
    float s=clamp(dot(p-a.xyz,along),-b.x,b.x);
    vec3 q=a.xyz+along*s+o*1.4;
    sum+=cityIrradiance(q,normalize(o+vec3(0.,.55*n.y,0.)))*part_;
  }
  // The even part is stronger near the windows, and the floor colours it
  // from below.
  sum+=day*room.y*(.62+2.2*min(seen,.5));
  vec3 lamps=bounce.rgb*(.86+.14*n.y);
  for(int i=0;i<int(room.w);i++){
    vec4 a=roomCell(16+2*i,at.row);
    vec3 d=a.xyz-p;
    float d2=dot(d,d);
    vec4 c=roomCell(17+2*i,at.row);
    if(d2>c.w*c.w)continue;
    vec3 L=d*inversesqrt(max(d2,1e-4));
    float nl=max(dot(n,L),0.),down=max(L.y,0.),beam=a.w<.5?1.:a.w<1.5?down:down*down*down;
    lamps+=c.rgb*(nl*beam*sq(1.-sq(d2/(c.w*c.w)))/(d2+.08));
  }
  return sum+lamps*at.power;
}
// Follows a mirrored ray to the wall that it meets. Returns the light there,
// and in w how much of the ray leaves through a window. The ray then goes on
// from "exit_".
vec4 roomMirror(RoomPlace at,vec3 p,vec3 d,float rough,out vec3 exit_){
  vec4 r=roomCell(0,at.row),room=roomCell(1,at.row),bounce=roomCell(2,at.row),probe=roomCell(3,at.row);
  vec3 inv=1./(abs(d)+1e-5)*sign(d+vec3(1e-7));
  vec2 tx=vec2((d.x>0.?r.z:r.x)-p.x,(d.z>0.?r.w:r.y)-p.z)*inv.xz;
  float base_=floor((p.y-.22+.27)/${H}.)*${H}.+.22,ty=((d.y>0.?base_+room.x:base_)-p.y)*inv.y;
  float t=max(min(min(tx.x,tx.y),ty),0.);
  vec3 h=p+d*t;
  exit_=h+d*.6;
  vec3 out_=roomSide(int(probe.w)),day=cityIrradiance(probe.xyz+out_*1.4,out_)*room.y*1.5,even=day+bounce.rgb*at.power;
  if(ty<=min(tx.x,tx.y)){
    vec3 c=even*(d.y>0.?.72:.34);
    if(d.y>0.){
      // The fittings themselves, wider and weaker on rough surfaces.
      float wide=.16+rough*rough*t*1.6;
      for(int i=0;i<int(room.w);i++){
        vec4 a=roomCell(16+2*i,at.row);
        if(a.w<.5)continue;
        vec2 q=h.xz-a.xz;
        c+=roomCell(17+2*i,at.row).rgb*at.power*2.6*exp(-dot(q,q)/(wide*wide))*(.0256/(wide*wide));
      }
    }
    return vec4(c,0.);
  }
  int side=tx.x<tx.y?(d.x>0.?1:3):(d.z>0.?0:2);
  float open=0.;
  for(int i=0;i<int(room.z);i++){
    vec4 a=roomCell(4+2*i,at.row),b=roomCell(5+2*i,at.row);
    if(int(a.w)!=side||b.w>.5)continue;
    float soft=.04+rough*rough*t,y=abs(h.y-a.y)-b.y,s=abs(dot(h-a.xyz,vec3(roomSide(side).z,0.,-roomSide(side).x)))-b.x;
    open=max(open,b.z*1.25*(1.-smoothstep(-soft,soft,y))*(1.-smoothstep(-soft,soft,s)));
  }
  return vec4(even*.55,min(open,1.));
}
`

export class IndoorLight{
  constructor(ctx){
    this.ctx=ctx
    this.data=new Float32Array(WIDTH*(1+STOREYS*ROOMS)*4)
    this.entries=new Map() // storey to its place in the table
    this.free=Array.from({length:STOREYS},(_,i)=>STOREYS-1-i)
    this.open=new Float32Array(STOREYS*4).fill(-9) // for the panes, see facade-open.js
    this.used=0
    this.time=0
    const gl=ctx.gl
    this.texture=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.texture)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,WIDTH,1+STOREYS*ROOMS,0,gl.RGBA,gl.FLOAT,this.data)
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
  }
  bind(p){p.tex('indoorMap',this.texture)}
  // `storeys` is a set of {b,f,lamps,version}. The rows of a storey are
  // written when it opens or breaks, the header when a lamp flickers.
  update(storeys,time,mains){
    if(!storeys?.size&&!this.entries.size)return
    let n=0,changed=false
    // Panes clear within half a second once the rooms behind them are there.
    const step=Math.min(.1,Math.max(0,time-this.time))*2
    this.time=time
    for(const s of this.entries.keys())if(!storeys?.has(s)){
      this.free.push(this.entries.get(s).slot)
      this.entries.delete(s)
      changed=true
    }
    for(const s of storeys??[]){
      let e=this.entries.get(s)
      if(!e){
        if(!this.free.length)break
        e={slot:this.free.pop(),version:-1,levels:-1,harm:0,power:-1,clear:s.shown??0,rooms:0}
        this.entries.set(s,e)
        changed=true
      }
      if(e.version!==s.version){
        e.version=s.version
        e.levels=-1
        e.rooms=this.write(e.slot,s)
        this.send(1+e.slot*ROOMS,ROOMS)
        changed=true
      }
      if(e.levels!==s.b.rows.length){
        e.levels=s.b.rows.length
        e.harm=lampHarm(s.b,s.f)
      }
      const power=mains?.lit(s.b.x,s.b.z)===false?0:lampPower(s.b,s.f,time,e.harm)
      if(power!==e.power){e.power=power;changed=true}
      if(s.goods!==null)e.clear=Math.min(1,e.clear+step)
      this.open.set([s.b.index,s.f,e.clear,0],n++*4)
    }
    this.open.fill(-9,n*4)
    this.used=n
    if(changed)this.head()
  }
  // Open storeys without a plan of rooms, {lot,level,clear}: only their panes clear.
  also(list){
    let n=this.used
    for(const s of list??[])if(n<STOREYS)this.open.set([s.lot,s.level,s.clear,0],n++*4)
    this.open.fill(-9,n*4)
  }
  // Where each storey stands, how many rooms it has and what its lamps do.
  head(){
    const {data}=this
    let o=0
    for(const [{b,f},e] of this.entries){
      data.set([b.x-b.w/2,b.z-b.d/2,b.x+b.w/2,b.z+b.d/2,b.base+f*H,1+e.slot*ROOMS,e.rooms,e.power],o)
      o+=8
    }
    data.fill(0,o,STOREYS*8)
    this.send(0,1)
  }
  write(slot,{b,f,lamps}){
    const {data}=this,first=1+slot*ROOMS,y=b.base+f*H,rooms=roomLight(b,f,lamps).slice(0,ROOMS),[sill,head]=glazing(b,f)
    const put=(x,row,a,c,d,e)=>{const o=(row*WIDTH+x)*4;data[o]=a;data[o+1]=c;data[o+2]=d;data[o+3]=e}
    rooms.forEach(({r,day,bounce,apertures,probe,lamps},i)=>{
      const row=first+i
      put(0,row,r.x0,r.z0,r.x1,r.z1)
      put(1,row,r.high??CLEAR,day,apertures.length,lamps.length)
      put(2,row,...bounce,0)
      put(3,row,probe?.x??b.x,probe?.y??y+(sill+head)/2,probe?.z??b.z,probe?.side??0)
      apertures.forEach((a,k)=>{
        put(4+2*k,row,a.x,a.y,a.z,a.side)
        put(5+2*k,row,a.half,a.high,a.strength,a.door?1:0)
      })
      lamps.forEach((l,k)=>{
        put(16+2*k,row,l.p.x,l.p.y,l.p.z,l.down??1)
        put(17+2*k,row,l.color[0]*l.power,l.color[1]*l.power,l.color[2]*l.power,l.reach??7)
      })
    })
    return rooms.length
  }
  send(row,rows){
    const gl=this.ctx.gl
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.texture)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,row,WIDTH,rows,gl.RGBA,gl.FLOAT,this.data,row*WIDTH*4)
  }
}
