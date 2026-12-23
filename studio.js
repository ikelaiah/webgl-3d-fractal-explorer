// Analytic high dynamic range environments. Map coordinates rotate around Y.
// Each source panel has a longitude, elevation (unit Y), half widths and RGB radiance.
const studios={
  'Infinity studio':{sky:['#59616f','#bac2ce'],ambient:[.33,.37,.44],panels:[
    [-1,.34,.37,.53,4,4.2,4.6],[1.5,.26,.13,.7,6,5.8,5.2],[3,.54,.88,.14,3,3,3]]},
  'Luxury showroom':{sky:['#14141c','#44434c'],ambient:[.16,.15,.18],panels:[
    [-1.4,.29,.09,.78,8,7.7,7.2],[1.4,.29,.09,.78,8,7.7,7.2],[0,.78,2.4,.075,9,8,7]]},
  'Art gallery':{sky:['#c7b7a1','#e2d7c2'],ambient:[.48,.41,.33],panels:[
    [-1.8,.67,.65,.24,5,4,3],[1.7,.55,.41,.32,3.4,3,2.6],[.4,.42,.19,.4,2,2,2]]},
  'Industrial loft':{sky:['#484f59','#93938d'],ambient:[.28,.32,.38],panels:[
    ...[-1.65,-1.34,-1.03,-.72].map(x=>[x,.25,.138,.56,4.4,5.2,6.2]),[2.4,.46,.34,.5,3.2,2.7,2.1]]},
  'Black void':{sky:['#000000','#000000'],ambient:[.016,.018,.023],panels:[
    [2.3,.22,.07,.65,4.2,4.8,6],[-2.3,.22,.07,.65,4.2,4.8,6]]},
  'Golden hour':{sky:['#a9a4bc','#ffc687'],ambient:[.63,.37,.21],panels:[
    [-1.82,.09,.15,.14,14,6,1.6],[0,.72,3.15,.24,1.1,1.3,1.8],[1.4,.12,1.4,.18,2,.81,.3]]},
  'Overcast daylight':{sky:['#9daec4','#dde1ea'],ambient:[.52,.61,.72],panels:[
    [0,.79,3.15,.5,1.5,1.7,2.2],[-1,.25,.71,.33,1.4,1.5,1.6]]},
  'Neon studio':{sky:['#140e2c','#37204b'],ambient:[.27,.12,.42],panels:[
    [-1.2,.1,.19,.79,.02,4.3,8],[1.7,.12,.23,.77,9,.05,3.6],[0,.8,2,.09,3,1,8]]},
  'Jewellery studio':{sky:['#13151b','#706b65'],ambient:[.21,.21,.23],panels:[
    ...[-2.4,-1.72,-.41,.54,1.36,2.58].map((x,i)=>[x,.2,.07+.18*(i%2),.63,8.5,8,7.2]),
    [0,.87,3.15,.09,7,8,9]]}
}

// Accumulate radiance before the display transform. Blur only the bright pass,
// keeping alpha separate so transparent exports have clean antialiased edges.
// Workers and exports can run straight through. On the UI thread, yield
// between chunks of the same calculation so controls can interrupt a pass.
function develop(s,buffer,count=1,bits=8){
  const steps=developSteps(s,buffer,count,bits)
  let part
  do{part=steps.next()}while(!part.done)
  return part.value
}
async function developViewport(s,buffer,count,live){
  const steps=developSteps(s,buffer,count,8)
  let start=performance.now()
  while(live()){
    const part=steps.next()
    if(part.done)return part.value
    if(performance.now()-start<10)continue
    if(globalThis.scheduler?.yield)await globalThis.scheduler.yield()
    else await new Promise(resolve=>setTimeout(resolve,0))
    start=performance.now()
  }
}
function* developSteps(s,buffer,count,bits){
  const {w,h,exposure=0,contrast=1,temperature=6500,vignette=0,bloom=0}=s
  const limit=bits===16?65535:255
  const out=bits===16?new Uint16Array(buffer.length):new Uint8ClampedArray(buffer.length)
  // Gamma is monotone. Reuse the exact output byte only where both ends
  // of a bin round identically. Boundaries, HDR and 16-bit retain pow().
  const encode=y=>Math.round(limit*Math.max(0,Math.min(1,(Math.pow(y,1/2.2)-.5)*contrast+.5)))
  let table
  if(bits===8){
    if(developSteps.gamma?.contrast!==contrast){
      const values=new Uint8Array(4097)
      for(let i=0;i<=4096;i++)values[i]=encode(i/4096)
      developSteps.gamma={contrast,values}
    }
    table=developSteps.gamma.values
  }
  // AgX base contrast in the inset working space. Return display-linear
  // RGB so the shared encoder applies gamma and contrast only once.
  function agx(r,g,b){
    function curve(x){
      const t=Math.min(1,Math.max(0,(Math.log2(Math.max(1e-8,x))+12.47393)/16.5))
      return (((((15.5*t-40.14)*t+31.96)*t-6.868)*t+.4298)*t+.1191)*t-.00232
    }
    const x=curve(.84248*r+.07843*g+.07922*b)
    const y=curve(.04233*r+.87847*g+.07917*b)
    const z=curve(.04238*r+.07843*g+.87914*b)
    return [1.19688*x-.09802*y-.09903*z,-.0529*x+1.1519*y-.09896*z,-.05297*x-.09804*y+1.15107*z]
  }
  const white=(temperature-6500)/4000
  const power=2**exposure
  const gains=[power*2**(.57*white),power*2**(-.1*Math.abs(white)),power*2**(-.64*white)]
  const radius=bloom&&!s.preview?Math.max(2,Math.round(h*.013)):0
  let blur
  if(radius){
    const n=buffer.length/4
    blur=new Float32Array(n*3)
    for(let i=0;i<n;i++){
      if(i&&i%32768===0)yield
      const j=4*i
      const peak=Math.max(buffer[j],buffer[j+1],buffer[j+2])*power/count
      const weight=Math.max(0,1-.68/Math.max(.001,peak))/count
      for(let c=0;c<3;c++)blur[3*i+c]=buffer[j+c]*weight
    }
    const scratch=new Float32Array(blur.length)
    function* box(src,dst,width,height,dx,dy,r){
      const rows=Math.max(1,Math.floor(32768/width))
      for(let y=0;y<height;y++)for(let c=0;c<3;c++){
        if(!c&&y%rows===0)yield
        const first=y*dy+c
        let sum=src[first]*(r+1)
        for(let k=1;k<=r;k++)sum+=src[first+Math.min(width-1,k)*dx]
        for(let x=0;x<width;x++){
          dst[first+x*dx]=sum/(2*r+1)
          sum+=src[first+Math.min(width-1,x+r+1)*dx]-src[first+Math.max(0,x-r)*dx]
        }
      }
    }
    for(const r of [radius,Math.ceil(radius/2)]){
      yield* box(blur,scratch,w,n/w,3,3*w,r)
      yield* box(scratch,blur,n/w,w,3*w,3,r)
    }
  }
  for(let j=0;j<buffer.length;j+=4){
    if(j%131072===0)yield
    const alpha=buffer[j+3]
    if(!alpha)continue
    const i=j/4,u=((s.left||0)+i%w+.5)/(s.frameWidth||w)-.5,v=((s.top||0)+(s.bandStart||0)+Math.floor(i/w)+.5)/(s.frameHeight||h)-.5
    const falloff=1-vignette*Math.min(1,2.2*(u*u+v*v))
    let mapped,noise=0
    if(s.agx||!s.preview&&(s.grain||s.fringe)){
      const px=i%w,py=Math.floor(i/w)
      const row=py+(s.bandStart||0)+(s.top||0)
      let hash=Math.imul(row+1,2246822519)^Math.imul(px+1+(s.left||0),2654435761)
      hash=Math.imul(hash^(hash>>>16),0x7feb352d)
      noise=(s.preview?0:s.grain||0)*.06*(hash/2147483648)
      const rgb=[]
      for(let c=0;c<3;c++){
        const offset=(s.preview?0:s.fringe||0)*(c-1)*6*(u*u+v*v)
        const x=Math.min(w-1,Math.max(0,px+Math.round(u*offset)))
        const y=Math.min(buffer.length/(4*w)-1,Math.max(0,py+Math.round(v*offset)))
        const k=4*(x+w*y)
        rgb.push(((buffer[k+3]?buffer[k+c]/buffer[k+3]:buffer[j+c]/alpha)+(blur?blur[3*i+c]*bloom:0))*gains[c]*falloff)
      }
      mapped=s.agx?agx(...rgb).map(x=>Math.max(0,x)**2.2):rgb
    }
    for(let c=0;c<3;c++){
      if(mapped){
        const x=mapped[c]
        const y=s.agx||s.filmic===false?x:x*(2.51*x+.03)/(x*(2.43*x+.59)+.14)
        out[j+c]=Math.max(0,Math.min(limit,encode(y)+limit*noise))
        continue
      }
      const value=buffer[j+c]/alpha+(blur?blur[3*i+c]*bloom:0)
      const x=Math.max(0,value*gains[c]*falloff)
      // Narkowicz fit of the ACES filmic curve, followed by display gamma.
      const y=s.filmic===false?x:x*(2.51*x+.03)/(x*(2.43*x+.59)+.14)
      const bin=(y*4096)|0
      out[j+c]=table&&y<1&&table[bin]===table[bin+1]?table[bin]:encode(y)
    }
    out[j+3]=Math.round(limit*alpha/count)
  }
  return out
}

