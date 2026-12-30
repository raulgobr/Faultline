import {test} from 'node:test'
import assert from 'node:assert/strict'
import {RenderContext} from '../src/render/gl.js'
import {hilbert,noiseTile,ScreenSpace,NOTHING} from '../src/render/screen-space.js'
import {Occlusion,occlusionGLSL} from '../src/render/occlusion.js'
import {Reflections,reflectionGLSL} from '../src/render/reflections.js'

// A stand-in for WebGL2 that keeps track of what is bound and rejects the
// mistakes a browser only reports at run time: sampling the image that is
// being drawn, or drawing with a sampler that was never given a texture.
function recorder(){
  const state={units:new Map(),active:0,target:null,program:null,enabled:new Set(['DEPTH_TEST','CULL_FACE']),
    depthMask:true,draws:[],storage:0,viewport:null}
  let ids=0
  const make=kind=>()=>({kind,id:++ids,level:new Map(),base:0,max:1000,filter:null})
  const uniforms=source=>[...source.matchAll(/uniform\s+(?:highp\s+)?(\w+)\s+([^;{]+);/g)].flatMap(([,type,names])=>
    names.split(',').map(n=>({type,name:n.replace(/\[.*/,'').trim()}))).filter(u=>source.split(new RegExp('\\b'+u.name+'\\b')).length>2)
  const types={sampler2D:'SAMPLER_2D',float:'FLOAT',vec2:'FLOAT_VEC2',vec4:'FLOAT_VEC4',ivec2:'INT_VEC2',vec3:'FLOAT_VEC3',int:'INT',mat4:'FLOAT_MAT4'}
  const levels=t=>/MIPMAP/.test(t.filter)?[t.base,t.max]:[t.base,t.base]
  const own={
    createTexture:make('texture'),createFramebuffer:()=>({id:++ids,color:[]}),createVertexArray:make('vao'),createBuffer:make('buffer'),
    createProgram:()=>({id:++ids,source:''}),createShader:type=>({type}),shaderSource(s,text){s.text=text},
    attachShader(p,s){p.source+=s.text},getProgramParameter:(p,what)=>what==='ACTIVE_UNIFORMS'?uniforms(p.source).length:true,
    getActiveUniform(p,i){const u=uniforms(p.source)[i];return {name:u.name,type:types[u.type],size:1}},
    getUniformLocation:(p,name)=>({p,name}),getUniformBlockIndex:(p,name)=>p.source.includes('uniform '+name+'{')?0:'INVALID_INDEX',
    getExtension:()=>({}),checkFramebufferStatus:()=>'FRAMEBUFFER_COMPLETE',isContextLost:()=>false,
    useProgram(p){state.program=p},activeTexture(u){state.active=Number(String(u).replace('TEXTURE0','')||0)},
    bindTexture(_,t){state.units.set(state.active,t)},
    texParameteri(_,key,value){const t=state.units.get(state.active)
      if(key==='TEXTURE_BASE_LEVEL')t.base=value;if(key==='TEXTURE_MAX_LEVEL')t.max=value;if(key==='TEXTURE_MIN_FILTER')t.filter=value},
    uniform1i(l,v){(l.p.values??=new Map()).set(l.name,v)},
    bindFramebuffer(_,f){state.target=f},viewport(...v){state.viewport=v},
    framebufferTexture2D(_,slot,__,t,level){state.target.color=state.target.color.filter(a=>a.slot!==slot).concat({slot,t,level})},
    texStorage2D(){state.storage++},enable(k){state.enabled.add(k)},disable(k){state.enabled.delete(k)},depthMask(v){state.depthMask=v},
    drawArrays(){
      const {program,target}=state,read=[]
      for(const u of uniforms(program.source))if(u.type==='sampler2D'){
        const t=state.units.get(program.values?.get(u.name))
        assert.ok(t,'no texture for '+u.name)
        read.push([u.name,t])
        const [low,high]=levels(t)
        for(const a of target.color)assert.ok(a.t!==t||a.level<low||a.level>high,'reads the image it draws: '+u.name)
      }
      state.draws.push({read:new Map(read),target,viewport:state.viewport})
    }
  }
  // Constants stand for themselves, every other call does nothing.
  const gl=new Proxy(own,{get:(o,k)=>k in o?o[k]:/^[A-Z0-9_]+$/.test(k)?k:()=>null})
  return {gl,state}
}
function setup(width=1600,height=900,quality=2){
  const {gl,state}=recorder(),ctx=new RenderContext(gl)
  const occlusion=new Occlusion(ctx),reflections=new Reflections(ctx)
  const texture=()=>gl.createTexture()
  const g={width,height,albedo:texture(),normal:texture(),emit:texture(),depth:texture()},history=texture()
  const frame={quality}
  const draw=(q=quality,image=history)=>{
    frame.quality=q
    occlusion.resize(width,height,q);reflections.resize(width,height,q)
    const from=state.draws.length
    occlusion.render(frame,g)
    const middle=state.draws.length
    reflections.render(frame,g,image)
    return {occlusion:state.draws.slice(from,middle),reflections:state.draws.slice(middle)}
  }
  return {gl,state,ctx,occlusion,reflections,g,history,draw}
}

test('The Hilbert curve visits each pixel once and always steps to a neighbour',()=>{
  const at=[]
  for(let y=0;y<64;y++)for(let x=0;x<64;x++)at[hilbert(x,y)]=[x,y]
  assert.equal(at.filter(Boolean).length,4096)
  for(let i=1;i<4096;i++)assert.equal(Math.abs(at[i][0]-at[i-1][0])+Math.abs(at[i][1]-at[i-1][1]),1)
})
test('Every four by four group of pixels gets an even spread of noise',()=>{
  const tile=noiseTile()
  for(let c=0;c<4;c++)for(let y=0;y<64;y+=4)for(let x=0;x<64;x+=4){
    const values=[]
    for(let i=0;i<16;i++)values.push(tile[((y+(i>>2))*64+x+(i&3))*4+c]/256)
    const mean=values.reduce((a,b)=>a+b)/16
    assert.ok(Math.abs(mean-.5)<.13,`mean ${mean} at ${x},${y} channel ${c}`)
    assert.equal(new Set(values.map(v=>Math.floor(v*4))).size,4)
  }
})
test('A frame runs without feedback loops and leaves the drawing state as it found it',()=>{
  const {state,draw,occlusion,reflections}=setup()
  draw()
  for(let i=0;i<3;i++){
    const passes=draw()
    // One copy of depth, four smaller ones, a search and a filter.
    assert.equal(passes.occlusion.length,7)
    assert.equal(passes.reflections.length,3)
    assert.ok(state.enabled.has('DEPTH_TEST')&&state.depthMask&&!state.enabled.has('BLEND'))
  }
  const before=[occlusion.texture,reflections.texture],passes=draw()
  // Each filter reads its own last result and writes to the other image.
  assert.ok(passes.occlusion.at(-1).read.get('history')===before[0])
  assert.ok(passes.reflections.at(-1).read.get('before')===before[1])
  assert.ok(occlusion.texture!==before[0]&&reflections.texture!==before[1])
})
test('Last frame depth stays available and depth is halved only once per frame',()=>{
  const {ctx,draw}=setup(),space=ScreenSpace.of(ctx)
  draw()
  const first=space.depth
  const passes=draw()
  assert.ok(space.lastDepth===first&&space.depth!==first)
  assert.ok(passes.reflections[0].read.get('halfDepth')===space.depth)
  assert.ok(passes.reflections[0].read.get('lastDepth')===first)
  assert.deepEqual(passes.occlusion.slice(0,5).map(d=>d.viewport.slice(2)),[[800,450],[400,225],[200,112],[100,56],[50,28]])
})
test('Reflections wait one frame after a new size or quality, when the last image is still empty',()=>{
  const {draw,reflections,ctx}=setup()
  assert.equal(draw().reflections.length,0)
  assert.ok(reflections.texture===ctx.black)
  assert.equal(draw().reflections.length,3)
  draw(0)
  assert.equal(draw(2).reflections.length,0)
  assert.equal(draw(2).reflections.length,3)
  // Without an image from the frame before there is nothing to wait for yet.
  draw(2,null)
  assert.equal(draw(2).reflections.length,0)
  assert.equal(draw(2).reflections.length,3)
})
test('Low quality and a missing history switch reflections off and bind an empty image',()=>{
  const {draw,reflections,ctx,state}=setup()
  const bound=()=>{const list={};reflections.bind({tex(name,t){list[name]=t;return this}});return list.reflectionMap}
  assert.equal(draw(0).reflections.length,0)
  assert.ok(bound()===ctx.black)
  assert.equal(draw(2,null).reflections.length,0)
  assert.ok(bound()===ctx.black)
  assert.ok(state.enabled.has('DEPTH_TEST'))
  // Depth must still be renewed after a frame without reflections.
  assert.equal(draw(1).occlusion.length,7)
  const passes=draw(1)
  assert.equal(passes.occlusion.length,7)
  assert.equal(passes.reflections.length,3)
  assert.ok(bound()!==ctx.black)
})
test('Images are allocated once per size, also for odd and very small windows',()=>{
  const {draw,state}=setup(1365,767)
  draw()
  const count=state.storage
  draw();draw();draw()
  assert.equal(state.storage,count)
  for(const [w,h] of [[2,2],[31,17]]){const {draw}=setup(w,h);draw();draw()}
})

// Runs the shipped formulas themselves. They work per colour channel, so a
// grey albedo can stand for the vector.
function scalar(name,source=occlusionGLSL){
  const [,args,body]=source.match(new RegExp(`\\w+ ${name}\\(([^)]*)\\)\\{([\\s\\S]*?)\\n\\}`))
  const js=body.replace(/\bvec3 (\w+)=/g,'let $1=').replace(/,(b|c)=/g,',$1=')
  const lib={vec3:x=>x,max:Math.max,pow:Math.pow,exp2:x=>2**x,clamp:(x,a,b)=>Math.min(b,Math.max(a,x))}
  return new Function(...Object.keys(lib),...args.split(',').map(a=>a.trim().split(' ')[1]),js).bind(null,...Object.values(lib))
}
test('Bounced light keeps open surfaces unchanged and lifts pale corners more than dark ones',()=>{
  const bounce=scalar('multiBounce')
  for(const albedo of [.03,.3,.8])assert.ok(Math.abs(bounce(1,albedo)-1)<.03)
  for(const ao of [.1,.4,.7]){
    assert.ok(bounce(ao,.8)>bounce(ao,.3)&&bounce(ao,.3)>=bounce(ao,.03)&&bounce(ao,.03)>=ao)
    assert.ok(bounce(ao,.8)<=1)
  }
})
test('Open surfaces reflect fully, closed ones not at all, and rough ones follow the ambient term',()=>{
  const open=scalar('specularOcclusion')
  for(const rough of [.05,.4,1])for(const nv of [.05,.5,1]){
    assert.equal(open(nv,1,rough),1)
    assert.ok(open(nv,0,rough)<=1e-9||nv===1)
    let last=-1
    for(let ao=0;ao<=1;ao+=.1){const v=open(nv,ao,rough);assert.ok(v>=last-1e-9&&v>=0&&v<=1);last=v}
  }
})
test('The lighting pass gets the promised functions, which ignore the sky and the device',()=>{
  for(const line of ['vec2 occlusionAt(vec2 uv,float depth,vec3 normal)','vec3 multiBounce(float ao,vec3 albedo)',
    'float specularOcclusion(float nv,float ao,float rough)'])assert.ok(occlusionGLSL.includes(line),line)
  assert.ok(reflectionGLSL.includes('vec4 reflectionAt(vec2 uv,float depth,vec3 normal)'))
  assert.ok(occlusionGLSL.includes('if(depth>=1.||depth<.032)return vec2(1.);'))
  assert.ok(reflectionGLSL.includes('depth>=1.||depth<.032)return vec4(0.);'))
  // The lighting pass has 16 texture units for everything it reads.
  assert.equal((occlusionGLSL+reflectionGLSL).match(/sampler2D [^;]+/g).join().split(',').length,2)
  // Beyond the far plane, so no ray or horizon can ever reach it.
  assert.ok(NOTHING>2300)
})
