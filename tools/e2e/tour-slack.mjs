// With three programs for every thread the city runs at a third of its speed.
// All limits by the clock stretch with that, or a busy machine would look like
// a broken game. On a free machine this is 1.
import {availableParallelism,loadavg} from 'node:os'

export const slack=(load=loadavg()[0],threads=availableParallelism())=>Math.max(1,Math.min(4,load/threads*1.2))
export const clockIn=seconds=>Date.now()+seconds*1000*slack()
// Counts seconds of the city from `start` on, so a slow machine has as much time
// as a fast one. The clock only ends it when the city stands still.
export function cityClock(start,seconds){
  const end=clockIn(seconds*3+10)
  return now=>now-start>=seconds||Date.now()>end
}
