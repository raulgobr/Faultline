// Who still holds an object that should be gone? The shortest chain from a root of the
// program to the first object of a class, from a heap snapshot of this process. Wait
// for a tick after the last look at a WeakRef, because that holds its target as well.
//   console.log(holders('Arena','Player'))
import {readFileSync,unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {writeHeapSnapshot} from 'node:v8'

const MOST=24          // links of a chain that are printed
const ZERO=48,NINE=57

// The lists of a snapshot have up to a hundred million numbers, too many for JSON.parse.
function numbers(file,key,size){
  const list=new Uint32Array(size)
  let at=file.indexOf('"'+key+'":[')+key.length+4,n=0,value=0,inside=false
  for(;n<size;at++){
    const c=file[at]
    if(c>=ZERO&&c<=NINE){value=value*10+c-ZERO;inside=true;continue}
    if(inside)list[n++]=value
    value=0
    inside=false
    if(c===undefined)break
  }
  return list
}
function load(){
  const path=join(tmpdir(),`faultline-${process.pid}.heapsnapshot`)
  writeHeapSnapshot(path)
  const file=readFileSync(path)
  unlinkSync(path)
  const head=file.subarray(0,file.indexOf('"nodes":[')).toString().replace(/,\s*$/,'}')
  const {meta,node_count:count,edge_count:links}=JSON.parse(head).snapshot,N=meta.node_fields,E=meta.edge_fields
  const words=JSON.parse(file.subarray(file.lastIndexOf('"strings":[')+10,file.lastIndexOf(']')+1).toString())
  return {meta,count,words,N,E,nodes:numbers(file,'nodes',count*N.length),edges:numbers(file,'edges',links*E.length)}
}

export function holders(...names){
  const {meta,count,words,N,E,nodes,edges}=load(),[kinds]=meta.node_types,[ties]=meta.edge_types
  const node=Object.fromEntries(N.map((f,i)=>[f,i])),edge=Object.fromEntries(E.map((f,i)=>[f,i]))
  const first=new Uint32Array(count+1),from=new Int32Array(count).fill(-1),by=new Uint32Array(count),queue=new Uint32Array(count)
  for(let i=0;i<count;i++)first[i+1]=first[i]+nodes[i*N.length+node.edge_count]
  // A WeakMap holds a value only for as long as its key lives. So the way leads through
  // the key and never through the table, whose own links say the same.
  const weakly=words.map(text=>Number(text.match(/part of key .* pair in WeakMap \(table @(\d+)\)/)?.[1]??0))
  let end=1
  from[0]=0
  for(let q=0;q<end;q++)for(let e=first[queue[q]];e<first[queue[q]+1];e++){
    const type=ties[edges[e*E.length+edge.type]]
    if(type==='weak'||type==='internal'&&weakly[edges[e*E.length+edge.name_or_index]]===nodes[queue[q]*N.length+node.id])continue
    const to=edges[e*E.length+edge.to_node]/N.length
    if(from[to]>=0)continue
    from[to]=queue[q]
    by[to]=e
    queue[end++]=to
  }
  const name=i=>words[nodes[i*N.length+node.name]].slice(0,60)
  const tie=e=>{
    const type=ties[edges[e*E.length+edge.type]],value=edges[e*E.length+edge.name_or_index]
    return type==='element'||type==='hidden'?'['+value+']':words[value]
  }
  return names.map(wanted=>{
    for(let i=0;i<count;i++){
      if(from[i]<0||kinds[nodes[i*N.length+node.type]]!=='object'||name(i)!==wanted)continue
      const chain=[]
      for(let k=i;k!==0&&chain.length<MOST;k=from[k])chain.push(tie(by[k])+' of '+name(from[k]))
      return wanted+' is '+chain.join(', ')
    }
    return 'nothing holds '+wanted
  })
}
