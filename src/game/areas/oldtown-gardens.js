import {ID,MAT as M,TAU,rot,seeded} from '../common.js'

// What covers the ground of the quarter: setts in the lanes and on the squares,
// and behind the houses lawns, kitchen gardens and the park of the bandstand.
const PAVEMENT=4.1,SETTS=0xa79a88
const setts=(kit,x,z,w,d,y=.235,q=ID)=>{kit.box(x,y,z,w,.03,d,SETTS,M.PAVING,q).param=1}
const lawn=(kit,x,z,w,d,color=0x70834a)=>kit.box(x,.255,z,w,.06,d,color,M.GRASS)

// Setts from the pavement inwards, see setts.js in the renderer.
function cobble(kit){
  for(const {x0,x1,z0,z1,street} of kit.lots){
    const [w,s,e,n]=street.map(on=>on?PAVEMENT:0),a=x0+w,b=x1-e,c=z0+n,d=z1-s
    setts(kit,(a+b)*.5,(c+d)*.5,b-a,d-c)
  }
}
// A lawn with two ways across it and three beds of flowers in every quarter.
const bloom=[0xa8485e,0xc9a13c,0x8a5c9a,0xb9603a]
function bed(kit,x,z,w,d,n){
  kit.box(x,.27,z,w,.08,d,0xb7aa92,M.CONCRETE)
  kit.box(x,.3,z,w-.3,.08,d-.3,bloom[n%4],M.GRASS).param=1
}
function garden(kit,x,z,w,d,n=0){
  lawn(kit,x,z,w,d)
  setts(kit,x,z,2.6,d,.275)
  setts(kit,x,z,w,2.6,.274)
  for(const s of [-1,1])for(const t of [-1,1]){
    const px=x+s*(w*.25+.6),pz=z+t*(d*.25+.6)
    for(let k=-1;k<2;k++)bed(kit,px,pz+k*d*.075,w*.2,1.5,n+s+(t+1)*.5+k+5)
  }
}
// Strips of vegetables between the yards. See beds.js in the renderer.
const crops=[0x5c7a3a,0x8a5a4c,0x9aa84e,0x4c6a44,0xb8a548,0x6b8f45]
function plots(kit,x,z,w,d,n){
  lawn(kit,x,z,w,d)
  const rows=Math.floor(w/1.7)
  for(let i=0;i<rows;i++)kit.box(x+(i-(rows-1)/2)*1.7,.29,z+((i+n)%3-1)*.4,1.2,.1,d-1.6,crops[(i*5+n)%6],M.GRASS).param=2
}
function park(kit,x,z,w,d){
  lawn(kit,x,z,w,d)
  const long=Math.hypot(w,d)-3,lean=Math.atan2(d,w)
  for(const s of [-1,1])setts(kit,x,z,long,2.8,.274+s*.001,rot(0,s*lean))
  kit.box(x,.276,z,17,.05,17,SETTS,M.PAVING,ID,'barrel').param=1
  // Ponds with a rim of stone.
  for(const s of [-1,1]){
    const px=x+s*w*.33
    kit.box(px,.27,z,25,.08,15,0xb7aa92,M.CONCRETE,ID,'barrel')
    kit.box(px,.29,z,24,.08,14,0x4f7f86,M.GLASS,ID,'barrel')
  }
}

// Lawns with flowers along the quay and ways between them to the water.
function promenade(kit){
  for(let i=0;i<5;i++){
    const z=57+i*22
    lawn(kit,482.8,z,10.6,16)
    for(const s of [-1,1])bed(kit,482.8,z+s*4.8,7.6,1.7,i+s+4)
  }
}

export function ground(kit){
  cobble(kit)
  promenade(kit)
  park(kit,588,112,122,64)
  garden(kit,566,-122,72,42,0);garden(kit,728,-112,64,54,1);garden(kit,728,112,66,62,2)
  garden(kit,728,14,66,34,3);garden(kit,547,16,40,30,1)
  // The churchyard, the yards behind the shops, and vegetables.
  lawn(kit,578,24,12,40);lawn(kit,598,24,12,40);lawn(kit,537,-16,22,24);lawn(kit,638,-18,20,20)
  plots(kit,636,14,24,24,0);plots(kit,622,-138,30,12,2);plots(kit,620,-94,14,10,4)
}

// Trees of the gardens: middle, reach and number, then the ring of the park.
const groves=[[566,-122,62,34,9],[728,-112,56,46,10],[728,112,58,54,13],[547,16,34,24,5],[728,14,58,26,6]]
export function greenery(kit){
  const rng=seeded(5113),plane=(x,z,k=1.1)=>kit.tree(x+(rng()-.5)*.8,z+(rng()-.5)*.8,k+rng()*.25,'plane')
  for(let z=-160;z<=160;z+=13)if(z<-116||z>8)plane(491.6,z)
  for(const [x,z] of [[616,-103],[628,-101],[622,-92]])plane(x,z,1)
  for(const x of [706,717,739,750])plane(x,-43.4)
  for(const [x,z,w,d,n] of groves)for(let i=0;i<n;i++){
    // Beside the ways, not on them.
    const a=(rng()*.42+.07)*(i&1?1:-1),b=(rng()*.42+.07)*(i&2?1:-1)
    kit.tree(x+a*w,z+b*d,.8+rng()*.4,['pear','linden','plane'][i%3])
  }
  for(let i=0;i<10;i++){
    const a=(i+.5)*TAU/10
    plane(588+Math.sin(a)*21,112+Math.cos(a)*15)
  }
}
