// Pictures of the HUD, the map and the menus in a headless browser, without the
// game behind them, and a list of panels that cover each other.
//   node tools/hud/run.mjs --out=<folder> [--state=tank,busy] [--size=1366x768,1879x922] [--back=day.png,night.png]
//     [--browser=firefox] [--cost]
// Every state is drawn in front of each picture of `--back`.
// Sizes ending in t are touch screens, in Chrome only. `--cost` tells how long one
// update of the HUD takes, in microseconds, and the map and the radar in ms. Ends with code 1 if anything overlaps.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {basename,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {build} from 'esbuild'
import {openChrome} from '../e2e/chrome.mjs'
import {openFirefox} from '../e2e/firefox.mjs'

const root=fileURLToPath(new URL('../..',import.meta.url))
const options=Object.fromEntries(process.argv.slice(2).map(a=>a.match(/^--([^=]+)=?(.*)$/).slice(1)))
const out=resolve(options.out||join(root,'tools/hud/out'))
const sizes=(options.size||'1366x768,1879x922').split(',').map(s=>{
  const [,w,h,touch]=s.match(/^(\d+)x(\d+)(t?)$/)
  return {name:s,width:Number(w),height:Number(h),touch:!!touch}
})
const firefox=options.browser==='firefox'
mkdirSync(out,{recursive:true})

const publicUrl=pathToFileURL(join(root,'public')).href
const bundle=async(entry,extra={})=>(await build({entryPoints:[join(root,entry)],bundle:true,write:false,format:'iife',
  logLevel:'warning',external:['/fonts/*','/art/*'],loader:{'.webp':'dataurl','.bin':'binary','.json':'json'},
  define:{'import.meta.env.BASE_URL':'"/"'},...extra})).outputFiles[0].text
// The same style sheets as the game, in the same order.
const sheets=[...readFileSync(join(root,'src/main.js'),'utf8').matchAll(/^import '\.\/(.+\.css)'/gm)].map(([,name])=>'src/'+name)
const styles=(await Promise.all(sheets.map(file=>bundle(file)))).join('\n')
  // Firefox takes no font from another folder of the disk, so the page brings its own.
  .replace(/url\("?\/([^")]+)"?\)/g,(_,path)=>'url("'+(path.endsWith('.ttf')?
    'data:font/ttf;base64,'+readFileSync(join(root,'public',path)).toString('base64'):publicUrl+'/'+path)+'")')
const back='#game{background:linear-gradient(#b9d3ea,#e9e4d8 48%,#77736c 62%,#2f3034)}'
const backs=options.back?options.back.split(','):['']
// Runs in the page, and is done when the picture can be seen.
async function putBehind(url){
  const image=new Image()
  image.src=url
  await image.decode()
  document.getElementById('game').style.background='url("'+url+'") center/cover'
}
const page=readFileSync(join(root,'index.html'),'utf8')
  .replace('</head>',()=>'<style>'+styles+'\n'+back+'</style></head>')
  .replace(/<script type="module"[^]*?<\/script>/,'')
  .replace('</body>',()=>'<script>'+'</script></body>')
const code=await bundle('tools/hud/page.js')
const file=join(out,'page.html')
writeFileSync(file,page.replace('<script></script>',()=>'<script>'+code.replaceAll('</script','<\\/script')+'</script>'))

const driver=await (firefox?openFirefox:openChrome)({width:sizes[0].width,height:sizes[0].height,probe:';',downloads:out})
async function resize({width,height,touch}){
  if(firefox)return driver.resize(width,height)
  await driver.command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:touch})
  await driver.command('Emulation.setTouchEmulationEnabled',{enabled:touch,maxTouchPoints:touch?5:1})
}
let bad=0
try{
  await driver.open(pathToFileURL(file).href)
  for(const {name:size,...box} of sizes){
    if(firefox&&box.touch)continue
    await resize(box)
    await driver.open(pathToFileURL(file).href)
    for(let i=0;i<200&&!await driver.evaluate(()=>!!window.lab&&document.readyState==='complete').catch(()=>false);i++)await new Promise(r=>setTimeout(r,30))
    const names=options.state?options.state.split(','):await driver.evaluate(()=>window.lab.names)
    for(const picture of backs){
      if(picture)await driver.evaluate(putBehind,pathToFileURL(resolve(picture)).href)
      const behind=backs.length>1?'-'+basename(picture,'.png'):''
      for(const name of names){
        const found=await driver.evaluate(name=>window.lab.show(name),name)
        writeFileSync(join(out,name+'-'+size+behind+'.png'),await driver.screenshot())
        bad+=found.length
        console.log((name+' '+size+behind).padEnd(28)+(found.join(', ')||'ok'))
      }
    }
  }
  if('cost' in options){
    console.log(JSON.stringify(await driver.evaluate(()=>window.lab.cost())))
    console.log('map ms',JSON.stringify(await driver.evaluate(()=>window.lab.mapCost())),
      'opened',JSON.stringify(await driver.evaluate(()=>window.lab.opened)))
  }
  for(const issue of driver.issues)console.log(issue.kind+': '+issue.text.slice(0,300))
}finally{await driver.close()}
process.exit(bad||driver.issues.some(i=>i.kind==='page')?1:0)
