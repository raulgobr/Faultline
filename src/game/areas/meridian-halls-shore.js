// The lake in the park of Meridian and the ways around it, for the builder
// (meridian-halls-squares.js) and the models. In the frame of the park.
// Distance of the shore from the middle of the lake in the direction a, where a runs
// from +x to -z.
export const shoreAt=a=>17+3.6*Math.sin(2*a+.6)+2.2*Math.sin(3*a-1.1)+.9*Math.sin(5*a+.3)
// Centre lines of the winding ways, from edge to edge.
export const WAYS=[
  [[-43,0],[-33,3],[-27,-9],[-21,-20],[-8,-25],[7,-24],[19,-22],[27,-12],[33,2],[43,0]],
  [[0,43],[3,34],[-5,27],[-17,25],[-26,16],[-29,4],[-27,-9]],
  [[3,34],[14,29],[24,23],[30,12],[33,2]],[[0,-43],[2,-33],[7,-24]],[[-43,-43],[-31,-34],[-21,-20]],[[43,43],[34,33],[24,23]]
]
