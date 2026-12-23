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
// Shader indices are dense. Scene JSON, favourites and seeds keep the
// original IDs even when earlier entries leave the gallery.
const shapes=[
  {id:0,name:'Mandelbulb',variants:['Classic','Equatorial bloom','Mirror bulb','Polar fold','Burning bulb'],parameter:'Polar offset',category:'Escape time',yaw:0.386,pitch:0.23,width:0.78},
  {id:1,name:'Menger sponge',variants:['Classic','Woven lattice','Tilted vaults','Braided grid','Twisted columns'],parameter:'Cell offset',category:'Architecture',yaw:0.58,pitch:0.38,width:0.78},
  {id:2,name:'Sierpinski',variants:['Tetrahedron','Pinwheel','Spiral reef','Windmill','Forked reef'],parameter:'Apex shift',category:'Polyhedra',yaw:0.26,pitch:0.16,width:0.78},
  {id:3,name:'Octahedron',variants:['Classic','Star cluster','Crystal fern','Crystal braid','Winged star'],parameter:'Branch offset',category:'Polyhedra',yaw:0.4,pitch:0.24,width:0.78},
  {id:4,name:'Julia',variants:['Coral','Twin lobes','Dragon','Seahorse','Lantern'],parameter:'Real constant',category:'Escape time',yaw:0.48,pitch:0.25,width:0.78},
  {id:5,name:'Apollonian',variants:['Pearls','Honeycomb','Sea foam','Filigree','Foam cells'],parameter:'Inversion strength',category:'Inversions',yaw:0.34,pitch:0.29,width:0.78},
  {id:6,name:'Apollonian gasket',variants:['Tetrahedral','Open lattice','Inner core','Loose packing','Hollow pearls'],parameter:'Sphere radius',category:'Inversions',yaw:0.23,pitch:0.34,width:0.86,porcelain:true},
  {id:7,name:'Mandelbox',variants:['Classic','Citadel','Inverted','Fortress','Deep vault'],parameter:'Inversion radius',category:'Escape time',yaw:0.53,pitch:0.52,width:1},
  {id:8,name:'Kleinian groups',variants:['Chambers','Tangent mirrors','Interlocking rings','Wide chambers','Rib cage'],parameter:'Shell thickness',category:'Inversions',yaw:0.43,pitch:0.36,width:0.96},
  {id:9,name:'Jerusalem cube',variants:['Classic','Open frame','Narrow gates','Deep recess','Thin arches'],parameter:'Corner ratio',category:'Architecture',yaw:0.48,pitch:0.42,width:0.96},
  {id:10,name:'Menger snowflake',variants:['Crystal','Branching cross','Hexagonal weave','Stellar','Woven arms'],parameter:'Branch reach',category:'Polyhedra',yaw:0.36,pitch:0.28,width:0.96},
  {id:11,name:'Dodecahedral fractal',variants:['Golden cluster','Open lattice','Facets','Dense cluster','Golden twist'],parameter:'Fold scale',category:'Polyhedra',yaw:0.28,pitch:0.34,width:0.96},
  {id:12,name:'Quaternion Mandelbrot',variants:['Quadratic','Cubic','Quaternion twist','Offset slice','Spindle'],parameter:'Fourth coordinate',category:'Escape time',yaw:0.48,pitch:0.29,width:0.96},
  {id:13,name:'3D Koch snowflake',variants:['Octahedral','Pyramid peaks','Rotated folds','Low facets','Needle peaks'],parameter:'Peak height',category:'Polyhedra',yaw:0.43,pitch:0.36,width:0.96},
  {id:14,name:'Amazing Surf',variants:['Breaking wave','Terraces','Whirlpool','Breaking foam','Sandbar'],parameter:'Inversion scale',category:'Escape time',yaw:0.43,pitch:0.36,width:0.96},
  {id:16,name:'Icosahedral fractal',variants:['Golden tips', 'Open star', 'Beaded', 'First shell', 'Twisted tips'],parameter:'Fold scale',category:'Polyhedra',yaw:0.31,pitch:0.29,width:.94},
  {id:20,name:'Mandelbulb–Mandelbox hybrid',variants:['Quartic', 'Cubic', 'Inverted', 'Quintic', 'Open poles'],parameter:'Box fold',category:'Escape time',yaw:0.56,pitch:0.35,width:.94},
  {id:21,name:'Cantor dust',variants:['Cubes', 'Spheres', 'Octahedra', 'Dense grid', 'Rotated dust'],parameter:'Separation',category:'Architecture',yaw:0.55,pitch:0.41,width:.94},
  {id:23,name:'Kaleidoscopic IFS',variants:['Fivefold', 'Triangular', 'Sixfold', 'Twisted mirror', 'Eightfold'],parameter:'Fold scale',category:'Polyhedra',yaw:0.52,pitch:0.43,width:.94},
]

const julias=[[-.2,.7,0,0],[-.65,.32,.28,.12],[-.54,-.48,.21,.23],[-.12,.74,.09,.11],[-.68,.18,.09,.37]]
if(typeof module!=='undefined')module.exports={themes,shapes,julias}
