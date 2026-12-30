export const pause=ms=>new Promise(done=>setTimeout(done,ms))

// Every wait in the tester has an end, so a frozen page cannot hang the run.
export function within(promise,ms,message){
  let timer
  const limit=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(message)),ms)})
  return Promise.race([promise,limit]).finally(()=>clearTimeout(timer))
}
