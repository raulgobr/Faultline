// KIT: small true-size pieces for every modeller. Read only this list.
//
// Every piece returns [[finish, Mesh], ...] in metres:   parts.push(...kit.bolt({at:[x,y,z],out:[0,1,0],r:.012}))
// FRAME  A piece is modelled facing +Z, top +Y, width along X. Pieces for a wall have their back at z=0 and are centred;
//        things that stand have their foot at y=0; things that hang have their hook at the origin (each line says so).
// EVERY piece also takes  at:[x,y,z], out:[x,y,z] (where its front looks; axis is the same), up:[x,y,z] (where its top points),
//        yaw, pitch, roll (radians, before out), scale (number or [x,y,z]), finish (main material), n (sides of round things).
//
// HELPERS place(parts,{at,out,up,yaw,pitch,roll,scale})  mirror(parts) = the other side (x -> -x)  both(parts) = with the original
//        row(parts,n,step|[dx,dy,dz],{centre})  ring(parts,n,{axis,from,to}) around +Z or [0,1,0]
//        along(path,parts,step,{ends}) path of [x,y,z] = upright with x along the path, [x,y,z,nx,ny,nz] = facing the normal
//        gather(parts) one mesh per finish  count(parts) triangles  bounds(parts) {p,s}
// PATHS  bend(points,r,n) rounds the corners  curve(points,n,closed) smooth through points  sag(a,b,drop,n) hanging  arc(r,from,to,n,[x,y,z])
// SOLIDS (single meshes, not lists) plate(outline,{z0,z1,bevel,holes,back}) extrudes any outline [[x,y],...] with a rounded front edge
//        border(outer,inner,{z0,z1,bevel}) frame  well(outline,{z,depth}) sunk tray  pane(outline,{z,inset}) glass or mirror in a frame, not blackened by baked shade
//        rect(w,h,r,n,x,y), circle(r,n,x,y), oval(w,h,e,n,x,y) outlines
//        spin([[r,y],...],n) lathe standing on Y  turn([[r,z],...],n) lathe facing +Z  disc(r,z0,z1,n)  ball(r)  bowl(r,depth,n)  dome(r,height,n)
//        cup(w,h,d,{e,p}) moulded housing with its mouth at z=0   tubeMesh(path,r|t=>r,{n,closed,caps:true|false|'round',flat,normal})  bar(a,b,r,n)  box(w,h,d,[x,y,z],bevel)
//
// FASTENERS (kit-fasteners)
//   bolt({r=.01,h,washer=true}) hexagon   screw({r=.005,drive:'cross'|'slot'|'hex'|'none'})   rivet({r=.006})
//   rivetRow({from,to|path,step=.05,r,out})   weld({from,to|path,r=.005,step,out})
//   hinge({kind:'door'|'heavy'|'tailgate',h,leaf,r}) pin along Y   latch({w=.045,h=.13}) toggle   padlock({w=.05,open}) hook at origin
//   grabHandle({w=.24,r=.009,stand=.05,feet,grip})   ladder({h=3,w=.42,step=.28,stand=.16,cage}) foot at origin, wall at z=0
//   stepPlate({w=.4,d=.14,t=.03,studs,brackets}) tread at y=0, back at z=0
// PIPES (kit-pipes)
//   tube({path|from,to,r=.02,bend,caps})   pipe({path|from,to,r=.05,bend,flanges=true,joints=0})   flange({r=.05,R,t,bolts=6})
//   valveWheel({r=.09,spokes=4,body=true})   hose({path|from,to,drop=.1,r=.025,ribs,ends=true,fitting})   cable({path|from,to,drop=.05,r=.004,plugs})
//   cableTray({l=2,w=.2,h=.05,cables=5,hangers=0}) along X   clamp({r=.025,w,stand}) around a pipe along Y, wall at z=0
// PANELS (kit-panels), centred, dark behind
//   louvre({w=.6,h=.4,blades,d=.03,frame=.028})   meshGrille({w=.5,h=.2,pitch=.022,r=.0018,diagonal,frame=.012,d,dark,rim})
//   slats({w=.4,h=.12,bars,t,d,upright,frame})   perforated({w=.4,h=.25,pitch=.02,r,open=false})
//   fan({r=.2,blades=7,guard:'rings'|'bars'|false,d,square,frame})
// LAMPS (kit-lamps), lit:true = always shining; leave it off where a glowing part switches
//   headlamp({r=.09,depth,cover,bezel})   ledHeadlamp({w=.34,h=.12,d=.07,modules=3,strip,corner})
//   tailLamp({w=.3,h=.13,d=.035,segments:[[finish,share],...],ribs})   markerLamp({w=.1,h=.038,d})   workLamp({w=.11,h=.11,d,cells:[3,3],bracket})
//   beacon({r=.06,h=.12,finish}) stands on y=0   wallLamp({kind:'bulkhead'|'lantern'|'barn'|'updown',size,lit})
// VEHICLES (kit-vehicle), front of a car is -Z, painted parts are finish OWN
//   wingMirror({kind:'car'|'truck',w,h,blinker}) right side, mount at the origin (x=0), glass to +Z   wiper({l=.55,arm=.46}) pivot at origin, arm along +X, glass z=0
//   antenna({kind:'car'|'radio',h,lean}) stands on y=0   fin({l=.16,h=.058,w=.05}) on y=0, low end to -Z   camera({kind:'bullet'|'dome'|'car',tilt})
//   sensor({r=.0115})   plateFrame({w=.34,h=.165,blank,lamp})   badge({r=.032,enamel})   fuelCap({kind:'flap'|'cap'|'tank',r,square})
//   mudFlap({w=.45,h=.42,bend,bolts}) hangs from y=0   exhaust({l=1.3,r=.026,can:[w,h,l],tip,twin}) opening at the origin to +Z
//   exhaustStack({h=1.7,r=.055,shield}) stands on y=0
// GEAR (kit-gear)
//   towHook({kind:'hook'|'eye'|'ball'|'pintle',w})   shackle({w=.05,r}) hangs from its pin at the origin   chain({from,to,drop=.08|path,r=.004})
//   winch({w=.52,rope,hook}) on y=0, rope to +Z   jerryCan({h=.47})   toolBox({w=.6,h=.36,d=.34,latches,tread}) back at z=0, foot at y=0
//   extinguisher({h=.5,bracket}) foot at y=0   spareHolder({r=.17,stand=.12,arms=3}) on a wall z=0
// BUILDINGS (kit-building)
//   railing({l=2.4,h=1.05,kind:'bars'|'rails'|'glass'|'mesh',posts=1.2,feet}) along X, foot at y=0
//   stairs({w=1,count=8,rise=.175,run=.27,kind:'steel'|'concrete'|'wood',rails=0|1|2}) first step at the origin, climbs towards -Z
//   chainLink({w=2.4,h=1.8,pitch=.075,barbed}) foot at y=0   gutter({l=3,r=.062,brackets,ends}) along X, rim at y=0, wall at z=0
//   downpipe({h=3,r=.04,neck=.12,shoe,hopper}) foot at the origin, wall at z=0   dish({r=.36,tilt}) on a wall   awningArm({l=1.4,open=1,side}) on a wall
// WINDOWS, DOORS (kit-openings), back at z=0, front +Z
//   windowFrame({w=1.1,h=1.6,kind:'sash'|'casement'|'fixed',bars:[2,1],sill,d=.1,f=.055,lift,glass,stone}) centred on the opening, glass included
//   doorLeaf({w=.92,h=2.08,style:'panel'|'glazed'|'steel'|'plank',handle:'lever'|'knob'|'pull'|'bar',side,frame,slot,metal,casing}) foot at the origin
//   doorCloser({w=.26,side})   letterBox({kind:'slot'|'box'|'bank',w,columns,rows})   intercom({rows=5,columns=1,camera})
// SERVICES (kit-plant)
//   airConditioner({kind:'split'|'window',w,h,d}) on a wall   roofFan({kind:'mushroom'|'turbine'|'box',r=.32,h}) on y=0
//   duct({path:[[x,y,z],...],w=.5,h=.35,joint=1.1,round,up,caps}) mitred corners, flanges   solarPanel({w=1,h=1.65,cells:[6,10],tilt=.95,stand}) foot at y=0
//   tap({kind:'garden'|'hydrant'}) wall / foot at y=0   meterBox({kind:'electric'|'gas',w,h,d}) on a wall
// GOODS, QUAY (kit-goods), foot at y=0 unless it hangs
//   crate({w=.7,h=.5,d=.5,slats,brace,lid})   drum({kind:'steel'|'plastic'|'keg',h,r,dents})   tarpaulin({w=2,h=1,d=3,drop,folds,ropes}) over a load
//   sandbag({w=.52,d=.29,h=.15,tie,seed})   ropeCoil({r=.24,turns=4,layers=3,t})   lifeRing({r=.36}) centred, faces +Z
//   fender({kind:'long'|'ball'|'tyre',r,h,rope}) hangs from the origin   bollard({kind:'street'|'dock'|'steel',h})   cleat({l=.3}) horns along X
//   anchor({kind:'admiralty'|'stockless',h=1}) hangs from the origin
// MACHINES (kit-machine)
//   gauge({r=.04,value,ticks,light,needle})   switchPanel({columns=6,rows=2,step=.028,seed})   airVent({kind:'round'|'rect',r=.035,w,h,rim})
//   hatch({kind:'round'|'square',r=.3,dogs,handle})   accessPanel({w=.3,h=.2,r,screws=.09,gills}) flush   periscope({w=.2,h=.1,d=.13}) on y=0
//   towCable({path|from,to,drop,r=.013,eyes})   tool({kind:'shovel'|'axe'|'pick'|'crowbar'|'hammer',l,straps}) along X, lying on z=0
//   pitot({l=.26,h=.09}) and bladeAerial({h=.24}) on y=0, flying to -Z   navLight({l=.09,finish}) on z=0, long axis Y
//   porthole({r=.17,dogs=4,glass})   ventCowl({r=.14,h=.75,mouth}) on y=0, mouth to +Z   radar({w=1.3}) on y=0   raftCanister({l=1.25}) on y=0, along X
//   gateValve({r=.08,wheel}) in a pipe along X   insulator({h=.4,r,sheds}) on y=0   coolingFins({w=.8,h=1,d=.25,fins,headers}) on a wall
// ROOMS, ROOFS, PAVEMENTS (kit-room)
//   radiator({kind:'panel'|'column',w=.9,h=.55}) foot y=0, wall z=0   wallPlate({kind:'socket'|'switch'|'double'|'data',w=.08})
//   ceilingUnit({kind:'smoke'|'sprinkler'|'speaker'}) and stripLight({l=1.2,tubes=2,guard,lit}) hang down from y=0
//   hoseReel({r=.27})   clock({r=.15,hour,minute})   signBracket({l=.8}) on a wall
//   ventPipe({kind:'pipe'|'hood'|'chimney',r,h})   yagi({l=1.1,rods,h=1.6})   skylight({kind:'dome'|'pitched',w=1,d=1,h=.35}) on a roof y=0
//   rollerShutter({w=2.4,h=2.5,open,box}) foot at the origin, back z=0   cover({kind:'manhole'|'gully'|'valve',r}) in the pavement y=0
//   bin({kind:'slats'|'hood'|'wheelie',h})   bench({l=1.7,slats,arms}) on y=0
export * from './kit-core.mjs'
export * from './kit-fasteners.mjs'
export * from './kit-pipes.mjs'
export * from './kit-panels.mjs'
export * from './kit-lamps.mjs'
export * from './kit-vehicle.mjs'
export * from './kit-gear.mjs'
export * from './kit-building.mjs'
export * from './kit-openings.mjs'
export * from './kit-plant.mjs'
export * from './kit-goods.mjs'
export * from './kit-machine.mjs'
export * from './kit-room.mjs'
