// Command line of the tour, see tour.mjs.
export const tourUsage=groups=>`Usage: node tools/e2e/tour.mjs <game.html> [options]
  --browser=firefox    firefox or chrome
  --only=tank,boat     these chapters alone, one after the other in one browser
  --strict             a feature that is missing counts as a failure
  --out=dir            pictures and the result, tools/e2e/out/tour-<browser> by default
  --w=1879 --h=922     size of the browser window's content
Chapters, in the three groups that play at the same time without --only:
${groups.map(names=>'  '+names.join(' ')).join('\n')}`

export function readTourOptions(argv,known){
  const options={browser:'firefox',only:null,out:'',width:1879,height:922,file:'',part:null,strict:false}
  for(const argument of argv){
    if(argument==='--strict'){options.strict=true;continue}
    if(!argument.startsWith('--')){
      if(options.file)throw Error('Only one game file can be tested at a time')
      options.file=argument
      continue
    }
    const [,name,value]=argument.match(/^--(\w+)=(.+)$/)??[]
    if(name==='browser'&&['firefox','chrome'].includes(value))options.browser=value
    else if(name==='out')options.out=value
    else if(name==='part')options.part=whole(value,0,9)
    else if(name==='w')options.width=whole(value,640,4096)
    else if(name==='h')options.height=whole(value,360,2400)
    else if(name==='only')options.only=pickChapters(value,known)
    else throw Error('Unknown option '+argument)
  }
  if(!options.file)throw Error('Give the path of the game file')
  return options
}
function pickChapters(text,known){
  const names=text.split(',').filter(Boolean),wrong=names.filter(name=>!known.includes(name))
  if(!names.length||wrong.length)throw Error('No chapter '+(wrong.join(', ')||'given')+'. Use '+known.join(', '))
  return [...new Set(names)]
}
function whole(text,low,high){
  const value=Number(text)
  if(!Number.isInteger(value)||value<low||value>high)throw Error(text+' is not a number from '+low+' to '+high)
  return value
}
