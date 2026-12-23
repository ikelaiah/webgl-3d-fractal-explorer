// Windows WebGL worker only. Each surface owns two RGBA32F attachments:
// linear light and (world normal, signed axial depth). Front stays readable
// until every strip of back is complete. Scratch is never presented.
function realtimeGL(gl,canvas,trace){
  const attachments=[gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]
  const bind=(unit,texture)=>{
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D,texture)
  }
  function surface(){
    const fbo=gl.createFramebuffer(),textures=attachments.map(()=>gl.createTexture())
    const z=gl.createRenderbuffer()
    let width=0,height=0
    function use(w,h){
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
      if(w===width&&h===height)return
      textures.forEach((texture,i)=>{
        bind(0,texture)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,null)
        gl.framebufferTexture2D(gl.FRAMEBUFFER,attachments[i],gl.TEXTURE_2D,texture,0)
      })
      // With temporal accumulation off the seed pass writes directly
      // to the back buffer, so every potential target needs depth.
      gl.bindRenderbuffer(gl.RENDERBUFFER,z)
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,z)
      gl.drawBuffers(attachments)
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('History framebuffer unavailable')
      width=w;height=h
    }
    return {use,textures}
  }
  let front=surface(),back=surface(),scratch=surface(),high,displayFrame
  const displayed=[]
  const present=glPresentation(gl,canvas,displayed)
  function pass(fragment){
    const program=gl.createProgram()
    function attach(type,source){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,'#version 300 es\n'+source)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader);gl.deleteShader(shader)
    }
    attach(gl.VERTEX_SHADER,`void main(){
      gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
    }`)
    attach(gl.FRAGMENT_SHADER,'precision highp float; precision highp int;\n'+fragment)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    const loc=k=>gl.getUniformLocation(program,k)
    const params=loc('p[0]'),config=loc('config'),jitter=loc('offsets')
    const cursor=loc('cursor')
    const slots=['previous','geometry','fresh','guide'].map(loc)
    return (textures,transform,settings,offsets,focus)=>{
      gl.useProgram(program)
      textures.forEach((texture,i)=>{bind(i,texture);gl.uniform1i(slots[i],i)})
      if(cursor)gl.uniform2fv(cursor,focus||[-1,-1])
      if(params)gl.uniform4fv(params,transform)
      if(config)gl.uniform4fv(config,settings)
      if(jitter)gl.uniform4fv(jitter,offsets)
      gl.drawArrays(gl.TRIANGLES,0,3)
    }
  }

  const history=`
    uniform highp sampler2D previous,geometry;
    uniform vec4 p[7],config,offsets;
    uniform vec2 cursor;
    layout(location=0) out vec4 color;
    layout(location=1) out vec4 normalDepth;
    // Inverse project along the new ray. Reject silhouettes and depth
    // discontinuities rather than letting them inherit neighbouring hits.
    bool lookup(vec2 pixel,out ivec2 hit,out vec4 g,out float travel){
      vec2 size=p[3].xy;
      vec2 uv=(pixel+offsets.xy-.5*size)/size.y;
      vec3 d=vec3(vec2(uv.x,-uv.y-p[4].y)*p[4].x,1.);
      vec3 ray=vec3(dot(p[0].xyz,d),dot(p[1].xyz,d),dot(p[2].xyz,d));
      if(ray.z<=.01)return false;
      vec2 q=clamp(pixel,vec2(.5),size-.5);
      g=texelFetch(geometry,ivec2(q),0);
      for(int k=0;k<2;k++){
        float z=abs(g.w),t=(z-p[2].w)/ray.z;
        if(t<=0.||z<=.000001)return false;
        vec2 a=(vec2(p[0].w,p[1].w)+t*ray.xy)/(z*p[3].z);
        q=size*.5+size.y*vec2(a.x,-a.y-p[3].w)-offsets.zw;
        if(any(lessThan(q,vec2(1.)))||any(greaterThanEqual(q,size-1.)))return false;
        vec4 nextG=texelFetch(geometry,ivec2(q),0);
        if(g.w*nextG.w<=0.||abs(nextG.w-g.w)>.08*z)return false;
        g=nextG;
      }
      hit=ivec2(q);
      travel=length(q-pixel+offsets.zw-offsets.xy);
      g.w=sign(g.w)*(abs(g.w)-p[2].w)/ray.z;
      return true;
    }
    bool smoothPatch(ivec2 pos){
      vec4 mid=texelFetch(geometry,pos,0);
      for(int i=0;i<4;i++){
        ivec2 stepDir=i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1);
        vec4 n=texelFetch(geometry,pos+stepDir,0);
        if(dot(n.xyz,mid.xyz)<.97||abs(mid.w-n.w)>.025*abs(mid.w))return false;
      }
      return true;
    }`
  // Seed reliable, low-frequency locations and protect them with early Z.
  // Always refresh alternating pixels, new surfaces and specular details.
  const seed=pass(history+`
    void main(){
      gl_FragDepth=1.; color=normalDepth=vec4(0.);
      ivec2 pos=ivec2(gl_FragCoord.xy),hit;
      if(distance(gl_FragCoord.xy/p[3].xy,cursor)<.115)return;
      // Refresh at least half the samples. Increase the fresh fraction
      // to 75% under moderate motion, then trace all rapidly moving pixels.
      if(((pos.x+pos.y+int(config.x))&1)!=0||config.w<.18)return;
      vec4 g; float travel;
      if(!lookup(gl_FragCoord.xy,hit,g,travel))return;
      float motion=travel/p[3].y;
      if(motion>.065||(motion>.022&&((pos.y+int(config.x))&1)!=0))return;
      if(!smoothPatch(hit))return;
      if(g.w>0.&&config.y>.32)return;
      if(g.w<0.&&config.z>.0)return;
      vec4 old=texelFetch(previous,hit,0);
      if(old.a<=0.||max(max(old.r,old.g),old.b)>1.2)return;
      color=vec4(old.rgb,-1.);
      normalDepth=g;
      gl_FragDepth=0.;
    }`)
  const resolve=pass(history+`
    uniform highp sampler2D fresh,guide;
    void main(){
      bool upscale=config.x>1.;
      vec2 pixel=upscale?gl_FragCoord.xy*.5-offsets.xy:gl_FragCoord.xy;
      ivec2 size=ivec2(p[3].xy),pos=clamp(ivec2(pixel),ivec2(0),size-1),hit;
      color=texelFetch(fresh,pos,0);
      normalDepth=texelFetch(guide,pos,0);
      if(upscale){
        // Reconstruct each display subpixel from its own camera ray.
        // Refuse interpolation across steps, folds and floor boundaries.
        vec2 f=fract(pixel-.5);
        vec3 sum=vec3(0.);float total=0.;
        for(int i=0;i<4;i++){
          ivec2 d=ivec2(i%2,i/2);
          ivec2 q=clamp(ivec2(floor(pixel-.5))+d,ivec2(0),size-1);
          vec4 h=texelFetch(guide,q,0);
          if(abs(normalDepth.w-h.w)>.015*abs(normalDepth.w)||dot(h.xyz,normalDepth.xyz)<.93)continue;
          vec2 w=mix(1.-f,f,vec2(d));
          sum+=w.x*w.y*texelFetch(fresh,q,0).rgb;
          total+=w.x*w.y;
        }
        if(total>.01)color.rgb=mix(color.rgb,sum/total,.82);
      }
      vec4 g;
      float travel;
      if(color.a<0.||!lookup(pixel,hit,g,travel))return;
      if(abs(g.w-normalDepth.w)>.012*abs(normalDepth.w)||dot(g.xyz,normalDepth.xyz)<.96)return;
      vec4 old=texelFetch(previous,hit,0);
      if(old.a<0.||distance(pixel/p[3].xy,cursor)<.075)return;
      // Clip history to current local radiance. Large lighting changes,
      // reflections and polished highlights are reactive.
      vec3 lo=color.rgb,hi=lo;
      for(int i=0;i<4;i++){
        ivec2 delta=i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1);
        ivec2 q=clamp(pos+delta,ivec2(0),ivec2(p[3].xy)-1);
        vec4 neighbor=texelFetch(guide,q,0);
        if(abs(normalDepth.w-neighbor.w)>.018*abs(normalDepth.w)||dot(neighbor.xyz,normalDepth.xyz)<.93)continue;
        vec3 c=texelFetch(fresh,q,0).rgb;
        lo=min(lo,c);hi=max(hi,c);
      }
      float change=length(old.rgb-color.rgb)/(.1+length(color.rgb));
      float confidence=(1.-smoothstep(.05,.32,change))*(1.-config.y)*config.w;
      // Screen-space travel also catches zoom and rotation about the eye,
      // where a translation-only confidence estimate misses fast motion.
      float trust=1.-smoothstep(.006,.085,travel/p[3].y);
      float n=min(old.a,upscale?2.:5.)*confidence*trust;
      color=vec4(mix(color.rgb,clamp(old.rgb,lo,hi),n/(1.+n)),1.+n);
    }`)
  const timing=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const queries=[]
  let gpuMs=null,serial=0,frame,active
  function collect(){
    if(!timing)return
    const disjoint=gl.getParameter(timing.GPU_DISJOINT_EXT)
    while(queries.length){
      const q=queries[0]
      if(!disjoint&&!gl.getQueryParameter(q.query,gl.QUERY_RESULT_AVAILABLE))break
      if(!disjoint){
        q.batch.ms+=gl.getQueryParameter(q.query,gl.QUERY_RESULT)/1e6
        if(q.last&&q.batch.complete)gpuMs=q.batch.ms
      }else{q.batch.complete=false;gpuMs=null}
      gl.deleteQuery(q.query);queries.shift()
    }
  }

  // Sample the reuse mask sparsely, only after the last strip has finished.
  // The 16x16 reduction is copied asynchronously into a pixel pack buffer.
  const measure=pass(`
    uniform highp sampler2D previous;
    out vec4 value;
    void main(){
      ivec2 sz=textureSize(previous,0);
      ivec2 q=ivec2(fract(gl_FragCoord.xy*vec2(.618034,.754878))*vec2(sz));
      value=vec4(texelFetch(previous,q,0).a<0.?1.:0.);
    }`)
  const pack=gl.createBuffer(),bytes=new Uint8Array(16*16*4)
  const small=gl.createFramebuffer(),mask=gl.createRenderbuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,small)
  gl.bindRenderbuffer(gl.RENDERBUFFER,mask)
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,16,16)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,mask)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
  gl.bufferData(gl.PIXEL_PACK_BUFFER,bytes.length,gl.STREAM_READ)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
  let reuse=null,sync
  function sampleReuse(enabled){
    if(sync&&gl.clientWaitSync(sync,0,0)!==gl.TIMEOUT_EXPIRED){
      gl.deleteSync(sync);sync=null
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,bytes)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
      let count=0
      for(let i=0;i<bytes.length;i+=4)if(bytes[i])count++
      reuse=count/256
    }
    if(!enabled){reuse=0;return}
    if(sync||serial%10!==2)return
    gl.bindFramebuffer(gl.FRAMEBUFFER,small)
    gl.viewport(0,0,16,16)
    measure([front.textures[0]])
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
    gl.readPixels(0,0,16,16,gl.RGBA,gl.UNSIGNED_BYTE,0)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
    sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  }
  function begin(s){
    const {stream:o,w,h}=s
    const matrix=frame&&previewTransform(frame,s)
    const compatible=frame&&frame.key===s.key&&frame.stream.id===o.id&&frame.w===w&&frame.h===h&&
      frame.iterations===s.iterations&&foldDepth(frame)===foldDepth(s)&&matrix[18]===1
    const temporal=compatible&&o.temporal
    const jitter=o.temporal?[[.125,.375],[-.375,.125],[-.125,-.375],[.375,-.125]][serial%4]:[0,0]
    const [rough,metal,,,,,coat]=s.properties
    const reactive=Math.min(1,metal+coat*.5+Math.max(0,.5-rough)*2+s.properties[3])
    const trust=Math.max(0,1-Math.hypot(matrix?.[3]||0,matrix?.[7]||0,matrix?.[11]||0)/s.distance*8)
    // Skip the entire seed draw when no pixel can pass its tests.
    const cache=compatible&&o.cache&&trust>=.18&&(!s.reflection||reactive<=.32)
    const settings=[serial%2,reactive,s.reflection,trust]
    const offsets=[jitter[0],-jitter[1],frame?.shift[0]||0,-(frame?.shift[1]||0)]
    const target=temporal?scratch:back
    target.use(w,h)
    if(cache){
      gl.viewport(0,0,w,h)
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.ALWAYS)
      seed(front.textures,matrix,settings,offsets,o.cursor)
    }
    active={target,cache,temporal,matrix,settings,offsets,scene:{...s,shift:jitter}}
  }

  function strip(s,from,rows){
    const last=from+rows===s.h
    if(!from){collect();active=null}
    const batch=active?.batch||{ms:0,complete:true}
    const query=timing&&queries.length<64?gl.createQuery():null
    if(query)gl.beginQuery(timing.TIME_ELAPSED_EXT,query)
    else batch.complete=false
    try{
      if(!from)begin(s)
      const {target,cache,temporal,scene,matrix,settings,offsets}=active
      active.batch=batch
      if(scene.stream.id!==s.stream.id)throw Error('Stale navigation strip')
      target.use(s.w,s.h)
      gl.viewport(0,from,s.w,rows)
      if(cache){gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS)}
      trace(scene)
      gl.disable(gl.DEPTH_TEST)
      if(last&&temporal){
        back.use(s.w,s.h)
        gl.viewport(0,0,s.w,s.h)
        const inputs=[...front.textures,...scratch.textures]
        resolve(inputs,matrix,settings,offsets,scene.stream.cursor)
        if(scene.stream.upscale&&s.w*s.h<=200000&&2*s.w<=s.refW&&2*s.h<=s.refH){
          high??=surface()
          high.use(s.w*2,s.h*2)
          gl.viewport(0,0,s.w*2,s.h*2)
          resolve(inputs,matrix,[2,...settings.slice(1)],offsets,scene.stream.cursor)
          active.high=true
        }
      }
    }finally{
      gl.disable(gl.DEPTH_TEST)
      if(query){gl.endQuery(timing.TIME_ELAPSED_EXT);queries.push({query,batch,last})}
    }
    if(last){
      ;[front,back]=[back,front]
      frame=active.scene
      serial++
      displayFrame=active.high?{...frame,w:frame.w*2,h:frame.h*2,shift:[0,0]}:frame
      displayed.splice(0,2,...(active.high?high:front).textures)
      sampleReuse(active.cache)
    }
    if(gl.getError()||gl.isContextLost())throw Error('Navigation framebuffer failed')
    return last?{serial,width:s.w,height:s.h,gpuMs,reuse}:null
  }
  function reframe(to,id,warp){
    if(!frame||frame.stream.id!==id||frame.key!==to.key)return {}
    const warped=warp&&previewTransform(frame,to)[18]===1
    const bitmap=present(displayFrame,warped?to:displayFrame)
    return {bitmap,serial,warped,size:[displayFrame.w,displayFrame.h]}
  }
  return {strip,reframe}
}
