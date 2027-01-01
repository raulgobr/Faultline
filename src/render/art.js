import {PBR_LAYERS} from './materials/common.js'
import {openModels,Unpackers} from '../game/model-file.js'
import {unpackPeople} from './people-file.js'

// One packed panorama per look, see tools/art/build-sky.py.
export const skyFiles={day:'sky/day',gold:'sky/gold',rain:'sky/rain'}
// Every picture the game loads, by the name the renderer uses. The packer
// for the offline file embeds exactly these.
export const artFiles={sky:'harbor',asphalt:'asphalt',glassMap:'glass',smoke:'smoke',
  interiors:'interiors',concrete:'concrete',brick:'brick',stores:'stores',leaves:'canopy',drivers:'drivers',...skyFiles}
export const pbrFiles=PBR_LAYERS.flatMap(name=>['pbr/'+name+'-color','pbr/'+name+'-detail'])
// The smooth bodies: what tools/people wrote to src/assets. The JSON names the
// pictures that go with them.
export const peopleFiles={json:'people.json',data:'people.bin'}
// The baked models, one file per subject, written by tools/models/bake.mjs.
// A set without a file is not there yet, and its things keep their plain shapes.
export const modelSets=['airport','ambulance','apc','boats','boss','cabin','cars','curtain','docks','east','escapes','face','ferry','furniture','green',
  'heli','hills','hospital','industry','jet','landing','lobby','masonry','petrol','pier','power','rail','rescue','roofs','rooms',
  'ships','shops','stations','tank','tanker','terminal','trucks','weapons','west','wheels',
  'airliners','airfield','animals','birds','cableway','cargo','concourse','conifers','goldfield','highmoor','livestock','meridian','meridian-halls','pinewood','quarry','ramp','reactor','reservoir','sealife','undergrowth','wildfire']
export const modelFile=set=>'models/'+set+'.bin'
export const pictureCount=Object.keys(artFiles).length+pbrFiles.length+2

// The offline file carries each picture as base64 text in its own element.
// They follow the game, which may start before the browser has read them.
const parsed=()=>globalThis.document?.readyState==='loading'&&
  new Promise(done=>document.addEventListener('DOMContentLoaded',done,{once:true}))
const packed=file=>globalThis.document?.getElementById('art:'+file)?.textContent
// The bytes of a file in the page, or the answer of the server.
async function fetched(file,base,place){
  await parsed()
  const text=packed(file)
  if(!text&&packed(artFiles.sky))throw Error('Missing picture '+file)
  if(text&&Uint8Array.fromBase64)return Uint8Array.fromBase64(text)
  const reply=await fetch(text?'data:image/webp;base64,'+text:base+place)
  if(!text&&reply.ok===false)throw Error('Missing file '+place)
  return reply
}
async function download(file,base,place='art/'+file+'.webp'){
  const got=await fetched(file,base,place)
  return got instanceof Uint8Array?new Blob([got],{type:'image/webp'}):got.blob()
}
// Without these files people are drawn from simple parts, as they used to be.
async function people(base){
  const get=file=>download(file,base,'src/assets/'+file),{json,data}=peopleFiles
  const [text,bytes]=await Promise.all([get(json).then(b=>b.text()),get(data).then(b=>b.arrayBuffer())])
  const list=JSON.parse(text)
  const bitmaps=files=>Promise.all((files??[]).map(async file=>
    createImageBitmap(await get(file),{premultiplyAlpha:'none',colorSpaceConversion:'none'})))
  const [unpacked,pictures,relief]=await Promise.all([unpackPeople(list,bytes),bitmaps(list.textures),bitmaps(list.relief)])
  return {json:list,data:unpacked,pictures,relief}
}
async function models(base){
  let threads=null
  try{threads=new Unpackers()}catch{}       // then the page does it
  const load=async set=>{
    const file=modelFile(set)
    // No detour through a blob: the threads have all files before the city is built.
    const got=await fetched(file,base,'src/assets/'+file),bytes=got instanceof Uint8Array?got:new Uint8Array(await got.arrayBuffer())
    return (threads?threads.open(bytes):openModels(bytes)).catch(error=>{console.warn('The models of '+set+' cannot be read',error);return null})
  }
  const missing=set=>error=>{console.warn('The models of '+set+' did not arrive',error);return null}
  try{return await Promise.all(modelSets.map(set=>load(set).catch(missing(set))))}
  finally{threads?.close()}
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
  const [named,skies,pbr,crowd,shapes]=await Promise.all([
    Promise.all(plain.map(async([name,file])=>[name,await load(file,!upright)])),
    // Without its photograph a look shows a gradient, a material its plain colour.
    Promise.all(Object.entries(skyFiles).map(async([name,file])=>[name,await load(file).catch(()=>null)])),
    Promise.all(pbrFiles.map(file=>load(file))).catch(()=>null),
    // The canvas renderer keeps the simple people.
    (upright?Promise.resolve(null):people(base).catch(()=>null)).finally(()=>done('people')),
    (upright?Promise.resolve([]):models(base)).finally(()=>done('models'))
  ])
  return {...Object.fromEntries(named),skies:Object.fromEntries(skies),pbr,people:crowd,models:shapes}
}
// Decoded pictures take about 300 MB. The graphics card has its own copy.
export function releaseArt(images){
  const {skies,pbr,people,models,...named}=images
  for(const image of [...Object.values(named),...pbr||[],...people?.pictures||[],...people?.relief||[]])image?.close?.()
}
