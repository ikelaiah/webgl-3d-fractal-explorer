// Float ping-pong targets. The first guide survives all subsequent passes,
// including masked samples. Each strip finishes before the next submission
// so an edit can cancel without building up a queue in the driver.
function progressiveGL(gl,trace){
  const bind=(unit,t)=>{
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D,t)
  }
  const targets=[]
  function target(count,byte=false){
    const fbo=gl.createFramebuffer(),textures=Array.from({length:count},()=>gl.createTexture())
    const slots=textures.map((_,i)=>gl.COLOR_ATTACHMENT0+i)
    let width,height
    function use(w,h,firstOnly=false){
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
      if(w!==width||h!==height){
        width=w;height=h
        textures.forEach((t,i)=>{
          bind(0,t)
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
          gl.texImage2D(gl.TEXTURE_2D,0,byte?gl.RGBA8:gl.RGBA32F,w,h,0,gl.RGBA,byte?gl.UNSIGNED_BYTE:gl.FLOAT,null)
          gl.framebufferTexture2D(gl.FRAMEBUFFER,slots[i],gl.TEXTURE_2D,t,0)
        })
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('GPU accumulation unavailable')
      }
      gl.drawBuffers(firstOnly?[slots[0]]:slots)
    }
    targets.push(()=>{
      // Release allocations on idle without recompiling the programs.
      width=height=0
      for(const t of textures){
        bind(0,t)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
      }
    })
    return {textures,use}
  }
  const sample=target(2),buffers=[target(2),target(2)],screen=target(1,true),summary=target(1)
  const pack=gl.createBuffer()
  function pass(fragment){
    const program=gl.createProgram()
    function attach(type,src){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,'#version 300 es\n'+src)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader);gl.deleteShader(shader)
    }
    attach(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}')
    attach(gl.FRAGMENT_SHADER,`precision highp float;precision highp int;
      uniform highp sampler2D src,stats,frame,guide;
      uniform vec4 options,display,gains;
      layout(location=0) out vec4 color;
      `+fragment)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    const loc=name=>gl.getUniformLocation(program,name)
    const units=['src','stats','frame','guide'].map(loc)
    const params=['options','display','gains'].map(loc)
    return (textures,...settings)=>{
      gl.useProgram(program)
      textures.forEach((texture,i)=>{bind(i,texture);gl.uniform1i(units[i],i)})
      settings.forEach((v,i)=>gl.uniform4fv(params[i],v))
      gl.drawArrays(gl.TRIANGLES,0,3)
    }
  }
  const accumulate=pass(`
    layout(location=1) out vec4 state;
    bool discontinuity(vec4 a,ivec2 p){
      vec4 b=texelFetch(guide,clamp(p,ivec2(0),textureSize(guide,0)-1),0);
      return abs(a.w-b.w)>.035*abs(a.w)||dot(a.xyz,b.xyz)<.8;
    }
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      vec4 x=texelFetch(frame,p,0);
      float n=options.x;
      if(n==1.){color=x;state=vec4(1.,0.,1.,0.);return;}
      state=texelFetch(stats,p,0);
      color=texelFetch(src,p,0);
      if(state.x==0.)return;
      vec4 delta=x-color/(n-1.);
      state.y+=dot(delta,delta)*(n-1.)/n;
      state.z=n;
      color+=x;
      if(options.y<=0.||mod(n,4.)!=0.)return;
      vec4 g=texelFetch(guide,p,0);
      float minimum=color.a>0.&&color.a<n?32.:g.w>0.?options.z:display.x;
      float mean=dot(color.rgb,vec3(1./(3.*n)));
      float limit=options.y*(.12+mean),budget=limit*limit*n*(n-1.);
      if(n<minimum||state.y>=budget)return;
      bool sensitive=g.w>0.?display.y>0.&&mean>.65:display.z>0.&&mean<.35;
      bool edge=g.w>0.&&(discontinuity(g,p+ivec2(1,0))||discontinuity(g,p-ivec2(1,0))||
        discontinuity(g,p+ivec2(0,1))||discontinuity(g,p-ivec2(0,1)));
      if(state.y<budget*(edge?.45:sensitive?.65:1.))state.x=0.;
    }`)
  const reduce=pass(`
    void main(){
      ivec2 origin=ivec2(gl_FragCoord.xy)*16,size=textureSize(stats,0);
      float activeCount=0.;
      for(int y=0;y<16;y++)for(int x=0;x<16;x++){
        ivec2 p=origin+ivec2(x,y);
        if(all(lessThan(p,size)))activeCount+=texelFetch(stats,p,0).r;
      }
      color=vec4(activeCount,0.,0.,1.);
    }`)
  const resolve=pass(`
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      color=texelFetch(src,p,0)*(options.x/texelFetch(stats,p,0).z);
    }`)
  // Match sampling.js in linear light, including the unfiltered border
  // and independent alpha. Compile only when a final frame needs it.
  let bilateral
  function filter(){
    return pass(`
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy),size=textureSize(src,0);
        color=texelFetch(src,p,0);
        vec4 g=texelFetch(stats,p,0);
        if(color.a==0.||g.w==0.||any(equal(p,ivec2(0)))||any(equal(p,size-1)))return;
        float detail=options.y;
        float dzScale=(18.+140.*detail)/max(.005,abs(g.w));
        float dcScale=(1.+18.*detail)/(options.x+color.r+color.g+color.b);
        vec3 sum=vec3(0.);
        float total=0.;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
          ivec2 q=p+ivec2(x,y);
          vec4 h=texelFetch(stats,q,0),v=texelFetch(src,q,0);
          if(h.w*g.w<=0.||v.a!=color.a)continue;
          float dz=(h.w-g.w)*dzScale;
          float dc=dcScale*dot(abs(v.rgb-color.rgb),vec3(1.));
          float w=1./(1.+dz*dz+dc*dc+max(0.,1.-dot(g.xyz,h.xyz))*(6.+48.*detail)+.4*float(x*x+y*y));
          total+=w;sum+=v.rgb*w;
        }
        if(total>0.)color.rgb=mix(color.rgb,sum/total,options.w);
      }`)
  }
  // Lightweight preview only. The final float sum goes through the same
  // full-resolution filter and photographic transform as CPU rendering.
  const preview=pass(`
    vec3 meanAt(ivec2 p){return texelFetch(src,p,0).rgb/texelFetch(stats,p,0).z;}
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy),size=textureSize(src,0);
      vec4 g=texelFetch(guide,p,0);
      vec3 x=meanAt(p),sum=x,glow=vec3(0.);
      float total=1.;
      for(int i=0;i<8;i++){
        float a=float(i)*.785398;
        vec2 d=vec2(cos(a),sin(a));
        ivec2 q=clamp(p+ivec2(round(d)),ivec2(0),size-1);
        vec4 other=texelFetch(guide,q,0);
        vec3 y=meanAt(q);
        if(dot(g.xyz,other.xyz)>.91&&abs(g.w-other.w)<.015*abs(g.w)){
          float k=1./(1.+20.*length(y-x));
          total+=k;sum+=k*y;
        }
        vec3 b=meanAt(clamp(p+ivec2(d*float(size.y)*.009),ivec2(0),size-1));
        glow+=b*max(0.,1.-.68/max(.001,max(b.r,max(b.g,b.b))*gains.w));
      }
      vec2 uv=gl_FragCoord.xy/vec2(size)-.5;
      x=(mix(x,sum/total,options.w)+glow*display.x*.125)*gains.xyz*gains.w*(1.-display.y*min(1.,2.2*dot(uv,uv)));
      if(display.z>0.)x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);
      color=vec4((pow(max(vec3(0.),x),vec3(1./2.2))-.5)*display.w+.5,1.);
    }`)
  async function read(w,h,byte=false,pair=false,filtered=null){
    const planes=filtered?3:pair?2:1
    const count=w*h*4,bytes=count*(byte?1:4)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
    gl.bufferData(gl.PIXEL_PACK_BUFFER,bytes*planes,gl.STREAM_READ)
    for(let i=0;i<=(pair?1:0);i++){
      gl.readBuffer(gl.COLOR_ATTACHMENT0+i)
      gl.readPixels(0,0,w,h,gl.RGBA,byte?gl.UNSIGNED_BYTE:gl.FLOAT,i*bytes)
    }
    if(filtered){
      filtered.use(w,h,true)
      gl.readBuffer(gl.COLOR_ATTACHMENT0)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,2*bytes)
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
    await glStripDone(gl)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
    const output=byte?new Uint8ClampedArray(count):new Float32Array(count*planes)
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,output)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
    if(gl.getError())throw Error('GPU accumulation readback failed')
    return output
  }
  let remaining
  const run=async(s,from,rows)=>{
    const {w,h,pass}=s,n=pass+1,adaptive=s.adaptive&&s.samples>=8
    const front=buffers[pass%2],back=buffers[1-pass%2]
    if(!pass&&!from){front.use(w,h);remaining=w*h}
    sample.use(w,h,!!pass)
    gl.viewport(0,from,w,rows)
    trace({...s,masked:!!(pass&&adaptive)},front.textures[1])
    back.use(w,h)
    const opts=[n,adaptive?s.threshold:0,s.properties[1]>.6||s.properties[3]>.3?16:8,n>1?s.denoise:0]
    const floorMinimum=s.transport==='Global illumination'&&s.bounces?16:s.areaShadows?8:4
    accumulate([...front.textures,...sample.textures],opts,[floorMinimum,s.reflection||0,s.areaShadows?1:0,0])
    if(from+rows<h){await glStripDone(gl);return {}}
    if(adaptive&&n%4===0){
      const x=Math.ceil(w/16),y=Math.ceil(h/16)
      summary.use(x,y);gl.viewport(0,0,x,y)
      reduce(back.textures)
      const counts=await read(x,y)
      remaining=0
      for(let i=0;i<counts.length;i+=4)remaining+=counts[i]
    }
    gl.viewport(0,0,w,h)
    if(n===s.samples||!remaining){
      sample.use(w,h,true)
      resolve(back.textures,opts)
      // Reuse the obsolete front buffer. Keep raw data for the comparison
      // view and subsequent tone edits. Bound the extra readback on mobile.
      const filtered=!!(opts[3]&&!s.layer&&w*h<=1000000)
      if(filtered){
        bilateral??=filter()
        front.use(w,h,true)
        bilateral(sample.textures,[n,s.preserve??.75,0,s.denoise])
        sample.use(w,h,true)
      }
      const data=await read(w,h,false,true,filtered?front:null)
      return {remaining,data,filtered}
    }
    if(s.showPass){
      screen.use(w,h)
      const t=(s.temperature-6500)/4000
      preview([...back.textures,...sample.textures],opts,[s.bloom,s.vignette,+s.filmic,s.contrast],
        [2**(.57*t),2**(-.1*Math.abs(t)),2**(-.64*t),2**s.exposure])
      return {remaining,preview:await read(w,h,true)}
    }
    await glStripDone(gl)
    return {remaining}
  }
  run.release=()=>{
    targets.forEach(release=>release())
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
    gl.bufferData(gl.PIXEL_PACK_BUFFER,4,gl.STREAM_READ)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
  }
  return run
}
