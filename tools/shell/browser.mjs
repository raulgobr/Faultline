// Starts a headless browser on the real graphics card. Uses playwright-core
// from any npx cache, or PLAYWRIGHT=/path/to/playwright-core.
import {createRequire} from 'node:module'
import {existsSync,readdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'

function playwright(){
  const cache=join(homedir(),'.npm/_npx')
  const found=[process.env.PLAYWRIGHT,...(existsSync(cache)?readdirSync(cache):[]).map(d=>join(cache,d,'node_modules/playwright-core'))]
  const path=found.find(p=>p&&existsSync(p))
  if(!path)throw Error('playwright-core not found. Set PLAYWRIGHT to its folder.')
  return createRequire(import.meta.url)(path)
}
const flags=['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist','--enable-gpu','--mute-audio','--hide-scrollbars',
  '--autoplay-policy=no-user-gesture-required']
export function launch(name,env={}){
  const {chromium,firefox}=playwright()
  return name==='firefox'?
    firefox.launch({headless:true,env:{...process.env,...env},
      firefoxUserPrefs:{'webgl.force-enabled':true,'media.volume_scale':'0.0','privacy.reduceTimerPrecision':false}}):
    chromium.launch({headless:true,channel:'chrome',args:flags,env:{...process.env,...env}})
}
