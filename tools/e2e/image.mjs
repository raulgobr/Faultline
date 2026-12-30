// Reads a browser screenshot and decides whether it shows a scene.
import {inflateSync} from 'node:zlib'

const channelsOf={0:1,2:3,4:2,6:4}
// 8-bit and not interlaced is all that browsers write.
export function decodePng(file){
  if(file.readUInt32BE(0)!==0x89504e47)throw Error('Not a PNG file')
  let at=8,header
  const parts=[]
  while(at<file.length){
    const size=file.readUInt32BE(at),type=file.toString('latin1',at+4,at+8),body=file.subarray(at+8,at+8+size)
    if(type==='IHDR')header={width:body.readUInt32BE(0),height:body.readUInt32BE(4),depth:body[8],
      channels:channelsOf[body[9]],interlaced:body[12]}
    if(type==='IDAT')parts.push(body)
    at+=size+12
  }
  const {width,height,depth,channels,interlaced}=header
  if(depth!==8||!channels||interlaced)throw Error('Unsupported PNG layout')
  return {width,height,channels,data:unfilter(inflateSync(Buffer.concat(parts)),width*channels,height,channels)}
}

function unfilter(raw,stride,height,step){
  const out=new Uint8Array(stride*height)
  for(let y=0;y<height;y++){
    const filter=raw[y*(stride+1)],from=y*(stride+1)+1,to=y*stride
    for(let i=0;i<stride;i++){
      const left=i>=step?out[to+i-step]:0,up=y?out[to+i-stride]:0,corner=y&&i>=step?out[to+i-stride-step]:0
      out[to+i]=raw[from+i]+predict(filter,left,up,corner)
    }
  }
  return out
}
function predict(filter,left,up,corner){
  if(filter===0)return 0
  if(filter===1)return left
  if(filter===2)return up
  if(filter===3)return (left+up)>>1
  const p=left+up-corner,a=Math.abs(p-left),b=Math.abs(p-up),c=Math.abs(p-corner)
  return a<=b&&a<=c?left:b<=c?up:corner
}

function pixel({width,channels,data},x,y){
  const i=(y*width+x)*channels
  return channels<3?[data[i],data[i],data[i]]:[data[i],data[i+1],data[i+2]]
}
const brightness=([r,g,b])=>.2126*r+.7152*g+.0722*b

export function sceneStats(image,gap=6){
  const counts=new Map()
  let n=0,sum=0,squares=0,dark=0
  for(let y=gap>>1;y<image.height;y+=gap)for(let x=gap>>1;x<image.width;x+=gap){
    const color=pixel(image,x,y),light=brightness(color)
    const bin=(color[0]>>4)<<8|(color[1]>>4)<<4|color[2]>>4
    counts.set(bin,(counts.get(bin)||0)+1)
    n++;sum+=light;squares+=light*light
    if(light<8)dark++
  }
  const mean=sum/n
  return {mean,spread:Math.sqrt(Math.max(0,squares/n-mean*mean)),colors:counts.size,
    dark:dark/n,top:Math.max(...counts.values())/n}
}

// Empty when the picture looks like a scene, otherwise the reason it does not.
export function sceneProblem({spread,colors,dark,top}){
  if(dark>.97)return 'the picture is black'
  if(top>.9)return 'one colour fills '+Math.round(top*100)+'% of the picture'
  if(colors<40)return 'the picture has only '+colors+' colours'
  if(spread<6)return 'the picture has almost no contrast'
  return ''
}

// Text needs light and dark pixels close together inside its own box.
export function contrast(image,[x,y,width,height]){
  let low=255,high=0
  const right=Math.min(image.width,Math.ceil(x+width)),bottom=Math.min(image.height,Math.ceil(y+height))
  for(let v=Math.max(0,Math.floor(y));v<bottom;v++)for(let u=Math.max(0,Math.floor(x));u<right;u++){
    const light=brightness(pixel(image,u,v))
    if(light<low)low=light
    if(light>high)high=light
  }
  return Math.max(0,high-low)
}

// Mean brightness change between two pictures of the same size, 0 to 255.
export function difference(a,b,gap=8){
  if(a.width!==b.width||a.height!==b.height)return Infinity
  let n=0,sum=0
  for(let y=gap>>1;y<a.height;y+=gap)for(let x=gap>>1;x<a.width;x+=gap){
    sum+=Math.abs(brightness(pixel(a,x,y))-brightness(pixel(b,x,y)))
    n++
  }
  return sum/n
}
