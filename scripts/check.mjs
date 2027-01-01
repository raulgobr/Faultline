// Use Node's normal test runner for isolation, timeouts and the exit status.
// The same module serves as its reporter, so no test output needs a log file.
import {spawnSync} from 'node:child_process'
import {statSync} from 'node:fs'
import {relative,resolve} from 'node:path'

if(process.argv[1] && resolve(process.argv[1])===import.meta.filename){
  const files=process.argv.slice(2)
  const all=files.length===1 && files[0]==='--all'
  const invalid=files.find(file=>
    !/^(?!-)[\w./ -]+\.test\.[cm]?js$/.test(file) ||
    !statSync(file,{throwIfNoEntry:false})?.isFile()
  )
  if(!all && (!files.length || invalid!==undefined)){
    if(invalid!==undefined)console.error('Expected an existing test file, got',JSON.stringify(invalid.slice(0,120)))
    console.error('Usage: node scripts/check.mjs test/name.test.js [...] | --all')
    process.exit(2)
  }
  // Keep the memory, isolation and timeout settings in one place (package.json).
  const [runner,...args]=process.env.npm_execpath?[process.execPath,process.env.npm_execpath]:['npm']
  const result=spawnSync(runner,[...args,'--silent','test','--',
    '--test-reporter='+import.meta.url,...(all?[]:files)
  ],{stdio:'inherit'})
  if(result.error)console.error(result.error.message)
  process.exitCode=result.status??1
}

const brief=value=>String(value).slice(0,220).replace(/[\s\x00-\x1f]+/g,' ').trim()

export default async function* report(source){
  let failures=0,startupError,files=0
  const totals={}
  for await(const {type,data} of source){
    // Syntax and import failures can reach stderr before any test starts.
    if(type==='test:stderr' && data.file && /^\w*Error\b/.test(data.message.slice(0,80))){
      startupError={file:resolve(data.file),message:brief(data.message)}
    }
    if((type==='test:pass'||type==='test:fail') && data.file &&
       (data.name===data.file||data.name===relative(process.cwd(),data.file)))files++
    if(type==='test:fail' && data.todo===undefined && ++failures<=5){
      const location=data.file ? relative(process.cwd(),data.file) : ''
      const line=data.line ? ':'+data.line : ''
      const name=data.name===data.file || data.name===location ? '' : ' '+brief(data.name)
      let reason=data.details?.error?.message??'test failed'
      if(reason==='test failed' && startupError && startupError.file===data.file)reason=startupError.message
      yield `FAIL ${brief(location)}${line}${name} — ${brief(reason)}\n`
    }
    // Keep only the runner's totals, including on earlier Node 22 releases.
    if(type==='test:diagnostic' && data.nesting===0){
      const match=/^(tests|pass|fail|cancelled|skipped|todo|duration_ms) (\d+(?:\.\d+)?)$/.exec(data.message)
      if(match)totals[match[1]]=Number(match[2])
    }
  }
  if(failures>5)yield `${failures-5} further failure reports omitted.\n`
  if(!totals.tests){
    process.exitCode=1
    yield 'No test results reported.\n'
    return
  }
  const {tests,pass,fail,cancelled,skipped,todo,duration_ms}=totals
  const unit=files===tests?'files (no individual results)':'tests'
  yield `${tests} ${unit}, ${pass} passed, ${fail} failed, ${cancelled} cancelled, ${skipped} skipped, ${todo} todo (${(duration_ms/1000).toFixed(2)}s)\n`
}
