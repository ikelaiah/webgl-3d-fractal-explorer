const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const zlib=require('node:zlib')
const render=require('../render.js')
const {accumulation,denoise}=require('../sampling.js')
const fmt=require('../formats.js')
const base={
  kind:6,variant:0,iterations:14,power:8,material:'porcelain',properties:render.surfaceDefaults.porcelain,
  studio:true,w:48,h:36,refH:36,distance:3.85,scale:1.12,eye:[0,0,3.85],
  forward:[0,0,-1],right:[1,0,0],up:[0,1,0],palette:Array(3).fill([255,255,255])
}

test('Welford sampling freezes stable pixels and preserves coverage and mean intensity',()=>{
  const a=accumulation({...base,samples:16,adaptive:true,threshold:.02},2)
  const guide=Float32Array.of(0,1,0,-4,0,0,1,2)
  for(let pass=0;pass<8;pass++){
    a.add(Float32Array.of(pass<4?2:0,1,1,1,pass%2,0,0,pass%2),0,pass,guide)
    a.check(pass+1)
  }
  assert.deepEqual([...a.active],[0,1])
  assert.deepEqual([...a.resolve(8)],[16,8,8,8,4,0,0,4])
  assert.equal(a.remaining,1)
})

test('Ray masks skip work and a region exactly matches the same full-frame samples',()=>{
  const s={...base,pass:3,samples:8,bounces:1}
  const full=render(s).linearTile(0,s.h)
  const roi={...s,frameWidth:s.w,frameHeight:s.h,left:9,top:7,w:23,h:19}
  const mask=Uint8Array.from({length:roi.w*roi.h},(_,k)=>k%2)
  const part=render(roi).linearTile(0,roi.h,null,null,mask)
  for(let y=0;y<roi.h;y++)for(let x=0;x<roi.w;x++){
    const i=y*roi.w+x,j=(y+roi.top)*s.w+roi.left+x
    for(let c=0;c<4;c++)assert.equal(part[4*i+c],mask[i]?full[4*j+c]:0)
  }
})

test('Denoiser smooths flat surfaces and preserves depth boundaries and input',()=>{
  const raw=new Float32Array(100),guide=new Float32Array(100)
  for(let i=0;i<25;i++){
    raw.set([i%5>2?12:1,0,0,4],4*i)
    guide.set([0,0,1,i%5>2?-4:2],4*i)
  }
  raw[48]=1.5
  const dst=denoise({denoise:1,preserve:.4,w:5},raw,guide,4)
  assert.ok(dst[48]>1&&dst[48]<1.5)
  assert.equal(dst[52],12)
  assert.equal(raw[48],1.5)
})

test('All packaged HDRIs decode to finite luminance distributions',()=>{
  const dir=path.join(__dirname,'../environments')
  const files=fs.readdirSync(dir).filter(x=>x.endsWith('.hdr.js'))
  assert.equal(files.length,9)
  for(const name of files){
    const encoded=fs.readFileSync(path.join(dir,name),'utf8').split("'")[3]
    const map=fmt.prepareHDR(fmt.decodeHDR(Buffer.from(encoded,'base64')))
    assert.equal(map.cdf.at(-1),1)
    assert.ok(map.ambient.every(x=>Number.isFinite(x)&&x>0))
    assert.ok(map.levels[0].data.some(v=>v>1))
  }
})

test('Radiance output round trips highlights through scanlines and rejects corrupt input',()=>{
  const data=Float32Array.from({length:256*4*3},(_,i)=>i%3===0?24:1)
  const bytes=Buffer.concat([fmt.hdrHeader(256,4),fmt.hdrRows(data,256,3)])
  const decoded=fmt.decodeHDR(bytes)
  assert.equal(decoded.data.length,data.length)
  assert.ok(decoded.data.every((x,i)=>Math.abs(x-data[i])<.08))
  assert.throws(()=>fmt.decodeHDR(bytes.subarray(0,800)))
  assert.throws(()=>fmt.decodeHDR(Buffer.from('invalid')))
})

