import {PBR_LAYERS} from './materials/common.js'

// Every picture the game loads, by the name the renderer uses. The packer
// for the offline file embeds exactly these.
export const artFiles={sky:'harbor',asphalt:'asphalt',glassMap:'glass',smoke:'smoke',
  interiors:'interiors',concrete:'concrete',brick:'brick',stores:'stores',leaves:'canopy'}
export const pbrFiles=PBR_LAYERS.flatMap(name=>['pbr/'+name+'-color','pbr/'+name+'-detail'])

export async function loadArt(embedded={},base='/'){
  const picture=async file=>{
    const image=new Image()
    image.src=embedded[file]||base+'art/'+file+'.webp'
    await image.decode()
    return image
  }
  const named=Promise.all(Object.entries(artFiles).map(async([name,file])=>[name,await picture(file)]))
  // Materials fall back to their plain colours when a photograph is missing.
  const layers=Promise.all(pbrFiles.map(picture)).catch(()=>null)
  const [plain,pbr]=await Promise.all([named,layers])
  return {...Object.fromEntries(plain),pbr}
}
