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
export class Environment{
  constructor(ctx){
    this.filter=new SkyFilter(ctx)
    this.texture=this.filter.texture
    this.maxLod=SKY_LEVELS-1
    this.sh=new Float32Array(27)
    this.describe(skies.day)
  }
  describe(info){
    this.info=info
    this.sun=info.sun           // unit vector towards the sun
    this.sunColor=info.sunColor // irradiance over pi on a surface facing it
    this.sh.set(info.sh.flat())
  }
  // `image` is the decoded picture from public/art/sky. Without it the look
  // keeps its light and shows a plain gradient.
  setLook(id,image,info=skies[id]??paintedSkies[id]??skies.day){
    this.describe(info)
    this.filter.render(image,info)
  }
  bind(program){
    const {zenith,horizon,ground}=this.info
    program.tex('skyMap',this.texture).set('skySH',this.sh).set('skyLods',this.maxLod)
      .set('zenithColor',zenith).set('horizonColor',horizon).set('groundColor',ground)
  }
}
