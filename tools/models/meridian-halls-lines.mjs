// A point on a broken line, t corners from its start. Unlike a look into the list it can
// be asked between two corners, which sheet() does to find out which way a surface looks.
export function between(line,t){
  const i=Math.max(0,Math.min(line.length-2,Math.floor(t))),f=t-i
  return line[i].map((x,n)=>x+(line[i+1][n]-x)*f)
}
