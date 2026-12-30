// Static texture baking keeps the compatibility path's pixel loop simple.
// The same image set is used by both renderers, including the shop atlas.
import { cssColor, seeded, EDGE, MAT as M } from './common.js'
import { inscriptions } from './labels.js'
import { foliage } from './geometry.js'
import { crownSprite } from './flora.js'
import { CENTRAL } from './world.js'

export function surface(width,height=width) {
  const c=document.createElement('canvas')
  c.width=width;c.height=height
  return c.getContext('2d',{willReadFrequently:true})
}
function pixels(c,levels=0){
  const {width:w,height:h}=c.canvas
  const map={w,h,data:new Uint32Array(c.getImageData(0,0,w,h).data.buffer)}
  if(levels){
    const half=surface(w/2,h/2)
    half.drawImage(c.canvas,0,0,w/2,h/2)
    map.mip=pixels(half,levels-1)
  }
  return map
}
function facade(image,style,interiors) {
  // 6 bays per side, 32 storeys. Loose panels use subregions of the same map.
  const c=surface(384,1024),rng=seeded(3231+style)
  const panels=[3,2,2,3,2,4][style]
  const wall=[1,1,6,2.4,4,1][style], band=[5,11,8,7,10,3][style]
  const color=['#263642','#b2b2af','#b9ac9d','#707d82','#cbbea8','#283d4b'][style]
  const crop=[85,340,1750,1110,630,1670][style]
  c.fillStyle='#192532';c.fillRect(0,0,384,1024)
  c.globalAlpha=.78
  c.drawImage(image,crop,2,265,717,0,0,384,1024)
  c.globalAlpha=1
  if(interiors){
    for(let i=0;i<32;i++)for(let j=0;j<6;j++){
      const n=(rng()*9)|0
      c.globalAlpha=rng()>.58?.55:.21
      c.drawImage(interiors,(n%3)*512,(n/3|0)*341,512,341,j*64,i*32,64,32)
    }
    c.globalAlpha=1
  }
  const w=64/panels
  for(let y=0;y<1024;y+=32)for(let k=0;k<6*panels;k++){
    const x=Math.floor(k*w),light=rng()>.84
    c.fillStyle=light?'#ffc27844':rng()>.52?'#00132844':'#7e9ba433'
    c.fillRect(x,y,w,32)
    if(rng()<.24){
      c.fillStyle='#d5c6a642'
      c.fillRect(x,y,w,7+rng()*15)
    }
    if(light){
      c.fillStyle='#ffcb7faa'
      c.fillRect(x+wall+2,y+band+2,w-wall-4,1)
    }
    c.fillStyle='#09141d';c.fillRect(x,y,wall+1,32)
    c.fillStyle=color;c.fillRect(x,y,wall,32);c.fillRect(x,y,Math.ceil(w),band)
    c.fillStyle='#ffffff4d';c.fillRect(x,y,1,32);c.fillRect(x,y,w,1)
    c.fillStyle='#04121e99';c.fillRect(x,y+band,w,1.3)
  }
  const shade=c.createLinearGradient(0,0,0,1024)
  shade.addColorStop(0,'#ffd7a52e');shade.addColorStop(.58,'#21496312');shade.addColorStop(1,'#0d1825a4')
  c.fillStyle=shade;c.fillRect(0,0,384,1024)
  return pixels(c,4)
}

export function terrain(city,images,region=CENTRAL) {
  const scale=2048/(2*EDGE),image=images.asphalt
  const w=Math.ceil((region.right-region.left)*scale),h=Math.ceil((region.bottom-region.top)*scale)
  const c=surface(w,h)
  for(let i=0;i<w;i+=256)for(let j=0;j<h;j+=256)c.drawImage(image,i,j,256,256)
  c.fillStyle='#13203166';c.fillRect(0,0,w,h)
  c.scale(scale,scale);c.translate(-region.left,-region.top)
  for(const a of city.fixed){
    if(a.mat!==M.PAVING && a.mat!==M.MARK)continue
    const {x,z}=a.p,w=a.q.y?a.s.z:a.s.x,d=a.q.y?a.s.x:a.s.z
    c.fillStyle=cssColor(a.color)
    c.fillRect(x-w*.5,z-d*.5,w,d)
    if(a.mat===M.PAVING){
      if(images.concrete){
        c.globalAlpha=.72
        c.drawImage(images.concrete,x-w*.5,z-d*.5,w,d)
        c.globalAlpha=1
      }
      c.fillStyle='#a5a59e9e'
      c.fillRect(x-w*.5,z-d*.5,w,d)
    }
  }
  // Canopy occlusion and soft contact at tree roots, visible before the
  // long shadows of buildings reach the pavement.
  const shade=surface(128)
  if(images.leaves){
    crownSprite(shade,images.leaves,128)
    shade.globalCompositeOperation='source-in'
    shade.fillStyle='#0c1929';shade.fillRect(0,0,128,128)
  }
  for(const a of city.props)if(a.kind==='tree'){
    const {x,z}=a.p
    c.fillStyle='#12182185'
    c.beginPath();c.arc(x,z,.49,0,Math.PI*2);c.fill()
    if(images.leaves){
      c.globalAlpha=.29
      c.drawImage(shade.canvas,x-7,z-1,7.5,6.8)
      c.globalAlpha=1
    }
  }
  c.fillStyle='#07172f64';c.beginPath()
  for(const b of city.towers){
    const x=b.x-b.w*.5,z=b.z-b.d*.5,dx=b.top*1.65,dz=b.top*.96
    c.moveTo(x,z);c.lineTo(x+b.w,z);c.lineTo(x+b.w,z+b.d)
    c.lineTo(x+b.w-dx,z+b.d+dz);c.lineTo(x-dx,z+b.d+dz);c.lineTo(x-dx,z+dz)
    c.closePath()
  }
  c.fill()
  c.shadowBlur=6
  c.shadowColor='#080c11'
  c.fillStyle='#171b1e'
  for(const b of city.towers)c.fillRect(b.x-b.w*.5,b.z-b.d*.5,b.w,b.d)
  return pixels(c)
}

