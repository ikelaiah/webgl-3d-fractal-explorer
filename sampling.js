// Maintain per-pixel sums in linear light. A converged pixel is frozen for
// subsequent passes, keeping alpha coverage and scene radiance independent.
function accumulation(s,n){
  const adaptive=s.studio&&s.adaptive&&s.samples>=8
  const sum=new Float32Array(n*4)
  const guide=new Float32Array(n*4)
  const active=adaptive?new Uint8Array(n).fill(1):null
  const variance=adaptive?new Float32Array(n):null
  const counts=adaptive?new Uint16Array(n):null
  // Rare receiver bounces and partial area-light occlusion can look
  // converged when the first few samples all miss.
  const floorMinimum=s.transport==='Global illumination'&&s.bounces?16:s.areaShadows?8:4
  let remaining=n
  function add(pixels,start,pass,geometry){
    // The first Studio sample is already linear RGBA. Tiles never overlap.
    if(s.studio&&!pass){
      sum.set(pixels,start)
      if(geometry)guide.set(geometry,start)
      if(counts)counts.fill(1,start/4,(start+pixels.length)/4)
      return
    }
    for(let j=0;j<pixels.length;j+=4){
      const i=start+j,k=i>>2
      if(active&&!active[k])continue
      if(!pass&&geometry)for(let c=0;c<4;c++)guide[i+c]=geometry[j+c]
      if(!s.studio){
        const a=pixels[j+3]/255
        for(let c=0;c<3;c++)sum[i+c]+=pixels[j+c]*a
        sum[i+3]+=a
        continue
      }
      if(active){
        const count=++counts[k]
        if(pass){
          let delta=0
          for(let c=0;c<4;c++){
            const x=pixels[j+c]-sum[i+c]/pass
            delta+=x*x
          }
          variance[k]+=delta*pass/count
        }
      }
      for(let c=0;c<4;c++)sum[i+c]+=pixels[j+c]
    }
  }
  // First-pass guides stay immutable across tiles. Inspect only neighbours
  // in this band, and only when the variance test would retire a pixel.
  function discontinuity(i,j){
    return Math.abs(guide[i+3]-guide[j+3])>.035*Math.abs(guide[i+3])||
      guide[i]*guide[j]+guide[i+1]*guide[j+1]+guide[i+2]*guide[j+2]<.8
  }
  function check(pass){
    if(!active||pass%4||pass<4)return
    for(let k=0;k<n;k++){
      if(!active[k])continue
      const i=k*4
      const alpha=sum[i+3]/pass
      const edge=alpha>0&&alpha<1
      const minimum=edge?32:guide[i+3]>0?(s.properties[3]>.3||s.properties[1]>.6?16:8):floorMinimum
      if(pass<minimum)continue
      const mean=(sum[i]+sum[i+1]+sum[i+2])/(3*pass)
      const limit=s.threshold*(.12+mean)
      const budget=limit*limit*pass*(pass-1)
      if(variance[k]>=budget)continue
      const depth=guide[i+3]
      const sensitive=depth>0?(s.reflection&&mean>.65):s.areaShadows&&mean<.35
      const boundary=depth>0&&(
        k%s.w&&discontinuity(i,i-4)||k%s.w<s.w-1&&k+1<n&&discontinuity(i,i+4)||
        k>=s.w&&discontinuity(i,i-4*s.w)||k+s.w<n&&discontinuity(i,i+4*s.w))
      if(variance[k]<budget*(boundary?.45:sensitive?.65:1)){
        active[k]=0
        remaining--
      }
    }
  }
  function resolve(pass){
    if(!active)return sum
    const result=sum.slice()
    for(let k=0;k<n;k++){
      if(counts[k]===pass)continue
      const factor=pass/Math.max(1,counts[k])
      for(let c=0;c<4;c++)result[4*k+c]*=factor
    }
    return result
  }
  return {active,add,check,resolve,guide,get remaining(){return remaining}}
}

// Cross-bilateral filtering. Reject silhouettes, large depth jumps and
// discontinuous normals before applying the radiance weight.
function denoise(s,buffer,guide,pass){
  if(!s.denoise||!guide||pass<2||s.layer)return buffer
  const dst=buffer.slice(),w=s.w,n=buffer.length/4
  const detail=s.preserve??.75,amount=s.denoise
  for(let k=w+1;k<n-w-1;k++){
    const i=k*4,z=guide[i+3]
    if(!buffer[i+3]||!z||!(k%w)||(k+1)%w===0)continue
    const depthScale=(18+140*detail)/Math.max(.005,Math.abs(z))
    const colorScale=(1+18*detail)/(pass+buffer[i]+buffer[i+1]+buffer[i+2])
    let weight=0,r=0,g=0,b=0
    for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
      const j=i+4*(x+y*w)
      if(guide[j+3]*z<=0||buffer[j+3]!==buffer[i+3])continue
      const dz=(guide[j+3]-z)*depthScale
      const dot=guide[i]*guide[j]+guide[i+1]*guide[j+1]+guide[i+2]*guide[j+2]
      const diff=colorScale*(Math.abs(buffer[j]-buffer[i])+Math.abs(buffer[j+1]-buffer[i+1])+Math.abs(buffer[j+2]-buffer[i+2]))
      const v=1/(1+dz*dz+diff*diff+Math.max(0,1-dot)*(6+48*detail)+.4*(x*x+y*y))
      weight+=v;r+=buffer[j]*v;g+=buffer[j+1]*v;b+=buffer[j+2]*v
    }
    if(weight){
      dst[i]+=amount*(r/weight-buffer[i]);dst[i+1]+=amount*(g/weight-buffer[i+1]);dst[i+2]+=amount*(b/weight-buffer[i+2])
    }
  }
  return dst
}
if(typeof module!=='undefined')module.exports={accumulation,denoise}
