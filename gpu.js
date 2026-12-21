function createGPU(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true})
  if(!gl)return
  const program=gl.createProgram()
  function shader(type,source){
    const sh=gl.createShader(type)
    gl.shaderSource(sh,'#version 300 es\n'+source)
    gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
    gl.attachShader(program,sh)
  }
  shader(gl.VERTEX_SHADER,`void main(){
    gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
  }`)
  shader(gl.FRAGMENT_SHADER,`precision highp float;
  uniform vec3 eye,forward,right,up,p0,p1,p2;
  uniform vec4 julia;
  uniform float lift,twist,w,h,refH,scale,camDistance,power,light;
  uniform int studio,variant,kind,iterations,ballCount,porcelain;
  uniform vec4 balls[128];
  uniform vec3 boxSettings;
  out vec4 color;
  float trap;
  float raw(vec3 p){
    vec3 a=p;
    float d=1.,r=0.;
    trap=2.;
    if(kind==8){
      float radius2=variant==1?1.:4./3.;
      float unit=variant==1?1.38:1.12;
      float invariantRadius=sqrt(3.-radius2);
      float bound=(abs(length(p)*unit-invariantRadius)-.18)/unit;
      if(bound>.32)return bound;
      a*=unit;d=unit;
      for(int i=0;i<iterations;i++){
        a=abs(a)-1.;
        r=dot(a,a);
        if(i<6)trap=min(trap,.2*r+.4*abs(a.x));
        float k=max(1.,radius2/max(r,1e-12));
        a=a*k+1.;
        if(k==1.)break;
        d*=k;
        bound=max(bound,(abs(length(a)-invariantRadius)-.18)/d);
      }
      a=abs(a);
      float axis=max(max(a.x,a.y),a.z);
      float tube=sqrt(max(0.,dot(a,a)-axis*axis));
      float shell=length(a)-invariantRadius;
      float dist=variant==2?length(vec2(shell,tube-.31))-.12:max(abs(shell)-.18,.27-tube);
      return max(bound,dist/d);
    }
    if(kind==10&&variant!=2){
      a/=1.26;d=1./1.26;
      for(int i=0;i<iterations;i++){
        if(dot(a,a)>6.)break;
        a=abs(a);
        float fold=max(0.,.866025404*a.y-.5*a.x);
        a.xy+=vec2(1.,-1.732050808)*fold;
        if(i<5)trap=min(trap,abs(a.y)+.65*a.x+.45*a.z);
        a*=3.;d*=3.;
        if(a.x>1.){
          a.x-=2.;
          if(a.z>1.&&variant==0)a.z-=1.2;
        }else a.z-=variant==0?1.2:1.1;
        if(variant==1)a.yz=a.zy;
      }
      return (length(a)-1.)/d;
    }
    if(kind==9||kind==10||kind==13){
      float large=variant==1?.38:variant==2?.439:sqrt(2.)-1.;
      float gap=1.-2.*large;
      float size=kind==13?1.36:kind==10?.76:.81;
      a=abs(a)/size;d=1./size;
      for(int i=0;i<iterations;i++){
        if(dot(a,a)>12.)break;
        if(a.x<a.y)a.xy=a.yx;
        if(a.x<a.z)a.xz=a.zx;
        if(a.y<a.z)a.yz=a.zy;
        if(i<5)trap=min(trap,abs(a.y)+.32*abs(a.z));
        if(kind==9){
          if(a.z>gap||a.y<1.-2.*gap){
            a=(a-1.+large)/large;d/=large;
          }else{
            a.xy-=1.-gap;
            a/=gap;d/=gap;
          }
        }else if(kind==10){
          a*=3.;a.x-=2.;d*=3.;
          if(a.y>1.){
            a.y-=2.;
            if(a.z>1.)a.z-=2.;
          }
          a.xy=mat2(.5,-.8660254,.8660254,.5)*a.xy;
        }else{
          vec3 n=vec3(-.459700843,.62796303,.62796303);
          float fold=max(0.,dot(n,a-vec3(.5,.5,0.)));
          a=2.*(a-2.*fold*n)-vec3(1,0,0);
          d*=2.;
          if(variant==1&&i>=2+iterations/16)break;
          if(variant==2)a.xy=mat2(.8660254,.5,-.5,.8660254)*a.xy;
          continue;
        }
        a=abs(a);
      }
      if(kind==13)return (a.x+a.y+a.z-1.)*.577350269/d;
      return (max(max(a.x,a.y),a.z)-1.)/d;
    }
    if(kind==11){
      const float phi=1.618033989;
      float k=variant==1?3.618033989:3.12;
      a*=1.29;d=1.29;
      int levels=(variant==2?2:3)+iterations/16;
      for(int i=0;i<levels;i++){
        if(dot(a,a)>14.)break;
        a=abs(a);
        vec3 dots=a/phi+a.yzx*phi;
        float best=max(max(dots.x,dots.y),dots.z);
        if(i<4)trap=min(trap,abs(best-a.x-a.y-a.z)+.5*a.z);
        vec3 vertex=vec3(1.);
        if(best>=a.x+a.y+a.z){
          vertex=vec3(1./phi,phi,0.);
          if(best!=dots.x)vertex=best==dots.y?vertex.zxy:vertex.yzx;
        }
        a=k*a-(k-1.)*vertex;
        if(variant==2)a.xy=mat2(.8,.6,-.6,.8)*a.xy;
        d*=k;
      }
      a=abs(a);
      vec3 faces=phi*a+a.yzx;
      return (max(max(faces.x,faces.y),faces.z)-phi-1.)*.525731112/d;
    }
    if(kind==12){
      float unit=variant==1?1.1:variant==2?1.25:1.08;
      vec4 seed=vec4(p*unit,0.);
      if(variant==0)seed.x-=.55;
      vec4 q=seed;
      for(int i=0;i<iterations;i++){
        float v=dot(q.yzw,q.yzw);
        r=length(q);
        if(r>6.)break;
        trap=min(trap,.38*r+abs(q.w)+.35*abs(q.y));
        if(variant==1){
          q=vec4(q.x*(q.x*q.x-3.*v),(3.*q.x*q.x-v)*q.yzw);
          d=3.*r*r*d+1.;
        }else{
          q=vec4(q.x*q.x-v,2.*q.x*q.yzw);
          d=2.*r*d+1.;
        }
        if(variant==2)q=vec4(-q.y,q.x,q.w,-q.z);
        q+=seed;
      }
      return r>1.?.5*r*log(r)/(d*unit):0.;
    }
    if(kind==14){
      float factor=variant==1?-1.68:variant==2?-1.65:-1.5;
      float unit=variant==1?2.06:2.17;
      vec3 seed=p*unit;
      a=seed;
      for(int i=0;i<iterations;i++){
        a.xy=2.*clamp(a.xy,-1.,1.)-a.xy;
        r=dot(a,a);
        if(i<6)trap=min(trap,.55*abs(a.y)+.2*r);
        float k=factor/clamp(r,.25,1.);
        a=a*k+seed;
        d=abs(k)*d+1.;
        if(variant==2)a.xy=mat2(.8,.6,-.6,.8)*a.xy;
        a.yz=variant==1?mat2(.6,.8,-.8,.6)*a.yz:mat2(.8,.6,-.6,.8)*a.yz;
        if(dot(a,a)>400.)break;
      }
      return length(a)/(d*unit);
    }
    if(kind==7){
      vec3 seed=p*boxSettings.y;
      a=seed;
      for(int i=0;i<iterations;i++){
        a=2.*clamp(a,-1.,1.)-a;
        r=dot(a,a);
        if(i<5)trap=min(trap,.65*abs(a.z)+.22*r);
        float k=boxSettings.x/clamp(r,boxSettings.z,1.);
        a=a*k+seed;
        d=abs(k)*d+1.;
        if(dot(a,a)>400.)break;
      }
      return length(a)/(d*boxSettings.y);
    }
    if(kind==6){
      float bound=length(p)-1.35;
      if(bound>.25)return bound;
      a=abs(p)/1.35;
      if(a.x<a.y)a.xy=a.yx;
      if(a.x<a.z)a.xz=a.zx;
      if(a.y<a.z)a.yz=a.zy;
      if(p.x*p.y*p.z<0.)a.z=-a.z;
      float nearest=1e10;
      for(int i=0;i<ballCount;i++){
        vec4 ball=balls[i];
        float dist=length(a-ball.xyz)-ball.w;
        if(dist<nearest){
          nearest=dist;
          trap=ball.w*1.8;
        }
      }
      return nearest*1.35;
    }
    if(kind==4){
      float u=0.;
      for(int i=0;i<iterations;i++){
        r=length(vec4(a,u));
        if(r>4.)break;
        trap=min(trap,abs(a.y)+abs(u)+.22*r);
        d*=2.*r;
        vec4 nextQ=vec4(a.x*a.x-dot(a.yz,a.yz)-u*u,2.*a.x*vec3(a.yz,u))+julia;
        a=nextQ.xyz;u=nextQ.w;
      }
      return r<=1.?0.:.5*log(r)*r/max(d,1e-15);
    }
    if(kind==5){
      float bound=length(p)-1.22;
      if(bound>.02)return bound;
      float factor=variant==1?1.55:variant==2?2.42:2.;
      a*=1.55;d=1.55;
      for(int i=0;i<iterations;i++){
        a=mod(a+1.,2.)-1.;
        r=dot(a,a);
        if(i<4)trap=min(trap,abs(a.z)+.28*r);
        float k=factor/max(1e-16,r);
        a*=k;d*=k;
      }
      return max(bound,.25*abs(a.z)/d);
    }
    if(kind==0){
      for(int i=0;i<iterations;i++){
        r=length(a);
        if(r>2.)break;
        trap=min(trap,abs(a.z)+.25*r);
        if(r<1e-12)return 0.;
        if(power==8.){
          float xy=length(a.xy);
          vec2 ct=vec2(a.z,xy)/r,cp=xy>0.?a.xy/xy:vec2(1.,0.);
          for(int j=0;j<3;j++){
            ct=vec2(ct.x*ct.x-ct.y*ct.y,2.*ct.x*ct.y);
            cp=vec2(cp.x*cp.x-cp.y*cp.y,2.*cp.x*cp.y);
          }
          if(variant==1)ct=vec2(-ct.y,ct.x);
          if(variant==2)cp.y=-cp.y;
          float r2=r*r,r4=r2*r2;
          d=8.*r4*r2*r*d+1.;
          a=r4*r4*vec3(ct.y*cp,ct.x)+p;
          continue;
        }
        float th=acos(clamp(a.z/r,-1.,1.))*power,ph=atan(a.y,a.x)*power;
        if(variant==1)th+=1.570796327;
        if(variant==2)ph=-ph;
        float m=pow(r,power-1.);
        d=power*m*d+1.;
        a=m*r*vec3(sin(th)*cos(ph),sin(th)*sin(ph),cos(th))+p;
      }
      return max(0.,.5*log(r)*r/d);
    }
    for(int i=0;i<iterations;i++){
      if(dot(a,a)>16.)break;
      if(variant==1)a.xy=mat2(.8,.6,-.6,.8)*a.xy;
      if(variant==2)a.xz=mat2(.96,-.28,.28,.96)*a.xz;
      if(kind==2){
        if(a.x+a.y<0.)a.xy=-a.yx;
        if(a.x+a.z<0.)a.xz=-a.zx;
        if(a.y+a.z<0.)a.yz=-a.zy;
        a=2.*a-.79;d*=2.;
      }else{
        a=abs(a);
        if(a.x<a.y)a.xy=a.yx;
        if(a.x<a.z)a.xz=a.zx;
        if(a.y<a.z)a.yz=a.zy;
        if(kind==1){
          a=3.*a-vec3(1.5,1.5,0.);
          if(a.z>.75)a.z-=1.5;
          d*=3.;
        }else{
          a=2.*a-vec3(1.28,0.,0.);d*=2.;
        }
      }
      trap=min(trap,abs(a.y)+.35*abs(a.z));
    }
    return (kind==1?max(max(abs(a.x),abs(a.y)),abs(a.z))-.75:length(a)-1.37)/d;
  }
  float field(vec3 p){
    if(twist==0.)return raw(p);
    float angle=twist*p.y,co=cos(angle),si=sin(angle);
    p.xz=mat2(co,si,-si,co)*p.xz;
    return raw(p)/(1.+abs(twist)*min(1.5,length(p.xz)));
  }
  uniform vec4 keyLight,fillLight;
  float visibility(vec3 p,vec3 L,float range,float e){
    float b=dot(p,L),disc=b*b+(kind>=7||porcelain==1?9.:2.56)-dot(p,p);
    if(disc<=0.)return 1.;
    float edge=sqrt(disc),end=min(range,edge-b);
    float t=max(e*3.,-b-edge),vis=1.;
    for(int i=0;i<48&&t<end;i++){
      float d=field(p+t*L);
      vis=min(vis,(porcelain==1?5.:11.)*d/t);
      if(vis<.015)return 0.;
      t+=max(d,e*.5);
    }
    return smoothstep(0.,1.,vis);
  }
  vec2 lamp(vec3 p,vec3 n,vec3 rd,float e,vec4 source){
    if(source.w==0.)return vec2(0.);
    vec3 delta=source.xyz-p;
    float r2=dot(delta,delta),r=sqrt(r2);
    vec3 L=delta/r;
    float diffuse=dot(n,L);
    if(diffuse<=0.)return vec2(0.);
    float flux=source.w*visibility(p+2.*e*n,L,r,e)/r2;
    float spec=max(0.,dot(n,normalize(L-rd)));
    return flux*vec2(diffuse,porcelain==1?1.65*pow(spec,120.)+.24*pow(spec,22.):.36*pow(spec,42.));
  }
  vec3 backdrop(vec3 rd,float floorT){
    vec3 p=eye+rd*floorT;
    float radius=length(p.xz),side=dot(rd,right);
    float wall=169.-130.*clamp(rd.y+.28,-.22,1.)-90.*side*side;
    float tone=wall;
    if(radius<8.&&floorT>0.){
      vec3 n=vec3(0,1,0);
      vec2 lamps=lamp(p,n,rd,.001,keyLight)+lamp(p,n,rd,.001,fillLight);
      float l=.22-.08/(1.+radius*radius)+.84*lamps.x;
      tone=222.*sqrt(l/(1.+.4*l))*(1.-.14/(1.+radius*radius));
      tone=mix(tone,wall,smoothstep(3.,8.,radius));
    }
    return tone*vec3(.965,.985,1.025)/255.;
  }
  void main(){
    vec2 uv=(gl_FragCoord.xy-.5*vec2(w,h))/h;
    uv.y-=lift;
    vec3 rd=normalize(forward+scale*(uv.x*right+uv.y*up));
    float floorT=studio==1&&rd.y<0.?(-1.55-eye.y)/rd.y:1e10;
    float t=0.,e=0.;
    vec3 p;
    for(int i=0;i<180;i++){
      if(t>=floorT)break;
      p=eye+t*rd;
      e=max(.00000022,(t+.015*camDistance)*.46*scale/refH);
      float dist=field(p);
      if(dist<e){
        float q=trap;
        e*=1.6;
        vec2 o=vec2(e,0.);
        vec3 n=normalize(vec3(field(p+o.xyy)-field(p-o.xyy),field(p+o.yxy)-field(p-o.yxy),field(p+o.yyx)-field(p-o.yyx))+1e-15);
        float ao=0.;
        for(int m=1;m<=5;m++){
          float r=e*pow(2.8,float(m));
          ao+=max(0.,1.-field(p+n*r)/r);
        }
        float facing=max(0.,dot(n,-rd));
        float diff=max(0.,n.y*.72+.44*facing-.55*dot(n,right));

        float f=clamp(q*2.45+.24*sin(dot(p,vec3(5,8,3)))+.15,0.,2.);
        vec3 albedo=mix(mix(p0,p1,min(f,1.)),p2,max(0.,f-1.));
        if(studio==1){
          vec2 lamps=lamp(p,n,rd,e,keyLight)+lamp(p,n,rd,e,fillLight);
          float ambient=max(.12,1.-ao*.17);
          float irradiance=(.24+.12*n.y)*ambient+lamps.x*(.45+.55*ambient);
          float spec=(lamps.y+.14*pow(1.-min(1.,facing),4.))*ambient;
          vec3 base=albedo/255.;
          vec3 linear=base*base*irradiance*(porcelain==1?1.38:1.)+spec;
          color=vec4(sqrt(linear/(1.+(porcelain==1 ? .92 : .66)*linear)),1.);
          return;
        }
        vec3 L=normalize(vec3(0.,.72,0.)-.44*rd-.55*right);
        float sun=diff>0.?visibility(p+2.*e*n,L,4.,e):0.;
        float shade=(.34+light*diff*(.58+.42*sun)+.23*(1.-facing))*max(.15,1.-ao*.17)*max(.52,1.-float(i)*.004);
        float shine=light*pow(min(1.,diff),porcelain==1?48.:14.)*sun*(porcelain==1?72.:25.);
        color=vec4((shade*albedo+shine+4.)/255.,1.);
        return;
      }
      t+=dist*.85;
      if(t>8.)break;
    }
    if(studio==1){color=vec4(backdrop(rd,floorT),1.);return;}
    color=vec4((vec3(4,7,12)+vec3(9,17,21)/(1.+9.*dot(uv,uv)))/255.,1.);
  }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const uniforms=new Map()
  const loc=k=>{
    if(!uniforms.has(k))uniforms.set(k,gl.getUniformLocation(program,k))
    return uniforms.get(k)
  }
  const draw=s=>{
    if(canvas.width!==s.w)canvas.width=s.w
    if(canvas.height!==s.h)canvas.height=s.h
    gl.viewport(0,0,s.w,s.h)
    if(s.kind===7)gl.uniform3fv(loc('boxSettings'),mandelboxSettings(s.variant))
    if(s.kind===6){
      const balls=gasketSpheres(s.iterations,s.variant)
      gl.uniform4fv(loc('balls[0]'),balls)
      gl.uniform1i(loc('ballCount'),balls.length/4)
    }
    if(s.studio){
      gl.uniform4f(loc('keyLight'),-2.3,3.6,2.85,s.keyLight??35)
      gl.uniform4f(loc('fillLight'),3.65,3.5,-.35,s.fillLight??20)
    }
    gl.uniform1i(loc('porcelain'),s.porcelain?1:0)
    gl.uniform4fv(loc('julia'),s.julia)
    gl.uniform1f(loc('camDistance'),s.distance)
    for(const k of ['lift','twist','power','scale','light','w','h','refH'])gl.uniform1f(loc(k),s[k])
    for(const k of ['studio','variant','kind','iterations'])gl.uniform1i(loc(k),+s[k])
    for(const k of ['eye','forward','right','up'])gl.uniform3fv(loc(k),s[k])
    s.palette.forEach((p,i)=>gl.uniform3fv(loc('p'+i),p))
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  draw.software=!!info&&/swiftshader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  return draw
}
