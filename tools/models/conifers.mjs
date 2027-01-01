// The trees of the mountain forest. The far and the middle shapes of six kinds are
// written into the file. The near ones grow in the game, from the same code
// (src/game/forest-mesh.js), because as a file they would take two megabytes.
// `node tools/models/conifers.mjs` writes src/game/forest-stems.js, which has to
// follow every change of how the trees grow.
import {writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {TREES,TWINS,stemTable,treeMeshes} from '../../src/game/forest-mesh.js'
import {grown} from '../../src/game/forest-grow.js'
import {pieces} from './conifers-pieces.mjs'

export default function*(){
  for(const mesh of treeMeshes([0,1]))if(mesh)yield mesh
  yield* pieces()
}
export function stemFile(){
  const lines=[]
  for(const name of TREES)for(let twin=0;twin<TWINS;twin++){
    const {low,rows}=stemTable(grown(name,twin),twin)
    lines.push(`  ${name+twin}:{low:${low},rows:[${rows.join(',')}]}`)
  }
  return `// Written by tools/models/conifers.mjs: the stems of the forest trees. x, z and radius
// at the seventeen edges of the sixteen steps, as shares of the height, and the
// lowest step with a bough. Whoever breaks a tree does not have to grow it first.
export const STEMS={
${lines.join(',\n')}
}
`
}
if(process.argv[1]===fileURLToPath(import.meta.url))
  writeFileSync(fileURLToPath(new URL('../../src/game/forest-stems.js',import.meta.url)),stemFile())
