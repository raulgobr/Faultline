import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {join,posix} from 'node:path'

// Faultline puts static imports and re-exports at the start of a line.
// This also catches multiline lists, but skips import() and computed paths.
const reference=/^[ \t]*(?:import|export)\b(?:[\w$*,\s{}]*\bfrom)?\s*['"](\.\.?\/[^'"\r\n]+)['"]/gm

export function indexImports(root,visit){
  const files=[]
  function collect(dir){
    for(const entry of readdirSync(join(root,dir),{withFileTypes:true})){
      const file=dir+'/'+entry.name
      if(entry.isDirectory()){
        if(file!=='src/assets' && entry.name!=='out' && entry.name!=='node_modules') collect(file)
      }else if(entry.isFile() && /\.(?:[cm]?js|css)$/.test(file)) files.push(file)
    }
  }
  if(existsSync(join(root,'index.html')))files.push('index.html')
  for(const dir of ['src','test','tools','scripts']){
    if(existsSync(join(root,dir))) collect(dir)
  }
  files.sort()
  const graph=()=>new Map(files.map(file=>[file,new Set()]))
  const imports=graph(),users=graph()
  for(const file of files){
    // Keep edges to generated terrain without scanning its packed data.
    const source=/^src\/game\/terrain-(?:data|far-data|trails)\.js$/.test(file)?'':readFileSync(join(root,file),'utf8')
    visit?.(file,source)
    for(const [,path] of source.matchAll(reference)){
      const target=posix.join(posix.dirname(file),path.split(/[?#]/,1)[0])
      if(!users.has(target)) continue
      imports.get(file).add(target)
      users.get(target).add(file)
    }
  }
  return {imports,users}
}
