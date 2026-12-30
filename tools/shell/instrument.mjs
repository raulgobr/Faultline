// Runs inside the page before the game does. Records every displayed frame
// of play, how long the script held the thread, and canvas size changes.
export function instrument({gpu=0,cpu=0}={}){
  const frames=[],sizes=[],stalls=[]
  const native=window.requestAnimationFrame.bind(window)
  let last=0,gl=null,load=null
  const pace=window.__pace={frames,sizes,stalls,fireAt:Infinity,
    mark(){this.fireAt=performance.now()},
    // Longest times the main thread was held before Play.
    blocks(){return stalls.map(s=>Math.round(s)).sort((a,b)=>b-a).slice(0,8)},
    report(){return {frames,sizes,fireAt:this.fireAt===Infinity?performance.now():this.fireAt}}
  }
  // An imitation of a slower graphics card: extra shading for every pixel.
  function burden(){
    if(!load){
      const p=gl.createProgram()
      for(const [type,text] of [[gl.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0.,1.);}'],
        [gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;uniform int rounds;out vec4 c;void main(){vec4 v=gl_FragCoord;for(int i=0;i<rounds;i++)v=sin(v*1.37+vec4(.3,.7,.1,.9)).yzwx;c=v;}']]){
        const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);gl.attachShader(p,s)
      }
      gl.linkProgram(p)
      load={p,vao:gl.createVertexArray(),fbo:gl.createFramebuffer(),rounds:gl.getUniformLocation(p,'rounds')}
    }
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
    if(load.w!==w||load.h!==h){
      gl.deleteTexture(load.t)
      load.t=gl.createTexture();load.w=w;load.h=h
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,load.t)
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h)
      gl.bindFramebuffer(gl.FRAMEBUFFER,load.fbo)
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,load.t,0)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,load.fbo);gl.viewport(0,0,w,h)
    gl.useProgram(load.p);gl.uniform1i(load.rounds,pace.gpu);gl.bindVertexArray(load.vao)
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND)
    gl.drawArrays(gl.TRIANGLES,0,3)
    gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  }
  pace.gpu=gpu;pace.cpu=cpu
  const getContext=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(type,...rest){
    const ctx=getContext.call(this,type,...rest)
    if(type==='webgl2'&&this.id==='game')gl=pace.gl=ctx
    return ctx
  }
  window.requestAnimationFrame=run=>native(t=>{
    const playing=()=>document.body?.dataset.screen==='playing'
    const from=performance.now()
    if(!playing()){last=0;return run(t)}
    if(pace.cpu)while(performance.now()-from<pace.cpu);
    const canvas=document.getElementById('game')
    if(pace.gpu&&gl&&!gl.isContextLost())burden()
    run(t)
    const now=performance.now()
    frames.push({at:t,gap:last?t-last:0,busy:now-from})
    const size=canvas.width+'x'+canvas.height
    if(sizes.at(-1)?.[1]!==size)sizes.push([Math.round(t-frames[0].at),size])
    last=t
  })
  // A steady heartbeat shows how long loading holds the main thread.
  const channel=new MessageChannel()
  let beat=performance.now()
  channel.port1.onmessage=()=>{
    const now=performance.now()
    if(now-beat>25)stalls.push(now-beat)
    beat=now
    if(document.body?.dataset.ready==='true'){pace.ready??=now;return}
    if(document.body?.dataset.screen==='playing')return
    if(!pace.menu&&document.querySelector('#main-list button'))pace.menu=now
    setTimeout(()=>channel.port2.postMessage(0),2)
  }
  channel.port2.postMessage(0)
}
