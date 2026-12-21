const themes=[
 ['Verdigris','#116072','#64dfcc','#ffb579'],
 ['Solar flare','#732443','#ff7046','#ffdf86'],
 ['Glacier','#203775','#539dfa','#d8ffff'],
 ['Amethyst','#5032a1','#c16dff','#ffafc8'],
 ['Aurora','#3b1778','#12c2ae','#d6ff80'],
 ['Rose quartz','#712153','#ff83a1','#ffedcf'],
 ['Ember','#32181b','#d73b14','#ffdc55'],
 ['Lagoon','#08307c','#05cdda','#f6fda4'],
 ['Orchid','#32184f','#db45ed','#ffce65'],
 ['Silver','#424951','#a0a9b2','#ffffff'],
 ['Neutral','#ffffff','#ffffff','#ffffff']
]
// The array index is the shape ID used by both distance fields.
const shapes=[
  {name:'Mandelbulb',variants:['Classic','Equatorial bloom','Mirror bulb'],yaw:0.386,pitch:0.23,width:0.78},
  {name:'Menger sponge',variants:['Classic','Woven lattice','Tilted vaults'],yaw:0.58,pitch:0.38,width:0.78},
  {name:'Sierpinski',variants:['Tetrahedron','Pinwheel','Spiral reef'],yaw:0.26,pitch:0.16,width:0.78},
  {name:'Octahedron',variants:['Classic','Star cluster','Crystal fern'],yaw:0.4,pitch:0.24,width:0.78},
  {name:'Julia',variants:['Coral','Twin lobes','Dragon'],yaw:0.48,pitch:0.25,width:0.78},
  {name:'Apollonian',variants:['Pearls','Honeycomb','Sea foam'],yaw:0.34,pitch:0.29,width:0.78},
  {name:'Apollonian gasket',variants:['Tetrahedral','Open lattice','Inner core'],yaw:0.23,pitch:0.34,width:0.86,studio:true,porcelain:true},
  {name:'Mandelbox',variants:['Classic','Citadel','Inverted'],yaw:0.53,pitch:0.52,width:1,studio:true},
  {name:'Kleinian groups',variants:['Chambers','Tangent mirrors','Interlocking rings'],yaw:0.43,pitch:0.36,width:0.96,studio:true},
  {name:'Jerusalem cube',variants:['Classic','Open frame','Narrow gates'],yaw:0.48,pitch:0.42,width:0.96,studio:true},
  {name:'Menger snowflake',variants:['Crystal','Branching cross','Hexagonal weave'],yaw:0.36,pitch:0.28,width:0.96,studio:true},
  {name:'Dodecahedral fractal',variants:['Golden cluster','Open lattice','Facets'],yaw:0.28,pitch:0.34,width:0.96,studio:true},
  {name:'Quaternion Mandelbrot',variants:['Quadratic','Cubic','Quaternion twist'],yaw:0.48,pitch:0.29,width:0.96,studio:true},
  {name:'3D Koch snowflake',variants:['Octahedral','Pyramid peaks','Rotated folds'],yaw:0.43,pitch:0.36,width:0.96,studio:true},
  {name:'Amazing Surf',variants:['Breaking wave','Terraces','Whirlpool'],yaw:0.43,pitch:0.36,width:0.96,studio:true},
]

if(typeof module!=='undefined')module.exports={themes,shapes}
