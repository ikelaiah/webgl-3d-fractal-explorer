const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const code=fs.readFileSync(require.resolve('../accelerate.js'),'utf8')
const rendererPolicy=vm.runInNewContext(code+'\nrendererPolicy',{URLSearchParams})

test('Windows defaults to CPU with or without client hints and allows explicit GPU choices',()=>{
  for(const browser of [{userAgentData:{platform:'Windows'}},{platform:'Win32'},{userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}]){
    const policy=rendererPolicy(browser,'')
    assert.equal(policy.allows('Auto'),false)
    assert.equal(policy.allows('CPU'),false)
    assert.equal(policy.allows('WebGL 2'),true)
    assert.equal(policy.allows('WebGPU'),true)
  }
})
test('Android and Linux retain automatic acceleration',()=>{
  for(const platform of ['Android','Linux']){
    const policy=rendererPolicy({userAgentData:{platform}},'')
    assert.equal(policy.allows('Auto'),true)
    assert.equal(policy.allows('CPU'),false)
  }
})
test('Windows Auto and forced CPU do not touch WebGPU or WebGL during Studio rendering',async()=>{
  for(const [platform,search,mode] of [
    ['Win32','','Auto'],['Linux','?renderer=cpu','WebGPU'],['Win32','?renderer=cpu','WebGL 2']
  ]){
    const nav={platform,get gpu(){throw Error('unexpected WebGPU access')}}
    const context={navigator:nav,policy:rendererPolicy(nav,search),driverBlocked:false,
      gpu:{get sample(){throw Error('unexpected WebGL access')}}}
    const scheduler=vm.runInNewContext(code+'\nhardwareScheduler()',context)
    assert.equal(await scheduler.choose({studio:true,engineMode:mode,distance:1,
      pedestal:'None',floorMaterial:'Seamless',reflectPower:1,properties:[0,0,0,0]}),null)
  }
})
