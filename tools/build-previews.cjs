// Precompute the fixed gallery poses and the Windows opening view using
// Forma's own renderer. Only the optional regeneration step needs FFmpeg.
const {execFileSync}=require('node:child_process')
const fs=require('node:fs')
const render=require('../render.js')
const {themes,shapes,julias}=require('../catalog.js')
fs.mkdirSync('previews',{recursive:true})
function encode(name,w,h,input){
  const data=execFileSync('ffmpeg',['-v','error','-f','rawvideo','-pixel_format','rgba','-video_size',w+'x'+h,
    '-i','pipe:0','-frames:v','1','-c:v','libwebp','-quality','94','-f','webp','pipe:1'],{input,maxBuffer:8000000})
  fs.writeFileSync('previews/'+name+'.webp',data)
}
function pose(kind){
  const {yaw,pitch}=shapes[kind]
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
  const forward=[-sy*cp,-sp,-cy*cp]
  return {kind,variant:0,twist:0,material:'classic',power:8,iterations:14,light:1,distance:3.85,
    julia:[-.2,.7,0,0],forward,up:[-sy*sp,cp,-cy*sp],right:[cy,0,-sy],eye:forward.map(x=>-3.85*x)}
}
function sheet(name,w,h,cols,items){
  const width=w*cols,height=h*Math.ceil(items.length/cols)
  const pixels=new Uint8ClampedArray(width*height*4)
  items.forEach((s,i)=>{
    const tile=render({...s,w,h}).tile(0,h)
    const x=w*(i%cols),y=h*Math.floor(i/cols)
    for(let j=0;j<h;j++)pixels.set(tile.subarray(j*w*4,(j+1)*w*4),((y+j)*width+x)*4)
  })
  encode(name,width,height,pixels)
}
sheet('shapes',144,108,5,shapes.flatMap(({width,variants},i)=>variants.map((_,variant)=>({
  ...pose(i),variant,julia:julias[variant],thumb:true,iterations:14,
  scale:i>=15?[.72,.82,.71,.95,.72,.86,.9,.71,.84,.75][i-15]:Math.max(.79,width-.04),palette:[[66,100,116],[160,196,210],[241,247,243]]
}))))
if(process.argv.includes('--shapes'))process.exit(0)
sheet('materials',72,72,9,Object.keys(render.materials).map(material=>{
  const color=material==='neon'?[46,233,203]:[255,255,255]
  return {...pose(0),material,properties:render.surfaceDefaults[material],sample:true,studio:true,
    eye:[0,0,3.85],forward:[0,0,-1],right:[1,0,0],up:[0,1,0],scale:.62,palette:[color,color,color]}
}))
const n=1024,palette=themes[0].slice(1).map(c=>c.slice(1).match(/../g).map(v=>parseInt(v,16)))
const first=render({...pose(0),w:n,h:n,scale:.87,transparent:true,palette})
encode('mandelbulb',n,n,first.tile(0,n))
