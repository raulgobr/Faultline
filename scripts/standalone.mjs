// Make a browser-ready file that can run from disk without a network or server.
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs'
import { artFiles, pbrFiles } from '../src/render/art.js'

const text = path => readFileSync(path,'utf8')
function dataUrl(path) {
  const ext=path.split('.').pop()
  const mime={webp:'image/webp',ttf:'font/ttf',svg:'image/svg+xml'}[ext]
  if(!mime)throw new Error('Unsupported asset '+path)
  return 'data:'+mime+';base64,'+readFileSync('dist/'+path).toString('base64')
}
const pictures=[...Object.values(artFiles),...pbrFiles.filter(name=>existsSync('dist/art/'+name+'.webp'))]
const images=Object.fromEntries(pictures.map(name=>[name,dataUrl('art/'+name+'.webp')]))
const licenses=[
  ['Three.js','node_modules/three/LICENSE'],
  ['Rapier','node_modules/@dimforge/rapier3d-simd-compat/LICENSE'],
  ['Ubuntu Sans and Ubuntu Sans Mono','public/fonts/LICENSE.txt']
].map(([title,file])=>title+'\n'+text(file)).join('\n\n')
writeFileSync('dist/NOTICES.txt',licenses)
const html=text('dist/index.html')
  .replace('<link rel="icon" type="image/svg+xml" href="./favicon.svg">',()=>'<link rel="icon" href="'+dataUrl('favicon.svg')+'">')
  .replace(/<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+)">/,(_,css)=>{
    const style=text('dist/'+css).replace(/url\(\.\.\/([^)]+)\)/g,(_,name)=>'url('+dataUrl(name)+')')
    return '<style>'+style+'</style>'
  })
  .replace(/<script type="module" crossorigin src="\.\/(assets\/[^"]+)"><\/script>/,(_,js)=>{
    const code=text('dist/'+js).replaceAll('</script','<\\/script')
    return '<script type="application/json" id="texture-files">'+JSON.stringify(images)+'</script>\n'
      +'<script type="module">'+code+'</script>\n'
      +'<script id="third-party-notices" type="text/plain">'+licenses+'</script>'
  })
if(html.includes('crossorigin src=')||html.includes('rel="stylesheet"')||!html.includes('texture-files'))throw Error('Incomplete standalone build')
// A local player may reopen the game during a build.
const next='Faultline.'+process.pid+'.tmp'
writeFileSync(next,html)
renameSync(next,'Faultline.html')
console.log('Wrote Faultline.html ('+(Buffer.byteLength(html)/1e6).toFixed(1)+' MB)')

