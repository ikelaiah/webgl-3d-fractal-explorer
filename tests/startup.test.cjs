const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const code=fs.readFileSync(require.resolve('../accelerate.js'),'utf8')
const rendererPolicy=vm.runInNewContext(code+'\nrendererPolicy',{URLSearchParams})

test('Windows defaults to WebGL 2 with or without client hints and respects explicit choices',()=>{
  for(const browser of [{userAgentData:{platform:'Windows'}},{platform:'Win32'},{userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}]){
    const policy=rendererPolicy(browser,'')
    assert.equal(policy.allows('Auto'),true)
    assert.equal(policy.resolve('Auto'),'WebGL 2')
    assert.equal(policy.resolve('WebGPU'),'WebGPU')
    assert.equal(policy.allows('CPU'),false)
    assert.equal(policy.allows('WebGL 2'),true)
    assert.equal(policy.allows('WebGPU'),true)
  }
})
test('Android and Linux retain automatic acceleration',()=>{
  for(const platform of ['Android','Linux']){
    const policy=rendererPolicy({userAgentData:{platform}},'')
    assert.equal(policy.allows('Auto'),true)
    assert.equal(policy.resolve('Auto'),'Auto')
    assert.equal(policy.allows('CPU'),false)
  }
})
test('Manual and forced CPU do not touch WebGPU or WebGL during Studio rendering',async()=>{
  for(const [platform,search,mode] of [
    ['Win32','','CPU'],['Win32','?renderer=cpu','Auto'],['Linux','?renderer=cpu','WebGPU'],['Win32','?renderer=cpu','WebGL 2']
  ]){
    const nav={platform,get gpu(){throw Error('unexpected WebGPU access')}}
    const context={navigator:nav,policy:rendererPolicy(nav,search),driverBlocked:false,
      gpu:{get sample(){throw Error('unexpected WebGL access')}}}
    const scheduler=vm.runInNewContext(code+'\nhardwareScheduler()',context)
    assert.equal(await scheduler.choose({studio:true,engineMode:mode,distance:1,
      pedestal:'None',floorMaterial:'Seamless',reflectPower:1,properties:[0,0,0,0]}),null)
  }
})

test('Windows Studio Auto uses the isolated WebGL worker and preserves CPU-only features',async()=>{
  const calls=[]
  const policy=rendererPolicy({platform:'Win32'},'')
  const scheduler=vm.runInNewContext(code+'\nhardwareScheduler()',{
    policy,driverBlocked:false,takeGraphics(mode,kind,variant){
      calls.push([mode,kind,variant])
      return {mode,kind,variant}
    }
  })
  const scene={studio:true,engineMode:'Auto',kind:2,variant:1,distance:1,
    pedestal:'None',floorMaterial:'Seamless',reflectPower:1,properties:[0,0,0,0]}
  for(const feature of [{placement:'Wall mounted'},{hdrId:'studio',photoGL:true,engineMode:'WebGPU'},{magnification:800},{engineMode:'CPU'}]){
    assert.equal(await scheduler.choose({...scene,...feature}),null)
  }
  assert.equal((await scheduler.choose({...scene,hdrId:'studio',photoGL:true})).name,'WebGL 2')
  assert.deepEqual(calls,[['WebGL 2',2,1]])
})

test('Windows refinement scales with measured throughput and stays bounded',()=>{
  const budget=vm.runInNewContext(code+'\ninteractiveBudget')
  assert.equal(budget(0,false),24000)
  assert.ok(budget(200,false)>budget(100,false))
  assert.ok(budget(100,true)<budget(100,false))
  assert.equal(budget(1e6,true),780000)
})

test('standalone build embeds the opening render, both galleries and versioned scripts',t=>{
  const path=require('node:path')
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'forma-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const output=path.join(dir,'Forma.html')
  require('node:child_process').execFileSync(process.execPath,['tools/standalone.cjs',output],{cwd:path.join(__dirname,'..')})
  const html=fs.readFileSync(output,'utf8')
  assert.ok(!html.includes('<script src='))
  assert.ok(!html.includes('<link rel="stylesheet"'))
  assert.equal(html.match(/data:image\/webp;base64,/g)?.length,3)
  assert.ok(html.includes('function paintOpening()'))
})
