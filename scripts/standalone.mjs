// Make a browser-ready file that can run from disk without a network or server.
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs'
import { artFiles, pbrFiles, peopleFiles, modelSets, modelFile } from '../src/render/art.js'

const text = path => readFileSync(path,'utf8')
function dataUrl(path) {
  const ext=path.split('.').pop()
  const mime={webp:'image/webp',ttf:'font/ttf',svg:'image/svg+xml'}[ext]
  if(!mime)throw new Error('Unsupported asset '+path)
  return 'data:'+mime+';base64,'+readFileSync('dist/'+path).toString('base64')
}
// Each picture gets an element of its own, so that the game can read and
// decode them one by one. See src/render/art.js.
const pictures=[...Object.values(artFiles),...pbrFiles].filter(name=>existsSync('dist/art/'+name+'.webp'))
const images=pictures.map(name=>'<script type="text/plain" id="art:'+name+'">'+
  readFileSync('dist/art/'+name+'.webp').toString('base64')+'</script>').join('\n')
// The people come as a list of models, one file with all of them, and pictures.
const cast=existsSync('src/assets/'+peopleFiles.json)&&JSON.parse(text('src/assets/'+peopleFiles.json))
const crowd=cast?[peopleFiles.json,peopleFiles.data,...cast.textures,...cast.relief??[]]:[]
const people=crowd.map(name=>'<script type="text/plain" id="art:'+name+'">'+
  readFileSync('src/assets/'+name).toString('base64')+'</script>').join('\n')
const models=modelSets.map(modelFile).filter(file=>existsSync('src/assets/'+file)).map(file=>'<script type="text/plain" id="art:'+file+'">'+
  readFileSync('src/assets/'+file).toString('base64')+'</script>').join('\n')
const licenses=[
  ['Three.js','node_modules/three/LICENSE'],
  ['Rapier','node_modules/@dimforge/rapier3d-simd-compat/LICENSE'],
  ['Ubuntu Sans and Ubuntu Sans Mono','public/fonts/LICENSE.txt']
].map(([title,file])=>title+'\n'+text(file)).join('\n\n')
writeFileSync('dist/NOTICES.txt',licenses)
let code=''
const html=text('dist/index.html')
  .replace('<link rel="icon" type="image/svg+xml" href="./favicon.svg">',()=>'<link rel="icon" href="'+dataUrl('favicon.svg')+'">')
  .replace(/<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+)">/,(_,css)=>{
    const style=text('dist/'+css).replace(/url\(\.\.\/([^)]+)\)/g,(_,name)=>'url('+dataUrl(name)+')')
    return '<style>'+style+'</style>'
  })
  // The game comes right after the page and starts before the browser has
  // read the pictures, so the menu is there at once.
  .replace(/<script type="module" crossorigin src="\.\/(assets\/[^"]+)"><\/script>\s*/,(_,js)=>{
    code=text('dist/'+js).replaceAll('</script','<\\/script')
    return ''
  })
  .replace('</body>',()=>'<script type="module" async>'+code+'</script>\n'+images+'\n'+people+'\n'+models+'\n'
    +'<script id="third-party-notices" type="text/plain">'+licenses+'</script>\n</body>')
if(html.includes('crossorigin src=')||html.includes('rel="stylesheet"')||!code||!html.includes('id="art:'))throw Error('Incomplete standalone build')
// A local player may reopen the game during a build.
const next='Faultline.'+process.pid+'.tmp'
writeFileSync(next,html)
renameSync(next,'Faultline.html')
console.log('Wrote Faultline.html ('+(Buffer.byteLength(html)/1e6).toFixed(1)+' MB)')

