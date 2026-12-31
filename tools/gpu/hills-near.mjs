// The houses of Fernhill from the pavement and from their own front gardens,
// then a brick villa and the church.
const still=(name,eye,target,fov=62)=>({shot:name,eye,target,fov})
export const hillsnear=Object.assign([
  {tick:4},
  still('cottage',[-254.4,1.75,-958.5],[-257.4,2.1,-968]),still('colonial',[-224.5,1.75,-958],[-227.5,2.9,-968],66),
  still('ranch',[-194,1.75,-958.5],[-198.5,1.9,-967.5]),still('bungalow',[-134.6,1.75,-959],[-138.6,2.3,-967.5]),
  still('farmhouse',[-74.6,1.75,-958],[-78.6,2.9,-967],66),
  still('porch',[-258.6,1.75,-963.4],[-259.6,1.5,-968]),still('door',[-255.2,1.7,-964.3],[-256.2,1.35,-968],58),
  still('window',[-226.6,1.7,-965.2],[-228.4,1.75,-968.2],58),still('roof',[-190,5.4,-960.5],[-198,3.2,-967.5],54),
  still('garage',[-247.6,1.7,-961],[-250.4,1.7,-969.5],62),still('back',[-262,1.8,-984],[-258,2.2,-975.5],66),
  still('gable',[-267.5,1.75,-964],[-262.9,2.4,-971.5],66),
  still('yard',[-247.5,1.75,-981.5],[-259,1,-977],68),
  still('villa',[-212.8,1.75,-904.6],[-216.6,3.1,-914.5],68),still('glassroom',[-209.6,1.75,-932.6],[-215.4,1.6,-925],64),
  still('church',[37.5,1.75,-897.5],[31,7,-912],72),still('portal',[33.2,1.75,-905.4],[30.8,1.9,-912],60),still('nave',[44.5,1.75,-917.5],[35.8,2.7,-926],66)
],{areas:['hills']})
