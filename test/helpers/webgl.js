// A WebGL 2 context for tests in Node. It draws nothing. It keeps the state a
// real context keeps, records draws, clears and live objects, and notes in
// `gl.errors` what a browser would refuse: drawing into a texture that the
// shader reads, buffers that are too short, wrong uniform types, too many
// texture units, unfinished framebuffers.
import {declarations,reachable,count,std140} from './glsl.js'

const VALUES={NONE:0,NO_ERROR:0,ZERO:0,ONE:1,POINTS:0,LINES:1,TRIANGLES:4,TRIANGLE_STRIP:5,DEPTH_BUFFER_BIT:256,
  STENCIL_BUFFER_BIT:1024,COLOR_BUFFER_BIT:16384,TEXTURE0:33984,COLOR_ATTACHMENT0:36064,FRAMEBUFFER_COMPLETE:36053,
  FRAMEBUFFER_UNSUPPORTED:36061,INVALID_OPERATION:1282,CONTEXT_LOST_WEBGL:37442,INVALID_INDEX:4294967295}
const names=new Map(Object.entries(VALUES))
const constant=name=>{if(!names.has(name))names.set(name,1e6+names.size);return names.get(name)}
export const nameOf=value=>[...names].find(([,v])=>v===value)?.[0]??String(value)
const LIMITS={MAX_TEXTURE_SIZE:16384,MAX_TEXTURE_IMAGE_UNITS:16,MAX_COMBINED_TEXTURE_IMAGE_UNITS:32,MAX_3D_TEXTURE_SIZE:2048,
  MAX_ARRAY_TEXTURE_LAYERS:2048,MAX_DRAW_BUFFERS:8,MAX_COLOR_ATTACHMENTS:8}

const SAMPLERS={sampler2D:'2D',sampler3D:'3D',sampler2DArray:'2D_ARRAY',samplerCube:'CUBE_MAP',sampler2DShadow:'2D',
  sampler2DArrayShadow:'2D_ARRAY',isampler2D:'2D',usampler2D:'2D',isampler3D:'3D',usampler3D:'3D',
  isampler2DArray:'2D_ARRAY',usampler2DArray:'2D_ARRAY'}
const ENUMS={float:'FLOAT',vec2:'FLOAT_VEC2',vec3:'FLOAT_VEC3',vec4:'FLOAT_VEC4',int:'INT',ivec2:'INT_VEC2',ivec3:'INT_VEC3',
  ivec4:'INT_VEC4',uint:'UNSIGNED_INT',uvec2:'UNSIGNED_INT_VEC2',uvec3:'UNSIGNED_INT_VEC3',uvec4:'UNSIGNED_INT_VEC4',
  bool:'BOOL',mat2:'FLOAT_MAT2',mat3:'FLOAT_MAT3',mat4:'FLOAT_MAT4',sampler2D:'SAMPLER_2D',sampler3D:'SAMPLER_3D',
  samplerCube:'SAMPLER_CUBE',sampler2DShadow:'SAMPLER_2D_SHADOW',sampler2DArray:'SAMPLER_2D_ARRAY',
  sampler2DArrayShadow:'SAMPLER_2D_ARRAY_SHADOW',isampler2D:'INT_SAMPLER_2D',usampler2D:'UNSIGNED_INT_SAMPLER_2D',
  isampler3D:'INT_SAMPLER_3D',usampler3D:'UNSIGNED_INT_SAMPLER_3D',isampler2DArray:'INT_SAMPLER_2D_ARRAY',
  usampler2DArray:'UNSIGNED_INT_SAMPLER_2D_ARRAY'}
// Which uniform*() calls each type accepts, and how many numbers it holds.
const SETTERS={float:['1f',1],vec2:['2f',2],vec3:['3f',3],vec4:['4f',4],int:['1i',1],bool:['1i 1f 1ui',1],uint:['1ui',1],
  ivec2:['2i',2],ivec3:['3i',3],ivec4:['4i',4],uvec2:['2ui',2],uvec3:['3ui',3],uvec4:['4ui',4],
  mat2:['Matrix2f',4],mat3:['Matrix3f',9],mat4:['Matrix4f',16]}
