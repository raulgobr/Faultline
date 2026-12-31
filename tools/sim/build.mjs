// Builds the game into a file of any name, for measurements in a browser.
//   node tools/sim/build.mjs /tmp/city.html [--stand-in]
// With --stand-in every district on the shores is filled to its budget.
import {copyFileSync,rmSync} from 'node:fs'
import {resolve} from 'node:path'
import {build} from 'vite'

const [out,...flags]=process.argv.slice(2)
if(!out||out.startsWith('--'))throw Error('Give the name of the new file')
const plugins=flags.includes('--stand-in')?[(await import('./stand-in.mjs')).standIn]:[]
await build({base:'./',logLevel:'warn',configFile:false,plugins})
await import('../../scripts/standalone.mjs')
// The other place may be on another disk, where a file cannot be moved to.
copyFileSync('Faultline.html',resolve(out))
rmSync('Faultline.html')
console.log('Moved to '+resolve(out))
