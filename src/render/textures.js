import {foliage} from '../game/geometry.js'
import {lettering} from '../game/labels.js'
import {turbulence} from '../game/particle-shader.js'
import {PBR_LAYERS} from './materials/common.js'

const luminance=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4

function finish(ctx,target,wrap){
  const gl=ctx.gl
  gl.generateMipmap(target)
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,wrap)
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,wrap)
  if(ctx.anisotropy)gl.texParameterf(target,ctx.anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,8)
}
function picture(ctx,image,{clamp=false,mask=false}={}){
  const gl=ctx.gl,t=gl.createTexture()
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D,t)
  if(mask){
    // Lettering is coverage only: one channel instead of four.
    const one=new Uint8Array(image.width*image.height)
    for(let i=0;i<one.length;i++)one[i]=image.data[i*4]
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,image.width,image.height,0,gl.RED,gl.UNSIGNED_BYTE,one)
  }else if(image.data)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,image.width,image.height,0,gl.RGBA,gl.UNSIGNED_BYTE,image.data)
  else{
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
  }
  finish(ctx,gl.TEXTURE_2D,clamp?gl.CLAMP_TO_EDGE:gl.REPEAT)
  return t
}
// Sixteen photographed surfaces share two array textures: linear-light
// colour, and normal xy + roughness.
function* layers(ctx,pbr,offset,internal,plain){
  const gl=ctx.gl,t=gl.createTexture(),side=pbr?pbr[0].width:1
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,t)
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1+Math.log2(side),internal,side,side,PBR_LAYERS.length)
  for(let i=0;i<PBR_LAYERS.length;i++){
    // Other uploads may run between two pieces.
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,t)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
    if(pbr)gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,side,side,1,gl.RGBA,gl.UNSIGNED_BYTE,pbr[i*2+offset])
    else gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,plain)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.BROWSER_DEFAULT_WEBGL)
    yield
  }
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,t)
  finish(ctx,gl.TEXTURE_2D_ARRAY,gl.REPEAT)
  return t
}
// Mean linear colour of each photograph, measured on a small copy.
function means(pbr){
  const out=new Float32Array(64).fill(.214)
  if(!pbr)return out
  const canvas=document.createElement('canvas'),side=canvas.width=canvas.height=32
  const g=canvas.getContext('2d',{willReadFrequently:true})
  PBR_LAYERS.forEach((_,i)=>{
    g.drawImage(pbr[i*2],0,0,side,side)
    const d=g.getImageData(0,0,side,side).data
    for(let c=0;c<3;c++){
      let sum=0
      for(let k=c;k<d.length;k+=4)sum+=luminance(d[k]/255)
      out[i*4+c]=sum/(side*side)
    }
  })
  return out
}
// One piece of work per step, so a loading screen can stay responsive.
export function* textureSteps(ctx,images){
  const gl=ctx.gl,out={}
  const plain={
    turbulence:()=>picture(ctx,turbulence()),
    labels:()=>picture(ctx,lettering(),{mask:true}),
    leaves:()=>picture(ctx,images.leaves||foliage(),{clamp:true}),
    interiors:()=>picture(ctx,images.interiors||images.glassMap),
    stores:()=>picture(ctx,images.stores||images.glassMap),
    glassMap:()=>picture(ctx,images.glassMap),
    smoke:()=>picture(ctx,images.smoke,{clamp:true}),
    sky:()=>picture(ctx,images.sky)
  }
  for(const [name,make] of Object.entries(plain)){out[name]=make();yield}
  out.pbrColor=yield* layers(ctx,images.pbr,0,gl.SRGB8_ALPHA8,new Uint8Array([127,127,127,255]))
  out.pbrDetail=yield* layers(ctx,images.pbr,1,gl.RGBA8,new Uint8Array([128,128,204,255]))
  out.pbrMean=means(images.pbr)
  return out
}
export const textureStepCount=8+2*PBR_LAYERS.length
export function createTextures(ctx,images){
  const steps=textureSteps(ctx,images)
  for(;;){
    const {done,value}=steps.next()
    if(done)return value
  }
}
