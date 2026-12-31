// The streets of the shores by their line of the lattice: first those along z,
// then those along x. Fernhill names its lanes after trees.
export const streetNames={
  west:[{'-14':'RAMPART RD','-12':'DEPOT AV','-9':'DOCKSIDE AV'},
    {'-9':'BASTION ST','-6':'SENTRY ST','-3':'CABLE ST',1:'IRONSIDE ST',3:'ANCHOR ST',6:'FURNACE ST',9:'CINDER ST'}],
  east:[{9:'EASTSIDE AV',10:'LANTERN AV',11:'PAPER AV',12:'DYNAMO AV',13:'INK AV',14:'TERRACE RD'},
    {'-9':'TURBINE ST','-6':'COPPER ST','-3':'SPARK ST','-2':'SILK ST','-1':'LANTERN ST',0:'TEA ST',1:'PEPPER ST',2:'CANDLE ST',3:'GATE ST',
      6:'CARNIVAL ST',9:'BREAKER ST'}],
  south:[{'-5':'HANGAR RD',1:'ARRIVAL AV',5:'RUNWAY RD'},{9:'AIRPORT RD',11:'TERMINAL RD'}],
  hills:[{'-5':'ALDER LN','-3':'BIRCH LN','-1':'CEDAR LN',1:'HILL RD',3:'HAZEL LN',5:'MAPLE LN',7:'WILLOW LN'},
    {'-16':'SHORE RD','-17':'FERN ST','-18':'IVY ST','-19':'MOSS ST','-20':'RIDGE ST'}]
}

// The words on signs in the new districts, at most 25 capital letters each
// (A to Z, 0 to 9, space, - / +). One line per district, so that their builders
// stay out of each other's way. kit.sign() draws them.
export const areaNames={
  fort:['FORT CALDER','CALDER','COMMAND','HEADQUARTERS','MESS HALL','ALPHA HOUSE','BRAVO HOUSE','CEDAR HOUSE','DELTA HOUSE','HALL 1','HALL 2','HALL 3',
    'MAGAZINE 1','MAGAZINE 2','MAGAZINE 3','MAGAZINE 4','MAGAZINE 5','MAGAZINE 6','RESTRICTED AREA','MOTOR POOL','ALL VEHICLES STOP'],
  docks:['IRONSIDE DOCKS','IRONSIDE','TERNWAY','OSTERVIK','VESPERLINE','MERROWLINE','GREYHAVEN','SALTMARSH','CUSTOMS HOUSE','FISH MARKET',
    'MERROW + SONS','TIDEHOUSE','PELLAN STORES','TRUCKS ONLY','SLIPWAY 1'],
  refinery:['CINDER POINT','TIDEFUEL','WORKS FIRE BRIGADE','LIQUID GAS','NO SMOKING','DANGER GAS','HARD HATS','JETTY 1','JETTY 2',
    'TANK 11','TANK 12','TANK 13','TANK 21','TANK 22','T 31','T 32','T 33','T 34','TANK 41','TANK 42','TANK 43','TANK 44'],
  power:['DYNAMO FLATS','DYNAMO','FLATS','TURBINE HALL','BOILER HOUSE','CONTROL ROOM','WORKSHOP','SWITCHYARD','COAL PIER','COOLING WATER','GAS OIL',
    'DANGER','HIGH VOLTAGE','KEEP OUT','HARD HATS ONLY','NO SMOKING','VISITORS TO THE GATE','KEEP CLEAR OF THE CRANE'],
  oldtown:['LANTERN QUARTER','LANTERN LANE','OLD MARKET','TONIGHT','LATE SHOW','COURT','HOUSE','BREWERY','LANTERN','RED LANTERN',
    'NOODLES','TEA HOUSE','DUMPLINGS','TAVERN','SPICES','CLOCKS','TAILOR','CHEESE','WINE','TOYS','QUAY HOUSE','OYSTERS'],
  pier:['BRIGHTWATER PIER'],
  airport:['BREAKWATER FIELD'],
  hills:['FERNHILL'],
  streets:Object.values(streetNames).flatMap(axes=>axes.flatMap(names=>Object.values(names)))
}
