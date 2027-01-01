// Some work can wait, so it is done in small slices beside the game: the colliders
// of the far shores, the relief on the map, the near shapes of the trees. Each of
// them keeps to a limit of its own, but in the first seconds all of them are at it,
// and together they would cost a picture half of its time. So they share one
// allowance a picture. Whoever asks when it is used up gets nothing until the next.
const SHARE=1.6       // milliseconds a picture for all of them

export const spare={
  // Where no pictures are drawn, as in most tests, everybody gets what they ask for.
  left:Infinity,
  from:0,
  begin(){this.left=SHARE},
  // Until when may a job go on that wants `wish` milliseconds? close() follows it.
  open(wish){
    this.from=performance.now()
    return this.from+Math.max(0,Math.min(wish,this.left))
  },
  close(){this.left-=performance.now()-this.from}
}