test('HDR reflection, anisotropy, bump detail, thin film and dispersion respond to controls',()=>{
  const map=fmt.prepareHDR({width:16,height:8,data:Float32Array.from({length:384},(_,i)=>i%53===0?16:.1)})
  const image=(opts={})=>render({...base,...opts}).linearTile(0,base.h)
  for(const [a,b] of [
    [{hdr:map},{hdr:map,rotation:90}],[{},{anisotropy:.8}],[{},{imperfection:.8,flaw:'Scratches'}],
    [{},{film:.72}],[{properties:render.surfaceDefaults.crystal},{properties:render.surfaceDefaults.crystal,dispersion:.8}]
  ]){
    const raw=image(a),other=image(b)
    assert.ok(other.every(Number.isFinite))
    assert.ok(raw.some((v,i)=>Math.abs(v-other[i])>.01))
  }
})

test('Photon cache projects finite, colored energy onto the receiver',()=>{
  const map=render({...base,material:'crystal',properties:render.surfaceDefaults.crystal,dispersion:.35}).photons()
  assert.ok(map.every(x=>Number.isFinite(x)&&x>=0))
  assert.ok(map.some((x,i)=>i%3===0&&Math.abs(x-map[i+1])>.02))
})

test('16-bit PNG preserves low bits, APNG includes both frames and ZIP has a central directory',async()=>{
  const png=fmt.png(1,1,16)
  await png.rows(Uint16Array.of(257,258,259,65535))
  await png.frame()
  const bytes=Buffer.from(await png.blob().arrayBuffer())
  assert.equal(bytes[24],16)
  const start=bytes.indexOf('IDAT')
  const raw=zlib.inflateSync(bytes.subarray(start+4,start+4+bytes.readUInt32BE(start-4)))
  assert.deepEqual([...raw],[0,1,1,1,2,1,3,255,255])
  const apng=fmt.png(1,1,8,2,24)
  for(const v of [0,255]){await apng.rows(Uint8Array.of(v,0,0,255));await apng.frame()}
  const animation=Buffer.from(await apng.blob().arrayBuffer())
  assert.equal(animation.readUInt32BE(animation.indexOf('acTL')+4),2)
  assert.ok(animation.includes('fdAT'))
  const zip=Buffer.from(await (await fmt.zip([{name:'still.png',blob:png.blob()},{name:'orbit.png',blob:apng.blob()}])).arrayBuffer())
  assert.equal(zip.readUInt16LE(zip.length-12),2)
})

test('Studio viewport yields for input, preserves pixels and drops interrupted frames',async()=>{
  const {develop,developViewport}=require('../studio.js')
  const s={w:512,h:320,bloom:.12,vignette:.3,temperature:5300}
  const buffer=Float32Array.from({length:s.w*s.h*4},(_,i)=>i%4===3?1:(i%300)/93)
  const expected=develop(s,buffer)
  const pixels=await developViewport(s,buffer,1,()=>true)
  assert.deepEqual(pixels,expected)
  let checks=0
  const cancelled=await developViewport(s,buffer,1,()=>++checks<3)
  assert.equal(cancelled,undefined)
  assert.equal(checks,3)
})

test('Studio display gamma agrees with direct rounding across bins, contrast changes and HDR',()=>{
  const w=16385
  const linear=Float32Array.from({length:w*4},(_,i)=>i%4===3?1:i/65536)
  for(const contrast of [1,.65,1.6,1]){
    const bytes=render.develop({w,h:1,contrast,filmic:false},linear)
    for(let i=0;i<bytes.length;i++){
      const value=(linear[i]**(1/2.2)-.5)*contrast+.5
      assert.equal(bytes[i],i%4===3?255:Math.round(255*Math.max(0,Math.min(1,value))))
    }
  }
})

test('Studio first pass stores out-of-order linear tiles and guides at the same offsets',()=>{
  const acc=accumulation({...base,samples:8,adaptive:true},4)
  const pixels=Float32Array.from({length:16},(_,i)=>i/16)
  const guide=Float32Array.from({length:16},(_,i)=>i-6)
  for(const offset of [8,0])acc.add(pixels.subarray(offset,offset+8),offset,0,guide.subarray(offset,offset+8))
  assert.deepEqual(acc.guide,guide)
  assert.deepEqual(acc.resolve(1),pixels)
  acc.add(pixels,0,1)
  assert.deepEqual(acc.resolve(2),pixels.map(x=>2*x))
})