const CHANNELS={RED:1,RED_INTEGER:1,RG:2,RG_INTEGER:2,RGB:3,RGBA:4,RGBA_INTEGER:4,DEPTH_COMPONENT:1}
const BYTES={UNSIGNED_BYTE:1,BYTE:1,HALF_FLOAT:2,UNSIGNED_SHORT:2,FLOAT:4,UNSIGNED_INT:4,INT:4}
const KINDS=['Buffer','Framebuffer','Program','Query','Renderbuffer','Sampler','Shader','Texture','VertexArray']
// The mip levels a sampler may read.
function levels(t,s){
  const p=t.parameters,base=p.TEXTURE_BASE_LEVEL??0,filter=(s?.parameters??p).TEXTURE_MIN_FILTER??'MIPMAP'
  return [base,filter.includes('MIPMAP')?p.TEXTURE_MAX_LEVEL??1000:base]
}
const bytesOf=d=>new Uint8Array(d.buffer??d,d.byteOffset??0,d.byteLength)

function link(p){
  const uniforms=new Map(),blocks=new Map()
  let units=0,outputs=[]
  for(const {source='',fragment} of p.shaders){
    const list=declarations(source),live=reachable(list)
    if(!live.has('main')||!list.some(d=>d.name==='main'))return 'no main()'
    let stage=0
    for(const d of list)if(d.kind==='uniform'&&live.has(d.name)){
      const u={name:d.name,type:d.type,size:count(d,list),array:d.size!==undefined}
      if(uniforms.has(u.name)&&uniforms.get(u.name).type!==u.type)return u.name+' has two types'
      if(d.type in SAMPLERS)stage+=u.size
      uniforms.set(u.name,u)
    }else if(d.kind==='block'&&d.fields.some(f=>live.has(f.name)))blocks.set(d.name,{...std140(d.fields,list),fields:d.fields})
    if(stage>LIMITS.MAX_TEXTURE_IMAGE_UNITS)return stage+' samplers in one shader'
    units+=stage
    if(fragment)outputs=list.filter(d=>d.kind==='out')
      .flatMap(d=>Array.from({length:count(d,list)},(_,i)=>Math.max(0,d.location)+i))
  }
  if(units>LIMITS.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return units+' samplers in one program'
  // Members of blocks are listed too, but have no location of their own.
  const members=[...blocks.values()].flatMap(b=>b.fields.map(f=>({name:f.name,type:f.type,size:1,member:true})))
  Object.assign(p,{uniforms,active:[...uniforms.values(),...members],blocks:[...blocks].map(([name,b])=>({name,size:b.size,slot:0})),
    outputs,values:new Map()})
  return ''
}

const api={
  isContextLost(){return !!this.lost},
  getError(){return this.lost?this.CONTEXT_LOST_WEBGL:this.errors.length?this.INVALID_OPERATION:0},
  getExtension(name){return this.missing.includes(name)?null:{name,TEXTURE_MAX_ANISOTROPY_EXT:constant('TEXTURE_MAX_ANISOTROPY_EXT')}},
  getSupportedExtensions(){return []},
  getParameter(what){
    const name=nameOf(what)
    if(name==='VIEWPORT')return new Int32Array(this.view)
    if(/^(DRAW_)?FRAMEBUFFER_BINDING$/.test(name))return this.drawTarget
    if(name==='CURRENT_PROGRAM')return this.program
    return this.limits[name]??0
  },
  enable(cap){this.enabled.add(nameOf(cap))},
  disable(cap){this.enabled.delete(nameOf(cap))},
  isEnabled(cap){return this.enabled.has(nameOf(cap))},
  depthMask(on){this.depthWrites=!!on},
  depthFunc(f){this.modes.depth=nameOf(f)},
  cullFace(f){this.modes.cull=nameOf(f)},
  blendEquation(e){this.modes.blend=nameOf(e)},
  colorMask(...on){this.colorWrites=on.map(Boolean)},
  viewport(...box){
    if(!box.every(v=>Number.isInteger(v)&&v>=0))this.fail('viewport '+box)
    this.view=box
  },

  // Buffers and vertex arrays
  bindBuffer(target,b){
    if(b&&!b.live)this.fail('deleted buffer bound')
    const indices=nameOf(target)==='ELEMENT_ARRAY_BUFFER'
    if(b&&(b.indices??=indices)!==indices)this.fail('an index buffer has no other use')
    // The index buffer belongs to the vertex array.
    if(indices)this.array.indices=b
    else this.buffers[nameOf(target)]=b
  },
  bindBufferBase(target,slot,b){this.buffers[nameOf(target)]=b;this.slots[slot]=b},
  bufferData(target,data,usage,from=0,length=0){
    const b=this.bound(target)
    if(!b)return this.fail('bufferData without a buffer')
    if(typeof data==='number')b.bytes=new Uint8Array(data)
    else{
      const part=length||from?data.subarray(from,length?from+length:undefined):data
      b.bytes=bytesOf(part).slice()
    }
    this.sent+=b.bytes.length
  },
  bufferSubData(target,at,data,from=0,length=0){
    const b=this.bound(target),unit=data.BYTES_PER_ELEMENT??1
    if(!b)return this.fail('bufferSubData without a buffer')
    // The browser reads these as unsigned: -1 is four billion, 0 is "the rest".
    const start=from>>>0,n=length>>>0||(data.byteLength/unit-start)
    if(start+n>data.byteLength/unit||!(at>=0)||at+n*unit>b.bytes.length)return this.fail(`bufferSubData ${at}+${n*unit} of ${b.bytes.length}`)
    b.bytes.set(bytesOf(data).subarray(start*unit,(start+n)*unit),at)
    this.sent+=n*unit
  },
  bindVertexArray(v){
    if(v&&!v.live)this.fail('deleted vertex array bound')
    this.array=v??this.plainArray
    this.array.attributes??=[]
  },
  enableVertexAttribArray(i){(this.array.attributes[i]??={}).enabled=true},
  disableVertexAttribArray(i){(this.array.attributes[i]??={}).enabled=false},
  vertexAttribPointer(i,size,type,normalized,stride,offset){
    Object.assign(this.array.attributes[i]??={},{size,stride,offset,buffer:this.buffers.ARRAY_BUFFER,divisor:this.array.attributes[i]?.divisor??0})
  },
  vertexAttrib1f(i,x){(this.constants??={})[i]=[x]},
  vertexAttrib2f(i,x,y){(this.constants??={})[i]=[x,y]},
  vertexAttribDivisor(i,divisor){(this.array.attributes[i]??={}).divisor=divisor},

  // Textures
  activeTexture(unit){
    this.unit=unit-this.TEXTURE0
    if(!(this.unit>=0&&this.unit<this.limits.MAX_COMBINED_TEXTURE_IMAGE_UNITS))this.fail('texture unit '+this.unit)
  },
  bindTexture(target,t){
    const kind=nameOf(target).replace('TEXTURE_','')
    if(t&&(!t.live||t.kindOf&&t.kindOf!==kind))this.fail('texture bound to '+kind+(t.live?', was '+t.kindOf:' after deletion'))
    if(t)t.kindOf=kind;
    (this.units[this.unit]??={})[kind]=t
  },
  bindSampler(unit,s){(this.units[unit]??={}).sampler=s},
  texParameteri(target,name,value){
    const key=nameOf(name)
    this.texture(target,t=>{t.parameters[key]=key.endsWith('_LEVEL')?value:nameOf(value)})
  },
  texParameterf(target,name,value){this.texture(target,t=>{t.parameters[nameOf(name)]=value})},
  samplerParameteri(s,name,value){(s.parameters??={})[nameOf(name)]=nameOf(value)},
  generateMipmap(target){this.texture(target,t=>{t.mipmapped=true;if(!t.width)this.fail('mipmaps of an empty texture')})},
  texStorage2D(target,levels,format,width,height){this.store(target,levels,format,width,height,1,true)},
  texStorage3D(target,levels,format,width,height,depth){this.store(target,levels,format,width,height,depth,true)},
  texImage2D(target,level,internal,...rest){
    const source=rest.length<5,[width,height]=source?[rest[2].width,rest[2].height]:rest
    if(!source)this.pixels(width,height,1,rest[3],rest[4],rest[5])
    if(!level)this.store(target,1,internal,width,height,1,false)
  },
  texImage3D(target,level,internal,width,height,depth,border,format,type,data){
    this.pixels(width,height,depth,format,type,data)
    if(!level)this.store(target,1,internal,width,height,depth,false)
  },
  texSubImage2D(target,level,x,y,...rest){
    const source=rest.length<5,[width,height]=source?[rest[2].width,rest[2].height]:rest
    if(!source)this.pixels(width,height,1,rest[2],rest[3],rest[4])
    this.texture(target,t=>{if(x+width>(t.width>>level||1)||y+height>(t.height>>level||1))this.fail('texSubImage2D outside the texture')})
  },
  texSubImage3D(target,level,x,y,z,width,height,depth,format,type,data){
    this.pixels(width,height,depth,format,type,data)
    this.texture(target,t=>{if(x+width>(t.width>>level||1)||y+height>(t.height>>level||1)||z+depth>t.depth)this.fail('texSubImage3D outside the texture')})
  },
  deleteTexture(t){
    if(!t?.live)return
    this.drop('Texture',t)
    for(const u of this.units)for(const k of Object.keys(u??{}))if(u[k]===t)u[k]=null
    for(const f of new Set([this.drawTarget,this.readTarget]))for(const [k,a] of Object.entries(f?.attachments??{}))if(a.texture===t)delete f.attachments[k]
  },

  // Framebuffers
  bindFramebuffer(target,f){
    if(f){
      if(!f.live)this.fail('deleted framebuffer bound')
      f.attachments??={};f.outputs??=[this.COLOR_ATTACHMENT0]
    }
    if(target!==this.READ_FRAMEBUFFER)this.drawTarget=f
    if(target!==this.DRAW_FRAMEBUFFER)this.readTarget=f
  },
  framebufferTexture2D(target,at,kind,texture,level){this.attach(at,texture,level,0)},
  framebufferTextureLayer(target,at,texture,level,layer){this.attach(at,texture,level,layer)},
  drawBuffers(list){
    if(this.drawTarget)this.drawTarget.outputs=[...list]
    list.forEach((v,i)=>{if(v!==this.NONE&&v!==(this.drawTarget?this.COLOR_ATTACHMENT0+i:this.BACK))this.fail('draw buffer '+i)})
  },
  checkFramebufferStatus(){return this.incomplete(this.drawTarget)?this.FRAMEBUFFER_UNSUPPORTED:this.FRAMEBUFFER_COMPLETE},
  clear(mask){
    if(mask&this.DEPTH_BUFFER_BIT&&!this.depthWrites)this.fail('depth cleared while depth writes are off')
    const problem=this.incomplete(this.drawTarget)
    if(problem)this.fail('clear: '+problem)
    this.clears.push({target:this.drawTarget,color:!!(mask&this.COLOR_BUFFER_BIT),depth:!!(mask&this.DEPTH_BUFFER_BIT)})
  },
  clearBufferfv(){
    const problem=this.incomplete(this.drawTarget)
    if(problem)this.fail('clearBuffer: '+problem)
  },

  // Programs
  createShader(type){return this.make('Shader',{fragment:type===this.FRAGMENT_SHADER})},
  shaderSource(s,source){s.source=source},
  attachShader(p,s){(p.shaders??=[]).push(s)},
  linkProgram(p){p.problem=this.refuse?.(p)||link(p)},
  getProgramParameter(p,what){
    if(what===this.LINK_STATUS)return !p.problem
    if(what===undefined)return true   // KHR_parallel_shader_compile, always done
    return what===this.ACTIVE_UNIFORMS?p.active.length:0
  },
  getShaderParameter(){return true},
  getShaderInfoLog(){return ''},
  getProgramInfoLog(p){return p.problem},
  getActiveUniform(p,i){
    const u=p.active[i]
    return {name:u.name+(u.array?'[0]':''),type:constant(ENUMS[u.type]),size:u.size}
  },
  getUniformLocation(p,name){
    const u=p.uniforms.get(name.replace(/\[0\]$/,''))
    return u?{program:p,u}:null
  },
  getUniformBlockIndex(p,name){const i=p.blocks.findIndex(b=>b.name===name);return i<0?this.INVALID_INDEX:i},
  uniformBlockBinding(p,index,slot){p.blocks[index].slot=slot},
  useProgram(p){
    if(p&&(p.problem||!p.values))this.fail('unlinked program used')
    this.program=p
  },
  drawArrays(mode,first,vertices){this.draw(first,vertices,1)},
  drawArraysInstanced(mode,first,vertices,instances){this.draw(first,vertices,instances)},
  drawElements(mode,n,type,offset){this.drawIndexed(n,type,offset,1)},
  drawElementsInstanced(mode,n,type,offset,instances){this.drawIndexed(n,type,offset,instances)}
}
for(const kind of KINDS){
  api['create'+kind]??=function(){return this.make(kind)}
  api['delete'+kind]??=function(o){if(o?.live)this.drop(kind,o)}
}
for(const suffix of ['1f','2f','3f','4f','1i','2i','3i','4i','1ui','2ui','3ui','4ui']){
  api['uniform'+suffix]=function(at,...values){this.uniform(at,suffix,values)}
  api['uniform'+suffix+'v']=function(at,values){this.uniform(at,suffix,values)}
}
for(const suffix of ['Matrix2f','Matrix3f','Matrix4f'])api['uniform'+suffix+'v']=function(at,transpose,values){this.uniform(at,suffix,values)}
for(const name of ('pixelStorei frontFace blendFunc blendFuncSeparate blendEquationSeparate blendColor '+
  'clearColor clearDepth clearStencil clearBufferiv clearBufferuiv clearBufferfi polygonOffset scissor stencilFunc stencilMask stencilOp '+
  'hint finish flush readBuffer readPixels blitFramebuffer invalidateFramebuffer copyTexSubImage2D bindRenderbuffer compileShader detachShader '+
  'samplerParameterf bindAttribLocation beginQuery endQuery getQueryParameter fenceSync clientWaitSync deleteSync').split(' '))api[name]??=function(){}

class Context{
  constructor({width=320,height=180,missing=[],limits={}}={}){
    Object.assign(this,{drawingBufferWidth:width,drawingBufferHeight:height,missing,limits:{...LIMITS,...limits},
      errors:[],draws:[],clears:[],calls:{},sent:0,enabled:new Set(),depthWrites:true,colorWrites:[true,true,true,true],
      modes:{depth:'LESS',cull:'BACK',blend:'FUNC_ADD'},
      unit:0,units:[],buffers:{},slots:[],view:[0,0,width,height],drawTarget:null,readTarget:null,program:null,
      plainArray:{attributes:[],live:true},live:Object.fromEntries(KINDS.map(k=>[k,new Set()]))})
    this.array=this.plainArray
  }
  fail(text){this.errors.push(text)}
  bound(target){return nameOf(target)==='ELEMENT_ARRAY_BUFFER'?this.array.indices:this.buffers[nameOf(target)]}
  make(kind,more){
    const o={kind,live:true,...more}
    if(kind==='Texture')o.parameters={}
    this.live[kind].add(o)
    return o
  }
  drop(kind,o){o.live=false;this.live[kind].delete(o)}
  texture(target,run){
    const kind=nameOf(target).replace('TEXTURE_',''),t=this.units[this.unit]?.[kind]
    t?run(t):this.fail('no texture bound to '+kind)
  }
  store(target,levels,format,width,height,depth,fixed){
    this.texture(target,t=>{
      if(t.fixed)this.fail('storage of a texture defined twice')
      const limit=this.limits[t.kindOf==='3D'?'MAX_3D_TEXTURE_SIZE':'MAX_TEXTURE_SIZE']
      if(![width,height,depth].every(v=>Number.isInteger(v)&&v>0)||Math.max(width,height)>limit)return this.fail(`texture of ${width} x ${height} x ${depth}`)
      Object.assign(t,{levels:Math.floor(levels),format:nameOf(format),width,height,depth,fixed})
    })
  }
  // Rows start at multiples of four bytes unless told otherwise.
  pixels(width,height,depth,format,type,data){
    if(!data||!data.byteLength)return
    const row=width*(CHANNELS[nameOf(format)]??4)*(BYTES[nameOf(type)]??4),stride=Math.ceil(row/4)*4
    if(data.byteLength<stride*(height*depth-1)+row)this.fail(`${data.byteLength} bytes for ${width} x ${height} x ${depth}`)
  }
  attach(at,texture,level,layer){
    const f=this.drawTarget
    if(!f)return this.fail('attachment to the canvas')
    if(texture)f.attachments[nameOf(at)]={texture,level,layer}
    else delete f.attachments[nameOf(at)]
  }
  incomplete(f){
    if(!f)return ''
    const all=Object.values(f.attachments)
    if(!all.length)return 'nothing attached'
    return all.every(a=>a.texture.live&&a.texture.width)?'':'an attachment has no storage'
  }
  uniform(at,suffix,values){
    if(!at)return
    const {u}=at,[allowed,size]=u.type in SAMPLERS?['1i',1]:SETTERS[u.type]
    if(at.program!==this.program)return this.fail(u.name+' set while another program is in use')
    if(!allowed.split(' ').includes(suffix))return this.fail(`uniform${suffix} for ${u.type} ${u.name}`)
    const list=Array.from(values,Number)
    if(!list.length||list.length%size||list.length>size*u.size||!list.every(Number.isFinite))return this.fail(`${u.name} = ${list}`)
    at.program.values.set(u.name,list)
  }
  // The textures the current program reads: [uniform, texture, sampler].
  reads(){
    const out=[]
    for(const u of this.program.uniforms.values())if(u.type in SAMPLERS){
      const unit=this.units[this.program.values.get(u.name)?.[0]??0]??{}
      out.push([u,unit[SAMPLERS[u.type]]??null,unit.sampler??null])
    }
    return out
  }
  drawIndexed(n,type,offset,instances){
    const List={UNSIGNED_BYTE:Uint8Array,UNSIGNED_SHORT:Uint16Array,UNSIGNED_INT:Uint32Array}[nameOf(type)]
    const b=this.array.indices,from=offset/List.BYTES_PER_ELEMENT
    const list=b?.live&&b.bytes?new List(b.bytes.buffer,0,Math.floor(b.bytes.length/List.BYTES_PER_ELEMENT)):[]
    if(!Number.isInteger(from)||from+n>list.length)return this.fail('indices run past their buffer')
    this.draw(0,n,instances,1+list.subarray(from,from+n).reduce((a,v)=>Math.max(a,v),-1))
  }
  draw(first,vertices,instances,reach=first+vertices){
    const p=this.program,target=this.drawTarget
    if(!p)return this.fail('draw without a program')
    const problem=this.incomplete(target)
    if(problem)return this.fail('draw: '+problem)
    const reads=this.reads(),attached=Object.values(target?.attachments??{})
    for(const [u,t,s] of reads){
      const [first,last]=t?levels(t,s):[]
      if(attached.some(a=>a.texture===t&&a.level>=first&&a.level<=last))this.fail(`${u.name} is read and drawn into at once`)
      if(!t?.width)this.empty.push(u.name)
      const compared=((s??t)?.parameters?.TEXTURE_COMPARE_MODE??'NONE')!=='NONE'
      if(t?.width&&compared!==u.type.endsWith('Shadow'))this.fail(`${u.name} ${compared?'compares':'does not compare'} depth`)
    }
    for(const b of p.blocks)if(!((this.slots[b.slot]?.bytes?.length??0)>=b.size))this.fail('block '+b.name+' is too short')
    const drawn=(target?.outputs??[this.BACK]).map((v,i)=>v===this.NONE?-1:i).filter(i=>i>=0)
    if(this.colorWrites.some(Boolean)&&attached.length!==(target?.attachments.DEPTH_ATTACHMENT?1:0)&&!drawn.every(i=>p.outputs.includes(i)))this.fail('a draw buffer has no output')
    this.array.attributes.forEach((a,i)=>{
      if(!a.enabled)return
      const rows=a.divisor?Math.ceil(instances/a.divisor):reach
      if(!a.buffer?.live||rows&&(rows-1)*a.stride+a.offset+a.size*4>(a.buffer.bytes?.length??0))this.fail('attribute '+i+' runs past its buffer')
    })
    this.draws.push({program:p,target,vertices,instances,view:this.view,array:this.array,enabled:new Set(this.enabled),
      depthWrites:this.depthWrites,values:new Map(p.values),reads})
  }
}
for(const [name,run] of Object.entries(api))Context.prototype[name]=function(...args){
  this.calls[name]=(this.calls[name]??0)+1
  // A lost context answers everything with nothing.
  if(this.lost&&name!=='isContextLost'&&name!=='getError')return null
  return run.apply(this,args)
}

export function fakeGL(options){
  const context=new Context(options)
  context.empty=[]
  return new Proxy(context,{get:(o,name)=>name in o||typeof name!=='string'||!/^[A-Z][A-Z0-9_]+$/.test(name)?o[name]:constant(name)})
}
// Contents of a buffer as numbers.
export const floats=b=>new Float32Array(b.bytes.buffer,b.bytes.byteOffset,b.bytes.length>>2)
export const alive=gl=>Object.fromEntries(Object.entries(gl.live).map(([k,v])=>[k,v.size]))
