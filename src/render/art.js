import {PBR_LAYERS} from './materials/common.js'

// One packed panorama per look, see tools/art/build-sky.py.
export const skyFiles={day:'sky/day',gold:'sky/gold',rain:'sky/rain'}
// Every picture the game loads, by the name the renderer uses. The packer
// for the offline file embeds exactly these.
export const artFiles={sky:'harbor',asphalt:'asphalt',glassMap:'glass',smoke:'smoke',
  interiors:'interiors',concrete:'concrete',brick:'brick',stores:'stores',leaves:'canopy',...skyFiles}
export const pbrFiles=PBR_LAYERS.flatMap(name=>['pbr/'+name+'-color','pbr/'+name+'-detail'])
export const pictureCount=Object.keys(artFiles).length+pbrFiles.length

// The offline file carries each picture as base64 text in its own element.
// They follow the game, which may start before the browser has read them.
const parsed=()=>globalThis.document?.readyState==='loading'&&
  new Promise(done=>document.addEventListener('DOMContentLoaded',done,{once:true}))
const packed=file=>globalThis.document?.getElementById('art:'+file)?.textContent
async function download(file,base){
  await parsed()
  const text=packed(file)
  if(!text&&packed(artFiles.sky))throw Error('Missing picture '+file)
  if(text&&Uint8Array.fromBase64)return new Blob([Uint8Array.fromBase64(text)],{type:'image/webp'})
  const reply=await fetch(text?'data:image/webp;base64,'+text:base+'art/'+file+'.webp')
  return reply.blob()
}
// Bitmaps are decoded on the browser's own threads, so the menu never stops.
// They ignore the upload switches of WebGL: `flip` turns the picture over
// here, and colours arrive as they are stored.
async function picture(file,base,flip){
  return createImageBitmap(await download(file,base),
    {premultiplyAlpha:'none',colorSpaceConversion:'none',...(flip&&{imageOrientation:'flipY'})})
}

// `upright` keeps the pictures the right way up for the canvas renderer.
export async function loadArt({base='/',upright=false,done=()=>{}}={}){
  const load=async(file,flip)=>{
    try{return await picture(file,base,flip)}finally{done(file)}
  }
  const plain=Object.entries(artFiles).filter(([name])=>!(name in skyFiles))
  const [named,skies,pbr]=await Promise.all([
    Promise.all(plain.map(async([name,file])=>[name,await load(file,!upright)])),
    // Without its photograph a look shows a gradient, a material its plain colour.
    Promise.all(Object.entries(skyFiles).map(async([name,file])=>[name,await load(file).catch(()=>null)])),
    Promise.all(pbrFiles.map(file=>load(file))).catch(()=>null)
  ])
  return {...Object.fromEntries(named),skies:Object.fromEntries(skies),pbr}
}
// Decoded pictures take about 200 MB. The graphics card has its own copy.
export function releaseArt(images){
  const {skies,pbr,...named}=images
  for(const image of [...Object.values(named),...pbr||[]])image?.close?.()
}
