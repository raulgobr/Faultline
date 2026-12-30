// A test that is killed cannot clean up after itself, and a forgotten headless
// browser keeps gigabytes of memory. So a small shell waits beside the test. Its
// input closes when the test ends in any way, even by SIGKILL. Then it stops
// every process of that browser and deletes the throwaway profile.
import {spawn} from 'node:child_process'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

// All processes that a browser starts inherit this variable, whatever they are
// called, and no other program on the computer has it.
const mark='FAULTLINE_E2E_RUN'
const script=`read -r folder
cat >/dev/null
for process in /proc/[0-9]*; do
  if grep -qszxF "${mark}=$folder" "$process/environ"; then kill -9 "\${process#/proc/}"; fi
done
sleep 1
rm -rf -- "$folder"`

// Returns a private temporary folder and the environment to start a browser in.
export function guard(){
  const folder=mkdtempSync(join(tmpdir(),'faultline-e2e-'))
  // Its own session, so a signal to the whole group of the test spares it.
  const shell=spawn('/bin/sh',['-c',script],{detached:true,stdio:['pipe','ignore','ignore']})
  shell.stdin.write(folder+'\n')
  shell.unref()
  return {folder,env:{...process.env,TMPDIR:folder,[mark]:folder},release:()=>shell.stdin.end()}
}
