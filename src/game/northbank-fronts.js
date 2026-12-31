import {vec,part,placed,rot,H,ID,MAT as M} from './common.js'
import {closeUps} from './close-ups.js'
import {closeBay,closeCrown,isPane} from './close-bays.js'

// Fronts of the hospitals and market halls. Their pieces are baked models
// (tools/models/hospital*.mjs) that stand in the frame of one bay, foot on the
// floor of its storey. Pieces marked `plain` are the simple ones that a close-up
// contains already, `rich` names what appears in their place near the player.
const brick=0xa5684c
export const model=(shape,color=0xffffff,mat=M.PLAIN,q=ID,p=vec())=>({...part(p.x,p.y,p.z,1,1,1,color,mat,q,shape),cosmetic:true,baked:true})

// A market hall is a brick arcade in front of the glass, from every distance.
// `kept` parts are drawn from afar as well, unlike other trim.
const arcade=(shape,q=ID,p)=>Object.assign(model(shape,brick,M.BRICK,q,p),{kept:true})
// Panes at the corners are cut short, a model stands in the middle of its bay.
const stand=(a,tile,pane,y)=>{
  const across=Math.abs(pane.q.y)>.3&&Math.abs(pane.q.y)<.9
  return placed([a],across?vec(pane.p.x,y,tile.p.z):vec(tile.p.x,y,pane.p.z),pane.q)[0]
}
export function hall(tile,row,b){
  const panes=tile.parts.filter(isPane)
  for(const pane of panes)tile.parts.push(stand(arcade(row.f?'marketArch':'marketBase'),tile,pane,b.base+row.f*H))
  if(panes.length<2)return
  const sx=Math.sign(tile.p.x-b.x),sz=Math.sign(tile.p.z-b.z)
  // The model has its arms along -x and -z, a quarter turn for each corner.
  const turn=sx>0?sz>0?0:1:sz>0?3:2
  tile.parts.push(arcade('marketCorner',rot(0,turn*Math.PI/2),vec(b.x+sx*b.w/2,b.base+row.f*H,b.z+sz*b.d/2)))
}

// The windows of the wards have surrounds and spandrels in the house colour.
export function wards(tile,row,b){
  if(b.style!==1||!row.f)return
  for(const pane of tile.parts.filter(isPane))
    tile.parts.push(stand(Object.assign(model('hospitalWard',b.trim),{plain:true}),tile,pane,b.base+row.f*H))
}

const pretty=a=>{
  const twin=closeUps.get(a.shape)
  return twin?{...a,shape:twin}:a
}
const near=(site,list)=>placed(list,vec(site.p.x,site.p.y-H/2,site.p.z),site.pane.q)
// What the usual list of a bay becomes near the player: plain pieces go, those
// with a twin get it, and `more` is added.
const dressed=(site,more)=>[...site.usual.filter(a=>!a.plain).map(pretty),...near(site,more)]

// A door that nobody is near: its two leaves have not been cut free yet.
const closed=site=>site.usual.some(a=>a.mat===M.GLASS&&a.param===3&&a.s.y>2.9)
function market(site){
  if(!closeUps.has('marketArch'))return null
  const {f,at,b}=site,more=[],colour=b.trim
  if(f)return dressed(site,more)
  const has=mark=>site.usual.some(a=>a.holds===mark)
  if(has('stall'))more.push(model('marketStall'+'AB'[at%2]+'+',colour))
  if(site.usual.some(a=>a.holds==='door'||a.mat===M.GLASS)){
    more.push(model('marketDoor+',colour))
    if(closed(site))more.push(model('marketLeaves+',colour))
  }
  if(has('name'))more.push(model('marketFascia+',colour),model('marketBoard+',colour,M.PLAIN,rot(0,-.35),vec(2.05,0,2.35)))
  return dressed(site,more)
}
// The parapet of a hall is brick as well.
export function hallRoof(b){
  b.crown=b.crown.map(a=>a.s.y===.75&&Math.min(a.s.x,a.s.z)<.33?{...a,color:brick,mat:M.BRICK,...a.look&&{look:'rimStone'}}:a)
}
// Wards behind windows with blinds, or glass behind blades against the sun. At
// the street the canopy, the doors, and what stands before the waiting rooms.
function hospital(site){
  if(!closeUps.has('hospitalCanopy'))return null
  const {f,b,at}=site,more=[],corner=site.first||site.last
  if(f)return dressed(site,[model(b.style?'hospitalWard'+'ABCD'[Math.floor(site.dice(3)*4)]+'+':'hospitalCurtain+',b.trim,M.METAL)])
  const roofed=site.usual.find(a=>a.holds==='canopy'),door=site.usual.some(a=>a.holds==='door'||a.mat===M.GLASS)
  if(roofed)more.push(model('hospitalCanopy+',roofed.color,M.METAL))
  if(door){
    more.push(model('hospitalDoors+',b.trim))
    if(roofed)for(const x of [-2.2,2.2])more.push(model('hospitalBollard+',b.trim,M.PLAIN,ID,vec(x,0,2.72)))
  }else if(roofed)more.push(model(at%2?'hospitalWaitA+':'hospitalWaitB+',b.trim))
  if(!corner)more.push(model('hospitalGuard+',b.trim))
  return dressed(site,more)
}
closeBay('market',market,{recess:0})
closeBay('hospital',hospital,{recess:0})
// The landing deck up close: kerb, net and lamps around it, the stair house,
// chillers in place of the plain boxes.
closeCrown((b,parts)=>{
  if(b.closeKind!=='hospital'||!closeUps.has('hospitalDeck')||!parts.some(a=>a.mat===M.MARK))return parts
  // In one piece, so only while the whole storey below it stands.
  if(!b.rows.at(-1)?.tiles.every(t=>t.alive))return parts
  const on=(shape,x=0,z=0,y=0,turn=0)=>model(shape,b.trim,M.PLAIN,rot(0,turn),vec(b.x+x,b.top+y,b.z+z))
  const boxes=parts.filter(a=>a.holds==='chiller')
  return [...parts.filter(a=>!a.plain),on('hospitalDeck+'),on('hospitalStair+'),on('hospitalSock+',-13.6,8.4),
    ...boxes.map(a=>on('hospitalPlant+',a.p.x-b.x,a.p.z-b.z,0,a.p.z>b.z?Math.PI:0))]
})
