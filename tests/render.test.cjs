const test = require('node:test')
const assert = require('node:assert/strict')
const renderer = require('../render.js')

function camera(kind, studio) {
  const yaw = .386, pitch = .23
  const {sin, cos} = Math
  const forward = [-sin(yaw)*cos(pitch), -sin(pitch), -cos(yaw)*cos(pitch)]
  return {
    kind, studio, variant: 0, power: 8, iterations: 14, twist: 0, light: 1,
    julia: [-.2, .7, 0, 0], palette: [[17,96,114], [100,223,204], [255,181,121]],
    w: 81, h: 81, refH: 81, distance: 3.85, scale: studio ? 1.12 : .87,
    lift: studio ? .078 : 0, forward, eye: forward.map(v => -3.85*v),
    right: [cos(yaw),0,-sin(yaw)],
    up: [-sin(yaw)*sin(pitch),cos(pitch),-cos(yaw)*sin(pitch)]
  }
}

for (const studio of [false,true]) {
  const mode = studio ? 'Studio' : 'Normal'
  test(mode + ' uses identical shading on matched moving and stationary rays', () => {
    for (let kind=0; kind<6; kind++) {
      const s = camera(kind, studio)
      const full = renderer(s).tile(0,81)
      const preview = renderer({...s,w:27,h:27,preview:true}).tile(0,27)
      let largestError=0
      for (let y=0; y<27; y++) for (let x=0; x<27; x++) {
        const i=4*((3*y+1)*81+3*x+1)
        for (let c=0; c<3; c++) {
          largestError=Math.max(largestError, Math.abs(full[i+c]-preview[4*(y*27+x)+c]))
        }
      }
      assert.ok(largestError<=1, 'shape '+kind+' changed by '+largestError+' levels')
    }
  })
}

test('Studio stores separate depths for the floating object and the shaded floor', () => {
  const s=camera(0,true)
  const depth=new Float32Array(81*81)
  const pixels=renderer(s).tile(0,81,depth)
  assert.ok(depth[40*81+40]>0)
  const shade=67*81+40
  const lit=67*81+12
  assert.ok(depth[shade]<0 && depth[lit]<0)
  assert.ok(pixels[4*shade]+15<pixels[4*lit])
})

test('A surface hit survives the approach to 32,768×', () => {
  const s=camera(0,false)
  for (let i=0; i<=15; i++) {
    s.iterations=14+2*i
    const point=renderer(s).pick(0,0)
    assert.ok(point?.every(Number.isFinite))
    s.distance=Math.hypot(...point.map((x,j)=>x-s.eye[j]))/2
    assert.ok(s.distance>0)
    s.eye=point.map((x,j)=>x-s.forward[j]*s.distance)
  }
  assert.ok(s.distance<.0001)
})
