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
function develop(s,buffer,count=1){
  const {w,h,exposure=0,contrast=1,temperature=6500,vignette=0,bloom=0}=s
  const out=new Uint8ClampedArray(buffer.length)
  const white=(temperature-6500)/4000
  const power=2**exposure
  const gains=[power*2**(.57*white),power*2**(-.1*Math.abs(white)),power*2**(-.64*white)]
  const radius=bloom&&!s.preview?Math.max(2,Math.round(h*.013)):0
  let blur
  if(radius){
    const n=buffer.length/4
    blur=new Float32Array(n*3)
    for(let i=0;i<n;i++){
      const j=4*i
      const peak=Math.max(buffer[j],buffer[j+1],buffer[j+2])*power/count
      const weight=Math.max(0,1-.68/Math.max(.001,peak))/count
      for(let c=0;c<3;c++)blur[3*i+c]=buffer[j+c]*weight
    }
    const scratch=new Float32Array(blur.length)
    function box(src,dst,width,height,dx,dy,r){
      for(let y=0;y<height;y++)for(let c=0;c<3;c++){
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
      box(blur,scratch,w,n/w,3,3*w,r)
      box(scratch,blur,n/w,w,3*w,3,r)
    }
  }
  for(let j=0;j<buffer.length;j+=4){
    const alpha=buffer[j+3]
    if(!alpha)continue
    const i=j/4,u=(i%w+.5)/w-.5,v=((s.bandStart||0)+Math.floor(i/w)+.5)/h-.5
    const falloff=1-vignette*Math.min(1,2.2*(u*u+v*v))
    for(let c=0;c<3;c++){
      const value=buffer[j+c]/alpha+(blur?blur[3*i+c]*bloom:0)
      const x=Math.max(0,value*gains[c]*falloff)
      // Narkowicz fit of the ACES filmic curve, followed by display gamma.
      const y=s.filmic===false?x:x*(2.51*x+.03)/(x*(2.43*x+.59)+.14)
      out[j+c]=255*((Math.pow(y,1/2.2)-.5)*contrast+.5)
    }
    out[j+3]=255*alpha/count
  }
  return out
}

function studioRenderer(s,look,{field,trace,visibility,ray}){
  const {sin,cos,atan2,sqrt,abs,min,max,exp,PI}=Math
  const {eye,forward,right,up,scale,distance,w,h,refH=h,lift=0,palette,level=0,pass=0}=s
  const {id,finish,sources,colors,floor,top,bottom,reflection,occlusion}=look
  const [rough,metal,specular,transmission,ior,texture,coat,emission,scatter]=s.properties
  const env=studios[s.environment]||studios['Infinity studio']
  const rotation=(s.rotation||0)*PI/180,envPower=s.envPower??1
  const progressive=!s.preview&&(s.samples||1)>1
  const maxBounce=s.preview?0:level===3?3:level===2?1:0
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
  function sky(d){
    const t=clamp(.38-1.45*d[1])
    return skyA.map((a,c)=>a+(skyB[c]-a)*t)
  }
  function environment(d,r){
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
    for(let c=0;c<3;c++)value[c]=envPower*(value[c]*(1-.72*r)+env.ambient[c]*r*1.35)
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
  const emitters=sources.map((src,i)=>{
    const [x,y]=strata[(pass+i)%4]
    const u=frac(.5+x+cycle*.754877666)-.5,v=frac(.5+y+cycle*.569840291)-.5
    const axes=basis(norm(src)),size=s.sizes?.[i]??[1.3,1.7,.85][i]
    return {src,color:colors[i],axes,size,u,v}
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
    if(type==='marble'||type==='jade'||type==='amber'){
      const warp=1.5*noise(x*2,y*2,z*2)+.43*noise(6*x,6*y,6*z)+.14*noise(22*x,22*y,22*z)+.042*noise(x*78,y*78,z*78)
      const band=abs(sin(4*x+2.8*y+z*1.6+warp*6))
      return type==='marble'?- .57*exp(-band*18)-.25*exp(-band*4)+.08*grain:.52*(warp-1)-.18*exp(-band*3)
    }
    if(type==='stone'){
      const strata=noise(4*x,38*y+sin(z*5),5*z)
      return .49*(strata-.54)+.17*grain-(noise(89*x,152*y,89*z)>.78?.65:0)
    }
    if(type==='carbon'){
      const a=25*(x+z*.61+y),b=25*(x+z*.61-y)
      const weft=(Math.floor(a)+Math.floor(b))&1
      return ((weft?.48:-.43)+.24*sin((weft?a:b)*19)) / (1+e*40)
    }
    if(type==='gold'||type==='aluminium'||type==='titanium')return (.24*sin(897*y+7*sin(5*x+z))+.19*grain)/(1+110*e)
    if(type==='concrete'||type==='clay')return .4*grain+.28*(noise(x*15,y*15,z*15)-.5)-(grain>.47?.4:0)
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
  function direct(p,n,d,e,albedo,f0,r,baseWeight,clear,sss,thickness,ground){
    const out=[0,0,0],nv=max(.001,-dot(n,d)),start=add(p,n,e*2)
    for(const {src,color,axes,size,u,v} of emitters){
      if(!src[3])continue
      let pos=src
      if(progressive&&size){
        const a=frac(u+.5+(random()-.5)*.21)-.5
        const b=frac(v+.5+(random()-.5)*.21)-.5
        pos=add(add(src,axes[0],a*size),axes[1],b*size*.72)
      }
      const delta=add(pos,p,-1),r2=max(.04,dot(delta,delta)),range=sqrt(r2),l=norm(delta)
      const nl=dot(n,l),lambert=max(0,(nl+.42*sss)/(1+.42*sss))
      if(!lambert&&!sss)continue
      const visible=lambert>0&&plinth(start,l,range)===range?visibility(...start,...l,range,e,progressive&&s.softness===0):0
      const flux=src[3]/r2
      const wrap=sss*exp(-thickness*4)*(.16+.84*max(0,-nl))*.48
      const diffuse=baseWeight*(lambert*visible+wrap)/PI
      let spec=0,f=0,coatSpec=0
      if(nl>0&&visible>0&&!ground){
        const half=norm(add(l,d,-1))
        const nh=clamp(dot(n,half)),vh=clamp(dot(l,half))
        f=(1-vh)**5
        const a2=max(.00004,r**4+(progressive?.025:.05)*size*size/r2)
        const den=nh*nh*(a2-1)+1
        const k=(r+1)**2/8
        const smith=nl/((nv*(1-k)+k)*(nl*(1-k)+k))
        spec=visible*a2*smith/(4*PI*den*den)
        if(clear)coatSpec=clear*visible*(.04+.96*f)*.009*smith/(4*PI*(1-.991*nh*nh)**2)
      }
      for(let c=0;c<3;c++){
        const fresnel=f0[c]+(1-f0[c])*f
        out[c]+=color[c]*flux*(albedo[c]*(1-f0[c])*diffuse+spec*fresnel+coatSpec)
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
  function transmit(p,n,d,e,depth){
    let inside=refract(d,n,1/ior)
    if(progressive&&rough>.08){
      const [x,y]=disk(),[u,v]=basis(inside)
      inside=norm(add(add(inside,u,x*rough*rough),v,y*rough*rough))
    }
    let q=add(p,inside,e*5),sd=field(...q),length=e*5
    if(sd<0&&!s.preview){
      for(let i=0;i<28&&length<3;i++){
        const step=max(e,-sd)
        q=add(q,inside,step);length+=step
        sd=field(...q)
        if(sd>=-e){
          const back=normal(q,e).map(x=>-x)
          const exit=refract(inside,back,ior)
          if(dot(exit,back)<0){
            const origin=add(q,back,-4*e)
            if(depth<maxBounce)return radiance(origin,exit,depth+1)
            return environment(exit,rough).map((v,c)=>v*.53+sky(exit)[c]*.72)
          }
          break
        }
      }
    }
    const bg=sky(inside),envLight=environment(inside,rough)
    return bg.map((v,c)=>v*.68+.53*envLight[c])
  }
  const grounds={
    'White stone':[.69,.66,.61],'Black lacquer':[.017,.018,.023],
    'Concrete':[.25,.245,.23],'Brass':[.57,.33,.1],'Mirror':[.085,.097,.11]
  }
  function groundColor(p,d,isCap,depth){
    const x=p[0],z=p[2],rho=sqrt(x*x+z*z)
    const side=isCap&&abs(p[1]-cap)>.00001
    const n=side?[x/radius,0,z/radius]:[0,1,0]
    const type=isCap?s.pedestal:s.floorMaterial
    const base=grounds[type]||skyB
    const factor=type==='White stone'?1+.6*pattern('marble',x,p[1],z,.001):
      type==='Concrete'?1+.65*pattern('concrete',x,p[1],z,.001):1
    const lit=direct(p,n,d,.0006,base,[0,0,0],.8,1,0,0,0,true)
    const shadow=1-.38*exp(-rho*rho*.94/max(.1,-p[1]-1.22))
    const contact=pedestal&&!isCap?1-.54*exp(-max(0,rho-radius)*13):1
    const bg=sky(d),fade=isCap?1:clamp((8-rho)/5)
    const weight=fade*fade*(3-2*fade)
    const result=base.map((v,c)=>{
      const light=(.17+.56*env.ambient[c]*envPower)*v+lit[c]*1.24
      return bg[c]+weight*(light*factor*shadow*contact-bg[c])
    })
    const polish=type==='Mirror'?.96:type==='Black lacquer'?.58:type==='Brass'?.48:0
    const amount=weight*(polish+(1-polish)*reflection)
    if(amount>0&&depth===0){
      const reflected=add(d,n,-2*dot(n,d))
      // Seamless floors reflect the subject. Only mirror floors show the
      // light cards themselves, which otherwise swamp the contact shadow.
      const color=radiance(add(p,n,.001),reflected,1,type!=='Mirror')
      if(color)for(let c=0;c<3;c++)result[c]+=amount*(color[c]-result[c])
    }
    return result
  }
  function shade(hit,d,depth){
    const [x,y,z,eps,q]=hit,p=[x,y,z],e=eps*1.6
    const n=normal(p,e),facing=clamp(-dot(n,d))
    const grain=texture?texture*pattern(id,x,y,z,e):0
    const r=max(.035,min(1,rough+grain*.23))
    let ao=0
    for(let i=1;i<=5;i++){
      const step=e*2.8**i
      ao+=clamp(1-field(...add(p,n,step))/step)
    }
    const ambient=max(.08,1-ao*.19*occlusion)
    const f=clamp((q*2.45+.24*sin(8*y+5*x+3*z)+.15)*.5)*2,k=min(1,f|0)
    const albedo=[],f0=[],fresnel=[]
    const dielectric=2*specular*((ior-1)/(ior+1))**2
    const fr=(1-facing)**5
    for(let c=0;c<3;c++){
      const tint=(palette[k][c]*(1-f+k)+palette[k+1][c]*(f-k))/255
      let pigment=finish.tint[c]*tint*tint
      if(id==='pearl'||id==='holo'){
        const a=id==='pearl'?.28:.85
        pigment*=1-a*.67+a*cos((id==='holo'?21:10)*facing+2.0944*c+1.7*n[1]+grain)
      }
      albedo[c]=clamp(pigment*(1+grain))
      f0[c]=clamp(dielectric*(1-metal)+metal*specular*albedo[c])
      fresnel[c]=f0[c]+(max(1-r,f0[c])-f0[c])*fr
    }
    let thickness=0
    if(scatter)for(const step of [.025,.08,.19]){
      thickness+=max(0,min(step,-field(...add(p,n,-step))))
    }
    const baseWeight=(1-metal)*(1-transmission)
    const result=direct(p,n,d,e,albedo,f0,r,baseWeight,coat,scatter,thickness,false)
    const reflected=add(d,n,2*facing)
    let spec=environment(reflected,r)
    const origin=add(p,n,e*3)
    if(depth<maxBounce&&dot(n,reflected)>0&&(metal>.15||r<.35||coat>.2)){
      let bounce=reflected
      if(progressive){
        const [u,v]=basis(reflected),[a,b]=disk()
        const sample=norm(add(add(reflected,u,a*r*r),v,b*r*r))
        if(dot(sample,n)>0)bounce=sample
      }
      const indirect=radiance(origin,bounce,depth+1,true)
      if(indirect)spec=spec.map((v,c)=>indirect[c]*(1-r*.5)+v*r*.5)
    }
    const through=transmission?transmit(p,n,d,e,depth):null
    const indirect=env.ambient.map(l=>l*envPower*(.72+.33*n[1])*ambient)
    // Cosine-weighted hemisphere sampling cancels the Lambertian PDF.
    if(depth<maxBounce&&baseWeight>.12){
      const [u,v]=basis(n),[a,b]=disk()
      const bounce=add(add([a*u[0],a*u[1],a*u[2]],v,b),n,sqrt(max(0,1-a*a-b*b)))
      const incoming=radiance(origin,bounce,depth+1,true)
      if(incoming)for(let c=0;c<3;c++)indirect[c]=.31*indirect[c]+.59*min(3,incoming[c])
    }
    const rim=coat*(.04+.96*fr)
    for(let c=0;c<3;c++){
      const pigment=albedo[c]
      const diffuse=baseWeight*pigment*(1-fresnel[c])*indirect[c]
      const sheen=id==='velvet'?(.1+sqrt(pigment))*(1-facing)**3*.83:0
      result[c]=result[c]*(.6+.4*ambient)+diffuse+sheen+emission*pigment+
        spec[c]*(fresnel[c]*(1-.48*r)+rim)*(.2+.8*ambient)
      if(through)result[c]+=through[c]*(1-fresnel[c])*transmission*sqrt(pigment)*(.34+.66*ambient)
    }
    return result
  }
  let primaryDepth,alpha
  function radiance(o,d,depth,probe=false){
    const floorT=d[1]<-1e-7?(floor-o[1])/d[1]:1e10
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
      if(end<floorT||point[0]**2+point[2]**2<64)return groundColor(point,d,end<floorT,depth)
    }
    return probe?null:depth?environment(d,rough):sky(d)
  }
  function camera(u,v){
    const dir=s.ortho?forward:ray(u,v)
    const origin=s.ortho?add(add(eye,right,u*distance),up,v*distance):eye
    return [origin,dir]
  }
  function linearTile(start,end,depth){
    const out=new Float32Array(w*(end-start)*4)
    let ox=s.offsetX||0,oy=s.offsetY||0
    if(progressive){
      ;[ox,oy]=strata[pass%4]
      ox=frac(ox+.5+cycle*.569840291)-.5
      oy=frac(oy+.5+cycle*.754877666)-.5
    }
    for(let j=start;j<end;j++)for(let i=0;i<w;i++){
      const k=(j-start)*w+i
      seed=(Math.imul(j*w+i+1,2654435761)^Math.imul(pass+1,2246822519))>>>0
      seed=Math.imul(seed^(seed>>>16),0x7feb352d)>>>0
      const u=(i+.5+ox-w/2)*scale/h,v=(.5-(j+.5+oy)/h-lift)*scale
      let [o,d]=camera(u,v)
      if(s.dof&&!s.preview&&progressive){
        const angle=2.39996323*pass+.15*(random()-.5)
        const lensRadius=sqrt(frac((pass+1)*.618033989))
        const a=lensRadius*cos(angle),b=lensRadius*sin(angle),focus=distance*(s.focus??.83)
        const radius=distance*.025*((s.focal??32)/32)**2/(s.aperture??2.8)
        const target=add(o,d,focus/max(.01,dot(d,forward)))
        o=add(add(o,right,a*radius),up,b*radius)
        d=norm(add(target,o,-1))
      }
      const rgb=radiance(o,d,0)
      if(depth)depth[k]=primaryDepth*(s.ortho?1:1/sqrt(1+u*u+v*v))
      for(let c=0;c<3;c++)out[k*4+c]=min(64,max(0,rgb[c]))
      out[k*4+3]=alpha
    }
    return out
  }
  function pick(u,v){
    const [o,d]=camera(u,v)
    return trace(d,true,o)?.slice(0,3)
  }
  return {linearTile,pick,tile:(start,end,depth)=>develop({...s,bandStart:start},linearTile(start,end,depth))}
}

if(typeof module!=='undefined')module.exports={studios,studioRenderer,develop}
