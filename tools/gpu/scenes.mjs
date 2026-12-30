// Named cameras and scripted events shared by every capture.
// Group: one fresh seeded city. Steps run in order.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
export const groups={
  city:[
    {tick:16},
    still('start',[3,66,96],[25.5,43.2,31.4],72,{gun:true}),
    still('street',[4.5,1.86,82],[-.8,3.8,40],60),
    still('avenue',[-3.2,2.4,105],[3,4,43],58),
    still('city',[6,87,135],[36,47,10],66),
    still('roofs',[2,89,108],[38,71,-13],58),
    still('skyline',[-60,70,190],[-260,55,420],62),
    still('harbor',[40,9,238],[-60,18,520],60),
    still('facade',[14.5,14,57],[28,17,46],55),
    still('lobby',[4,1.8,62],[13,3,50],62),
    still('plaza',[17,2.2,104],[33,3,78],62),
    still('canyon',[0,1.8,20],[1,22,-60],74),
    still('north',[56,15,-448],[35,15,-539],53),
    still('bridge',[-32,54,-258],[56,25,-353],53),
    still('market',[97.1,4.2,-507],[83,3.51,-519],56),
    still('crossing',[58,2,-336],[57,10,-426],61)
  ],
  tower:[
    {tick:16},
    {aim:[[3,66,96],[25.5,37.5,31.4]]},
    {tick:36,fire:36},
    still('tower-036',[3,66,96],[25.5,43,31.4],72),
    {tick:27},still('tower-063',[3,66,96],[25.5,43,31.4],72),
    {tick:37},still('tower-100',[3,66,96],[25.5,43,31.4],72),
    {tick:30},still('tower-130',[3,66,96],[25.5,43,31.4],72),
    {tick:24},still('tower-154',[3,66,96],[25.5,43,31.4],72),
    still('tower-154-close',[2,30,62],[26,36,34],66),
    {tick:26},still('tower-180',[3,66,96],[25.5,40,31.4],72),
    {tick:30},still('tower-210',[3,66,96],[25.5,36,31.4],72),
    still('tower-210-street',[-3,2.2,72],[24,22,28],78),
    {tick:30},still('tower-240',[3,66,96],[25.5,33,31.4],72),
    {tick:30},still('tower-270',[3,66,96],[25.5,30,31.4],72),
    still('tower-270-street',[-3,2.2,72],[24,16,28],78),
    {tick:30},still('tower-300',[3,66,96],[25.5,27,31.4],72),
    {tick:30},still('tower-330-street',[-3,2.2,72],[24,10,28],78),
    {tick:60},still('tower-390-street',[-3,2.2,72],[24,8,28],78),
    {tick:240},still('tower-630',[3,66,96],[25.5,24,31.4],72),
    still('tower-630-street',[-3,2.2,72],[24,6,28],78)
  ],
  // The same tower cut close to its roof. The front runs out of weight and
  // leaves a broken stump standing.
  partial:[
    {tick:16},
    {aim:[[3,66,96],[25.5,61,31.4]]},
    {tick:36,fire:36},
    {tick:44},still('partial-080',[3,66,96],[25.5,57,31.4],62),
    {tick:50},still('partial-130',[3,66,96],[25.5,57,31.4],62),
    {tick:50},still('partial-180',[3,66,96],[25.5,53,31.4],62),
    {tick:50},still('partial-230',[3,66,96],[25.5,48,31.4],62),
    still('partial-230-street',[-3,2.2,72],[24,34,28],78),
    {tick:270},still('partial-500',[3,66,96],[25.5,48,31.4],62),
    still('partial-500-street',[-3,2.2,72],[24,26,28],78)
  ],
  blast:[
    {tick:16},
    {aim:[[4,22,78],[26,20,44]]},
    {tick:16,fire:1},still('blast-016',[4,22,78],[26,20,44],66),
    {tick:6},still('blast-022',[4,22,78],[26,20,44],66),
    {tick:12},still('blast-034',[4,22,78],[26,20,44],66),
    {tick:30},still('blast-064',[4,22,78],[26,20,44],66),
    {tick:90},still('blast-154',[4,22,78],[26,20,44],66),
    still('blast-hole',[17,20,64],[27,20,50],58)
  ],
  meteor:[
    {tick:16},
    {aim:[[0,40,96],[0,0,30]]},
    {tick:70,fire:1,weapon:3},still('meteor-070',[-14,12,78],[0,1,30],66),
    {tick:20},still('meteor-090',[-14,12,78],[0,1,30],66),
    {tick:60},still('meteor-150',[-14,12,78],[0,1,30],66),
    {tick:240},still('meteor-390',[-14,12,78],[0,1,30],66)
  ],
  cars:[
    {tick:16},
    {eval:`(()=>{const c=run.arena.cars.filter(c=>c.p.distanceTo(vec(0,0,30))<70)[0];run.car=c;const p=c.p;
      run.camera.at=[p.x+6,2.4,p.z+7];return p.toArray()})()`},
    {near:'car'}
  ]
}
