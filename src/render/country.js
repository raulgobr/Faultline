import {screenVertex} from './gl.js'
import {layingGLSL} from './materials/ground.js'
import {still} from './materials/terrain.js'
import {countryVertex,countryFragment,factsFragment,ridgeFragment} from './materials/country.js'
import {Sheet,patch} from './country-sheet.js'
import {brooksOf,paintOf,texture,waysOf} from './country-maps.js'
import {biomeGrid,groundGrid} from '../game/terrain.js'
import {STREAMS,TRAILS} from '../game/terrain-trails.js'
import {FOOTPATH} from '../game/reservoir-path.js'
import {farBiomes,farGrid} from '../game/terrain-far.js'
import {sunkGrid} from '../game/flat-seam.js'

// Draws the open country of the north into the geometry buffers, in two calls:
// the ground of terrain.js and, much coarser, what lies behind it up to the
// horizon. Nothing is worked out anew while the sun stands still and nothing burns.
const FINE=[420,560,760]             // metres from the eye that keep the fine grid, by quality
const FAR_FINE=[1300,2200,3400]
const NONE=[0,0,0,0]

export class Country{
  constructor(ctx){
    this.ctx=ctx
    this.program=ctx.program(countryVertex,countryFragment(layingGLSL+still),'country')
    this.survey=ctx.program(screenVertex,factsFragment,'country facts')
    this.shadow=ctx.program(screenVertex,ridgeFragment,'country shadow')
    this.sun=null
    this.sheets=null
    this.revision=-1
    this.embers=0
    this.burnt=[0,0,.1,0]              // west and north end, one over the metres of a square, embers
  }
  build(){
    const {gl}=this.ctx,{points,index}=patch(),mesh={points:gl.createBuffer(),index:gl.createBuffer()}
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.points)
    gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.index)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)
    const near=groundGrid(),far=farGrid(),{left,top,wide,deep,cell}=near
    this.box=[left,top,left+(wide-1)*cell,top+(deep-1)*cell]
    const hole={left:left+80,top:top+80,right:this.box[2]-80,bottom:this.box[3]+1e4}
    this.sheets=[this.sheet(near,sunkGrid(),biomeGrid(),mesh,null,[...TRAILS,FOOTPATH]),this.sheet(far,far,farBiomes(),mesh,hole,[])]
    this.brooks=texture(gl,gl.RGBA8,wide,deep,gl.RGBA,gl.UNSIGNED_BYTE,brooksOf(near,STREAMS),gl.LINEAR)
    this.ridges=this.ctx.target({colors:['r16f'],label:'country shadow'})
    this.ridges.resize(far.wide,far.deep)
    this.scorched=null
  }
  // `seen` is the grid as it is drawn: it dives under the flat pieces. Slopes and
  // shadows come from the ground as it is.
  sheet(grid,seen,kinds,mesh,hole,trails){
    const {ctx}=this,{gl}=ctx,{wide,deep}=grid,s=new Sheet(ctx,seen,mesh,hole),heights=({heights})=>texture(gl,gl.R32F,wide,deep,gl.RED,gl.FLOAT,heights,gl.NEAREST)
    s.ground=heights(grid)
    s.heights=seen===grid?s.ground:heights(seen)
    s.paint=texture(gl,gl.RGBA8,wide,deep,gl.RGBA,gl.UNSIGNED_BYTE,paintOf(kinds),gl.LINEAR)
    s.ways=texture(gl,gl.RGBA8,wide,deep,gl.RGBA,gl.UNSIGNED_BYTE,waysOf(kinds,grid,trails),gl.LINEAR)
    // A coarse grid gets slopes between its points, with the creases that it is too coarse for.
    const fine=hole?2:1
    s.facts=ctx.target({colors:['rgba16f'],mips:true,label:'country facts'})
    s.facts.resize(wide*fine,deep*fine)
    s.facts.bind()
    gl.disable(gl.DEPTH_TEST)
    this.place(this.survey.use(),s,s.ground).set('finer',fine)
    ctx.quad()
    gl.enable(gl.DEPTH_TEST)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,s.facts.texture)
    gl.generateMipmap(gl.TEXTURE_2D)
    return s
  }
  place(p,s,heights=s.heights){
    const {left,top,cell}=s.grid
    return p.tex('heightMap',heights).set('grid',left,top,cell,0)
  }
  // Runs before the geometry buffers are bound, because it draws maps of its own.
  prepare(frame,scene){
    if(!this.sheets)this.build()
    const [near,far]=this.sheets,{quality,eye,sun}=frame
    near.choose(eye,scene,FINE[quality]??FINE[2])
    far.choose(eye,scene,FAR_FINE[quality]??FAR_FINE[2])
    if(!this.sun?.equals(sun))this.shade(sun)
    this.burn(frame.arena.wildfire)
    this.soak(frame.arena.wildfire)
  }
  // How high the shadow of the mountains reaches on the land behind. Near ones have a
  // finer map that everything in the picture reads, see ridge-shade.js.
  shade(sun){
    const {ctx,sheets:[,far]}=this,{gl}=ctx
    this.sun=sun.clone()
    gl.disable(gl.DEPTH_TEST)
    this.ridges.bind()
    this.place(this.shadow.use(),far,far.ground).set('towards',sun.x,sun.y,sun.z)
    ctx.quad()
    gl.enable(gl.DEPTH_TEST)
  }
  // Lets go of a city that is over, and of what had burnt there.
  release(){
    const {gl}=this.ctx
    gl.deleteTexture(this.scorched)
    gl.deleteTexture(this.soaked)
    this.scorched=this.soaked=this.fire=null
    this.wet=undefined
  }
  // What the fire has left, one byte for every square of the coarse grid.
  burn(fire){
    const {gl}=this.ctx,{left=0,top=0,wide=1,deep=1}=fire?.land??{}
    if(!this.scorched||fire&&this.fire!==fire){
      gl.deleteTexture(this.scorched)
      this.scorched=texture(gl,gl.R8,wide,deep,gl.RED,gl.UNSIGNED_BYTE,fire?fire.cells:new Uint8Array(1),gl.LINEAR)
      this.fire=fire
      this.revision=fire?.revision??0
    }else if(fire&&fire.revision!==this.revision){
      this.revision=fire.revision
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D,this.scorched)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,wide,deep,gl.RED,gl.UNSIGNED_BYTE,fire.cells)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)
    }
    // The seam of the fire cools down slowly after the last flame.
    const hot=fire&&fire.burning+fire.glowing>0?1:0
    this.embers=hot||Math.max(0,this.embers-.004)
    this.burnt[0]=left
    this.burnt[1]=top
    this.burnt[3]=this.embers
  }
  // The same for the water that has come down on it, from the first fire on.
  soak(fire){
    const {gl}=this.ctx,wet=fire?.wet
    if(wet!==this.wet){
      gl.deleteTexture(this.soaked)
      this.wet=wet
      this.soaked=wet?texture(gl,gl.R8,fire.land.wide,fire.land.deep,gl.RED,gl.UNSIGNED_BYTE,wet,gl.LINEAR):null
    }else if(wet&&fire.revision!==this.dried){
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D,this.soaked)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,fire.land.wide,fire.land.deep,gl.RED,gl.UNSIGNED_BYTE,wet)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)
    }
    this.dried=fire?.revision
  }
  draw(frame,textures,cut,dug){
    const {gl}=this.ctx,[near,far]=this.sheets
    if(!near.count&&!far.count)return
    const p=this.program.use(),t=textures
    p.set('pass',frame.viewProj.elements).tex('turbulence',t.turbulence)
    p.tex('pbrColor',t.pbrColor,gl.TEXTURE_2D_ARRAY).tex('pbrDetail',t.pbrDetail,gl.TEXTURE_2D_ARRAY).set('pbrMean',t.pbrMean)
    p.tex('burntMap',this.scorched).set('burnt',this.burnt)
    p.tex('soakedMap',this.soaked??this.scorched).set('watered',this.soaked?1:0)
    p.tex('excavationMap',cut).set('excavation',dug?1:0).tex('ridgeMap',this.ridges.texture).tex('brookMap',this.brooks)
    for(const s of this.sheets){
      if(!s.count)continue
      this.place(p,s).set('inner',s===far?this.box:NONE)
      p.tex('factMap',s.facts.texture).tex('paintMap',s.paint).tex('wayMap',s.ways)
      s.draw(p)
    }
  }
}
