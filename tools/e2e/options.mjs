import {limitNames} from './report.mjs'

export const usage=`Usage: node tools/e2e/play.mjs <game.html> [options]
  --browser=both       firefox, chrome or both
  --seconds=45         seconds in which frame rates are measured. The whole visit takes
                       about three minutes longer
  --w=1879 --h=922     size of the browser window's content
  --out=dir            pictures and result.json, tools/e2e/out/latest by default
  --save=file.json     also write the numbers to this file
  --max-<limit>=N      fail above N. Limits per phase, in ms or frames:
                       median p95 p99 worst over16 over33 long work cpu
                       Limits per run: load restart (ms), heap growth (MB)
                       Add a phase to limit only that one: --max-p95.collapse=30
Phases: street collapse fight forest airport

Frame times only mean something on a quiet machine. The visit needs 0.17 or later:
rate.mjs plays the same scenes in an older build as well. To judge a build against
another one since then, record both right after each other and compare them:
  out=$(mktemp -d) || exit 1
  node tools/e2e/play.mjs old.html --browser=firefox --out="$out/old"
  node tools/e2e/play.mjs Faultline.html --browser=firefox --out="$out/new"
  node tools/e2e/compare.mjs "$out/old/result.json" "$out/new/result.json"`
const browsers=['firefox','chrome','both']
const numbers={seconds:[20,600],w:[640,4096],h:[360,2400]}

export function parseOptions(argv){
  const options={browser:'both',seconds:45,w:1879,h:922,out:'',save:'',file:'',limits:{}}
  for(const argument of argv){
    if(!argument.startsWith('--')){
      if(options.file)throw Error('Only one game file can be tested at a time')
      options.file=argument
      continue
    }
    const [,name,value]=argument.match(/^--([^=]+)=?(.*)$/)??[]
    if(name?.startsWith('max-'))options.limits[limitKey(name.slice(4))]=number(name,value,[0,Infinity])
    else if(numbers[name])options[name]=number(name,value,numbers[name])
    else if(name==='browser'){
      if(!browsers.includes(value))throw Error('--browser must be '+browsers.join(', '))
      options.browser=value
    }else if((name==='out'||name==='save')&&value)options[name]=value
    else throw Error('Unknown option '+argument)
  }
  if(!options.file)throw Error('Give the path of the game file')
  return options
}
function number(name,text,[low,high]){
  const value=Number(text)
  if(text===''||!(value>=low&&value<=high))throw Error('--'+name+' needs a number'+(high<Infinity?' from '+low+' to '+high:''))
  return value
}
function limitKey(key){
  if(!limitNames.includes(key.split('.')[0]))throw Error('Unknown limit '+key+'. Use '+limitNames.join(', '))
  return key
}
