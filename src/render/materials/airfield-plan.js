import {APRONS,APRON_SHOULDER,BLAST_PAD,CARGO_STANDS,HALF_LANE,HOLD,LANES,LANE_SHOULDER,MASTS,OLD_STANDS,REMOTE,RUNWAYS,RUNWAY_SHOULDER,SERVICE,SIZES,STANDS,TRACK,TURN,YARDS} from '../../game/airfield-plan.js'

// The plan of the airport as the shader reads it: for every place how far it is from
// the edge of a lane, a runway or an apron, and from the painted lines. The same
// sums in JavaScript are in game/areas/airfield-ground.js.
const f=v=>Number.isInteger(v)?v+'.':v.toFixed(3)
const list=(type,name,rows)=>`const int ${name}S=${rows.length};\nconst ${type} ${name}[${rows.length}]=${type}[${rows.length}](${rows.map(r=>`${type}(${r.map(f)})`).join(',')});`
const lane=id=>LANES.find(l=>l.id===id)
const row=id=>{const l=lane(id);return `vec4(${[l.at,l.from,l.to,HALF_LANE].map(f)})`}
const [north,south]=RUNWAYS
const strip=r=>`vec4(${[r.z,r.x0,r.x1,r.wide/2].map(f)})`
// 0 nose to the north, 1 to the east, 2 to the south, 3 to the west.
const facing=yaw=>((Math.round(-yaw/(Math.PI/2))%4)+4)%4
// How far a stand lies from its lane, along the line that leads in.
const stands=[...STANDS,...OLD_STANDS,...REMOTE,...CARGO_STANDS]
const away=s=>{if(s.lead)return s.lead;const l=lane(s.lane);return Math.abs(l.axis?l.at-s.z:l.at-s.x)}

export const fieldPlanGLSL=`
const float LANE_HALF=${f(HALF_LANE)},LANE_TURN=${f(TURN)},RUNWAY_HALF=${f(north.wide/2)},RUNWAY_END=${f(north.x1)},HOLD_AT=${f(HOLD)};
${list('vec3','FIELD_COLUMN',LANES.filter(l=>!l.axis).map(l=>[l.at,l.from,l.to]))}
${list('vec4','FIELD_APRON',APRONS.map(a=>[a.x0,a.z0,a.x1,a.z1]))}
${list('vec4','FIELD_ROAD',SERVICE.map(a=>a.axis?[a.from,a.at-a.wide/2,a.to,a.at+a.wide/2]:[a.at-a.wide/2,a.from,a.at+a.wide/2,a.to]))}
// Middle of the plane, the way of its nose, half its length.
${list('vec4','FIELD_STAND',stands.map(s=>[s.x,s.z,facing(s.yaw),SIZES[s.size][0]/2]))}
// Half the span, metres to the lane (negative without a bridge), its two characters in the list of letters.
${list('vec4','FIELD_STAND_MORE',stands.map(s=>[SIZES[s.size][1]/2,s.still?-away(s):away(s),'ABTRF'.indexOf(s.id[0])+10,Number(s.id.slice(1))]))}
${list('vec2','FIELD_MAST',MASTS)}
${list('vec4','FIELD_YARD',YARDS)}
bool onField(vec2 p){return p.y>567.4&&p.y<1448.6&&abs(p.x)<1000.6&&(p.y>623.4||abs(p.x)<272.6);}
struct Field{
  float lane;   // metres beyond the edge of lanes and runways, negative on them
  float line;   // from the yellow line
  float strip;  // beyond the shoulders and the ends of the nearer runway
  float apron;  // beyond the edge of the concrete
  float ring;   // beyond the edge of the track along the fence
  float road;   // beyond the edge of a road for vehicles
  float hard;   // beyond the last paving of any kind
  bool along;   // the nearest lane runs along z
  vec2 run;     // place on the nearer runway, from its middle
  vec2 column;  // metres from the middle of the nearest lane along z, and its x
};
// Two strips that meet at a right angle, with a round inner corner.
float joined(float a,float b,float r){vec2 u=max(vec2(r-a,r-b),0.);return max(r,min(a,b))-length(u);}
float boxEdge(vec2 p,vec4 b){vec2 u=max(b.xy-p,p-b.zw);return length(max(u,0.))+min(max(u.x,u.y),0.);}
Field fieldAt(vec2 p){
  Field f;
  f.run=vec2(p.x,p.y-(p.y<${f(lane('B').at)}?${f(north.z)}:${f(south.z)}));
  // Of all that runs along x only the nearest counts.
  vec4 row=p.y>1274.?${strip(south)}:p.y>1134.?${row('B')}:p.y>1008.?${strip(north)}:p.y>889.?${row('A')}:p.x<-310.?${row('F')}:${row('N')};
  bool runway=row.w>20.;
  float dz=abs(p.y-row.x),over=max(row.y-p.x,p.x-row.z),cap=runway?0.:row.w;
  float a=over<=cap?max(dz-row.w,over-cap):1e3;
  vec2 b=vec2(1e3),x=vec2(1e4);
  for(int i=0;i<FIELD_COLUMNS;i++){
    vec3 c=FIELD_COLUMN[i];
    if(p.y<c.y||p.y>c.z)continue;
    float t=abs(p.x-c.x);
    if(t<b.x){b=vec2(t,b.x);x=vec2(c.x,x.x);}else if(t<b.y){b.y=t;x.y=c.x;}
  }
  f.column=vec2(b.x,x.x);
  f.apron=1e3;
  for(int i=0;i<FIELD_APRONS;i++)f.apron=min(f.apron,boxEdge(p,FIELD_APRON[i]));
  f.road=1e3;
  for(int i=0;i<FIELD_ROADS;i++)f.road=min(f.road,boxEdge(p,FIELD_ROAD[i]));
  f.lane=a;
  f.along=b.x-LANE_HALF<a;
  f.line=runway||over>0.?1e3:dz;
  for(int i=0;i<2;i++){
    float e=b[i]-LANE_HALF;
    if(e>40.)break;
    // Near the end of a lane the corner is as round as there is room for it.
    float room=max(0.,(p.x>x[i]?row.z-x[i]:x[i]-row.y)+cap-LANE_HALF),turn=LANE_TURN-LANE_HALF;
    f.lane=min(f.lane,min(joined(a,e,min(turn,room)),joined(f.apron,e,18.)));
    // The line goes straight on and turns with one radius to both sides.
    if(!runway||dz>RUNWAY_HALF||abs(p.x)<840.)f.line=min(f.line,b[i]);
    if(over<=0.&&room>=turn&&max(b[i],dz)<LANE_TURN)f.line=min(f.line,abs(length(LANE_TURN-vec2(b[i],dz))-LANE_TURN));
  }
  f.strip=max(abs(f.run.x)-RUNWAY_END-${f(BLAST_PAD)},abs(f.run.y)-RUNWAY_HALF-${f(RUNWAY_SHOULDER)});
  f.ring=p.y<700.?1e3:abs(boxEdge(p,vec4(${[TRACK.x0,TRACK.z0,TRACK.x1,TRACK.z1].map(f)})))-${f(TRACK.wide/2)};
  f.hard=min(min(min(f.lane-${f(LANE_SHOULDER)},f.apron-${f(APRON_SHOULDER)}),min(f.strip,f.ring)),f.road);
  return f;
}
// For the blades of the lawn: metres to the paving, or far away from the airport.
float fieldHard(vec2 p){return onField(p)?fieldAt(p).hard:1e3;}
`
