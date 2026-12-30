// Reads just enough GLSL to compare shader text with the code around it:
// top-level declarations, uniform blocks with their std140 offsets, and the
// names a shader really reaches from main().
const QUALIFIERS=new Set(['const','uniform','in','out','flat','smooth','centroid','invariant','highp','mediump','lowp'])

// Text without comments. Directives stay for `declarations`.
export const plain=text=>text.replace(/\/\*[^]*?\*\//g,' ').replace(/\/\/[^\n]*/g,'')
const words=text=>text.match(/[A-Za-z_]\w*/g)??[]

function split(text,mark=','){
  const out=[]
  let depth=0,from=0
  for(let i=0;i<text.length;i++){
    const c=text[i]
    if(c==='('||c==='['||c==='{')depth++
    else if(c===')'||c===']'||c==='}')depth--
    else if(c===mark&&!depth){out.push(text.slice(from,i));from=i+1}
  }
  out.push(text.slice(from))
  return out.map(s=>s.trim()).filter(Boolean)
}
// `vec3 a,b[4]=...` after its qualifiers.
function variables(text){
  const layout=text.match(/layout\s*\(([^)]*)\)/)?.[1]??''
  let rest=text.replace(/layout\s*\([^)]*\)/g,' ').trim()
  const qualifiers=[]
  for(;;){
    const word=rest.match(/^[A-Za-z_]\w*/)?.[0]
    if(!word||!QUALIFIERS.has(word))break
    qualifiers.push(word)
    rest=rest.slice(word.length).trim()
  }
  const [,type,,list]=rest.match(/^([A-Za-z_]\w*)\s*(\[[^\]]*\])?\s*([^]*)$/)??[]
  if(!type||!list)return []
  return split(list).map(item=>{
    const name=item.match(/^[A-Za-z_]\w*/)?.[0],size=item.match(/^\w+\s*\[([^\]]*)\]/)?.[1]
    return {type,name,size,qualifiers,location:Number(layout.match(/location\s*=\s*(\d+)/)?.[1]??-1),
      text:item.slice(name?.length??0)}
  })
}
const signature=text=>split(text).map(p=>p.replace(/\b(in|out|inout|const|highp|mediump|lowp)\b/g,' ')
  .trim().split(/\s+/)[0]).filter(t=>t&&t!=='void').join()

const known=new Map()
// [{kind, name, ...}] for every top-level name of a shader or a chunk.
export function declarations(source){
  if(known.has(source))return known.get(source)
  const out=[]
  let text=plain(source).replace(/^[ \t]*#[ \t]*define[ \t]+(\w+)(\([^)]*\))?[ \t]*(.*)$/gm,(_,name,args,body)=>{
    out.push({kind:'macro',name,body});return ''
  }).replace(/^[ \t]*#.*$/gm,'')
  let i=0
  while(i<text.length){
    let depth=0,j=i
    while(j<text.length&&(depth||text[j]!==';'&&text[j]!=='{')){
      if(text[j]==='('||text[j]==='[')depth++
      if(text[j]===')'||text[j]===']')depth--
      j++
    }
    const head=text.slice(i,j).trim()
    if(j>=text.length){
      if(head)throw Error('GLSL left over: '+head.slice(0,80))
      break
    }
    if(text[j]===';'){
      i=j+1
      if(!head||/^precision\b/.test(head))continue
      const call=!head.includes('=')&&!/^layout/.test(head)&&head.match(/([A-Za-z_]\w*)\s*\(([^]*)\)$/)
      if(call)out.push({kind:'prototype',name:call[1],signature:signature(call[2])})
      else for(const v of variables(head))out.push({...v,
        kind:['uniform','in','out','const'].find(q=>v.qualifiers.includes(q))??'global'})
      continue
    }
    let end=j,open=0
    do{if(text[end]==='{')open++;if(text[end]==='}')open--;end++}while(open)
    const body=text.slice(j+1,end-1),block=head.match(/\buniform\s+(\w+)$/),struct=head.match(/\bstruct\s+(\w+)$/)
    i=end
    if(block||struct){
      i=text.indexOf(';',end)+1
      out.push({kind:block?'block':'struct',name:(block??struct)[1],fields:split(body,';').flatMap(variables)})
      continue
    }
    const [,name,params]=head.match(/([A-Za-z_]\w*)\s*\(([^]*)\)$/)??[]
    if(!name)throw Error('GLSL not understood: '+head.slice(0,80))
    out.push({kind:'function',name,signature:signature(params),body})
  }
  known.set(source,out)
  return out
}

// Every name that main() can reach, through functions, globals and macros.
export function reachable(list){
  const texts=new Map(),seen=new Set(),open=['main']
  for(const d of list){
    const text=d.kind==='function'||d.kind==='macro'?d.body:d.text??''
    texts.set(d.name,(texts.get(d.name)??'')+' '+text)
  }
  while(open.length){
    const name=open.pop()
    if(seen.has(name))continue
    seen.add(name)
    for(const w of words(texts.get(name)??''))if(!seen.has(w)&&(texts.has(w)||!/^(if|for|return)$/.test(w)))open.push(w)
  }
  return seen
}
// Array sizes may be literals or named constants.
export function count(v,list){
  if(v.size===undefined)return 1
  const n=Number(v.size)
  if(v.size&&Number.isFinite(n))return n
  const named=list.find(d=>d.name===v.size.trim())
  return Number((named?.body??named?.text??'').replace(/[^\d]/g,''))||1
}

// [alignment, size] in bytes.
const LAYOUT={float:[4,4],int:[4,4],uint:[4,4],bool:[4,4],vec2:[8,8],ivec2:[8,8],uvec2:[8,8],
  vec3:[16,12],ivec3:[16,12],uvec3:[16,12],vec4:[16,16],ivec4:[16,16],uvec4:[16,16],mat3:[16,48],mat4:[16,64]}
const up=(n,to)=>Math.ceil(n/to)*to
// Offsets of the members of a uniform block, as the standard defines them.
export function std140(fields,list=[]){
  const offsets={}
  let at=0
  for(const f of fields){
    let [align,size]=LAYOUT[f.type]
    const n=count(f,list)
    if(f.size!==undefined){align=16;size=up(size,16)*n}
    at=up(at,align)
    offsets[f.name]={offset:at,size,type:f.type,count:n}
    at+=size
  }
  return {offsets,size:up(at,16)}
}
