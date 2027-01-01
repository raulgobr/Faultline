// Where the animals that live with people are: pastures around Goldfield, meadows
// with bells below Highmoor, a hen yard, and the pets of three districts.
//
// A pasture is a rectangle. With `rails` its fence is ours, otherwise the farm has
// built one. terrain.js makes those with rails grass, and no tree stands on them. `gate` is a side (n, e, s, w) and the place along it. `herds` are lists
// of a kind, a number and what is special about them.
const area=(left,right,top,bottom)=>({left,right,top,bottom})
export const PASTURES=[
  // In the farm town, behind the fences of the farms.
  {id:'dairy',...area(797,898,-1163,-1106),trough:[846,-1110],gate:['s',852],herds:[['cow',15,{coats:[0]}]]},
  {id:'paddock',...area(700,771,-1162,-1130),trough:[716,-1133.4],gate:['s',712],herds:[['horse',7]]},
  {id:'henyard',...area(628,662,-1096,-1068),gate:['e',-1080],herds:[['hen',9]],tight:true},
  {id:'fold',...area(646,768,-928,-906),trough:[704,-923],gate:['n',700],herds:[['sheep',22]]},
  // Out in the country, with fences of split rails.
  {id:'north',...area(712,812,-1318,-1214),rails:true,trough:[744,-1220],gate:['s',764],herds:[['cow',21,{coats:[0,0,0,1]}]]},
  {id:'ridge',...area(490,584,-980,-924),rails:true,trough:[577,-962],gate:['e',-944],herds:[['sheep',30]],dog:true},
  {id:'south',...area(612,758,-858,-804),rails:true,trough:[690,-851],gate:['n',704],herds:[['horse',5],['goat',5]]},
  // The meadows on both sides of the road from Fernhill up to Highmoor.
  {id:'alm',...area(206,312,-1306,-1214),rails:true,trough:[222,-1238],gate:['w',-1232],herds:[['cow',14,{coats:[1],bells:true}],['goat',9]]},
  {id:'alp',...area(44,134,-1292,-1224),rails:true,trough:[76,-1236],gate:['s',92],herds:[['cow',10,{coats:[1],bells:true}]]},
  {id:'slope',...area(1060,1150,-1006,-926),rails:true,trough:[1070,-966],gate:['w',-974],herds:[['sheep',28]]},
  // Hens that somebody lets run about.
  {id:'yard',...area(716,735,-1056,-1039),herds:[['hen',20],['rooster',1]],tight:true},
  {id:'camp',...area(-800,-780,-1060,-1042),herds:[['hen',9],['rooster',1]],tight:true},
  // Those that fly: a pen in the freight hall of the airport. It has no gate that stands
  // open, its panels come from areas/cargo-stock.js.
  {id:'freight',...area(-384,-366,663.6,672.6),trough:[-375,671.7],gate:['s',0],herds:[['horse',3],['goat',4]]}
]
// Pets: the middle of a district, how far around it they live, and who.
export const HOMES=[
  {id:'fernhill',x:60,z:-1000,wide:250,deep:110,dogs:['labrador','terrier','labrador','terrier','labrador'],cats:4,leads:3},
  {id:'lantern',x:640,z:0,wide:110,deep:140,dogs:['terrier','labrador'],cats:5,leads:3},
  {id:'pinewood',x:-868,z:-1060,wide:120,deep:100,dogs:['labrador','terrier'],cats:3,leads:1}
]
export const grazed=(x,z)=>PASTURES.some(a=>a.rails&&x>a.left&&x<a.right&&z>a.top&&z<a.bottom)
