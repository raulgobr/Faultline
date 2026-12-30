import {MAT} from './common.js'

// Solid volumes in m³, densities in t/m³. A pane's render box includes
// the whole window reveal. Count skins and mullions, not the air between.
const concrete=2.35, steel=7.85, glass=2.5
const size=s=>s.x*s.y*s.z
export function bayLoad(b,tile){
  if(!tile.alive)return {volume:0,plateMass:0,frameMass:0,mass:0}
  const plate=size(tile.slab.s)
  const steelRatio=tile.strength>1?.016:.011
  const plateMass=plate*(concrete+(steel-concrete)*steelRatio)
  let volume=plate,frameMass=0
  for(const a of tile.parts){
    if(a.cosmetic||a.detail)continue
    const {s,mat}=a
    if(a.pillar||a.structural){
      // Box-section steel uprights are hollow. Concrete piers are solid
      // except where an earlier impact has removed part of the member.
      const metal=mat===MAT.METAL
      const v=size(s)*(metal?.108:1)
      volume+=v
      frameMass+=v*(metal?steel:concrete+(steel-concrete)*.021)
    }else if(mat>=MAT.FACADE&&mat<MAT.ROOF){
      const stone=mat===MAT.FACADE+2||mat===MAT.FACADE+4
      const area=s.x*s.y
      const clear=b.residential?.28:stone?.44:.87
      const pane=area*clear*.012,frame=area*(stone||b.residential?.002:.0042)
      const finish=area*(1-clear)*(b.residential?.184:stone?.114:.036)
      volume+=pane+frame+finish
      frameMass+=pane*glass+frame*steel+finish*(b.residential?1.83:stone?2.59:concrete)
    }
  }
  return {volume,plateMass,frameMass,mass:plateMass+frameMass}
}

// Evaluate on fracture, never per simulation step. The whole span keeps
// the weight of all live bays even though only a sample becomes rigid shards.
export function weighSpan(span){
  let mass=0,volume=0
  for(const row of span.layers)for(const tile of row.tiles)if(tile.alive){
    const load=bayLoad(span.tower,tile)
    mass+=load.mass
    volume+=load.volume
  }
  span.materialMass=mass
  span.materialVolume=volume
}

// Hard body budget. Prefer sleeping material outside the action, especially
// small loose items. Don't discard the only carrier of a building's load.
// The district has fewer source towers than slots, so a spare always exists.
export function retireRubble(arena,fresh){
  const carriers=new Map()
  for(const old of arena.rubble)if(old.masonry){
    const tower=old.masonry.tower
    carriers.set(tower,(carriers.get(tower)??0)+1)
  }
  let worst,rank=-Infinity
  for(const old of arena.rubble){
    if(old===fresh||old===arena.held)continue
    if(old.masonry&&carriers.get(old.masonry.tower)===1)continue
    const distance=arena.viewer?old.p.distanceToSquared(arena.viewer):0
    const small=old.kind!=='section'&&!old.masonry
    const score=(old.thrown?-100:0)+(old.resting?16:0)+(distance>68*68?8:0)+
      (small?4:0)+Math.min(distance/22000,1)+1/(1+(old.mass??1))
    if(score>rank){rank=score;worst=old}
  }
  if(!worst)return
  if(worst.masonry){
    let nearest,dist=Infinity
    for(const other of arena.rubble){
      if(other===worst||!other.masonry||other.masonry.tower!==worst.masonry.tower)continue
      const d=other.p.distanceToSquared(worst.p)
      if(d<dist){dist=d;nearest=other}
    }
    nearest.masonry.volume+=worst.masonry.volume
    worst.masonry=null
  }
  arena.remove(worst)
}
