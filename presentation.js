// The preview worker keeps float colour and camera-axis depth together.
// Express the latest camera rays in the traced camera's coordinates. Work
// out the translation in double precision before sending it to the GPU.
function previewTransform(s,to){
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const delta=to.eye.map((x,i)=>x-s.eye[i])
  const warp=!s.ortho&&!s.distortion&&s.key===to.key&&dot(s.forward,to.forward)>.99&&
    dot(delta,delta)<.04*s.distance*s.distance&&
    (delta.some(x=>x!==0)||to.forward.some((x,i)=>x!==s.forward[i]))
  const axis=a=>[dot(a,to.right),dot(a,to.up),dot(a,to.forward),dot(a,delta)]
  const white=((s.temperature??6500)-6500)/4000
  return new Float32Array([
    ...axis(s.right),...axis(s.up),...axis(s.forward),
    s.w,s.h,s.scale,s.lift,to.scale,to.lift,warp?1:0,s.agx?2:s.filmic===false?0:1,
    2**(.57*white),2**(-.1*Math.abs(white)),2**(-.64*white),2**(s.exposure??0),
    s.contrast??1,s.vignette||0,s.shift?.[0]||0,-(s.shift?.[1]||0)])
}

// Solve for the source texel along the new camera ray using two depth
// lookups. Reject out-of-view and silhouette crossings. Uncertain pixels
// keep their original sample until the next fresh trace arrives.
function glPresentation(gl,canvas,textures){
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
  attach(gl.FRAGMENT_SHADER,`precision highp float;
    uniform highp sampler2D rgb,depths;
    uniform vec4 p[7];
    out vec4 color;
    ${agxGL()}
    vec2 sourcePixel(vec2 pixel){
      if(p[4].z==0.)return pixel;
      vec2 size=p[3].xy;
      vec2 uv=(pixel-size*.5)/size.y;
      vec3 d=vec3(uv.x,-uv.y-p[4].y,1.);
      d.xy*=p[4].x;
      vec3 ray=vec3(dot(p[0].xyz,d),dot(p[1].xyz,d),dot(p[2].xyz,d));
      if(ray.z<=.001)return pixel;
      vec2 q=pixel;
      float z=texelFetch(depths,ivec2(q),0).w;
      for(int i=0;i<2;i++){
        float t=(abs(z)-p[2].w)/ray.z;
        if(t<=0.||z==0.)return pixel;
        vec2 a=(vec2(p[0].w,p[1].w)+t*ray.xy)/(abs(z)*p[3].z);
        q=size*.5+size.y*vec2(a.x,-a.y-p[3].w)-p[6].zw;
        if(any(lessThan(q,vec2(0)))||any(greaterThanEqual(q,size)))return pixel;
        float nextZ=texelFetch(depths,ivec2(q),0).w;
        if(z*nextZ<=0.||abs(z-nextZ)>.18*abs(z))return pixel;
        z=nextZ;
      }
      return q;
    }
    void main(){
      vec2 pixel=vec2(gl_FragCoord.x,p[3].y-gl_FragCoord.y);
      vec2 q=sourcePixel(pixel);
      vec3 radiance=texelFetch(rgb,ivec2(q),0).rgb;
      if(any(notEqual(q,pixel))){
        // Interpolate subpixel motion only within a continuous surface.
        vec4 g=texelFetch(depths,ivec2(q),0);
        vec2 f=fract(q-.5);
        vec3 total=vec3(0.);float weight=0.;
        for(int i=0;i<4;i++){
          ivec2 d=ivec2(i%2,i/2);
          ivec2 at=clamp(ivec2(floor(q-.5))+d,ivec2(0),ivec2(p[3].xy)-1);
          vec4 h=texelFetch(depths,at,0);
          if(abs(g.w-h.w)>.012*abs(g.w)||dot(g.xyz,h.xyz)<.94)continue;
          vec2 w=mix(1.-f,f,vec2(d));
          total+=texelFetch(rgb,at,0).rgb*w.x*w.y;
          weight+=w.x*w.y;
        }
        if(weight>.01)radiance=mix(radiance,total/weight,.78);
      }
      vec2 uv=pixel/p[3].xy-.5;
      vec3 x=max(vec3(0),radiance*p[5].xyz*p[5].w*(1.-p[6].y*min(1.,2.2*dot(uv,uv))));
      if(p[4].w==2.){color=vec4((agxDisplay(x)-.5)*p[6].x+.5,1.);return;}
      if(p[4].w>0.)x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);
      color=vec4((pow(x,vec3(1./2.2))-.5)*p[6].x+.5,1.);
    }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  const params=gl.getUniformLocation(program,'p[0]'),depth=gl.getUniformLocation(program,'depths')
  return (s,to)=>{
    if(canvas.width!==s.w)canvas.width=s.w
    if(canvas.height!==s.h)canvas.height=s.h
    gl.viewport(0,0,s.w,s.h)
    gl.useProgram(program)
    gl.uniform4fv(params,previewTransform(s,to))
    gl.uniform1i(depth,1)
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,textures[1])
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,textures[0])
    gl.drawArrays(gl.TRIANGLES,0,3)
    if(gl.isContextLost()||gl.getError())throw Error('WebGL presentation failed')
    return canvas.transferToImageBitmap()
  }
}

// Poll in the disposable worker between strips. Never enqueue an entire
// frame of unbounded work or wait for the Windows driver on the UI thread.
async function glStripDone(gl){
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  gl.flush()
  try{
    while(true){
      const status=gl.clientWaitSync(fence,0,0)
      if(status===gl.WAIT_FAILED||gl.isContextLost())throw Error('WebGL preview fence failed')
      if(status!==gl.TIMEOUT_EXPIRED)return
      await new Promise(r=>setTimeout(r,0))
    }
  }finally{gl.deleteSync(fence)}
}

async function computePresentation(device){
  const canvas=new OffscreenCanvas(1,1)
  const context=canvas.getContext('webgpu'),format=navigator.gpu.getPreferredCanvasFormat()
  context.configure({device,format,alphaMode:'opaque'})
  const module=device.createShaderModule({code:`
    @group(0) @binding(0) var<uniform> p:array<vec4f,7>;
    @group(0) @binding(1) var<storage,read> rgb:array<vec4f>;
    @group(0) @binding(2) var<storage,read> depths:array<vec4f>;
    @vertex fn vertex(@builtin(vertex_index) id:u32)->@builtin(position) vec4f{
      return vec4f(select(-1.,3.,id==1u),select(-1.,3.,id==2u),0.,1.);
    }
    fn indexOf(q:vec2f)->u32{return u32(q.y)*u32(p[3].x)+u32(q.x);}
    fn sourcePixel(pixel:vec2f)->vec2f{
      if(p[4].z==0.){return pixel;}
      let size=p[3].xy;
      let uv=(pixel-size*.5)/size.y;
      let d=vec3f(vec2f(uv.x,-uv.y-p[4].y)*p[4].x,1.);
      let ray=vec3f(dot(p[0].xyz,d),dot(p[1].xyz,d),dot(p[2].xyz,d));
      if(ray.z<=.001){return pixel;}
      var q=pixel;
      var z=depths[indexOf(q)].w;
      for(var i=0;i<2;i++){
        let t=(abs(z)-p[2].w)/ray.z;
        if(t<=0.||z==0.){return pixel;}
        let a=(vec2f(p[0].w,p[1].w)+t*ray.xy)/(abs(z)*p[3].z);
        q=size*.5+size.y*vec2f(a.x,-a.y-p[3].w);
        if(any(q<vec2f(0.))||any(q>=size)){return pixel;}
        let nextZ=depths[indexOf(q)].w;
        if(z*nextZ<=0.||abs(z-nextZ)>.18*abs(z)){return pixel;}
        z=nextZ;
      }
      return q;
    }
    @fragment fn fragment(@builtin(position) pos:vec4f)->@location(0) vec4f{
      let radiance=rgb[indexOf(sourcePixel(pos.xy))].rgb;
      let uv=pos.xy/p[3].xy-.5;
      var x=max(vec3f(0.),radiance*p[5].xyz*p[5].w*(1.-p[6].y*min(1.,2.2*dot(uv,uv))));
      if(p[4].w>0.){x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);}
      return vec4f((pow(x,vec3f(1./2.2))-.5)*p[6].x+.5,1.);
    }`})
  const pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vertex'},
    fragment:{module,entryPoint:'fragment',targets:[{format}]}})
  const params=device.createBuffer({size:112,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
  let capacity=0,images=[],group
  function store(encoder,buffers,s,from,bytes){
    const size=s.w*s.h*16
    if(size>capacity){
      for(const b of images)b.destroy()
      capacity=size
      images=[0,1].map(()=>device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}))
      group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
        entries:[params,...images].map((buffer,binding)=>({binding,resource:{buffer}}))})
    }
    buffers.forEach((b,i)=>encoder.copyBufferToBuffer(b,0,images[i],from*s.w*16,bytes))
  }
  function present(s,to){
    if(canvas.width!==s.w)canvas.width=s.w
    if(canvas.height!==s.h)canvas.height=s.h
    device.queue.writeBuffer(params,0,previewTransform(s,to))
    const encoder=device.createCommandEncoder()
    const pass=encoder.beginRenderPass({colorAttachments:[{view:context.getCurrentTexture().createView(),
      loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]}]})
    pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.draw(3);pass.end()
    device.queue.submit([encoder.finish()])
    return canvas.transferToImageBitmap()
  }
  return {store,present}
}
