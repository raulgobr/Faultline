import {skies} from './environment-data.js'
import {paintedSkies} from './environment-night.js'
import {environmentGLSL,skyIrradianceAt} from './environment-glsl.js'
import {SkyFilter,SKY_LEVELS} from './environment-filter.js'

export {environmentGLSL,skyIrradianceAt}

// The sky and the light it sends: a photographed panorama (or a painted one, see
// environment-night.js), its blurred copies
// for reflections, nine harmonics for diffuse light, and the direct sun, which
// was measured in the same photograph and taken out of it.
// Radiance is scaled so that a white wall facing the sun shines with 4 in
// daylight, 2 in the evening and .9 after rain, sun and sky together.
const infoOf=id=>skies[id]??paintedSkies[id]??skies.day
const luma=([r,g,b])=>r*.2126+g*.7152+b*.0722

// How much of two skies makes the one between them. Night is fifteen times darker than the
// evening. In a plain mixture the evening would outshine it for most of the way. So both
// are brought to the brightness of the moment first, which goes from one to the other in
// steps that are even for the eye.
export function partsOf(a,b,share){
  const rise=luma(b.sh[0])/luma(a.sh[0])
  return [(1-share)*rise**share,share*rise**(share-1)]
}
// The sun in either picture hides and comes out together with its light. Nineteen parts in
// twenty of a sky are darker than GLARE times its mean, the rest is the sun and what it dazzles.
const GLARE=2.4
export const glareOf=(a,b,share,sunny)=>[GLARE*luma(a.sh[0]),share<.5?sunny:0,GLARE*luma(b.sh[0]),share<.5?0:sunny]
const blend=(a,b,[x,y])=>a.map((v,i)=>v*x+b[i]*y)

export class Environment{
  constructor(ctx){
    this.filter=new SkyFilter(ctx)
    this.maxLod=SKY_LEVELS-1
    this.sh=new Float32Array(27)
    this.describe(skies.day)
  }
  get texture(){return this.filter.texture}
  describe(info){
    this.info=info
    this.sun=info.sun           // unit vector towards the sun
    this.sunColor=info.sunColor // irradiance over pi on a surface facing it
    this.sh.set(info.sh.flat())
  }
  // `image` is the decoded picture from public/art/sky. Without it the look
  // keeps its light and shows a plain gradient.
  keep(id,image){this.filter.keep(image,infoOf(id))}
  setLook(id,image){
    const info=infoOf(id)
    this.keep(id,image)
    this.describe(info)
    this.filter.coming=null
    this.filter.render(info)
  }
  // One look on its way to the next, see between() in game/daytime.js. Called for every
  // picture. `whole` does at once what otherwise takes some of them.
  turn({from,to,share,sunny},whole=false){
    const a=infoOf(from.id),b=infoOf(to.id),own=share<.5?a:b,{filter}=this
    if(filter.prepare(b,whole)){
      const parts=partsOf(a,b,share),mixed=name=>blend(a[name],b[name],parts)
      // Stars only shine through a painted sky.
      filter.mix([...parts,a.paint===0?1:0,b.paint===0?1:0],glareOf(a,b,share,sunny),whole)
      this.info={zenith:mixed('zenith'),horizon:mixed('horizon'),ground:mixed('ground')}
      this.sh.set(blend(a.sh.flat(),b.sh.flat(),parts))
    }
    this.sun=own.sun
    this.sunColor=own.sunColor.map(v=>v*sunny)
  }
  arrive(id){
    this.filter.arrive()
    this.describe(infoOf(id))
  }
  bind(program){
    const {zenith,horizon,ground}=this.info
    program.tex('skyMap',this.texture).set('skySH',this.sh).set('skyLods',this.maxLod)
      .set('zenithColor',zenith).set('horizonColor',horizon).set('groundColor',ground)
  }
}
