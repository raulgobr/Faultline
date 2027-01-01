// The shell and game tests use the same local Playwright installation.
import {createRequire} from 'node:module'
import {existsSync,readdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {join,resolve} from 'node:path'

export class MissingBrowser extends Error{}

export function playwright(name){
  const override=process.env.PLAYWRIGHT_CORE||process.env.PLAYWRIGHT
  const cache=join(homedir(),'.npm/_npx')
  const paths=override?[resolve(override)]:[
    resolve(import.meta.dirname,'../../node_modules/playwright-core'),
    ...(existsSync(cache)?readdirSync(cache).sort():[]).map(d=>join(cache,d,'node_modules/playwright-core'))
  ]
  const load=createRequire(import.meta.url)
  for(const path of paths){
    if(!existsSync(join(path,'package.json')))continue
    const core=load(path)
    if(name!=='firefox'||existsSync(core.firefox.executablePath()))return core
  }
  const need=name==='firefox'?'playwright-core with an installed Firefox build':'playwright-core'
  throw new MissingBrowser('Missing '+need+'. Set PLAYWRIGHT_CORE to its package folder.')
}
const flags=['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist','--enable-gpu','--mute-audio','--hide-scrollbars',
  '--autoplay-policy=no-user-gesture-required']
export function launch(name,env={}){
  const {chromium,firefox}=playwright(name)
  return name==='firefox'?
    firefox.launch({headless:true,env:{...process.env,...env},
      firefoxUserPrefs:{'webgl.force-enabled':true,'media.volume_scale':'0.0','privacy.reduceTimerPrecision':false}}):
    chromium.launch({headless:true,channel:'chrome',args:flags,env:{...process.env,...env}})
}
