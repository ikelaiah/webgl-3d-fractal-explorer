// Single-thread reference. Pass a path to an older render.js to compare revisions.
const render=require(process.argv[2]&&!process.argv[2].startsWith('--')?process.argv[2]:'../render.js')
const {sin,cos}=Math,y=.386,p=.23
const forward=[-sin(y)*cos(p),-sin(p),-cos(y)*cos(p)]
const scene={studio:true,variant:0,power:8,iterations:14,twist:0,light:1,julia:[-.2,.7,0,0],
  w:128,h:96,refH:96,distance:3.85,scale:1.12,lift:.078,forward,eye:forward.map(x=>-3.85*x),
  right:[cos(y),0,-sin(y)],up:[-sin(y)*sin(p),cos(p),-cos(y)*sin(p)],
  palette:Array(3).fill([255,255,255]),material:'porcelain'}
const cases=[0,6,7,9]
if(process.argv.includes('--gallery'))cases.push(...Array.from({length:10},(_,i)=>15+i))
for(const kind of cases){
  const r=render({...scene,kind})
  const times=[]
  let hits=0
  for(let i=0;i<7;i++){
    const depth=new Float32Array(scene.w*scene.h)
    const start=performance.now()
    r.linearTile(0,scene.h,depth)
    if(i>=2)times.push(performance.now()-start)
    hits=depth.filter(v=>v>0).length
  }
  console.log({kind,hits,medianMs:+times.sort((a,b)=>a-b)[2].toFixed(1)})
}

if(process.argv.includes('--compare-sampling')){
  const {accumulation,denoise}=require('../sampling.js')
  function measure(adaptive){
    const s={...scene,w:112,h:84,refH:84,kind:6,level:2,bounces:2,samples:16,
      threshold:.02,adaptive,denoise:.45,properties:render.surfaceDefaults.porcelain}
    const n=s.w*s.h
    const start=performance.now(),acc=accumulation(s,n)
    let rays=0
    for(let pass=0;pass<s.samples;pass++){
      rays+=acc.remaining
      const pixels=render({...s,pass}).linearTile(0,s.h,null,!pass?acc.guide:null,acc.active)
      acc.add(pixels,0,pass)
      acc.check(pass+1)
    }
    const rgba=render.develop(s,denoise(s,acc.resolve(s.samples),acc.guide,s.samples),s.samples)
    return {rays,rgba,ms:performance.now()-start}
  }
  const runs=[[],[]]
  for(let i=0;i<3;i++)for(const index of i%2?[1,0]:[0,1])runs[index].push(measure(!!index))
  const [fixed,adaptive]=runs.map(series=>series.sort((a,b)=>a.ms-b.ms)[1])
  let error=0
  for(let j=0;j<fixed.rgba.length;j++)if(j%4!==3)error+=Math.abs(fixed.rgba[j]-adaptive.rgba[j])
  console.log({fixedRays:fixed.rays,adaptiveRays:adaptive.rays,fixedMs:Math.round(fixed.ms),
    adaptiveMs:Math.round(adaptive.ms),meanRGBError:error/(fixed.rgba.length*.75)})
}
