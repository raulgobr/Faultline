// The shortest way from `root` to `target`, or to something with it as its `arena`,
// written as a path. Null when there is none. Only the path is safe to print: a city
// is a cyclic world.
export function holder(root,target){
  const seen=new Set(),queue=[[root,'root']]
  for(const [o,path] of queue){
    if(o===target||o.arena===target)return path
    if(seen.has(o)||ArrayBuffer.isView(o))continue
    seen.add(o)
    const entries=o instanceof Map?[...o].flat().entries():o instanceof Set?[...o].entries():
      Reflect.ownKeys(o).map(k=>[k,Object.getOwnPropertyDescriptor(o,k)?.value])
    for(const [key,value] of entries)if(value&&typeof value==='object')queue.push([value,path+'.'+String(key)])
  }
  return null
}
