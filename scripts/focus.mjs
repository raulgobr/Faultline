// Look up a feature without executing game code, writing a cache or running tests.
import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync} from 'node:fs'
import {basename,join,resolve} from 'node:path'
import {indexImports} from './context/imports.mjs'

const usage='npm run -s focus -- <topic, symbol or file> | --changed'
const test=file=>/\.test\.[cm]?js$/.test(file)
const stem=file=>basename(file).replace(/(?:\.test)?\.[^.]+$/,'')
const first=(files,n)=>files.slice(0,n).join(' ')+(files.length>n?' (+'+(files.length-n)+' more)':'')

function changed(root){
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','inherit']}).split('\0').filter(Boolean)
  return new Set([...git('diff','--name-only','-z','HEAD','--'),...git('ls-files','--others','--exclude-standard','-z')])
}

// Reuse the human guide for links that imports cannot show, e.g. DOM fixtures.
function areas(root){
  const file=join(root,'docs/areas.md')
  if(!existsSync(file))return []
  return readFileSync(file,'utf8').split('\n').flatMap(line=>{
    if(!line.startsWith('| ')||!line.includes('.test.'))return []
    const [,label,source,checks]=line.split('|')
    const paths=text=>[...text.matchAll(/`([^`]+\.(?:[cm]?js|html|css))`/g)].map(m=>m[1])
    return [{label:label.trim(),source:paths(source),checks:paths(checks)}]
  })
}

export function focus(root,query){
  const edits=query==='--changed'?changed(root):null
  const term=query.replace(/^\.\//,'').toLowerCase()
  const slug=term.replace(/\s+/g,'-')
  const guide=areas(root)
  const key=term.replace(/^key([a-z])$/,'$1')
  const topics=edits?[]:guide.filter(({label})=>key.length===1
    ?label.toLowerCase().split(/\W+/).includes(key)
    :label.toLowerCase().includes(term))
  const starts=new Set(topics.flatMap(a=>a.source))
  const hits=[],checks=new Map()
  function suggest(file,rank){
    if(test(file)&&rank<(checks.get(file)??Infinity))checks.set(file,rank)
  }

  const {users,imports}=indexImports(root,(file,source)=>{
    if(edits){
      if(edits.has(file))hits.push({file,rank:0})
      return
    }
    const name=stem(file).toLowerCase(),lower=source.toLowerCase()
    const exact=file.toLowerCase()===term||basename(file).toLowerCase()===term
    let rank=exact?0:name===slug||starts.has(file)?1:name.includes(slug)?4:Infinity
    let at=-1
    if(term.length>1&&lower.includes(term)){
      // Prefer a definition to an import or comment mentioning the same name.
      const definition=[...source.matchAll(/^(?:export\s+)?(?:async\s+)?(?:class|const|let|function\*?)\s+([\w$]+)/gm)]
        .find(m=>m[1].toLowerCase()===term)
      at=definition?.index??lower.indexOf(term)
      rank=Math.min(rank,definition?.[1]===query?1:definition?2:6)
    }
    if(!Number.isFinite(rank))return
    if(test(file)&&!exact){
      suggest(file,rank===1?1:rank+4)
      if(rank!==1)return
      rank=5
    }
    if(rank>0&&file.startsWith('tools/'))rank++
    const line=at<0?'':':'+source.slice(0,at).split('\n').length
    hits.push({file,rank,line})
  })
  const order=[...starts]
  hits.sort((a,b)=>a.rank-b.rank||order.indexOf(a.file)-order.indexOf(b.file))
  const best=hits[0]?.rank
  const matches=hits.filter(hit=>hit.rank<=(best<=1?best:Math.max(best,5)))
  const selected=matches.slice(0,6)
  const out=[]
  if(edits){
    const outside=[...edits].filter(file=>!users.has(file))
    if(outside.length)out.push('Outside index or removed · '+first(outside,4))
    if(!hits.length)return [...out,edits.size?'No indexed code changed.':'No local changes.']
  }
  if(topics.length)out.push('Guide · '+topics.slice(0,2).map(a=>a.label).join(' / '))
  if(selected.length){
    out.push('Open · '+first(matches.map(h=>h.file+(h.line??'')),6))
    const file=selected[0].file
    const callers=[...users.get(file)].filter(f=>!test(f)).sort((a,b)=>b.startsWith('src/')-a.startsWith('src/'))
    if(callers.length)out.push('Used by · '+first(callers,5))
    if(imports.get(file).size)out.push('Uses · '+first([...imports.get(file)],5))
  }

  // At most two edges, so a change to common.js won't suggest the whole suite.
  for(const [i,{file,rank}] of (edits?hits:selected).entries()){
    const weight=edits?0:i
    suggest(file,0)
    if(rank>=6&&i>0)continue
    const prefix=file.startsWith('src/game/areas/')?'area-':file.startsWith('src/render/')?'render-':''
    const named='test/'+prefix+stem(file)+'.test.js'
    if(users.has(named))suggest(named,1+weight)
    for(const row of guide)if(row.source.includes(file)){
      for(const check of row.checks)if(users.has(check))suggest(check,topics.includes(row)?1:2+weight)
    }
    for(const caller of users.get(file)){
      suggest(caller,stem(caller)===stem(file)?1:3+weight)
      if(!test(caller))for(const indirect of users.get(caller))suggest(indirect,7+weight)
    }
  }
  const tests=[...checks.keys()].sort((a,b)=>checks.get(a)-checks.get(b))
  if(tests.length)out.push('Suggested tests · '+tests.slice(0,4).join(' '))
  else if(!hits.length)out.push('No matches. Try docs/areas.md or a shorter name.')
  else out.push('No nearby tests found. Check docs/areas.md or search test/ directly.')
  return out
}

if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename){
  const query=process.argv.slice(2).join(' ').trim()
  if(!query||query==='--help')console.log(usage)
  else if(query.startsWith('-')&&query!=='--changed'){
    console.error(usage)
    process.exitCode=2
  }else try{
    for(const line of focus(resolve(import.meta.dirname,'..'),query))console.log(line.slice(0,320))
  }catch(error){
    console.error('Focus failed · '+error.message.slice(0,240))
    process.exitCode=1
  }
}