function studioRenderer(s,look,{field,trace,visibility,ray}){
  const {sin,cos,atan2,sqrt,abs,min,max,exp,PI}=Math
  const {eye,forward,right,up,scale,distance,w,h,refH=h,lift=0,palette,level=0,pass=0}=s
  const {id,finish,sources,colors,floor,top,bottom,reflection,occlusion}=look
  const [rough,metal,specular,transmission,ior,texture,coat,emission,scatter]=s.properties
  const env=s.hdr||studios[s.environment]||studios['Infinity studio']
  const rotation=(s.rotation||0)*PI/180,envPower=s.envPower??1
  const progressive=!s.preview&&(s.samples||1)>1
  const maxBounce=s.preview?0:Math.min(12,s.bounces??(level===3?3:level===2?1:0))
  const clamp=x=>max(0,min(1,x))
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const add=(a,b,t)=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]]
  const norm=a=>{const r=1/max(1e-12,sqrt(dot(a,a)));return [a[0]*r,a[1]*r,a[2]*r]}
  const frac=x=>x-Math.floor(x)
  function normal(p,e){
    const [x,y,z]=p
    return norm([field(x+e,y,z)-field(x-e,y,z),field(x,y+e,z)-field(x,y-e,z),field(x,y,z+e)-field(x,y,z-e)])
  }
  // Invert the display curve for screen-picked backdrop colours.
  function decode(c){
    const y=c**2.2
    if(s.filmic===false)return y
    const a=2.51-2.43*y,b=.03-.59*y
    return (sqrt(b*b+.56*a*y)-b)/(2*a)
  }
  const skyA=top.map(decode),skyB=bottom.map(decode)
  const tilt=(s.elevation||0)*PI/180
  const ca=cos(rotation),sa=sin(rotation),ce=cos(tilt),se=sin(tilt)
  const rotate=d=>[ca*d[0]+sa*d[2],ce*d[1]+se*(sa*d[0]-ca*d[2]),se*d[1]+ce*(ca*d[2]-sa*d[0])]
  const unrotate=d=>[ca*d[0]+sa*(se*d[1]-ce*d[2]),ce*d[1]+se*d[2],sa*d[0]+ca*(ce*d[2]-se*d[1])]
  function panorama(d,r){
    const [x,y,z]=rotate(d),levels=env.levels
    const map=levels[min(levels.length-1,Math.round(max(r*r,s.hdrBlur||0)*(levels.length-1)))]
    const {width,height,data}=map
    const u=width*frac(.5+atan2(x,z)/(2*PI))-.5,v=clamp(Math.acos(max(-1,min(1,y)))/PI)*(height-1)
    const a=Math.floor(u),b=Math.floor(v),f=u-a,g=v-b
    const i=3*(b*width+(a+width)%width),j=3*(b*width+(a+1)%width),step=b+1<height?width*3:0
    const value=[]
    for(let c=0;c<3;c++)value.push(env.gain*envPower*((1-g)*((1-f)*data[i+c]+f*data[j+c])+g*((1-f)*data[i+c+step]+f*data[j+c+step])))
    return value
  }
  // One-sample balance heuristic between luminance-weighted environment
  // directions and the cosine-weighted hemisphere of the surface.
  function irradiance(p,n,e){
    const {width,height,data}=env.levels[0]
    let l,k
    if(random()<.5){
      let low=0,high=env.cdf.length-1
      const u=random()
      while(low<high){
        const mid=(low+high)>>1
        if(env.cdf[mid]<u)low=mid+1
        else high=mid
      }
      k=low
      const a=2*PI*((k%width+random())/width-.5),b=PI*(Math.floor(k/width)+random())/height
      l=unrotate([sin(a)*sin(b),cos(b),cos(a)*sin(b)])
    }else{
      const [u,v]=basis(n),[a,b]=disk()
      l=add(add(add([0,0,0],u,a),v,b),n,sqrt(max(0,1-a*a-b*b)))
      const d=rotate(l)
      k=Math.floor(frac(.5+atan2(d[0],d[2])/(2*PI))*width)+width*min(height-1,Math.floor(Math.acos(max(-1,min(1,d[1])))/PI*height))
    }
    const pdf=max(0,dot(n,l))/PI
    if(!pdf)return [0,0,0]
    const start=add(p,n,2*e)
    const vis=visibility(start[0],start[1],start[2],l[0],l[1],l[2],8,e,true)
    const i=k*3,lum=.213*data[i]+.715*data[i+1]+.072*data[i+2]+1e-6
    const envPDF=lum*width*height/(2*PI*PI*env.total)
    const factor=2*pdf*env.gain*envPower*vis/(pdf+envPDF)
    return [data[i]*factor,data[i+1]*factor,data[i+2]*factor]
  }
  function sky(d){
    if(s.hdr&&s.showHDR)return panorama(d,0)
    const t=clamp(.38-1.45*d[1])
    return skyA.map((a,c)=>a+(skyB[c]-a)*t)
  }
  function environment(d,r){
    if(s.hdr)return panorama(d,r).map(x=>x*(s.reflectPower??1))
    const a=atan2(d[0],d[2])+rotation
    const value=env.ambient.map((x,c)=>x*(.23+.52*max(0,d[1]))+skyB[c]*.34*max(0,-d[1]))
    const blur=.018+r*r*.92
    for(const panel of env.panels){
      let u=abs(a-panel[0])%(2*PI)
      u=min(u,2*PI-u)
      const v=abs(d[1]-panel[1])
      const edge=clamp(.5+(panel[2]-u)/blur)*clamp(.5+(panel[3]-v)/blur)
      const gain=edge*edge*(3-2*edge)/(1+blur*2)
      for(let c=0;c<3;c++)value[c]+=gain*panel[c+4]
    }
    // Approximate the wider reflection lobe by mixing in the room average.
    for(let c=0;c<3;c++)value[c]=(s.reflectPower??1)*envPower*(value[c]*(1-.72*r)+env.ambient[c]*r*1.35)
    return value
  }
  // Pixel-local random streams make sampling independent of tile order and worker count.
  let seed
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  function disk(){
    const a=2*PI*random(),r=sqrt(random())
    return [r*cos(a),r*sin(a)]
  }
  function basis(n){
    const t=norm(abs(n[1])<.95?[n[2],0,-n[0]]:[0,n[2],-n[1]])
    return [t,[n[1]*t[2]-n[2]*t[1],n[2]*t[0]-n[0]*t[2],n[0]*t[1]-n[1]*t[0]]]
  }
  // Rotate a stratified four-point pattern between passes. A small random
  // offset inside each stratum avoids coherent shadow bands on large floors.
  const strata=[[-.375,.125],[.125,.375],[.375,-.125],[-.125,-.375]]
  const cycle=Math.floor(pass/4)
  const globalLight=progressive&&s.transport==='Global illumination'&&maxBounce>0
  const physical=globalLight||progressive&&s.transport==='Physical'
  const brushed=s.anisotropy||physical&&['gold','anodised','satin','carbon','aluminium'].includes(id)
  const emitters=sources.map((src,i)=>{
    const [x,y]=strata[(pass+i)%4]
    const u=frac(.5+x+cycle*.754877666)-.5,v=frac(.5+y+cycle*.569840291)-.5
    const axes=basis(norm(src)),size=s.sizes?.[i]??[1.3,1.7,.85][i]
    const card=s.cards?.[i]
    return {src,color:colors[i],axes,size,u,v,card}
  })
  function noise(x,y,z){
    const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z)
    const smooth=t=>t*t*(3-2*t)
    const u=smooth(x-i),v=smooth(y-j),w=smooth(z-k)
    function row(b,c){
      const base=i*137+b*7919+c*13751
      const a=frac(sin(base)*43758.5453)
      return a+(frac(sin(base+137)*43758.5453)-a)*u
    }
    const plane=c=>row(j,c)*(1-v)+row(j+1,c)*v
    return plane(k)*(1-w)+plane(k+1)*w
  }
  function pattern(type,x,y,z,e){
    const grain=frac(sin(x*387.7+y*233.1+z*435.8)*43758.54)-.5
    if(type==='marble'||type==='jade'||type==='amber'||type==='nero'||type==='quartz'||type==='opal'){
      const warp=1.5*noise(x*2,y*2,z*2)+.43*noise(6*x,6*y,6*z)+.14*noise(22*x,22*y,22*z)+.042*noise(x*78,y*78,z*78)
      const band=abs(sin(4*x+2.8*y+z*1.6+warp*6))
      if(type==='nero')return 17*exp(-band*36)+.4*(warp-1)
      return type==='marble'?- .57*exp(-band*18)-.25*exp(-band*4)+.08*grain:.52*(warp-1)-.18*exp(-band*3)
    }
    if(type==='brass')return .72*(noise(x*9,y*9,z*9)-.5)+.23*grain
    if(type==='stone'||type==='sandstone'){
      const strata=noise(4*x,38*y+sin(z*5),5*z)
      return .49*(strata-.54)+.17*grain-(noise(89*x,152*y,89*z)>.78?.65:0)
    }
    if(type==='carbon'){
      const a=25*(x+z*.61+y),b=25*(x+z*.61-y)
      const weft=(Math.floor(a)+Math.floor(b))&1
      return ((weft?.48:-.43)+.24*sin((weft?a:b)*19)) / (1+e*40)
    }
    if(type==='gold'||type==='aluminium'||type==='titanium'||type==='anodised'||type==='oxide')return (.24*sin(897*y+7*sin(5*x+z))+.19*grain)/(1+110*e)
    if(type==='concrete'||type==='clay'||type==='glaze')return .4*grain+.28*(noise(x*15,y*15,z*15)-.5)-(grain>.47?.4:0)
    return .35*grain
  }
  // Finite cylindrical plinth. Test the caps and the two side roots before marching the fractal.
  const pedestal=s.pedestal&&s.pedestal!=='None'
  const cap=floor+(s.pedestalHeight??.22),radius=s.pedestalRadius??1.46
  function plinth(o,d,limit){
    if(!pedestal)return limit
    if(d[1]<0&&o[1]>cap){
      const t=(cap-o[1])/d[1]
      if(t<limit&&(o[0]+t*d[0])**2+(o[2]+t*d[2])**2<=radius*radius)return t
    }
    const a=d[0]*d[0]+d[2]*d[2],b=o[0]*d[0]+o[2]*d[2]
    const disc=b*b-a*(o[0]*o[0]+o[2]*o[2]-radius*radius)
    if(disc>0&&a>1e-9){
      const t=(-b-sqrt(disc))/a
      const y=o[1]+t*d[1]
      if(t>0&&t<limit&&y<=cap&&y>=floor)return t
    }
    return limit
  }
  // GGX microfacet distribution, Schlick Fresnel and Smith masking.
  // Stratify both axes with a per-pixel rotation held across passes.
  // The visibility test now integrates an actual finite emitter.
  let pixelShift=0
  function lightPoint(card){
    const a=frac((pass+.5)*.754877666+pixelShift)
    const b=frac((pass+.5)*.569840291+frac(pixelShift*257.))
    return card.type===1?[.5*sqrt(b)*cos(2*PI*a),.5*sqrt(b)*sin(2*PI*a)]:[a-.5,b-.5]
  }
  function direct(p,n,d,e,albedo,f0,r,baseWeight,clear,sss,thickness,ground,secondary=false){
    const out=[0,0,0],nv=max(.001,-dot(n,d)),start=add(p,n,e*2)
    for(const {src,color,axes,size,u,v,card} of emitters){
      if(!src[3])continue
      let pos=src
      if(card){
        if(card.type===5)pos=add(p,card.axis,8)
        else if(progressive&&card.type<=2){
          const [a,b]=s.areaShadows?lightPoint(card):card.type===1?disk().map(x=>x*.5):[((pass&1)+random())*.5-.5,(((pass>>1)&1)+random())*.5-.5]
          pos=add(add(src,card.u,a),card.v,b)
        }
      }else if(progressive&&size){
        const a=frac(u+.5+(random()-.5)*.21)-.5
        const b=frac(v+.5+(random()-.5)*.21)-.5
        pos=add(add(src,axes[0],a*size),axes[1],b*size*.72)
      }
      const delta=add(pos,p,-1),r2=max(.04,dot(delta,delta)),range=sqrt(r2),l=norm(delta)
      const nl=dot(n,l),lambert=max(0,(nl+.42*sss)/(1+.42*sss))
      if(!lambert&&!sss)continue
      const visible=lambert>0&&plinth(start,l,range)===range?visibility(start[0],start[1],start[2],l[0],l[1],l[2],range,e,card?progressive||card.type>=3:progressive&&s.softness===0):0
      if(s.layer==='Shadow'&&!secondary)shadowLayer=max(shadowLayer,(1-visible)*lambert)
      let flux=src[3]/r2
      if(card){
        const facing=dot(card.axis,l)
        if(card.type===5)flux=src[3]/16
        else{
          flux*=Math.pow(r2/16,1-card.falloff*.5)
          if(card.type<3)flux*=max(0,facing)
          if(card.type===3)flux*=clamp((facing-card.cone)*8/(1-card.cone))
        }
      }
      const wrap=sss*exp(-thickness*4)*(.16+.84*max(0,-nl))*.48
      const diffuse=baseWeight*(lambert*visible+wrap)/PI
      let spec=0,f=0,coatSpec=0
      if(nl>0&&visible>0&&!ground){
        const half=norm(add(l,d,-1))
        const nh=clamp(dot(n,half)),vh=clamp(dot(l,half))
        f=(1-vh)**5
        const a2=max(.00004,r**4+(card&&(progressive||card.type>=3)?0:progressive?.025:.05)*size*size/r2)
        let den=nh*nh*(a2-1)+1
        if(brushed){
          const [u,v]=basis(n),stretch=1+4*(s.anisotropy||.22)
          den=a2*nh*nh+(dot(u,half)/stretch)**2+(dot(v,half)*stretch)**2
        }
        const k=(r+1)**2/8
        const smith=nl/((nv*(1-k)+k)*(nl*(1-k)+k))
        spec=visible*a2*smith/(4*PI*den*den)
        if(clear)coatSpec=clear*visible*(.04+.96*f)*.009*smith/(4*PI*(1-.991*nh*nh)**2)
      }
      for(let c=0;c<3;c++){
        const fresnel=f0[c]+(1-f0[c])*f
        if(ground&&transmission>.1&&visible<1)out[c]+=flux*color[c]*transmission*(1-visible)*finish.tint[c]*albedo[c]*lambert*.21
        let diffuseLight=diffuse
        if(s.diffusion&&sss){
          const mean=s.diffusion*(.18+.82*albedo[c])
          const scattered=sss*exp(-max(.002,thickness)/mean)*(.2+.8*max(0,-nl))
          diffuseLight=baseWeight*((1-.5*sss)*lambert*visible+scattered)/PI
        }
        out[c]+=color[c]*flux*(albedo[c]*(1-f0[c])*diffuseLight+spec*fresnel+coatSpec)
      }
    }
    return out
  }
  function refract(d,n,eta){
    const c=clamp(-dot(d,n)),k=1-eta*eta*(1-c*c)
    if(k<0)return add(d,n,2*c)
    return norm(add(d,n,c-sqrt(k)/eta))
  }
  // Signed fields support a second interface. Many escape-time estimators
  // only return nonnegative distances. Treat those as thin dielectric shells.
  // Search for a signed-field exit, staying in the medium on total internal reflection.
  function interfacePath(p,n,d,e,index,blur){
    let dir=refract(d,n,1/index)
    if(blur&&rough>.08){
      const [x,y]=disk(),[u,v]=basis(dir)
      dir=norm(add(add(dir,u,x*rough*rough),v,y*rough*rough))
    }
    let q=add(p,dir,e*5),sd=field(...q),length=e*5
    if(sd>=0||s.preview)return {dir,length:.17}
    for(let bounce=0;bounce<6;bounce++){
      for(let i=0;i<40&&length<7;i++){
        const step=max(e,-sd)
        q=add(q,dir,step);length+=step
        sd=field(...q)
        if(sd>=-e){
          const back=normal(q,e).map(x=>-x)
          dir=refract(dir,back,index)
          if(dot(dir,back)<0)return {origin:add(q,back,-4*e),dir,length}
          q=add(q,back,4*e);sd=field(...q)
          break
        }
      }
    }
    return {dir,length}
  }
  // Sample within each RGB sensitivity band, using a Cauchy curve
  // relative to 550 nm. Keep the same optical model for the photon map.
  function refractiveIndex(channel,t){
    const wavelength=650-100*channel+80*(t-.5)
    return max(1,ior+(s.dispersion||0)*.16*((550/wavelength)**2-1))
  }
  function transmit(p,n,d,e,depth){
    const split=depth===0&&!s.preview&&s.dispersion
    const transport=(index)=>{
      const {dir,length,origin}=interfacePath(p,n,d,e,index,progressive)
      let rgb
      if(origin&&depth<min(maxBounce,3))rgb=radiance(origin,dir,depth+1)
      else{
        const bg=sky(dir),envLight=environment(dir,rough)
        rgb=bg.map((v,c)=>v*.68+.53*envLight[c])
      }
      return rgb.map((v,c)=>v*exp(-(s.absorption||0)*length*(1.06-finish.tint[c])))
    }
    if(split&&s.spectral){
      const t=progressive?frac((pass+.5)*.618033989):.5
      return [0,1,2].map(c=>transport(refractiveIndex(c,t))[c])
    }
    if(split&&physical){
      // Cauchy dispersion relative to the green channel at 550 nm.
      return [650,550,450].map((w,c)=>transport(max(1,ior+split*.16*((550/w)**2-1)))[c])
    }
    if(split)return [-1,0,1].map((k,c)=>transport(max(1,ior+k*split*.075))[c])
    return transport(ior)
  }
  // Splat light paths on a world-space receiver, once per set of lights and geometry.
  function photons(first=0,last=Infinity,map){
    const count=s.spectral?8192:2048,width=s.spectral?256:128
    map??=new Float32Array(width*width*3)
    for(const {src,color,card} of emitters){
      if(src[1]<=0||!src[3])continue
      const axis=norm(src).map(x=>-x),[u,v]=basis(axis)
      const focus=add(src,axis,sqrt(dot(src,src)))
      for(let i=first;i<min(last,count);i++){
        const a=i*2.399963,r=1.55*sqrt((i+.5)/count)
        const target=add(add(focus,u,r*cos(a)),v,r*sin(a))
        let light=src
        if(s.spectral&&card&&card.type<3){
          const x=frac((i+.5)*.754877666),y=frac((i+.5)*.569840291)
          const dx=card.type===1?.5*sqrt(y)*cos(2*PI*x):x-.5
          const dy=card.type===1?.5*sqrt(y)*sin(2*PI*x):y-.5
          light=add(add(src,card.u,dx),card.v,dy)
        }
        if(s.spectral&&card?.type===5)light=add(target,card.axis,8)
        const d=norm(add(target,light,-1))
        const hit=trace(d,false,light,12)
        if(!hit)continue
        const p=hit.slice(0,3),e=hit[3]*1.6,n=normal(p,e)
        for(let c=0;c<3;c++){
          const eta=s.spectral?refractiveIndex(c,frac((i+.5)*.618033989)):max(1,ior+(c-1)*(s.dispersion||0)*.075)
          const path=interfacePath(p,n,d,e,eta,false)
          if(path.dir[1]>=-.02)continue
          const o=path.origin||p
          const q=add(o,path.dir,(floor-o[1])/path.dir[1])
          const x=width*(.5+q[0]*.15625),y=width*(.5+q[2]*.15625)
          if(x<3||y<3||x>width-4||y>width-4)continue
          let flux=color[c]*src[3]*finish.tint[c]*exp(-path.length*(s.absorption||0)*(1-finish.tint[c]))*.003/max(1,dot(src,src)*.05)
          if(s.spectral){
            const cosIn=clamp(-dot(d,n)),f0=((eta-1)/(eta+1))**2
            flux*=(1-f0)*(1-(1-cosIn)**5)
            if(card&&card.type<3)flux*=max(0,-dot(d,card.axis))
            if(card?.type===3)flux*=clamp((-dot(d,card.axis)-card.cone)*8/(1-card.cone))
          }
          for(let j=Math.floor(y)-2;j<=y+2;j++)for(let k=Math.floor(x)-2;k<=x+2;k++){
            map[(j*width+k)*3+c]+=flux*exp(-.38*((j-y)**2+(k-x)**2))
          }
        }
      }
    }
    return map
  }
  const grounds={
    'White stone':[.69,.66,.61],'Black lacquer':[.017,.018,.023],
    'Concrete':[.25,.245,.23],'Brass':[.57,.33,.1],'Mirror':[.085,.097,.11]
  }
  // A flat, opaque floor has a constant +Y normal and only the Lambert
  // term. Avoid building several temporary vectors per light per pixel.
  function floorLight(x,y,z,base){
    const out=[0,0,0],e=.0006
    for(const light of emitters){
      const {src,color}=light
      if(!src[3])continue
      let pos=src
      if(progressive&&light.size){
        const {u,v,size,axes}=light
        const a=frac(u+.5+(random()-.5)*.21)-.5
        const b=frac(v+.5+(random()-.5)*.21)-.5
        pos=add(add(src,axes[0],a*size),axes[1],b*size*.72)
      }
      const dy=pos[1]-y
      if(dy<=0)continue
      const dx=pos[0]-x,dz=pos[2]-z
      const squared=dx*dx+dy*dy+dz*dz,r2=max(.04,squared)
      const inv=1/max(1e-12,sqrt(squared)),nl=dy*inv
      const vis=visibility(x,y+2*e,z,dx*inv,nl,dz*inv,sqrt(r2),e,progressive&&s.softness===0)
      const diffuse=nl*vis/PI,flux=src[3]/r2
      for(let c=0;c<3;c++)out[c]+=color[c]*flux*(base[c]*diffuse)
    }
    return out
  }
  const receiverBound=s.kind===6?1.39:s.kind===0&&s.power>=5?1.43:3
  const wall=s.placement==='Wall mounted'
  const simpleFloor=!wall&&!s.cards&&!pedestal&&transmission<=.1&&s.layer!=='Shadow'
  function groundColor(p,d,isCap,depth){
    const x=p[0],z=wall?p[1]:p[2],rho=sqrt(x*x+z*z)
    const side=isCap&&abs(p[1]-cap)>.00001
    const n=wall?[0,0,1]:side?[x/radius,0,z/radius]:[0,1,0]
    if(!depth)primaryNormal=n
    const type=isCap?s.pedestal:s.floorMaterial
    const base=grounds[type]||skyB
    const factor=type==='White stone'?1+.6*pattern('marble',x,p[1],z,.001):
      type==='Concrete'?1+.65*pattern('concrete',x,p[1],z,.001):1
    const lit=simpleFloor?floorLight(x,p[1],z,base):direct(p,n,d,.0006,base,[0,0,0],.8,1,0,0,0,true,depth)
    let shadow=1-.38*exp(-rho*rho*.94/max(.1,-p[1]-1.22))
    if(s.contactY!=null&&rho<2.4){
      const gap=max(0,field(...p))
      shadow=(1-.66*exp(-gap*19))*(1-.18*exp(-gap*3))
    }
    const contact=pedestal&&!isCap?1-.54*exp(-max(0,rho-radius)*13):1
    const bg=sky(d),fade=isCap?1:clamp((8-rho)/5)
    const weight=fade*fade*(3-2*fade)
    const result=base.map((v,c)=>{
      const light=(.17+.56*env.ambient[c]*envPower)*v+lit[c]*1.24
      return bg[c]+weight*(light*factor*shadow*contact-bg[c])
    })
    if(globalLight&&!depth&&weight>0){
      // Importance sample the solid angle of the sculpture as seen from
      // the receiver. Lambertian cosine divided by uniform cone PDF.
      const len=sqrt(dot(p,p)),axis=len>.001?norm(p).map(x=>-x):n
      const cone=1-sqrt(max(0,1-(receiverBound/max(.001,len))**2))
      const [u,v]=basis(axis),az=2*PI*random(),z=1-random()*cone
      const r=sqrt(max(0,1-z*z))
      const l=add(add(axis.map(x=>x*z),u,r*cos(az)),v,r*sin(az))
      const cosIn=dot(n,l)
      if(cosIn>0){
        const o=add(p,n,.0012)
        const hit=trace(l,false,o,plinth(o,l,8))
        if(hit){
          const bounced=shade(hit,l,1)
          for(let c=0;c<3;c++)result[c]+=weight*base[c]*min(8,bounced[c])*2*cone*cosIn
        }
      }
    }
    if(s.photons&&!isCap&&abs(x)<3.1&&abs(z)<3.1){
      const width=s.spectral?256:128,stride=width*3
      const u=width*(.5+.15625*x),v=width*(.5+.15625*z),i=(Math.floor(v)*width+Math.floor(u))*3
      for(let c=0;c<3;c++){
        const k=i+c,a=frac(u),b=frac(v),m=s.photons
        result[c]+=s.caustics*transmission*((1-b)*((1-a)*m[k]+a*m[k+3])+b*((1-a)*m[k+stride]+a*m[k+stride+3]))
      }
    }
    const polish=type==='Mirror'?.96:type==='Black lacquer'?.58:type==='Brass'?.48:0
    const amount=weight*(polish+(1-polish)*reflection)
    if(depth===0&&s.layer==='Shadow')shadowLayer=clamp(1-contact*shadow*(1-shadowLayer))
    if(amount>0&&depth===0){
      let reflected=add(d,n,-2*dot(n,d))
      if(s.floorRough&&progressive){
        const [u,v]=basis(n),[a,b]=disk(),spread=s.floorRough**2
        reflected=norm(add(add(reflected,u,a*spread),v,b*spread))
      }
      // Seamless floors reflect the subject. Only mirror floors show the
      // light cards themselves, which otherwise swamp the contact shadow.
      const color=radiance(add(p,n,.001),reflected,1,type!=='Mirror')
      if(color){
        if(s.layer==='Reflection')reflectionLayer=color.map(x=>amount*x)
        for(let c=0;c<3;c++)result[c]+=amount*(color[c]-result[c])
      }
    }
    return result
  }
  // Sample the visible GGX normal distribution via a spherical cap
  // (Dupuy & Benyoub). The cap excludes normals facing away from the eye.
  function visibleHalf(n,d,u,v,alpha,phi,x){
    const view=norm([-alpha*dot(d,u),-alpha*dot(d,v),max(.0001,-dot(d,n))])
    const z=1-x*(1+view[2]),radial=sqrt(max(0,1-z*z))
    const a=alpha*(view[0]+radial*cos(phi)),b=alpha*(view[1]+radial*sin(phi))
    return norm(add(add(n.map(t=>t*(view[2]+z)),u,a),v,b))
  }
  function scatterBounce(n,d,r,depth,facing,origin,albedo,f0,baseWeight,result,spec,indirect){
      // One continuation sampled from the mixture. Dividing by the full
      // mixture PDF gives the balance heuristic for the two BRDF lobes.
      const probability=max(.1,min(.92,.16+.7*metal+.1*coat+(s.traced?.24:0)))
      const survive=depth<2?1:min(.9,max(.2,Math.max(...albedo,...f0)))
      if(random()<survive){
        const [u,v]=basis(n),phi=random()*2*PI,x=random(),a2=max(.00004,r**4)
        const glossy=random()<probability
        const h=glossy?sqrt((1-x)/(1+(a2-1)*x)):sqrt(1-x)
        const lateral=sqrt(max(0,1-h*h))
        const sample=glossy&&s.traced?visibleHalf(n,d,u,v,sqrt(a2),phi,x):
          add(add(n.map(k=>k*h),u,lateral*cos(phi)),v,lateral*sin(phi))
        const l=glossy?add(d,sample,-2*dot(d,sample)):sample
        const nl=dot(n,l)
        if(nl>0){
          const half=norm(add(l,d,-1)),nh=clamp(dot(n,half)),vh=max(.0001,dot(l,half))
          const D=a2/(PI*(1+(a2-1)*nh*nh)**2)
          const specPDF=s.traced?D/(2*(facing+sqrt(a2+(1-a2)*facing*facing))):D*nh/(4*vh)
          const pdf=(1-probability)*nl/PI+probability*specPDF
          const k=(1+r)**2/8,G=nl/(4*(facing*(1-k)+k)*(nl*(1-k)+k))
          const incoming=radiance(origin,l,depth+1,true)
          if(incoming)for(let c=0;c<3;c++){
            // The sampled surface replaces the environment on this path.
            spec[c]=indirect[c]=0
            const F=f0[c]+(1-f0[c])*(1-vh)**5
            const weight=(baseWeight*albedo[c]*(1-F)*nl/PI+F*D*G)/(pdf*survive)
            result[c]+=min(12,weight*incoming[c])
          }
        }
      }
  }
  function shade(hit,d,depth){
    const [x,y,z,eps,q]=hit,p=[x,y,z],e=eps*1.6
    let n=normal(p,e)
    const micro=s.imperfection||0
    let defect=0
    if(micro){
      const size=s.microScale||1,shift=(s.seed||1)*.713
      const a=(x+.6*z)*size+shift,b=(y-.26*z)*size+shift
      const scratch=sin(b*850+2*sin(a*21)),pore=noise(a*87,b*87,z*73)
      const cells=abs(sin(15*a+3*noise(a*5,b*4,z*8))*sin(19*b+3*noise(a*4,b*5,z*3)))
      const print=sin(148*sqrt(a*a+.7*b*b)+4*sin(b*11))
      const value=s.flaw==='Scratches'?scratch**19:s.flaw==='Pores'?max(0,.45-pore)*3:
        s.flaw==='Fingerprints'?print*.5:s.flaw==='Cracked glaze'?exp(-cells*70):
        s.flaw==='Dust'?max(0,n[1])*(pore>.6?1:0):s.flaw==='Inclusions'?noise(a*27,b*27,z*22)**5:
        s.flaw==='Edge wear'?1-max(0,-dot(n,d)):pore-.5
      defect=micro*value/(1+e*80*size)
      n=norm(add(n,basis(n)[0],defect*.14))
    }
    const facing=clamp(-dot(n,d))
    if(!depth)primaryNormal=n
    let grain=texture?texture*pattern(id,x,y,z,e):0
    if(physical&&id==='marble'){
      const vein=sin(12*x+4*y-2*z+3*noise(9*x,9*y,9*z))
      grain-=texture*.21*exp(-abs(vein)*36)
    }
    const r=max(.035,min(1,rough+grain*.23+abs(defect)*.42))
    let ao=0
    for(let i=1;i<=5;i++){
      const step=e*2.8**i*(s.aoRadius??1)
      ao+=clamp(1-field(x+step*n[0],y+step*n[1],z+step*n[2])/step)
    }
    const ambient=max(.08,1-ao*.19*occlusion)
    const f=clamp((q*2.45+.24*sin(8*y+5*x+3*z)+.15)*.5)*2,k=min(1,f|0)
    const albedo=[],f0=[],fresnel=[]
    const dielectric=2*specular*((ior-1)/(ior+1))**2
    const fr=(1-facing)**5
    for(let c=0;c<3;c++){
      const tint=(palette[k][c]*(1-f+k)+palette[k+1][c]*(f-k))/255
      let pigment=finish.tint[c]*tint*tint
      if(id==='pearl'||id==='holo'||id==='opal'||id==='oxide'){
        const a=id==='pearl'?.28:id==='opal'?.46:.85
        pigment*=1-a*.67+a*cos((id==='holo'?21:10)*facing+2.0944*c+1.7*n[1]+grain)
      }
      if(physical&&(id==='pearl'||id==='holo'))pigment*=.88+.12*cos(32*facing+4*grain+c*2.0944)
      if(s.film)pigment*=1+s.film*(.62*cos(22*facing+2.0944*c+grain*3)-.25)
      albedo[c]=clamp(pigment*(1+grain-.53*defect))
      f0[c]=clamp(dielectric*(1-metal)+metal*specular*albedo[c])
      fresnel[c]=f0[c]+(max(1-r,f0[c])-f0[c])*fr
    }
    let thickness=0
    if(scatter&&!s.diffusion)for(const step of [.025,.08,.19]){
      thickness+=max(0,min(step,-field(x-step*n[0],y-step*n[1],z-step*n[2])))
    }
    if(s.diffusion&&scatter){
      for(let i=1;i<=3;i++){
        const step=i*s.diffusion*.5
        thickness+=clamp(.5-field(x-step*n[0],y-step*n[1],z-step*n[2])/step)*step/3
      }
    }
    const baseWeight=(1-metal)*(1-transmission)
    const result=direct(p,n,d,e,albedo,f0,r,baseWeight,coat,scatter,thickness,false,depth)
    const reflected=add(d,n,2*facing)
    let spec=environment(reflected,r)
    const origin=add(p,n,e*3)
    const continuation=depth<2?0:random()
    if(s.cards)for(const {card,src,color} of emitters){
      if(card.type>2||!src[3])continue
      const c=dot(card.axis,reflected)
      if(c<=0)continue
      const t=dot(add(src,p,-1),card.axis)/c
      if(t<=0)continue
      const q=add(add(p,src,-1),reflected,t)
      const a=dot(q,card.u)/max(.001,dot(card.u,card.u)),b=dot(q,card.v)/max(.001,dot(card.v,card.v))
      const edge=card.type===1?sqrt(a*a+b*b):max(abs(a),abs(b))
      const g=clamp(.5+(.5-edge)/(.015+r*r*t))*src[3]/(8+32*r*r)
      for(let i=0;i<3;i++)spec[i]+=color[i]*g
    }
    if(!physical&&depth<maxBounce&&continuation<(transmission>.5?.2:.5)&&dot(n,reflected)>0&&(s.traced||metal>.15||r<.35||coat>.2)){
      let bounce=reflected
      if(progressive&&s.traced){
        const [u,v]=basis(n),phi=random()*2*PI,x=random()
        const half=visibleHalf(n,d,u,v,r*r,phi,x)
        const sample=add(d,half,-2*dot(d,half))
        if(dot(sample,n)>0)bounce=sample
      }else if(progressive){
        const [u,v]=basis(reflected),[a,b]=disk()
        const sample=norm(add(add(reflected,u,a*r*r),v,b*r*r))
        if(dot(sample,n)>0)bounce=sample
      }
      const indirect=radiance(origin,bounce,depth+1,true)
      if(indirect)spec=s.traced?indirect:spec.map((v,c)=>indirect[c]*(1-r*.5)+v*r*.5)
    }
    const through=transmission?transmit(p,n,d,e,depth>=2&&continuation<.5?maxBounce:depth):null
    const indirect=s.hdr&&progressive&&baseWeight>0?irradiance(p,n,e):env.ambient.map(l=>l*envPower*(.72+.33*n[1])*ambient)
    // Cosine-weighted hemisphere sampling cancels the Lambertian PDF.
    if(!physical&&depth<maxBounce&&(depth<2||continuation>=.5)&&baseWeight>.12){
      const [u,v]=basis(n),[a,b]=disk()
      const bounce=add(add([a*u[0],a*u[1],a*u[2]],v,b),n,sqrt(max(0,1-a*a-b*b)))
      const incoming=radiance(origin,bounce,depth+1,true)
      if(incoming)for(let c=0;c<3;c++)indirect[c]=.31*indirect[c]+.59*min(3,incoming[c])
    }
    if(physical&&depth<maxBounce)scatterBounce(n,d,r,depth,facing,origin,albedo,f0,baseWeight,result,spec,indirect)
    if(!depth&&s.layer==='Reflection')reflectionLayer=spec.map((x,c)=>x*fresnel[c])
    const rim=coat*(.04+.96*fr)
    const glaze=physical?1-rim:1
    for(let c=0;c<3;c++){
      const pigment=albedo[c]
      const diffuse=glaze*baseWeight*pigment*(1-fresnel[c])*indirect[c]
      const sheen=id==='velvet'?(.1+sqrt(pigment))*(1-facing)**(physical?2:3)*.83:
        physical&&id==='satin'?.14*sqrt(pigment)*(1-facing)**2:0
      result[c]=result[c]*(.6+.4*ambient)+diffuse+sheen+emission*pigment+
        spec[c]*(glaze*fresnel[c]*(1-.48*r)+rim)*(.2+.8*ambient)
      if(through)result[c]+=through[c]*(1-fresnel[c])*transmission*sqrt(pigment)*(.34+.66*ambient)
    }
    return result
  }
  let primaryDepth,alpha,primaryNormal,reflectionLayer,shadowLayer
  function radiance(o,d,depth,probe=false){
    const axis=wall?2:1
    const floorT=d[axis]<-1e-7&&o[axis]>floor?(floor-o[axis])/d[axis]:1e10
    const end=plinth(o,d,floorT)
    const hit=trace(d,false,o,min(8,end))
    if(depth===0){
      primaryDepth=hit?hit[6]:-min(end,12)
      alpha=hit||(!s.transparent&&!s.sample)?1:0
      if(!alpha)return [0,0,0]
    }
    if(hit)return shade(hit,d,depth)
    if(end<1e9){
      const point=add(o,d,end)
      if(end<floorT||point[0]**2+point[wall?1:2]**2<64)return groundColor(point,d,end<floorT,depth)
    }
    return probe?null:depth?environment(d,rough):sky(d)
  }
  function camera(u,v){
    if(s.distortion){
      const r2=(u*u+v*v)/(scale*scale)
      const magnify=1+s.distortion*r2/(1+r2)
      u*=magnify;v*=magnify
    }
    const dir=s.ortho?forward:ray(u,v)
    const origin=s.ortho?add(add(eye,right,u*distance),up,v*distance):eye
    return [origin,dir]
  }
  function linearTile(start,end,depth,guide,mask){
    const width=s.frameWidth||w,height=s.frameHeight||h
    const out=new Float32Array(w*(end-start)*4)
    let ox=s.offsetX||0,oy=s.offsetY||0
    if(progressive){
      ;[ox,oy]=strata[pass%4]
      ox=frac(ox+.5+cycle*.569840291)-.5
      oy=frac(oy+.5+cycle*.754877666)-.5
    }
    for(let j=start;j<end;j++)for(let i=0;i<w;i++){
      const k=(j-start)*w+i
      if(mask&&!mask[k])continue
      primaryNormal=null;reflectionLayer=null;shadowLayer=0
      const px=i+(s.left||0),py=j+(s.top||0)
      if(s.areaShadows)pixelShift=(Math.imul(py*width+px+1,2654435761)>>>0)/4294967296
      seed=(Math.imul(py*width+px+1,2654435761)^Math.imul(pass+1,2246822519))>>>0
      seed=Math.imul(seed^(seed>>>16),0x7feb352d)>>>0
      const u=(px+.5+ox-width/2)*scale/height,v=(.5-(py+.5+oy)/height-lift)*scale
      let [o,d]=camera(u,v)
      if(s.dof&&!s.preview&&progressive){
        const angle=2.39996323*pass+.15*(random()-.5)
        const sector=PI/(s.blades||1)
        const shape=s.blades?cos(sector)/cos(angle%(2*sector)-sector):1
        const lensRadius=shape*sqrt(frac((pass+1)*.618033989))
        const a=lensRadius*cos(angle),b=lensRadius*sin(angle),focus=distance*(s.focus??.83)
        const radius=distance*.025*((s.focal??32)/32)**2/(s.aperture??2.8)
        const target=add(o,d,focus/max(.01,dot(d,forward)))
        const squeeze=sqrt(s.squeeze||1)
        o=add(add(o,right,a*radius*squeeze),up,b*radius/squeeze)
        d=norm(add(target,o,-1))
      }
      let rgb=radiance(o,d,0)
      const normal=primaryNormal||[0,1,0]
      if(guide){
        guide[4*k]=normal[0];guide[4*k+1]=normal[1];guide[4*k+2]=normal[2];guide[4*k+3]=primaryDepth
      }
      if(s.fog&&alpha){
        const density=1-exp(-s.fog*.15*abs(primaryDepth))
        const mist=env.ambient.map(x=>x*envPower)
        // Single scattering along the primary ray. Visibility samples
        // silhouette the object against a backlit participating medium.
        if(!s.preview){
          const steps=progressive?2:4
          const source=emitters[2].src
          for(let m=0;m<steps&&source[3];m++){
            const point=add(o,d,abs(primaryDepth)*(m+(progressive?random():.5))/steps)
            const delta=add(source,point,-1),r2=max(.3,dot(delta,delta)),l=norm(delta)
            const vis=visibility(point[0],point[1],point[2],l[0],l[1],l[2],sqrt(r2),.002)
            const phase=.35+2.2*max(0,dot(d,l))**5
            const gain=vis*phase*source[3]/(r2*steps*10)
            for(let c=0;c<3;c++)mist[c]+=colors[2][c]*gain
          }
        }
        rgb=rgb.map((v,c)=>v*(1-density)+mist[c]*density)
      }
      if(s.layer==='Normal')rgb=normal.map(x=>.5+.5*x)
      if(s.layer==='Depth')rgb=Array(3).fill(clamp(1-abs(primaryDepth)/(distance*2)))
      if(s.layer==='Reflection')rgb=reflectionLayer||[0,0,0]
      if(s.layer==='Shadow')rgb=Array(3).fill(shadowLayer)
      if(depth)depth[k]=primaryDepth*(s.ortho?1:1/sqrt(1+u*u+v*v))
      for(let c=0;c<3;c++)out[k*4+c]=min(64,max(0,rgb[c]))
      out[k*4+3]=alpha
    }
    return out
  }
  function pick(u,v,precise=true){
    const [o,d]=camera(u,v)
    return trace(d,precise,o)?.slice(0,3)
  }
  return {linearTile,photons,pick,trace,tile:(start,end,depth)=>develop({...s,bandStart:start},linearTile(start,end,depth))}
}

if(typeof module!=='undefined')module.exports={studios,studioRenderer,develop,developViewport}
