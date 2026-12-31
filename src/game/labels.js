import {areaNames} from './areas/names.js'

// Small block lettering for the instrument casing and district signs. Build a
// single monochrome mask so lettering stays attached to individual wall panels.
const alphabet={
  A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',
  E:'1f10101e10101f',F:'1f10101e101010',G:'0f10101711110e',H:'1111111f111111',
  I:'0e04040404040e',J:'0702020202120c',K:'11121418141211',L:'1010101010101f',
  M:'111b1515111111',N:'11191915131311',O:'0e11111111110e',P:'1e11111e101010',
  Q:'0e11111115120d',R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',
  U:'1111111111110e',V:'111111110a0a04',W:'1111111515150a',X:'11110a040a1111',
  Y:'11110a04040404',Z:'1f01020408101f','/':'01010204081010','-':'0000001f000000',
  '0':'0e11131519110e','1':'040c040404040e','2':'0e11010204081f','3':'1e01010e01011e',
  '4':'02060a121f0202','5':'1f10101e01011e','6':'0e10101e11110e','7':'1f010204080808',
  '8':'0e11110e11110e','9':'0e11110f01010e','+':'0004041f040400'
}
export const businesses=['LUMEN','NORTH','HELIX','ATLAS','LEVEL','MERIT','CROWN','MIRA','PORT','SOLAR','HOTEL','HAVEN']
export const streets=['BAY ST','PINE ST','PEARL ST','PARK ST','BROAD ST','21 ST','28 ST','34 ST','42 ST']
export const avenues=['WEST AV','9 AV','8 AV','7 AV','6 AV','5 AV','LEX AV','2 AV','EAST AV']
const plates=['LFG-3814','JZT-6527','KGA-5931','HDX-8847','HLF-0376','JLB-3208',
  'KDK-8052','JAG-7025','HEC-4362','KUX-1638','LPN-7726','LGZ-4783']
// Keep all existing sign, plate and instrument indices stable. Northbank
// street names run south to north, and avenues run west to east.
export const northStreets=['TIDE ST','LINDEN ST','FERRY ST','ORCHARD ST','UNION ST']
export const northAvenues=['WATER AV','CEDAR AV','BELL AV','BRIDGE AV','CIVIC AV','QUAY AV','REEF AV']
// The streets of the new shores, only for the map: signs would need a line of the
// mask each. A list follows the lines of the lattice from the one given first,
// [those along z from west to east, those along x from north to south], also for
// lines that have no street yet.
export const shoreStreets={
  west:[{first:-14,names:['Tunnel Rd','Siding Ln','Ironworks Rd','Shunter Ln','Tally Ln','West Quay Rd']},
    {first:-9,names:['Rampart Rd','Sentry Ln','Muster Ln','Parade Rd','Barrack Ln','Armory Ln','Gatehouse Rd','Rope Ln','Winch Ln','Crane Ln',
      'Weighbridge Rd','Pallet Ln','Boundary Rd','Flange Ln','Boiler Ln','Furnace Rd','Valve Ln','Flare Ln','Cinder Dam Rd']}],
  east:[{first:9,names:['East Quay Rd','Wick Ln','Paper Ln','Lantern Rd','Kite Ln','Hillfoot Rd']},
    {first:-9,names:['Pylon Rd','Relay Ln','Fuse Ln','Turbine Rd','Coil Ln','Switch Ln','Dynamo Rd','Tea Ln','Gate St','Silk Ln',
      'Drum Ln','Plum Ln','Market Rd','Carousel Ln','Candy Ln','Boardwalk Rd','Gull Ln','Shell Ln','Pier Dam Rd']}],
  south:[{first:-5,names:['Hangar Rd','Rivet Ln','Windsock Ln','Beacon Ln','Baggage Ln','Meadow Ln','Terminal Rd','Layover Ln','Cargo Ln','Fuel Ln','Tower Rd']},
    {first:9,names:['Perimeter Rd','Arrivals Ln','Apron Rd','Runway Rd','Threshold Ln','South Fence Rd']}],
  hills:[{first:-5,names:['Alder Av','Aster Ln','Briar Av','Bracken Ln','Clover Av','Daisy Ln','Dam Av','Elder Ln','Foxglove Av','Heather Ln','Juniper Av','Laurel Ln','Maple Av']},
    {first:-20,names:['Ridge St','Birch St','Willow St','Hazel St','Shore St']}]
}
const northSigns=[
  'NORTHBANK','NORTHBANK GENERAL','UNION HOSPITAL','HOSPITAL','EMERGENCY','URGENT CARE','IMAGING','PHARMACY',
  'QUAY MARKET','HARBOR FOODS','FRESH','BAKERY','CAFE','BOOKS','CYCLE','DELI','FERRY HOUSE',
  'PUBLIC LIBRARY','LINDEN SCHOOL','PALACE','CIVIC HALL','STUDIO','FLOWERS','GROCER',
  'TIDEWALK PARK','LINDEN GARDENS','FERRY COURTS','ORCHARD ROW',
  'GENERAL','UNION','MARKET','QUAY','HARBOR','FOODS','PUBLIC','LIBRARY','LINDEN','SCHOOL','CIVIC','HALL'
]
// Petrol stations: invented brands, what they sell and for how much.
const petrolSigns=['TIDEFUEL','KITTIWAKE','REDSHANK','FUEL','REGULAR','SUPER','DIESEL','AIR WATER','SHOP','COFFEE','ICE','OPEN',
  '3-59','4-19','3-95','0-00','46-20','1','2','3','4']
const known=[...businesses,'FL-04','////','K-04','CAUTION',...streets,...avenues,'TAXI','ONE WAY',...plates,
  ...northStreets,...northAvenues,...northSigns,...petrolSigns]
// One line of the mask each. No graphics card has to take more than 512.
export const inscriptions=[...known,...new Set(Object.values(areaNames).flat().filter(a=>!known.includes(a)))]
export function lettering(){
  const width=384, height=inscriptions.length*32
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas')
    canvas.width=width
    canvas.height=height
    const c=canvas.getContext('2d')
    if(c){
      c.fillStyle='#000'
      c.fillRect(0,0,width,height)
      c.font='800 32px Ubuntu, Arial, sans-serif'
      c.fillStyle='#fff'
      for(const [i,text] of inscriptions.entries()){
        c.save()
        c.translate(0,i*32+4)
        c.scale(width/c.measureText(text).width,-1)
        c.fillText(text,0,0)
        c.restore()
      }
      return c.getImageData(0,0,width,height)
    }
  }
  const data=new Uint8Array(width*height*4)
  for(const [index,text] of inscriptions.entries()){
    const len=text.length*7-2
    for(let i=0;i<text.length;i++){
      const rows=alphabet[text[i]]
      if(!rows)continue
      for(let y=0;y<7;y++) {
        const bits=parseInt(rows.slice(y*2,y*2+2),16)
        for(let x=0;x<5;x++)if(bits&(16>>x)){
          const start=Math.floor((i*7+x)*width/len), end=Math.floor((i*7+x+1)*width/len)
          const b=index*32+2+(6-y)*4
          for(let t=b;t<b+4;t++)data.fill(255,4*(width*t+start),4*(width*t+end))
        }
      }
    }
  }
  return {data,width,height}
}

