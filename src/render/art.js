import {PBR_LAYERS} from './materials/common.js'

// One packed panorama per look, see tools/art/build-sky.py.
export const skyFiles={day:'sky/day',gold:'sky/gold',rain:'sky/rain'}
// Every picture the game loads, by the name the renderer uses. The packer
// for the offline file embeds exactly these.
export const artFiles={sky:'harbor',asphalt:'asphalt',glassMap:'glass',smoke:'smoke',
  interiors:'interiors',concrete:'concrete',brick:'brick',stores:'stores',leaves:'canopy',...skyFiles}
export const pbrFiles=PBR_LAYERS.flatMap(name=>['pbr/'+name+'-color','pbr/'+name+'-detail'])

export async function loadArt(embedded={},base='/'){
  const address=file=>embedded[file]||base+'art/'+file+'.webp'
  const picture=async file=>{
    const image=new Image()
    image.src=address(file)
    await image.decode()
    return image
  }
  // Skies hold numbers rather than colours and are uploaded during play. A
  // bitmap arrives unconverted and is already decoded, an image would be
  // decoded again on the main thread. Without a picture a look shows a gradient.
  const sky=async file=>{
    try{
      const reply=await fetch(address(file))
      return await createImageBitmap(await reply.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'})
    }catch{return picture(file).catch(()=>null)}
  }
  const load=async(files,how)=>Object.fromEntries(await Promise.all(
    Object.entries(files).map(async([name,file])=>[name,await how(file)])))
  const plainFiles=Object.fromEntries(Object.entries(artFiles).filter(([name])=>!skyFiles[name]))
  // Materials fall back to their plain colours when a photograph is missing.
  const layers=Promise.all(pbrFiles.map(picture)).catch(()=>null)
  const [plain,skies,pbr]=await Promise.all([load(plainFiles,picture),load(skyFiles,sky),layers])
  return {...plain,skies,pbr}
}
