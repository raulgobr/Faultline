// Rain on fires. What burns under the open sky dies down several times as fast
// in a downpour and hisses, see `steam` in effects-fire.js. A roof keeps a fire
// going, and so does the wreck that it burns in.
const HARD=4                  // times faster, on top of the ordinary pace
const AGAIN=2.5               // seconds until a fire looks up once more

export function quench(fire,arena){
  const {weather}=arena,rain=weather?.rain
  if(!rain)return 1
  if(!(arena.time<fire.lookUp)){
    fire.lookUp=arena.time+AGAIN
    fire.open=weather.reaches(fire.p)
  }
  return fire.open?1+HARD*rain*rain:1
}