function leafMap(image){
  if(image){
    const c=surface(512)
    crownSprite(c,image,512)
    const map=pixels(c,4)
    for(let m=map;m;m=m.mip){
      for(let i=0;i<m.data.length;i++)if((m.data[i]>>>24)<100)m.data[i]=0
    }
    return map
  }
  const {data,width}=foliage(192,1,1), colors=new Uint32Array(data.buffer)
  for(let i=0;i<colors.length;i++){
    const b=data[i*4]
    if(b)colors[i]=0xff000000|((b*.21)<<16)|((b*.46)<<8)|(b*.39)
  }
  return {data:colors,w:width,h:width}
}

function details(asphalt) {
  const c=surface(384)
  c.drawImage(asphalt,0,0,384,384)
  c.fillStyle='#ded1bf69';c.fillRect(0,0,384,384)
  for(let i=0;i<384;i+=32) {
    c.fillStyle='#f9e6d140';c.fillRect(0,i,384,1)
    c.fillStyle='#181e264a';c.fillRect(0,i+1,384,1);c.fillRect(i,0,1,384)
  }
  c.fillStyle='#14233340';c.fillRect(24,128,172,226)
  const roof=pixels(c,3)
  c.fillStyle='#8c8a83';c.fillRect(0,0,384,384)
  for(let i=0;i<384;i+=8){
    c.fillStyle='#555d65';c.fillRect(0,i,384,4)
    c.fillStyle='#b8b2a7';c.fillRect(i,0,1,384)
  }
  return {roof,louver:pixels(c,5)}
}

function smokeMap(image,fire) {
  const c=surface(128)
  c.drawImage(image,0,0,128,128)
  const pic=c.getImageData(0,0,128,128),data=pic.data
  for(let i=0;i<data.length;i+=4){
    const n=data[i]
    data[i]=fire?80+n*1.65:30+n*.66
    data[i+1]=fire?n*1.05:29+n*.61
    data[i+2]=fire?Math.max(0,n*1.4-200):30+n*.57
    data[i+3]=n*1.76
  }
  c.putImageData(pic,0,0)
  return c.canvas
}

function shop(images,n) {
  const c=surface(384,256)
  c.drawImage(images.stores||images.glassMap,n%3*512,(n/3|0)*341,512,341,0,0,384,256)
  const glass=c.createLinearGradient(0,0,0,256)
  glass.addColorStop(0,'#000614ac');glass.addColorStop(.21,'#2e52661c')
  glass.addColorStop(.67,'#00233e26');glass.addColorStop(1,'#0b121876')
  c.fillStyle=glass;c.fillRect(0,0,384,256)
  c.strokeStyle='#28282d';c.lineWidth=7;c.strokeRect(0,0,384,256)
  return pixels(c,3)
}

