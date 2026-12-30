// Written by tools/art/build-sky.py from the same numbers as public/art/sky/manifest.json.
// Bundled, so the offline file needs no fetch to know its light.
export const skies={
 "day": {
  "file": "day.webp",
  "width": 2048,
  "height": 1024,
  "sun": [-0.335709,0.741784,0.580566],
  "sunAzimuth": -149.96,
  "sunElevation": 47.88,
  "sunColor": [2.85542,2.71646,2.27343],
  "sunIrradiance": [8.97055,8.53401,7.1422],
  "sh": [
   [0.7858,0.85674,1.03683],
   [0.03061,0.08101,0.21952],
   [0.30497,0.36296,0.4434],
   [-0.17001,-0.1968,-0.22976],
   [-0.05484,-0.04874,-0.06069],
   [0.09801,0.09879,0.13335],
   [0.00729,0.01523,0.02481],
   [-0.13568,-0.1495,-0.17198],
   [-0.0288,-0.01836,-0.01089]
  ],
  "skyIrradiance": {
   "up": [2.61329,2.95209,3.93694],
   "towardSun": [3.53062,4.01345,5.17661]
  },
  "sunMeasured": true,
  "zenith": [0.93182,0.99589,1.20533],
  "horizon": [0.87634,0.94218,1.07618],
  "ground": [0.62478,0.56597,0.51364],
  "encoding": {
   "name": "sky-two-layer",
   "gamma": 2.2,
   "knee": 2.788,
   "peak": 56.0,
   "low": [0.20082,0.26915,0.38106],
   "span": [0.89129,0.7856,0.61894],
   "fineGain": 16,
   "skyRows": 505,
   "hazeFade": [35.0,75.0],
   "about": "Rows 0-511 are the upper half of an equirectangular panorama: u=0.5 looks down -Z, u grows towards +X, row 0 is the zenith. c=((x*(1+knee/peak)/(x+knee))^(1/gamma)-low)/span for linear radiance x. Rows 512-1023 hold 128/255+(exact c-stored c)*fineGain for the pixel 512 rows higher. Decode: t=(low+span*(c+(fine-128/255)/fineGain))^gamma, x=knee*t/(1+knee/peak-t). From row skyRows down use row skyRows-1, averaged over 25 columns 3 apart, mixed into ground by 1-exp(-(a/fade)^2)*(1-smoothstep(45,90,a)), a in degrees below that row and fade going from hazeFade[0] opposite the sun to hazeFade[1] under it."
  },
  "probes": [
   {
    "normal": [0.10351,0.95833,0.26624],
    "irradiance": [0.90753,1.02891,1.36338]
   },
   {
    "normal": [-0.43415,0.875,-0.21421],
    "irradiance": [0.82875,0.92938,1.21879]
   },
   {
    "normal": [0.5866,0.79167,-0.17076],
    "irradiance": [0.64357,0.72055,0.95591]
   },
   {
    "normal": [-0.36648,0.70833,0.60329],
    "irradiance": [1.13799,1.29363,1.66398]
   },
   {
    "normal": [-0.15183,0.625,-0.76572],
    "irradiance": [0.55902,0.61894,0.81079]
   },
   {
    "normal": [0.67752,0.54167,0.49756],
    "irradiance": [0.80759,0.91364,1.18498]
   },
   {
    "normal": [-0.88358,0.45833,0.09598],
    "irradiance": [1.0059,1.12733,1.41929]
   },
   {
    "normal": [0.61194,0.375,-0.69635],
    "irradiance": [0.50123,0.54499,0.70295]
   },
   {
    "normal": [0.01976,0.29167,0.95632],
    "irradiance": [1.12687,1.28243,1.61502]
   },
   {
    "normal": [-0.67543,0.20833,-0.70738],
    "irradiance": [0.5953,0.65521,0.82239]
   },
   {
    "normal": [0.98994,0.125,0.0663],
    "irradiance": [0.5909,0.64614,0.80889]
   },
   {
    "normal": [-0.78018,0.04167,0.62416],
    "irradiance": [1.17226,1.31653,1.60968]
   },
   {
    "normal": [0.15366,-0.04167,-0.98724],
    "irradiance": [0.50157,0.52594,0.63884]
   },
   {
    "normal": [0.5497,-0.125,0.82596],
    "irradiance": [0.8632,0.96653,1.1819]
   },
   {
    "normal": [-0.94957,-0.20833,-0.23434],
    "irradiance": [0.7862,0.85782,1.01591]
   },
   {
    "normal": [0.83957,-0.29167,-0.45831],
    "irradiance": [0.5602,0.57555,0.66872]
   },
   {
    "normal": [-0.29994,-0.375,0.87716],
    "irradiance": [1.10567,1.22686,1.4487]
   },
   {
    "normal": [-0.35602,-0.45833,-0.81436],
    "irradiance": [0.59654,0.60933,0.68442]
   },
   {
    "normal": [0.76855,-0.54167,0.34047],
    "irradiance": [0.71529,0.74731,0.84206]
   },
   {
    "normal": [-0.73986,-0.625,0.24897],
    "irradiance": [0.93025,1.00099,1.1286]
   },
   {
    "normal": [0.34124,-0.70833,-0.61792],
    "irradiance": [0.60159,0.59291,0.63443]
   },
   {
    "normal": [0.14349,-0.79167,0.59387],
    "irradiance": [0.89762,0.94696,1.04087]
   },
   {
    "normal": [-0.40171,-0.875,-0.27019],
    "irradiance": [0.75379,0.76132,0.80387]
   },
   {
    "normal": [0.28246,-0.95833,-0.04256],
    "irradiance": [0.72227,0.71878,0.74959]
   }
  ],
  "source": "Kloofendal 48d Partly Cloudy (Pure Sky)",
  "author": "Greg Zaal, sky edit by Jarod Guest",
  "url": "https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky",
  "license": "CC0 1.0"
 },
 "gold": {
  "file": "gold.webp",
  "width": 2048,
  "height": 1024,
  "sun": [0.798996,0.222078,-0.558826],
  "sunAzimuth": 55.03,
  "sunElevation": 12.83,
  "sunColor": [1.74465,1.37882,0.73584],
  "sunIrradiance": [5.48099,4.33169,2.3117],
  "sh": [
   [0.36437,0.32621,0.29785],
   [-0.08212,-0.05725,-0.01898],
   [-0.16783,-0.12237,-0.07261],
   [0.16876,0.1357,0.10148],
   [-0.04354,-0.02969,-0.01249],
   [0.01617,0.00548,0.00207],
   [0.01468,0.01371,0.01239],
   [-0.16292,-0.12153,-0.07503],
   [0.06517,0.05803,0.05064]
  ],
  "skyIrradiance": {
   "up": [0.62941,0.61477,0.67553],
   "towardSun": [2.13803,1.80715,1.4963]
  },
  "sunMeasured": true,
  "zenith": [0.09946,0.1005,0.11878],
  "horizon": [0.59138,0.52283,0.45707],
  "ground": [0.12802,0.09938,0.07075],
  "encoding": {
   "name": "sky-two-layer",
   "gamma": 2.2,
   "knee": 0.548,
   "peak": 28.0,
   "low": [0.27529,0.30361,0.38174],
   "span": [0.81477,0.74297,0.5803],
   "fineGain": 16,
   "skyRows": 505,
   "hazeFade": [35.0,75.0],
   "about": "Rows 0-511 are the upper half of an equirectangular panorama: u=0.5 looks down -Z, u grows towards +X, row 0 is the zenith. c=((x*(1+knee/peak)/(x+knee))^(1/gamma)-low)/span for linear radiance x. Rows 512-1023 hold 128/255+(exact c-stored c)*fineGain for the pixel 512 rows higher. Decode: t=(low+span*(c+(fine-128/255)/fineGain))^gamma, x=knee*t/(1+knee/peak-t). From row skyRows down use row skyRows-1, averaged over 25 columns 3 apart, mixed into ground by 1-exp(-(a/fade)^2)*(1-smoothstep(45,90,a)), a in degrees below that row and fade going from hazeFade[0] opposite the sun to hazeFade[1] under it."
  },
  "probes": [
   {
    "normal": [0.10351,0.95833,0.26624],
    "irradiance": [0.18002,0.18249,0.21184]
   },
   {
    "normal": [-0.43415,0.875,-0.21421],
    "irradiance": [0.20602,0.19906,0.21072]
   },
   {
    "normal": [0.5866,0.79167,-0.17076],
    "irradiance": [0.3992,0.35681,0.3338]
   },
   {
    "normal": [-0.36648,0.70833,0.60329],
    "irradiance": [0.17722,0.18087,0.20801]
   },
   {
    "normal": [-0.15183,0.625,-0.76572],
    "irradiance": [0.3843,0.34135,0.31077]
   },
   {
    "normal": [0.67752,0.54167,0.49756],
    "irradiance": [0.2971,0.28623,0.29782]
   },
   {
    "normal": [-0.88358,0.45833,0.09598],
    "irradiance": [0.21888,0.2129,0.22278]
   },
   {
    "normal": [0.61194,0.375,-0.69635],
    "irradiance": [0.63846,0.54077,0.45091]
   },
   {
    "normal": [0.01976,0.29167,0.95632],
    "irradiance": [0.20869,0.21579,0.24288]
   },
   {
    "normal": [-0.67543,0.20833,-0.70738],
    "irradiance": [0.3071,0.28171,0.26727]
   },
   {
    "normal": [0.98994,0.125,0.0663],
    "irradiance": [0.55494,0.48465,0.42458]
   },
   {
    "normal": [-0.78018,0.04167,0.62416],
    "irradiance": [0.24224,0.23511,0.23972]
   },
   {
    "normal": [0.15366,-0.04167,-0.98724],
    "irradiance": [0.62146,0.52131,0.42472]
   },
   {
    "normal": [0.5497,-0.125,0.82596],
    "irradiance": [0.28313,0.27874,0.28685]
   },
   {
    "normal": [-0.94957,-0.20833,-0.23434],
    "irradiance": [0.26644,0.24819,0.2377]
   },
   {
    "normal": [0.83957,-0.29167,-0.45831],
    "irradiance": [0.71967,0.60134,0.48279]
   },
   {
    "normal": [-0.29994,-0.375,0.87716],
    "irradiance": [0.25035,0.24307,0.2423]
   },
   {
    "normal": [-0.35602,-0.45833,-0.81436],
    "irradiance": [0.43919,0.37608,0.31596]
   },
   {
    "normal": [0.76855,-0.54167,0.34047],
    "irradiance": [0.4736,0.41487,0.35727]
   },
   {
    "normal": [-0.73986,-0.625,0.24897],
    "irradiance": [0.26017,0.2404,0.22295]
   },
   {
    "normal": [0.34124,-0.70833,-0.61792],
    "irradiance": [0.61932,0.50957,0.39644]
   },
   {
    "normal": [0.14349,-0.79167,0.59387],
    "irradiance": [0.30321,0.27808,0.25086]
   },
   {
    "normal": [-0.40171,-0.875,-0.27019],
    "irradiance": [0.33395,0.28852,0.24307]
   },
   {
    "normal": [0.28246,-0.95833,-0.04256],
    "irradiance": [0.44459,0.37367,0.29694]
   }
  ],
  "source": "Table Mountain 1 (Pure Sky)",
  "author": "Greg Zaal, sky edit by Jarod Guest",
  "url": "https://polyhaven.com/a/table_mountain_1_puresky",
  "license": "CC0 1.0"
 },
 "rain": {
  "file": "rain.webp",
  "width": 2048,
  "height": 1024,
  "sun": [0.409368,0.575548,-0.707928],
  "sunAzimuth": 30.04,
  "sunElevation": 35.14,
  "sunColor": [0.09235,0.08969,0.08613],
  "sunIrradiance": [0.29011,0.28178,0.27057],
  "sh": [
   [0.588,0.58731,0.59496],
   [0.26474,0.28962,0.32448],
   [-0.08547,-0.06899,-0.05152],
   [0.00147,0.00227,0.00252],
   [0.01731,0.01702,0.01932],
   [0.02163,0.01605,0.01168],
   [-0.00619,-0.00863,-0.01205],
   [-0.01735,-0.01437,-0.01246],
   [-0.04121,-0.04165,-0.04379]
  ],
  "skyIrradiance": {
   "up": [2.84072,2.91779,3.06286],
   "towardSun": [2.54016,2.54215,2.58872]
  },
  "sunMeasured": false,
  "zenith": [1.09821,1.12896,1.18983],
  "horizon": [0.47504,0.46407,0.45458],
  "ground": [0.26762,0.2433,0.22031],
  "encoding": {
   "name": "sky-two-layer",
   "gamma": 2.2,
   "knee": 3.913,
   "peak": 6.0,
   "low": [0.30966,0.31484,0.32094],
   "span": [0.56992,0.57063,0.57877],
   "fineGain": 16,
   "skyRows": 505,
   "hazeFade": [35.0,75.0],
   "about": "Rows 0-511 are the upper half of an equirectangular panorama: u=0.5 looks down -Z, u grows towards +X, row 0 is the zenith. c=((x*(1+knee/peak)/(x+knee))^(1/gamma)-low)/span for linear radiance x. Rows 512-1023 hold 128/255+(exact c-stored c)*fineGain for the pixel 512 rows higher. Decode: t=(low+span*(c+(fine-128/255)/fineGain))^gamma, x=knee*t/(1+knee/peak-t). From row skyRows down use row skyRows-1, averaged over 25 columns 3 apart, mixed into ground by 1-exp(-(a/fade)^2)*(1-smoothstep(45,90,a)), a in degrees below that row and fade going from hazeFade[0] opposite the sun to hazeFade[1] under it."
  },
  "probes": [
   {
    "normal": [0.10351,0.95833,0.26624],
    "irradiance": [0.8724,0.89853,0.94542]
   },
   {
    "normal": [-0.43415,0.875,-0.21421],
    "irradiance": [0.85549,0.87314,0.91023]
   },
   {
    "normal": [0.5866,0.79167,-0.17076],
    "irradiance": [0.83612,0.85453,0.89064]
   },
   {
    "normal": [-0.36648,0.70833,0.60329],
    "irradiance": [0.74024,0.76231,0.80131]
   },
   {
    "normal": [-0.15183,0.625,-0.76572],
    "irradiance": [0.81465,0.81518,0.83084]
   },
   {
    "normal": [0.67752,0.54167,0.49756],
    "irradiance": [0.69752,0.71865,0.75339]
   },
   {
    "normal": [-0.88358,0.45833,0.09598],
    "irradiance": [0.67333,0.68532,0.71104]
   },
   {
    "normal": [0.61194,0.375,-0.69635],
    "irradiance": [0.74801,0.74388,0.75092]
   },
   {
    "normal": [0.01976,0.29167,0.95632],
    "irradiance": [0.57712,0.59395,0.62181]
   },
   {
    "normal": [-0.67543,0.20833,-0.70738],
    "irradiance": [0.67328,0.66457,0.66583]
   },
   {
    "normal": [0.98994,0.125,0.0663],
    "irradiance": [0.58893,0.59674,0.61236]
   },
   {
    "normal": [-0.78018,0.04167,0.62416],
    "irradiance": [0.53003,0.53811,0.55542]
   },
   {
    "normal": [0.15366,-0.04167,-0.98724],
    "irradiance": [0.65276,0.62911,0.61177]
   },
   {
    "normal": [0.5497,-0.125,0.82596],
    "irradiance": [0.46024,0.46968,0.48481]
   },
   {
    "normal": [-0.94957,-0.20833,-0.23434],
    "irradiance": [0.52532,0.51724,0.51579]
   },
   {
    "normal": [0.83957,-0.29167,-0.45831],
    "irradiance": [0.53445,0.51934,0.50752]
   },
   {
    "normal": [-0.29994,-0.375,0.87716],
    "irradiance": [0.40994,0.41179,0.41871]
   },
   {
    "normal": [-0.35602,-0.45833,-0.81436],
    "irradiance": [0.53921,0.50965,0.48358]
   },
   {
    "normal": [0.76855,-0.54167,0.34047],
    "irradiance": [0.39065,0.38592,0.38288]
   },
   {
    "normal": [-0.73986,-0.625,0.24897],
    "irradiance": [0.40577,0.39608,0.39045]
   },
   {
    "normal": [0.34124,-0.70833,-0.61792],
    "irradiance": [0.47306,0.44177,0.41135]
   },
   {
    "normal": [0.14349,-0.79167,0.59387],
    "irradiance": [0.33725,0.32921,0.32282]
   },
   {
    "normal": [-0.40171,-0.875,-0.27019],
    "irradiance": [0.42126,0.39504,0.3706]
   },
   {
    "normal": [0.28246,-0.95833,-0.04256],
    "irradiance": [0.37945,0.35671,0.33432]
   }
  ],
  "source": "Overcast Soil (Pure Sky)",
  "author": "Sergej Majboroda, sky edit by Jarod Guest",
  "url": "https://polyhaven.com/a/overcast_soil_puresky",
  "license": "CC0 1.0"
 }
}