function masonry(images,deco) {
  const c=surface(768,1024),rng=seeded(457)
  const tile=deco?images.concrete:images.brick
  for(let i=0;i<768;i+=224)for(let j=0;j<1024;j+=224)c.drawImage(tile||images.asphalt,i,j,224,224)
  if(deco){c.fillStyle='#ddc19d6b';c.fillRect(0,0,768,1024)}
  const w=deco?32:64
  for(let j=0;j<1024;j+=80)for(let i=0;i<768;i+=w){
    const x=i+(deco?7:13), y=j+(deco?6:11)
    const width=w-(x-i)*2,h=deco?68:56
    c.fillStyle='#0c1421ab';c.fillRect(x-2,y-2,width+4,h+6)
    c.drawImage(images.glassMap,rng()*1870,135,210,345,x,y,width,h)
    if(images.interiors){
      const index=rng()*9|0
      c.globalAlpha=rng()>.61?.93:.38
      c.drawImage(images.interiors,(index%3)*512,(index/3|0)*341,512,341,x,y,width,h)
      c.globalAlpha=1
    }
    c.fillStyle='#091a2e66';c.fillRect(x,y,width,h)
    if(rng()<.48){
      c.fillStyle='#ead4b56c';c.fillRect(x,y,width,rng()*h*.56)
    }
    c.fillStyle='#1f242a'
    c.fillRect(x,y+h*.45,width,2)
    if(!deco)c.fillRect(x+width*.5-1,y,2,h)
    c.fillStyle=deco?'#574338':'#c6ad90'
    c.fillRect(x-4,y+h+1,width+8,3)
    c.fillStyle='#ffffff8f';c.fillRect(x-4,y+h,width+8,1)
  }
  return pixels(c,4)
}

function tinted(image,color){
  const c=surface(256)
  c.fillStyle=color;c.fillRect(0,0,256,256)
  c.globalCompositeOperation='overlay'
  c.drawImage(image,0,0,256,256)
  return pixels(c,3)
}

function lettering(text,index){
  const c=surface(256,48)
  c.font='800 44px Ubuntu, sans-serif'
  c.fillStyle=index>=12&&index<=15||index>=34?'#141c22':'#ffe5ac'
  c.textAlign='center'
  c.fillText(text,128,40,248)
  const map=pixels(c,2)
  for(let m=map;m;m=m.mip)for(let i=0;i<m.data.length;i++)if((m.data[i]>>>24)<111)m.data[i]=0
  return map
}

// Single-channel detail maps give the pavement and asphalt a finer grain
// near the eye without allocating a building-sized texture for every block.
function grain(image,paving=false){
  const c=surface(512)
  c.drawImage(image,0,0,512,512)
  if(paving){
    for(let i=0;i<512;i+=128){
      c.fillStyle='#161a2470';c.fillRect(0,i,512,3);c.fillRect(i,0,3,512)
      c.fillStyle='#ffefd05c';c.fillRect(0,i+3,512,1);c.fillRect(i+3,0,1,512)
    }
  }
  const weights=new Float32Array(512*512), pic=c.getImageData(0,0,512,512).data
  let sum=0
  for(let i=0;i<weights.length;i++)sum+=pic[i*4+1]
  const mean=sum/weights.length
  for(let i=0;i<weights.length;i++){
    weights[i]=Math.max(.5,Math.min(1.45,1+(pic[i*4+1]-mean)*.006))
  }
  return weights
}

function shadePatch(){
  const c=surface(64)
  c.translate(32,32)
  const g=c.createRadialGradient(0,0,8,0,0,32)
  g.addColorStop(0,'#000000ab')
  g.addColorStop(.68,'#00000066')
  g.addColorStop(1,'#00000000')
  c.fillStyle=g;c.fillRect(-32,-32,64,64)
  const map=pixels(c)
  map.shadow=true
  return map
}

export function paintMap(color,vehicle) {
  const c=surface(96),rng=seeded(color)
  c.fillStyle=cssColor(color);c.fillRect(0,0,96,96)
  const g=c.createLinearGradient(0,0,0,96)
  g.addColorStop(0,'#fffada77')
  g.addColorStop(.04,'#fff8d820')
  g.addColorStop(.34,'#c7e4ff12')
  g.addColorStop(.49,vehicle?'#c2daee67':'#c2daee00')
  g.addColorStop(.5,'#03091511')
  g.addColorStop(1,'#030a225a')
  c.fillStyle=g;c.fillRect(0,0,96,96)
  if(!vehicle){
    c.fillStyle='#fffded18'
    for(let i=0;i<384;i++)c.fillRect(rng()*96,rng()*96,rng()*4,.8)
    c.strokeStyle='#0a111711';c.lineWidth=2;c.strokeRect(0,0,96,96)
  }
  return pixels(c,2)
}

export function materials(images){
  const {asphalt,smoke,glassMap,leaves,interiors}=images
  return {
    ...details(asphalt),
    walls:Array.from({length:6},(_,i)=>facade(glassMap,i,interiors)),
    stores:Array.from({length:9},(_,i)=>shop(images,i)),
    labels:inscriptions.map(lettering),
    leaf:leafMap(leaves),
    brick:masonry(images,false),deco:masonry(images,true),
    wood:tinted(images.concrete||asphalt,'#77503b'),
    bark:tinted(images.concrete||asphalt,'#5b402c'),
    gravel:grain(asphalt),pavers:grain(images.concrete||asphalt,true),
    grass:tinted(asphalt,'#6a8848'),
    stone:tinted(images.concrete||asphalt,'#a4a39f'),
    shadow:shadePatch(),smoke:smokeMap(smoke,false),fire:smokeMap(smoke,true)
  }
}
