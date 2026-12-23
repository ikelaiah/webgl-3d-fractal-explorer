// Same base AgX fit as developSteps, returned in display space.
function agxGL(){
  return `vec3 agxDisplay(vec3 x){
    vec3 inset=mat3(.84248,.04233,.04238,.07843,.87847,.07843,.07922,.07917,.87914)*x;
    vec3 t=clamp((log2(max(vec3(1e-8),inset))+12.47393)/16.5,0.,1.);
    vec3 y=(((((15.5*t-40.14)*t+31.96)*t-6.868)*t+.4298)*t+.1191)*t-.00232;
    return max(vec3(0.),mat3(1.19688,-.0529,-.05297,-.09802,1.1519,-.09804,-.09903,-.09896,1.15107)*y);
  }`
}
const studioShader=`precision highp float;
  uniform vec3 eye,forward,right,up,p0,p1,p2;
  uniform vec4 julia;
  uniform float lift,twist,w,h,refH,scale,camDistance,power,light;
  uniform int studio,variant,kind,iterations,ballCount;
  uniform vec4 balls[128];
  uniform vec3 boxSettings;
  layout(location=0) out vec4 color;
  layout(location=1) out vec4 guide;
  uniform vec4 frame, jitter, lens;
  uniform float strip, bound, sequence;
  uniform int bounces;
  uniform bool linearPass, cutout, masked;
  uniform highp sampler2D convergence;
  vec3 surfaceNormal;
  float randomState;
  float rand(){
    randomState=fract(randomState*1.618034+.0737);
    return fract(randomState*1567.67);
  }
  uniform float form,bendLimit,fade;
  float trap;
  float raw(vec3 p){
    vec3 a=p;
    float d=1.,r=0.;
    trap=2.;
    // @shapes 15
    if(kind==15){
      const float phi=1.618033989;
      float k=(variant==1?2.98:variant==2?2.38:variant==3?2.62:2.63)+.18*form;
      float parent=0.,prior=0.;bool blending=false;
      a*=1.57;d=1.57;
      for(int i=0;i<iterations;i++){
        if(dot(a,a)>15.)break;
        a=abs(a);
        if(fade>0.&&i==iterations-1){
          vec3 f=phi*a+a.yzx/phi;
          parent=variant==2?(length(a)-1.55)/d:(max(a.x+a.y+a.z,max(f.x,max(f.y,f.z)))-phi-1.)*.577350269/d;
          prior=trap;blending=true;
        }
        vec3 dots=a+phi*a.yzx;
        trap=min(trap,.6*abs(a.x-a.y)+.4*a.z);
        vec3 corner=vec3(1.,phi,0.);
        if(dots.x<max(dots.y,dots.z))corner=dots.y>=dots.z?corner.zxy:corner.yzx;
        a=k*a-(k-1.)*corner;
        if(variant==4)a.xy=mat2(.8,.6,-.6,.8)*a.xy;
        d*=k;
      }
      a=abs(a);
      vec3 f=phi*a+a.yzx/phi;
      float child=variant==2?(length(a)-1.55)/d:(max(a.x+a.y+a.z,max(f.x,max(f.y,f.z)))-phi-1.)*.577350269/d;
      if(!blending)return child;
      trap=mix(trap,prior,fade);
      return mix(child,parent,fade);
    }
    // @shapes 16
    if(kind==16){
      float fold=(variant==1?.59:variant==2?.74:variant==3?.92:variant==4?.68:.86)+.12*form;
      float degree=variant==1?3.:variant==3?5.:4.;
      for(int i=0;i<iterations;i++){
        r=length(a);
        if(r>4.)break;
        trap=min(trap,.27*r+abs(a.y));
        if(i%2==0){
          float k=degree*(dot(a.xy,a.xy)==0.?0.:atan(a.y,a.x));
          float theta=degree*acos(clamp(a.z/max(1.e-12,r),-1.,1.));
          float m=pow(r,degree-1.);
          d=degree*m*d+1.;
          a=m*r*vec3(sin(theta)*cos(k),sin(theta)*sin(k),cos(theta))+p;
        }else{
          a.xy=2.*clamp(a.xy,-fold,fold)-a.xy;
          if(variant!=4)a.z=2.*clamp(a.z,-fold,fold)-a.z;
          float k=(variant==2?-1.68:1.75)/clamp(dot(a,a),.4,1.);
          a=a*k+p;d=abs(k)*d+1.;
        }
      }
      return r>1.?.5*log(r)*r/d:0.;
    }
    // @shapes 17
    if(kind==17){
      float k=(variant==3?2.35:2.72)+.3*form;
      float parent=0.,prior=0.;bool blending=false;
      a*=1.17;d=1.17;
      for(int i=0;i<iterations;i++){
        a=abs(a);
        if(fade>0.&&i==iterations-1){
          parent=variant==1?(length(a)-1.)/d:variant==2?(a.x+a.y+a.z-1.2)*.577350269/d:(max(a.x,max(a.y,a.z))-1.)/d;
          prior=trap;blending=true;
        }
        a=k*a-(k-1.);
        if(variant==4)a.xy=mat2(.96,.28,-.28,.96)*a.xy;
        d*=k;
        trap=min(trap,.7*abs(a.x)+.3*abs(a.z));
      }
      a=abs(a);
      float child=variant==1?(length(a)-1.)/d:variant==2?(a.x+a.y+a.z-1.2)*.577350269/d:(max(a.x,max(a.y,a.z))-1.)/d;
      if(!blending)return child;
      trap=mix(trap,prior,fade);
      return mix(child,parent,fade);
    }
    // @shapes 18
    if(kind==18){
      float angle=3.141592654/(variant==1?3.:variant==2?6.:variant==3?4.:variant==4?8.:5.);
      float u=sin(angle),v=cos(angle),k=2.61+.29*form;
      for(int i=0;i<iterations;i++){
        if(dot(a,a)>12.)break;
        a=abs(a);
        for(int j=0;j<4;j++){
          float t=max(0.,a.z*v-a.x*u);
          a.x+=2.*t*u;a.z=abs(a.z-2.*t*v);
        }
        if(a.y>a.x)a.xy=a.yx;
        trap=min(trap,abs(a.y-a.z)+.33*abs(a.x));
        a=k*a-(k-1.)*vec3(1.13,variant==1?.76:.56,0.);d*=k;
        if(variant==3)a.yz=mat2(.8,.6,-.6,.8)*a.yz;
      }
      return (length(a)-1.32)/d;
    }
    // @shapes 8
    if(kind==8){
      float radius2=variant==1?1.:variant==3?1.58:4./3.;
      float unit=variant==1?1.38:1.12,band=.18+.085*form;
      float invariantRadius=sqrt(3.-radius2);
      float bound=(abs(length(p)*unit-invariantRadius)-band)/unit;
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
        bound=max(bound,(abs(length(a)-invariantRadius)-band)/d);
      }
      a=abs(a);
      float axis=max(max(a.x,a.y),a.z);
      float tube=sqrt(max(0.,dot(a,a)-axis*axis));
      float shell=length(a)-invariantRadius;
      float dist=variant==2?length(vec2(shell,tube-.31))-.12:max(abs(shell)-band,(variant==4?.54:.27)-tube);
      return max(bound,dist/d);
    }
    // @shapes 10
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
          a.x-=2.+.16*form;
          if(a.z>1.&&(variant==0||variant==4))a.z-=1.2;
        }else a.z-=variant==0?1.2:variant==3?.55:1.1;
        if(variant==1)a.yz=a.zy;
        if(variant==4)a.xz=mat2(.8,.6,-.6,.8)*a.xz;
      }
      return (length(a)-1.)/d;
    }
    // @shapes 9 10 13
    if(kind==9||kind==10||kind==13){
      float large=(variant==1?.38:variant==2?.439:variant==3?.34:variant==4?.46:sqrt(2.)-1.)+.018*form;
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
          a*=3.;a.x-=2.+.16*form;d*=3.;
          if(a.y>1.){
            a.y-=2.;
            if(a.z>1.)a.z-=2.;
          }
          a.xy=mat2(.5,-.8660254,.8660254,.5)*a.xy;
        }else{
          vec3 n=vec3(-.459700843,.62796303,.62796303);
          float fold=max(0.,dot(n,a-vec3(.5,(variant==3?.64:variant==4?.36:.5)+.08*form,0.)));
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
    // @shapes 11
    if(kind==11){
      const float phi=1.618033989;
      float k=(variant==1?3.618033989:variant==3?2.72:3.12)+.2*form;
      float parent=0.,prior=0.;bool blending=false;
      a*=1.29;d=1.29;
      for(int i=0;i<iterations;i++){
        if(dot(a,a)>14.)break;
        a=abs(a);
        if(fade>0.&&i==iterations-1){
          vec3 faces=phi*a+a.yzx;
          parent=(max(max(faces.x,faces.y),faces.z)-phi-1.)*.525731112/d;
          prior=trap;blending=true;
        }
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
        if(variant==4)a.yz=mat2(.6,.8,-.8,.6)*a.yz;
        d*=k;
      }
      a=abs(a);
      vec3 faces=phi*a+a.yzx;
      float child=(max(max(faces.x,faces.y),faces.z)-phi-1.)*.525731112/d;
      if(!blending)return child;
      trap=mix(trap,prior,fade);
      return mix(child,parent,fade);
    }
    // @shapes 12
    if(kind==12){
      float unit=variant==1?1.1:variant==2?1.25:1.08;
      vec4 seed=vec4(p*unit,0.);
      if(variant==0||variant>=3)seed.x-=.55;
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
        q.w+=(variant==3?.31:variant==4?.19:0.)+.14*form;
        if(variant==4)q.yw=vec2(-q.w,q.y);
      }
      return r>1.?.5*r*log(r)/(d*unit):0.;
    }
    // @shapes 14
    if(kind==14){
      float factor=(variant==1?-1.68:variant==2?-1.65:variant==3?-1.89:variant==4?-1.26:-1.5)+.12*form;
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
        if(variant==4)a.yz=mat2(.6,.8,-.8,.6)*a.yz;
        a.yz=variant==1?mat2(.6,.8,-.8,.6)*a.yz:mat2(.8,.6,-.6,.8)*a.yz;
        if(dot(a,a)>400.)break;
      }
      return length(a)/(d*unit);
    }
    // @shapes 7
    if(kind==7){
      vec3 seed=p*boxSettings.y;
      a=seed;
      for(int i=0;i<iterations;i++){
        a=2.*clamp(a,-1.,1.)-a;
        r=dot(a,a);
        if(i<5)trap=min(trap,.65*abs(a.z)+.22*r);
        float k=boxSettings.x/clamp(r,boxSettings.z+.095*form,1.);
        a=a*k+seed;
        d=abs(k)*d+1.;
        if(dot(a,a)>400.)break;
      }
      return length(a)/(d*boxSettings.y);
    }
    // @shapes 6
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
        float radius=ball.w*((variant==3?.72:variant==4?.87:1.)+.09*form);
        float dist=length(a-ball.xyz)-radius;
        if(dist<nearest){
          nearest=dist;
          trap=radius*1.8;
        }
      }
      // Mirror the signed sphere coordinates used by render.js.
      if(bendLimit>0.&&nearest>0.){
        const float seed=2.224744871391589,core=.10102051443364381;
        float outerBend=-1.,scaleFactor=1.;
        vec4 bends=vec4(seed);
        for(int i=0;i<iterations*2;i++){
          float norm=dot(a,a);
          float h=.5*(norm+core)*seed,shell=.5*(1.-norm);
          vec4 dots=vec4(a.x+a.y+a.z,a.x-a.y-a.z,a.y-a.x-a.z,a.z-a.x-a.y);
          float low=min(min(dots.x,dots.y),min(dots.z,dots.w));
          float highest=max(shell,h-.7071067811865476*low),sumH=shell+4.*h;
          if(3.*highest<=sumH)break;
          float total=outerBend+bends.x+bends.y+bends.z+bends.w;
          float bend;
          vec3 mirrorCentre=vec3(0.);
          if(highest==shell){
            bend=total-2.*outerBend;outerBend=bend;
          }else{
            const float q=1.7320508075688772;
            if(low==dots.x){bend=total-2.*bends.x;bends.x=bend;mirrorCentre=vec3(-q);}
            else if(low==dots.y){bend=total-2.*bends.y;bends.y=bend;mirrorCentre=vec3(-q,q,q);}
            else if(low==dots.z){bend=total-2.*bends.z;bends.z=bend;mirrorCentre=vec3(q,-q,q);}
            else{bend=total-2.*bends.w;bends.w=bend;mirrorCentre=vec3(q,q,-q);}
          }
          if(bend>bendLimit||bend<=0.)break;
          if(variant!=2||outerBend>0.){
            float packing=(variant==3?.72:variant==4?.87:1.)+.09*form;
            float dist=(sqrt(max(0.,1.+2.*bend*(sumH-2.*highest)/scaleFactor))-packing)/bend;
            if(dist<nearest){
              nearest=dist;trap=1.8*packing/bend;
              if(dist<=0.)break;
            }
          }
          a-=mirrorCentre;
          float k=(mirrorCentre.x==0.?core:8.)/max(1.e-18,dot(a,a));
          a=a*k+mirrorCentre;scaleFactor*=k;
        }
      }
      return nearest*1.35;
    }
    // @shapes 4
    if(kind==4){
      float u=0.;
      for(int i=0;i<iterations;i++){
        r=length(vec4(a,u));
        if(r>4.)break;
        trap=min(trap,abs(a.y)+abs(u)+.22*r);
        d*=2.*r;
        vec4 nextQ=vec4(a.x*a.x-dot(a.yz,a.yz)-u*u,2.*a.x*vec3(a.yz,u))+julia;
        a=nextQ.xyz;a.x+=.12*form;u=nextQ.w;
      }
      return r<=1.?0.:.5*log(r)*r/max(d,1e-15);
    }
    // @shapes 5
    if(kind==5){
      float bound=length(p)-1.22;
      if(bound>.02)return bound;
      float factor=(variant==1?1.55:variant==2?2.42:variant==3?1.21:variant==4?2.87:2.)+.16*form;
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
    // @shapes 0
    if(kind==0){
      for(int i=0;i<iterations;i++){
        r=length(a);
        if(r>2.)break;
        trap=min(trap,abs(a.z)+.25*r);
        if(r<1e-12)return 0.;
        if(variant==3)a.z=abs(a.z);
        if(variant==4)a.xy=abs(a.xy);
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
          a=r4*r4*vec3(ct.y*cp,ct.x)+p;a.z+=.13*form;
          continue;
        }
        float th=acos(clamp(a.z/r,-1.,1.))*power,ph=atan(a.y,a.x)*power;
        if(variant==1)th+=1.570796327;
        if(variant==2)ph=-ph;
        float m=pow(r,power-1.);
        d=power*m*d+1.;
        a=m*r*vec3(sin(th)*cos(ph),sin(th)*sin(ph),cos(th))+p;a.z+=.13*form;
      }
      return max(0.,.5*log(r)*r/d);
    }
    // @shapes 1 2 3
    for(int i=0;i<iterations;i++){
      if(dot(a,a)>16.)break;
      if(variant==1)a.xy=mat2(.8,.6,-.6,.8)*a.xy;
      if(variant==2)a.xz=mat2(.96,-.28,.28,.96)*a.xz;
      if(variant==3)a.xz=mat2(.6,.8,-.8,.6)*a.xz;
      if(variant==4)a.yz=mat2(.8,.6,-.6,.8)*a.yz;
      if(kind==2){
        if(a.x+a.y<0.)a.xy=-a.yx;
        if(a.x+a.z<0.)a.xz=-a.zx;
        if(a.y+a.z<0.)a.yz=-a.zy;
        a=2.*a-.79;a.y-=.17*form;d*=2.;
      }else{
        a=abs(a);
        if(a.x<a.y)a.xy=a.yx;
        if(a.x<a.z)a.xz=a.zx;
        if(a.y<a.z)a.yz=a.zy;
        if(kind==1){
          a=3.*a-vec3(1.5,1.5,0.);
          if(a.z>.75)a.z-=1.5+.28*form;
          d*=3.;
        }else{
          a=2.*a-vec3(1.28,.21*form,0.);d*=2.;
        }
      }
      trap=min(trap,abs(a.y)+.35*abs(a.z));
    }
    return (kind==1?max(max(abs(a.x),abs(a.y)),abs(a.z))-.75:length(a)-1.37)/d;
    // @endShapes
  }
  float field(vec3 p){
    // A single call site keeps Direct3D from inlining the fractal twice.
    float stretch=1.;
    if(twist!=0.){
      float angle=twist*p.y,co=cos(angle),si=sin(angle);
      p.xz=mat2(co,si,-si,co)*p.xz;
      stretch+=abs(twist)*min(1.5,length(p.xz));
    }
    return raw(p)/stretch;
  }
  uniform vec4 sources[3];
  uniform vec3 lightColors[3],tint,skyTop,skyBottom;
  uniform float floorY,reflection,occlusion,exposure,contrast,sharpness;
  uniform float diffuseWeight,gloss,shine,mirror,edgeStrength;
  uniform bool metal;
  uniform int material;
  ${Object.keys(materials).map((name,i)=>'const int MAT_'+name.toUpperCase()+'='+i+';').join('\n')}
  // @photo
  uniform bool areaShadows,globalLight,spectralGlass;
  // @endPhoto
  float visibility(vec3 p,vec3 L,float range,float e){
    float b=dot(p,L),disc=b*b+(kind>=7||sharpness<10.?9.:2.56)-dot(p,p);
    // @photo
    if(areaShadows)disc=b*b+9.-dot(p,p);
    // @endPhoto
    if(disc<=0.)return 1.;
    float edge=sqrt(disc),end=min(range,edge-b);
    float t=max(e*3.,-b-edge),vis=1.;
    for(int i=0;i<48&&t<end;i++){
      float d=field(p+t*L);
      // @photo
      if(areaShadows){
        if(d<.5*e)return 0.;
        t+=.85*d;
        continue;
      }
      // @endPhoto
      vis=min(vis,sharpness*d/t);
      if(vis<.015)return 0.;
      t+=max(d,e*.5);
    }
    return smoothstep(0.,1.,vis);
  }
  // @studio
  // Real-time approximation of the worker's linear-light Studio pass.
  uniform vec3 ambientRGB,lightSize,balance;
  uniform vec4 panels[7];
  uniform vec3 energy[7];
  uniform int panelCount;
  uniform bool ortho,filmic;
  uniform float rotation,envPower,vignette;
  uniform vec4 surfaceA,surfaceB;
  uniform float scattering;
  vec3 decode(vec3 c){
    vec3 y=pow(c,vec3(2.2)),a=2.51-2.43*y,b=.03-.59*y;
    return filmic?(sqrt(b*b+.56*a*y)-b)/(2.*a):y;
  }
  // @photo
  uniform vec4 cardU[3],cardV[3],cardAxis[3];
  uniform vec4 optics;
  uniform vec4 receiver,medium;
  uniform bool traceGloss;
  vec3 receiverNormal;
  // Spherical-cap sampling of visible GGX normals, as in studio.js.
  vec3 visibleHalf(vec3 n,vec3 d,vec3 u,vec3 v,float alpha,float phi,float x){
    vec3 view=normalize(vec3(-alpha*dot(d,u),-alpha*dot(d,v),max(.0001,-dot(d,n))));
    float z=1.-x*(1.+view.z);
    vec2 xy=alpha*(view.xy+sqrt(max(0.,1.-z*z))*vec2(cos(phi),sin(phi)));
    return normalize(n*(view.z+z)+u*xy.x+v*xy.y);
  }
  // Nearest valid intersection with a cylindrical support, clipped to
  // the interval between the floor and the cap.
  float support(vec3 o,vec3 d,float limit){
    if(receiver.y==0.)return limit;
    float cap=floorY+receiver.w,r=receiver.z;
    if(d.y<0.&&o.y>cap){
      float t=(cap-o.y)/d.y;
      if(t<limit&&length(o.xz+t*d.xz)<=r)limit=t;
    }
    float a=dot(d.xz,d.xz),b=dot(d.xz,o.xz);
    float disc=b*b-a*(dot(o.xz,o.xz)-r*r);
    if(disc>0.&&a>.000001){
      float t=(-b-sqrt(disc))/a;
      float y=o.y+t*d.y;
      if(t>.00001&&t<limit&&y>=floorY&&y<=cap)limit=t;
    }
    return limit;
  }
  ${agxGL()}
  uniform bool hasCards,grounded,multi,physicalGI;
  uniform highp sampler2D panorama,cumulative,diffuseMap;
  uniform vec4 hdrInfo;
  uniform vec3 hdrSettings;
  uniform bool showMap;
  vec3 giAlbedo,giEnvironment,glossWeight,glossEnvironment;
  vec3 turn(vec3 d,bool inverseTurn){
    float a=rotation,b=hdrSettings.x;
    mat3 rot=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));
    mat3 tilt=mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b));
    return inverseTurn?transpose(tilt*rot)*d:tilt*rot*d;
  }
  vec2 mapUV(vec3 d){
    return vec2(fract(.5+atan(d.x,d.z)/6.2831853),acos(clamp(d.y,-1.,1.))/3.14159265);
  }
  vec3 panoramaAt(vec3 dir,float r){
    float lod=max(r*r,hdrSettings.y)*hdrInfo.z;
    return textureLod(panorama,mapUV(turn(dir,false)),lod).rgb*hdrInfo.x*envPower;
  }
  vec3 diffuseHDR(vec3 p,vec3 n,float e){
    if(!multi)return textureLod(diffuseMap,mapUV(turn(n,false)),0.).rgb*hdrInfo.x*envPower;
    // Invert the solid-angle-weighted luminance CDF. Mix with a cosine
    // hemisphere to keep dark regions sampled in high-contrast maps.
    ivec2 size=textureSize(cumulative,0);
    vec3 l;
    if(rand()<.5){
      int low=0,high=size.x*size.y-1;
      float u=rand();
      for(int j=0;j<26&&low<high;j++){
        int mid=(low+high)/2;
        if(texelFetch(cumulative,ivec2(mid%size.x,mid/size.x),0).r<u)low=mid+1;
        else high=mid;
      }
      vec2 uv=(vec2(low%size.x,low/size.x)+vec2(rand(),rand()))/vec2(size);
      float a=6.2831853*(uv.x-.5),b=3.14159265*uv.y;
      l=turn(vec3(sin(a)*sin(b),cos(b),cos(a)*sin(b)),true);
    }else{
      float a=6.2831853*rand(),z=2.*rand()-1.;
      l=normalize(n+vec3(sqrt(1.-z*z)*vec2(sin(a),cos(a)),z));
    }
    float pdf=max(0.,dot(n,l))*.318309886;
    if(pdf<=0.)return vec3(0.);
    ivec2 at=min(size-1,ivec2(mapUV(turn(l,false))*vec2(size)));
    vec3 energyIn=texelFetch(panorama,at,0).rgb;
    float envPDF=(dot(energyIn,vec3(.213,.715,.072))+.000001)*hdrInfo.y;
    return energyIn*(2.*pdf*hdrInfo.x*envPower*visibility(p+2.*e*n,l,8.,e)/(pdf+envPDF));
  }
  vec3 emitter(int i,vec3 p,out float flux){
    vec3 delta = sources[i].xyz-p;
    flux=sources[i].w;
    if(!hasCards)return delta;
    vec4 U=cardU[i],V=cardV[i],A=cardAxis[i];
    if(U.w==5.){flux*=4.;return A.xyz*8.;}
    if(multi&&U.w<3.){
      vec2 strata=vec2(mod(sequence,2.),mod(floor(sequence*.5),2.));
      vec2 st=.5*(strata+vec2(rand(),rand()))-.5;
      if(areaShadows){
        // Use absolute film coordinates to keep strata stable across strips.
        vec2 pixel=gl_FragCoord.xy+vec2(frame.z,strip+frame.w);
        vec2 rotation=fract(vec2(.754877666,.569840291)*pixel.x+vec2(.438289,.819172)*pixel.y);
        st=fract(rotation+(sequence+.5)*vec2(.754877666,.569840291))-.5;
      }
      if(U.w==1.)st=.5*sqrt(st.y+.5)*vec2(cos(6.2831853*st.x),sin(6.2831853*st.x));
      delta+=st.x*U.xyz+st.y*V.xyz;
    }
    float r2=max(.04,dot(delta,delta)),c=dot(A.xyz,delta)/sqrt(r2);
    flux*=pow(r2/16.,1.-.5*V.w);
    if(U.w<3.)flux*=max(0.,c);
    if(U.w==3.)flux*=clamp((c-A.w)*8./(1.-A.w),0.,1.);
    return delta;
  }
  vec3 cardReflection(int i,vec3 delta,vec3 ray,float r){
    vec4 U=cardU[i],V=cardV[i],A=cardAxis[i];
    float c=dot(A.xyz,ray);
    if(U.w>=3.||c<=0.)return vec3(0.);
    float t=dot(A.xyz,delta)/c;
    if(t<=0.)return vec3(0.);
    vec3 q=t*ray-delta;
    vec2 v=abs(vec2(dot(q,U.xyz),dot(q,V.xyz)))/max(vec2(.001),vec2(dot(U.xyz,U.xyz),dot(V.xyz,V.xyz)));
    float edge=U.w==1.?length(v):max(v.x,v.y);
    return lightColors[i]*clamp(.5+(.5-edge)/(.015+r*r*t),0.,1.)*sources[i].w/(8.+32.*r*r);
  }
  // @endPhoto
  vec3 sky(vec3 d){
    // @photo
    if(showMap&&hdrInfo.x>0.)return panoramaAt(d,0.);
    // @endPhoto
    return mix(decode(skyTop),decode(skyBottom),clamp(.38-1.45*d.y,0.,1.));
  }
  vec3 room(vec3 d,float r){
    // @photo
    if(hdrInfo.x>0.)return panoramaAt(d,r);
    // @endPhoto
    float a=atan(d.x,d.z)+rotation,blur=.018+r*r*.92;
    vec3 result=ambientRGB*(.23+.52*max(0.,d.y))+decode(skyBottom)*.34*max(0.,-d.y);
    for(int i=0;i<7;i++){
      if(i>=panelCount)break;
      vec4 p=panels[i];
      float u=mod(abs(a-p.x),6.2831853);
      vec2 edge=clamp(.5+(p.zw-vec2(min(u,6.2831853-u),abs(d.y-p.y)))/blur,0.,1.);
      result+=energy[i]*smoothstep(0.,1.,edge.x*edge.y)/(1.+blur*2.);
    }
    return envPower*(result*(1.-.72*r)+ambientRGB*r*1.35);
  }
  vec3 develop(vec3 value,vec2 uv){
    vec3 x=max(vec3(0.),value*exposure*balance*(1.-vignette*min(1.,2.2*dot(uv,uv))));
    // @photo
    if(optics.w>0.)return (agxDisplay(x)-.5)*contrast+.5;
    // @endPhoto
    vec3 y=filmic?x*(2.51*x+.03)/(x*(2.43*x+.59)+.14):x;
    return (pow(y,vec3(1./2.2))-.5)*contrast+.5;
  }
  // @photo
  float noise3(vec3 p);
  vec3 receiverColor(float type,vec3 p){
    if(type==1.){
      float warp=1.5*noise3(p*2.)+.43*noise3(p*6.)+.14*noise3(p*22.)+.042*noise3(p*78.);
      float vein=abs(sin(dot(p,vec3(4.,2.8,1.6))+warp*6.));
      return vec3(.69,.66,.61)*(1.-.34*exp(-18.*vein)-.15*exp(-4.*vein));
    }
    if(type==2.)return vec3(.25,.245,.23)*(.76+.3*noise3(p*18.)+.18*noise3(p*128.));
    if(type==3.)return vec3(.017,.018,.023);
    if(type==4.)return vec3(.085,.097,.11);
    if(type==5.)return vec3(.57,.33,.1);
    return decode(skyBottom);
  }
  float polish(float type){
    return type==4.?.96:type==3.?.58:type==5.?.48:0.;
  }
  // @endPhoto
  vec3 backdrop(vec3 p,vec3 rd,out float reflectivity){
    float radius=length(p.xz);
    vec3 value=sky(rd);
    float ground=1.-smoothstep(3.,8.,radius);
    // @photo
    bool stand=p.y>floorY+.00001&&receiver.y>0.;
    float type=stand?receiver.y:receiver.x;
    bool side=stand&&p.y<floorY+receiver.w-.0001;
    receiverNormal=side?normalize(vec3(p.x,0.,p.z)):vec3(0.,1.,0.);
    if(stand)ground=1.;
    // @endPhoto
    if(ground>0.){
      vec3 diffuse=vec3(0.);
      for(int i=0;i<3;i++){
        // @photo
        float flux;
        vec3 delta=emitter(i,p,flux);
        if(flux==0.)continue;
        // @classic
        vec3 delta=sources[i].xyz-p;
        // @endPhoto
        float r2=max(.04,dot(delta,delta)),r=sqrt(r2);
        vec3 L=delta/r;
        // @photo
        vec3 start=p+.0012*receiverNormal;
        float nl=max(0.,dot(receiverNormal,L));
        float vis=nl>0.&&support(start,L,r)>=r?visibility(start,L,r,.0006):0.;
        vec3 filterLight=vec3(vis)+surfaceA.w*(1.-vis)*.21*tint;
        diffuse+=lightColors[i]*flux*nl*filterLight/r2;
        // @classic
        diffuse+=lightColors[i]*sources[i].w*max(0.,L.y)*visibility(p+vec3(0,.0012,0),L,r,.0006)/r2;
        // @endPhoto
      }
      float shadow=1.-.38*exp(-radius*radius*.94/max(.1,-floorY-1.22));
      // @photo
      if(grounded&&radius<2.4){
        float gap=max(0.,field(p));
        shadow=(1.-.66*exp(-gap*19.))*(1.-.18*exp(-gap*3.));
      }
      if(receiver.y>0.&&!stand)shadow*=1.-.54*exp(-max(0.,radius-receiver.z)*13.);
      value=mix(value,receiverColor(type,p)*(.17+.56*ambientRGB*envPower+.395*diffuse)*shadow,ground);
      // @classic
      value=mix(value,decode(skyBottom)*(.17+.56*ambientRGB*envPower+.395*diffuse)*shadow,ground);
      // @endPhoto
    }
    reflectivity=ground*reflection;
    // @photo
    reflectivity+=ground*polish(type)*(1.-reflection);
    // @endPhoto
    return value;
  }
  float hash(float b){return fract(sin(b)*43758.5453);}
  float row(float b,float t){return mix(hash(b),hash(b+137.),t);}
  float noise3(vec3 p){
    vec3 f=smoothstep(vec3(0.),vec3(1.),fract(p));
    float b=dot(floor(p),vec3(137.,7919.,13751.));
    return mix(mix(row(b,f.x),row(b+7919.,f.x),f.y),mix(row(b+13751.,f.x),row(b+21670.,f.x),f.y),f.z);
  }
  float grainAt(vec3 p,float e){
    float grain=hash(dot(p,vec3(387.7,233.1,435.8)))-.5;
    float value=.35*grain;
    if(material==MAT_MARBLE||material==MAT_JADE||material==MAT_AMBER){
      float warp=1.5*noise3(p*2.)+.43*noise3(p*6.)+.14*noise3(p*22.)+.042*noise3(p*78.);
      float band=abs(sin(dot(p,vec3(4,2.8,1.6))+warp*6.));
      value=material==MAT_MARBLE?-.57*exp(-band*18.)-.25*exp(-band*4.)+.08*grain:.52*(warp-1.)-.18*exp(-band*3.);
    }else if(material==MAT_STONE)value=.49*(noise3(p*vec3(4,38,5)+vec3(0,sin(p.z*5.),0))-.54)+.17*grain;
    else if(material==MAT_CARBON){
      vec2 v=25.*(p.x+p.z*.61+vec2(p.y,-p.y));
      bool weft=mod(floor(v.x)+floor(v.y),2.)>0.;
      value=((weft?.48:-.43)+.24*sin((weft?v.x:v.y)*19.))/(1.+e*40.);
    }else if(material==MAT_GOLD||material==MAT_ALUMINIUM||material==MAT_TITANIUM)value=(.24*sin(897.*p.y+7.*sin(5.*p.x+p.z))+.19*grain)/(1.+110.*e);
    return value;
  }
  // @glass
  // Signed distances permit a second dielectric boundary. Escape-time
  // fields without an interior use a thin shell and the entrance normal.
  vec3 glassLight(vec3 p,vec3 n,vec3 d,float e,float index,float rough){
    vec3 inside=refract(d,n,1./index);
    if(dot(inside,inside)<.001)inside=reflect(d,n);
    if(multi&&rough>.08){
      float phi=6.2831853*rand();
      vec3 u=normalize(cross(inside,abs(inside.y)<.95?vec3(0,1,0):vec3(0,0,1)));
      inside=normalize(inside+(u*cos(phi)+cross(inside,u)*sin(phi))*sqrt(rand())*rough*rough);
    }
    vec3 q=p+inside*(5.*e),exitNormal=vec3(0.);
    float path=.17;
    if(medium.w==0.){
      float dist=field(q);
      if(dist<0.){
        path=5.*e;
        for(int j=0;j<40;j++){
          float stride=max(e,-dist);
          q+=inside*stride;path+=stride;
          dist=field(q);
          if(dist>=-e||path>7.)break;
        }
        vec3 grad=vec3(0.);
        for(int j=0;j<4;j++){
          vec3 offset=j==0?vec3(1,-1,-1):j==1?vec3(-1,-1,1):j==2?vec3(-1,1,-1):vec3(1,1,1);
          grad+=offset*field(q+offset*e);
        }
        if(length(grad)>.000001)exitNormal=-normalize(grad);
      }
    }
    vec3 colorThrough=vec3(0.);
    for(int c=0;c<3;c++){
      float eta=max(1.,index+medium.x*(float(c)-1.)*.075);
      if(spectralGlass){
        float band=650.-100.*float(c)+80.*(multi?fract((sequence+.5)*.618033989)-.5:0.);
        float ratio=550./band;
        eta=max(1.,index+medium.x*.16*(ratio*ratio-1.));
      }
      vec3 ray=normalize(inside+refract(d,n,1./eta)-refract(d,n,1./index));
      if(dot(exitNormal,exitNormal)>.5){
        vec3 outgoing=refract(ray,exitNormal,eta);
        ray=dot(outgoing,outgoing)<.001?reflect(ray,exitNormal):outgoing;
      }
      vec3 lightThrough=.68*sky(ray)+.53*room(ray,rough)*optics.y;
      float floorHit=ray.y<-.00001?(floorY-q.y)/ray.y:1e10;
      float hit=support(q,ray,floorHit);
      if(hit>0.&&hit<10.){
        vec3 location=q+ray*hit;
        vec3 pigment=receiverColor(hit<floorHit?receiver.y:receiver.x,location);
        lightThrough=mix(lightThrough,pigment*(ambientRGB*envPower+.28),.72*(1.-smoothstep(3.,8.,length(location.xz))));
      }
      colorThrough[c]=lightThrough[c];
    }
    return colorThrough*exp(-medium.y*path*(1.06-tint));
  }
  // @endPhoto
  vec3 pbr(vec3 p,vec3 n,vec3 d,float e,float nv,float ao,vec3 base){
    float grain=surfaceB.y*grainAt(p,e);
    float r=clamp(surfaceA.x+grain*.23,.035,1.);
    float m=surfaceA.y,s=surfaceA.z,t=surfaceA.w,ior=surfaceB.x,coat=surfaceB.z;
    // @photo
    if(material==MAT_NERO||material==MAT_QUARTZ||material==MAT_OPAL){
      float warp=1.5*noise3(p*2.)+.43*noise3(p*6.)+.14*noise3(p*22.)+.042*noise3(p*78.);
      float band=abs(sin(dot(p,vec3(4.,2.8,1.6))+warp*6.));
      grain=surfaceB.y*(material==MAT_NERO?17.*exp(-band*36.)+.4*(warp-1.):.52*(warp-1.)-.18*exp(-band*3.));
    }
    if(material==MAT_GLAZE)grain+=surfaceB.y*.28*(noise3(p*15.)-.5);
    if(material==MAT_BRASS)grain+=surfaceB.y*.72*(noise3(p*9.)-.5);
    if(material==MAT_SANDSTONE)grain+=surfaceB.y*.49*(noise3(p*vec3(4,38,5))-.54);
    if(material==MAT_ANODISED||material==MAT_OXIDE)grain+=surfaceB.y*.24*sin(897.*p.y+7.*sin(5.*p.x+p.z))/(1.+110.*e);
    r=clamp(surfaceA.x+grain*.23,.035,1.);
    // @endPhoto
    vec3 albedo=tint*base*base;
    // @photo
    if(material==MAT_OPAL||material==MAT_OXIDE){
      float strength=material==MAT_OPAL?.46:.85;
      albedo*=1.-strength*.67+strength*cos(10.*nv+vec3(0.,2.0944,4.1888)+1.7*n.y+grain);
    }
    // @endPhoto
    if(material==MAT_PEARL||material==MAT_HOLO){
      float a=material==MAT_PEARL?.28:.85;
      albedo*=1.-a*.67+a*cos((material==MAT_HOLO?21.:10.)*nv+vec3(0.,2.0944,4.1888)+1.7*n.y+grain);
    }
    albedo=clamp(albedo*(1.+grain),0.,1.);
    float ratio=(ior-1.)/(ior+1.);
    vec3 f0=mix(vec3(2.*s*ratio*ratio),s*albedo,m);
    float edge=pow(1.-nv,5.),weight=(1.-m)*(1.-t);
    vec3 fresnel=f0+(max(vec3(1.-r),f0)-f0)*edge;
    vec3 reflected=d+2.*nv*n;
    vec3 spec=room(reflected,r);
    vec3 result=vec3(0.);
    float thickness=0.;
    // @photo
    vec3 diffusion=vec3(0.);
    if(medium.z>0.&&scattering>0.){
      // Integrate occupied distance at three scales. Each wavelength
      // attenuates according to its pigment-dependent mean free path.
      float optical=0.;
      for(int k=1;k<=3;k++){
        float stepIn=medium.z*float(k)*.5;
        float sd=field(p-n*stepIn);
        optical+=clamp(.5-sd/stepIn,0.,1.)*stepIn*.333333;
      }
      diffusion=scattering*exp(-max(.002,optical)/(medium.z*(.18+.82*albedo)));
    }else
    // @endPhoto
    if(scattering>0.)thickness=clamp(-field(p-.08*n),0.,.08)*3.;
    for(int i=0;i<3;i++){
      // @photo
      if(hasCards)spec+=cardReflection(i,sources[i].xyz-p,reflected,r);
      float flux;
      vec3 delta=emitter(i,p,flux);
      if(flux==0.)continue;
      // @classic
      vec3 delta=sources[i].xyz-p;
      // @endPhoto
      float dist=max(.04,dot(delta,delta)),range=sqrt(dist);
      vec3 L=delta/range;
      float nl=dot(n,L);
      float diffuse=max(0.,(nl+.42*scattering)/(1.+.42*scattering));
      float vis=diffuse>0.?visibility(p+2.*e*n,L,range,e):0.;
      // @photo
      if(receiver.y>0.&&support(p+2.*e*n,L,range)<range)vis=0.;
      // @endPhoto
      float wrap=scattering*exp(-thickness*4.)*(.16+.84*max(0.,-nl))*.48;
      vec3 term=weight*(diffuse*vis+wrap)/3.14159*albedo*(1.-f0);
      // @photo
      if(medium.z>0.&&scattering>0.){
        vec3 scatter=diffusion*(.2+.8*max(0.,-nl));
        term=weight*albedo*(1.-f0)*((1.-.5*scattering)*diffuse*vis+scatter)*.318309886;
      }
      // @endPhoto
      if(nl>0.&&vis>0.){
        vec3 H=normalize(L-d);
        float nh=clamp(dot(n,H),0.,1.),vh=clamp(dot(L,H),0.,1.);
        float size=i==0?lightSize.x:i==1?lightSize.y:lightSize.z;
        // @photo
        if(hasCards&&(multi||cardU[i].w>=3.))size=0.;
        // @endPhoto
        float f=pow(1.-vh,5.),a2=max(.00004,r*r*r*r+.05*size*size/dist);
        float den=nh*nh*(a2-1.)+1.,k=(r+1.)*(r+1.)/8.;
        // @photo
        if(physicalGI&&(material==MAT_GOLD||material==MAT_ALUMINIUM||material==MAT_CARBON||material==MAT_SATIN||material==MAT_ANODISED)){
          vec3 tangent=normalize(cross(n,abs(n.y)<.95?vec3(0,1,0):vec3(0,0,1)));
          float u=dot(tangent,H)/1.88,v=dot(cross(n,tangent),H)*1.88;
          den=max(.00004,a2*nh*nh+u*u+v*v);
        }
        // @endPhoto
        float smith=nl/((max(.001,nv)*(1.-k)+k)*(nl*(1.-k)+k));
        float coating=1.-.991*nh*nh;
        term+=vis*smith/12.56637*((f0+(1.-f0)*f)*a2/(den*den)+coat*(.04+.96*f)*.009/(coating*coating));
      }
      // @photo
      result+=lightColors[i]*flux*term/dist;
      // @classic
      result+=lightColors[i]*sources[i].w*term/dist;
      // @endPhoto
    }
    // @photo
    giAlbedo=albedo;
    vec3 irradiance=ambientRGB*envPower*(.72+.33*n.y)*ao;
    if(hdrInfo.x>0.&&weight>0.)irradiance=diffuseHDR(p,n,e);
    spec*=optics.y;
    float glaze=physicalGI?1.-coat*(.04+.96*edge):1.;
    glossWeight=(glaze*fresnel*(1.-.48*r)+coat*(.04+.96*edge))*(.2+.8*ao);
    glossEnvironment=spec*glossWeight;
    giEnvironment=glaze*weight*albedo*(1.-fresnel)*irradiance+glossEnvironment;
    result=result*(.6+.4*ao)+giEnvironment+surfaceB.w*albedo;
    if(physicalGI&&material==MAT_SATIN)result+=.14*sqrt(albedo)*pow(1.-nv,2.);
    if(physicalGI&&material==MAT_VELVET)result+=(.1+sqrt(albedo))*pow(1.-nv,2.)*nv*.83;
    // @classic
    result=result*(.6+.4*ao)+weight*albedo*(1.-fresnel)*ambientRGB*envPower*(.72+.33*n.y)*ao+surfaceB.w*albedo;
    result+=spec*(fresnel*(1.-.48*r)+coat*(.04+.96*edge))*(.2+.8*ao);
    // @endPhoto
    if(material==MAT_VELVET)result+=(.1+sqrt(albedo))*pow(1.-nv,3.)*.83;
    if(t>0.){
      vec3 rd=refract(d,n,1./ior);
      vec3 transmitted=.68*sky(rd)+.53*room(rd,r);
      // @glass
      transmitted=glassLight(p,n,d,e,ior,r);
      // @endPhoto
      result+=transmitted*(1.-fresnel)*t*sqrt(albedo)*(.34+.66*ao);
    }
    return result;
  }
  // @endStudio
  // @normal
  float environment(vec3 r){
    float horizon=.04+.65*max(0.,r.y)+.3*max(0.,-r.y);
    float strip=max(0.,1.-abs(r.x+.68)*5.)*max(0.,1.-abs(r.y-.18))*max(0.,r.z);
    float panel=max(0.,1.-abs(r.z-.35)*6.)*max(0.,1.-abs(r.y-.36))*max(0.,r.x);
    return horizon+3.1*strip+2.8*panel+1.9*max(0.,1.-abs(r.y-.66)*4.)+.48*max(0.,1.-abs(r.y+.38)*4.);
  }
  // @endNormal
  vec3 shade(vec3 p,vec3 rd,float e,int steps,float q){
    e*=1.6;
    // Rotate the offset for the six central differences. Only one field
    // call site is needed, even for the most complex distance estimators.
    vec3 offset=vec3(e,0.,0.),gradient=vec3(0.);
    for(int i=0;i<6;i++){
      float dist=field(p+offset);
      if(i%2==0){
        gradient.x=dist;
        offset=-offset;
      }else{
        gradient=vec3(gradient.yz,gradient.x-dist);
        offset=-offset.zxy;
      }
    }
    vec3 n=gradient/max(1e-20,length(gradient));
    surfaceNormal=n;
    float ao=0.;
    for(int m=1;m<=5;m++){
      float r=e*pow(2.8,float(m));
      // @photo
      r*=optics.x;
      // @endPhoto
      ao+=max(0.,1.-field(p+n*r)/r);
    }
    float facing=clamp(dot(n,-rd),0.,1.);
    float ambient=max(.12,1.-ao*.17*occlusion);
    float f=clamp(q*2.45+.24*sin(dot(p,vec3(5,8,3)))+.15,0.,2.);
    vec3 base=mix(mix(p0,p1,min(f,1.)),p2,max(0.,f-1.))/255.;
    // @studio
    return pbr(p,n,rd,e,facing,max(.08,1.-ao*.19*occlusion),base);
    // @endStudio
    // @normal
    vec3 diffuse,glossy;
    {
      vec3 L=vec3(0.,.72,0.)-.44*rd-.55*right;
      float diff=max(0.,dot(n,L));
      L=normalize(L);
      float sun=diff>0.?visibility(p+2.*e*n,L,4.,e):0.;
      if(material==MAT_CLASSIC){
        float factor=(.34+light*diff*(.58+.42*sun)+.23*(1.-facing))*max(.15,1.-ao*.17)*max(.52,1.-float(steps)*.004);
        return factor*base+(light*pow(min(1.,diff),14.)*sun*25.+4.)/255.;
      }
      diffuse=vec3(light*diff*(.48+.72*sun));
      glossy=vec3(light*shine*pow(max(0.,dot(n,normalize(L-rd))),gloss)*sun);
    }
    vec3 reflected=rd+2.*facing*n;
    float grain=material==MAT_GOLD?1.+(.11*sin(950.*p.y+12.*sin(17.*p.x))+.05*sin(737.*p.y+11.*p.z))/(1.+150.*e):1.;
    float edge=pow(1.-facing,4.);
    vec3 pigment=tint*base*base;
    if(material==MAT_PEARL||material==MAT_HOLO)pigment*=.77+.32*cos(10.*facing+vec3(0.,2.094395,4.18879)+1.7*reflected.y);
    vec3 irradiance=(.24+.12*n.y)*ambient+diffuse*(.45+.55*ambient);
    vec3 spec=glossy+mirror*environment(reflected)+edgeStrength*edge;
    if(metal)spec*=tint*(.16+.84*base)*grain;
    if(material==MAT_HOLO)spec*=.55+.45*cos(21.*facing+vec3(0.,2.094395,4.18879)+4.*reflected.y);
    if(material==MAT_OBSIDIAN||material==MAT_BLACK)spec*=.55+.45*base;
    vec3 linear=pigment*diffuseWeight*irradiance+spec*ambient;
    if(material==MAT_JADE){
      float thin=clamp(field(p-.12*n)/.12,0.,1.);
      linear+=pigment*(.3+.55*thin+.25*(1.-facing))*(.35+.65*ambient);
    }
    if(material==MAT_GLASS){
      float frost=clamp(.38-1.45*(rd.y-.32*n.y),0.,1.);
      vec3 through=vec3(.2+.14*frost);
      linear+=(.15+through*through)*(.2+.8*pigment)*(.5+.5*ambient)*(1.-edge);
    }
    if(material==MAT_NEON)linear+=pigment*(1.35+3.8*(1.-facing))*(.65+.35*ambient);
    return sqrt(linear/(1.+(material==MAT_PORCELAIN?.92:.66)*linear));
    // @endNormal
  }
  void main(){
    if(masked&&texelFetch(convergence,ivec2(gl_FragCoord.xy),0).r==0.){color=vec4(0.);guide=vec4(0.);return;}
    vec2 pixel=gl_FragCoord.xy;
    if(linearPass)pixel=vec2(pixel.x+frame.z,frame.y-(pixel.y+strip+frame.w));
    randomState=fract(sin(dot(pixel,vec2(12.9898,78.233))+sequence*12.34)*43758.54);
    vec2 uv=(pixel+jitter.xy-.5*frame.xy)/frame.y;
    uv.y-=lift;
    // @photo
    float radial=dot(uv,uv);
    uv*=1.+lens.w*radial/(1.+radial);
    // @endPhoto
    vec3 plane=scale*(uv.x*right+uv.y*up);
    vec3 rd=ortho?forward:normalize(forward+plane);
    vec3 camera=ortho?eye+camDistance*plane:eye;
    if(lens.z>0.){
      vec3 target=camera+rd*(lens.z/max(.01,dot(rd,forward)));
      camera+=right*lens.x+up*lens.y;
      rd=normalize(target-camera);
    }
    vec3 origin=camera,result=vec3(0.),weight=vec3(1.);
    float alpha=1.;
    guide=vec4(0.,1.,0.,-12.);
    bool floorRay=false;
    // @photo
    bool diffuseFloor=false;
    vec3 pendingEnvironment=vec3(0.);
    // @endPhoto
    for(int bounce=0;bounce<14;bounce++){
      float floorT=rd.y<-.000001?(floorY-origin.y)/rd.y:1e10;
      // @photo
      floorT=support(origin,rd,floorT);
      // @endPhoto
      float t=0.,end=min(floorT,8.);
      if(bound>0.){
        float b=dot(origin,rd),disc=b*b+bound*bound-dot(origin,origin);
        if(disc<0.)t=9.;
        else {float halfWidth=sqrt(disc);t=max(0.,-b-halfWidth);end=min(end,halfWidth-b);}
      }
      bool hit=false;
      vec3 p=origin;
      float e=.001;
      int steps=0;
      for(int i=0;i<180;i++){
        if(t>end)break;
        p=origin+t*rd;
        e=max(.00000022,(t+.015*camDistance)*.46*scale/refH);
        float dist=field(p);
        if(dist<e){steps=i;hit=true;break;}
        t+=dist*.85;
      }
      if(hit){
        // @photo
        diffuseFloor=false;
        // @endPhoto
        vec3 surface=shade(p,rd,e,steps,trap);
        vec3 n=surfaceNormal;
        if(bounce==0)guide=vec4(n,t*dot(rd,forward));
        if(floorRay){result*=1.-weight.x;floorRay=false;}
        // @photo
        if((physicalGI||traceGloss)&&multi){
          // A secondary hit replaces the estimated environment at its
          // parent. Retain that estimate on misses and terminated paths.
          result-=pendingEnvironment;
          pendingEnvironment=weight*(physicalGI?giEnvironment:glossEnvironment);
        }
        // @endPhoto
        result+=weight*surface;
        if(bounce>=bounces)break;
        // @photo
        if(traceGloss&&!physicalGI&&multi){
          float a=6.2831853*rand(),x=rand(),r=surfaceA.x;
          vec3 tangent=normalize(cross(n,abs(n.y)<.95?vec3(0,1,0):vec3(0,0,1)));
          vec3 h=visibleHalf(n,rd,tangent,cross(n,tangent),max(.001,r*r),a,x);
          rd=reflect(rd,h);
          weight*=glossWeight;
          if(dot(rd,n)<=0.||max(weight.x,max(weight.y,weight.z))<.002)break;
          origin=p+5.*e*n;
          continue;
        }
        if(physicalGI&&multi){
          vec3 u=normalize(cross(n,abs(n.y)<.95?vec3(0,1,0):vec3(0,0,1))),v=cross(n,u);
          float chance=clamp(.16+.7*surfaceA.y+.1*surfaceB.z+(traceGloss?.24:0.),.1,.92);
          float phi=6.2831853*rand(),x=rand(),a2=max(.00004,pow(surfaceA.x,4.));
          bool glossy=rand()<chance;
          float z=glossy?sqrt((1.-x)/(1.+(a2-1.)*x)):sqrt(1.-x);
          vec3 l=n*z+sqrt(max(0.,1.-z*z))*(u*cos(phi)+v*sin(phi));
          if(glossy)l=reflect(rd,traceGloss?visibleHalf(n,rd,u,v,sqrt(a2),phi,x):l);
          float nl=dot(n,l);
          if(nl<=0.)break;
          vec3 H=normalize(l-rd);
          float nh=max(0.,dot(n,H)),vh=max(.0001,dot(l,H));
          float den=1.+(a2-1.)*nh*nh,D=a2/(3.14159265*den*den);
          float k=pow(1.+surfaceA.x,2.)/8.,nv=max(.001,-dot(n,rd));
          float specPDF=traceGloss?D/(2.*(nv+sqrt(a2+(1.-a2)*nv*nv))):D*nh/(4.*vh);
          float pdf=(1.-chance)*nl*.318309886+chance*specPDF;
          float G=nl/(4.*(nv*(1.-k)+k)*(nl*(1.-k)+k));
          float f=(surfaceB.x-1.)/(surfaceB.x+1.);
          vec3 F=mix(mix(vec3(2.*f*f),giAlbedo,surfaceA.y)*surfaceA.z,vec3(1.),pow(max(0.,1.-vh),5.));
          weight*=((1.-surfaceA.y)*giAlbedo*(1.-F)*nl*.318309886+F*D*G)/max(.00001,pdf);
          if(bounce>=2){
            float survive=clamp(max(weight.x,max(weight.y,weight.z)),.12,.92);
            if(rand()>=survive)break;
            weight/=survive;
          }
          weight=min(weight,vec3(8.));
          origin=p+n*e*5.;rd=l;continue;
        }
        // @endPhoto
        vec3 diffuse=normalize(n+vec3(rand()-.5,rand()-.5,rand()-.5)*1.1);
        float polished=clamp(surfaceA.y+.5*(1.-surfaceA.x),0.,1.);
        if(rand()<polished){
          rd=normalize(reflect(rd,n)+diffuse*surfaceA.x*surfaceA.x);
          weight*=.46*mix(vec3(.38),tint,surfaceA.y);
        }else{
          rd=diffuse;
          weight*=.42*tint*(1.-surfaceA.w);
        }
        if(dot(rd,n)<=0.||max(max(weight.x,weight.y),weight.z)<.003)break;
        origin=p+n*e*5.;
        continue;
      }
      if(bounce==0){
        guide.w=-min(floorT,12.)*dot(rd,forward);
        if(cutout){alpha=0.;break;}
      }
      // @photo
      if(floorRay&&receiver.x==4.&&floorT>10.){
        result=mix(result,room(rd,optics.z)*optics.y,weight.x);
        break;
      }
      // @endPhoto
      // @photo
      if(diffuseFloor)break;
      // @endPhoto
      if(bounce>0&&floorT>10.)break;
      origin+=floorT*rd;
      // @photo
      if(receiver.y==0.||floorT>1e8)origin.y=floorY;
      // @classic
      origin.y=floorY;
      // @endPhoto
      float reflectivity=0.;
      vec3 bg=backdrop(origin,rd,reflectivity);
      // @photo
      if(bounce==0)guide.xyz=receiverNormal;
      if(floorRay){
        // A reflected pedestal can hit the surrounding floor and vice versa.
        result=mix(result,bg,weight.x);
        break;
      }
      if(bounce>0&&(physicalGI||traceGloss)&&multi)result-=pendingEnvironment;
      // @endPhoto
      if(bounce>0){result+=weight*bg;break;}
      result=bg;
      // @photo
      // Stochastically split polished and diffuse receiver paths. Use
      // the existing bounce loop to keep a single field call site.
      if(globalLight&&multi&&bounces>0&&length(origin.xz)<8.){
        if(rand()>=reflectivity){
          float len=max(.001,length(origin));
          vec3 axis=-origin/len;
          vec3 u=normalize(cross(axis,abs(axis.y)<.95?vec3(0,1,0):vec3(0,0,1)));
          float size=bound>0.?bound:3.;
          float cone=1.-sqrt(max(0.,1.-size*size/(len*len)));
          float a=6.2831853*rand(),z=1.-rand()*cone;
          rd=axis*z+sqrt(max(0.,1.-z*z))*(cos(a)*u+sin(a)*cross(axis,u));
          float nl=dot(rd,receiverNormal);
          if(nl<=0.)break;
          float type=receiver.y>0.&&origin.y>floorY+.00001?receiver.y:receiver.x;
          weight=receiverColor(type,origin)*2.*cone*nl*(1.-smoothstep(3.,8.,length(origin.xz)));
          origin+=.0012*receiverNormal;
          diffuseFloor=true;
          continue;
        }
        reflectivity=1.;
      }
      // @endPhoto
      if(reflectivity<=0.)break;
      weight=vec3(reflectivity);
      floorRay=true;
      // @photo
      rd=reflect(rd,receiverNormal);
      origin+=.001*receiverNormal;
      if(multi&&optics.z>0.){
        float a=rand()*6.2831853;
        vec3 v=abs(receiverNormal.y)>.9?vec3(1,0,0):vec3(0,1,0);
        rd=normalize(rd+(v*cos(a)+cross(v,receiverNormal)*sin(a))*sqrt(rand())*optics.z*optics.z);
      }
      // @classic
      rd.y=-rd.y;
      // @endPhoto
    }
    color=vec4(linearPass?clamp(result,0.,64.):develop(result,pixel/frame.xy-.5),alpha);
  }
  `

// Remove unrelated distance fields before ANGLE translates and inlines GLSL.
function shapeShader(kind,studio,variant=0,topDown=true,photo=false){
  const lines=[]
  let include=true,parent=true
  for(const line of studioShader.split('\n')){
    const tag=line.trim()
    if(tag==='// @glass'){parent=include;include=parent&&studio&&photo==='glass'}
    else if(tag==='// @photo'){parent=include;include=parent&&studio&&photo}
    else if(tag==='// @classic')include=studio&&!photo
    else if(tag==='// @endPhoto')include=parent
    else if(tag.startsWith('// @shapes '))include=tag.split(' ').slice(2).includes(String(kind))
    else if(tag==='// @endShapes'){
      include=true
      if(![1,2,3].includes(kind))lines.push('    return 1e10;')
    }else if(tag==='// @studio')include=studio
    else if(tag==='// @normal')include=!studio
    else if(tag==='// @endStudio'||tag==='// @endNormal')include=true
    else if(!studio&&tag==='void main(){')break
    else if(include)lines.push(line)
  }
  // Normal mode reads top-down strips from the 8-bit framebuffer.
  if(!studio)lines.push(`
    void main(){
      vec2 pixel=${topDown?'vec2(gl_FragCoord.x,frame.y-gl_FragCoord.y-strip)':'gl_FragCoord.xy'};
      vec2 uv=(pixel-.5*frame.xy)/frame.y;
      uv.y-=lift;
      vec3 rd=normalize(forward+scale*(uv.x*right+uv.y*up));
      float t=0.,clearance=1.;
      for(int i=0;i<180&&t<=8.;i++){
        vec3 p=eye+t*rd;
        float e=max(.00000022,(t+.015*camDistance)*.46*scale/refH);
        float dist=field(p);
        if(dist<e){color=vec4(shade(p,rd,e,i,trap),1.);return;}
        if(material==MAT_NEON)clearance=min(clearance,dist);
        t+=dist*.85;
      }
      vec3 bg=vec3(4,7,12)+vec3(9,17,21)/(1.+9.*dot(uv,uv));
      if(material==MAT_NEON)bg+=.55*exp(-clearance*16.)*p1;
      color=vec4(bg/255.,1.);
    }`)
  const source=lines.join('\n')
  // The compute generator keeps the same packed uniform layout for every shape.
  if(variant===null)return source
  let glsl=kind===6?source:source.replace('uniform vec4 balls[128];','')
  // Match render.js clearSegment. The first level is the ray/sphere
  // intersection. This level bounds the angular clearance of the whole
  // segment, so a fully lit ray skips every fractal evaluation.
  const clear=[
    'r>2.&&.346*r>need','r*.57735-.75>need','r-1.37>need','r-1.37>need',null,
    'r-1.22>max(.02,need)','r-1.35>max(.25,need)',null,
    'r-'+(variant===1?1.156:1.314)+'>max(.32,need)'
  ][kind]
  if(studio&&clear&&variant<3)glsl=glsl.replace('float t=max(e*3.,-b-edge),vis=1.;',`
    float t=max(e*3.,-b-edge),vis=1.;
    if(t>=end)return 1.;
    float r=length(p+clamp(-b/max(1.e-12,dot(L,L)),t,end)*L)-.0001;
    float need=(1.+1.5*abs(twist))*${photo?'(areaShadows?.5*e:end/sharpness)':'end/sharpness'};
    if(form==0.&&(${clear}))return 1.;`)
  // The compute layout stays unchanged. WebGL can skip entire leaves
  // whose enclosing sphere cannot improve the nearest distance.
  if(kind===6&&studio)glsl=glsl.replace('uniform vec4 balls[128];',
    'uniform vec4 balls[128],clusters[16];').replace('for(int i=0;i<ballCount;i++){',`
      for(int i=0;i<ballCount;i++){
        if(i>=8&&(i&7)==0&&form<=0.){
          vec4 cell=clusters[i/8];
          float limit=nearest+cell.w;
          if(limit<=0.||dot(a-cell.xyz,a-cell.xyz)>limit*limit){i+=7;continue;}
        }`)
  if(studio&&!variant&&(kind===1||kind===17))glsl=glsl.replace('bool hit=false;',`
      if(t<=end&&twist==0.&&form==0.){
        float pad=.00001+(end+.015*camDistance)*.46*scale/refH;
        vec3 inv=mix(vec3(-1.),vec3(1.),greaterThanEqual(rd,vec3(0.)))/max(abs(rd),vec3(1e-9));
        float radius=${kind===1?'.75':'1./1.17'}+pad;
        vec3 a=(-radius-origin)*inv,b=(radius-origin)*inv;
        vec3 lo=min(a,b),hi=max(a,b);
        float enter=max(t,max(lo.x,max(lo.y,lo.z))),leave=min(end,min(hi.x,min(hi.y,hi.z)));
        bvec3 tunnel=lessThan(max(abs(origin+enter*rd),abs(origin+leave*rd)),vec3(${kind===1?'.25':'(1.-2./2.72)/1.17'}-pad));
        if(leave<enter||${kind===1?'(tunnel.x&&(tunnel.y||tunnel.z))||(tunnel.y&&tunnel.z)':'any(tunnel)'})t=9.;
      }
      bool hit=false;`)
  // Prune zero-contribution work after the shared WGSL source branches
  // off. Retain the exact order of all contributing terms.
  if(studio)glsl=glsl
    .replace('float grain=surfaceB.y*grainAt(p,e);','float grain=surfaceB.y==0.?0.:surfaceB.y*grainAt(p,e);')
    .replace('for(int m=1;m<=5;m++){','if(occlusion>0.)for(int m=1;m<=5;m++){')
    .replaceAll('vec3 delta=sources[i].xyz-p;', 'if(sources[i].w==0.)continue; vec3 delta=sources[i].xyz-p;')
    .replace('diffuse+=lightColors[i]', 'if(L.y>0.)diffuse+=lightColors[i]')
  return glsl.replace('uniform int studio,variant,kind,iterations,ballCount;',
    'const int kind='+kind+',studio='+(studio?1:0)+',variant='+variant+'; uniform int iterations,ballCount;')
}

// Check the adapter before compiling a fractal. The browser can expose
// a functional WebGL 2 context backed entirely by the CPU (Windows WARP).
function webGLContext(canvas,hardwareOnly=false){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true,
    failIfMajorPerformanceCaveat:hardwareOnly})
  if(!gl)return
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const device=(info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL))||gl.getParameter(gl.RENDERER)||'GPU'
  const software=/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render driver|\bwarp\b|d3d11[_-]warp|swangle/i.test(device)
  if(hardwareOnly&&software)return
  return {gl,device,software}
}

function createGPU(canvas,source,normalOnly=false,context=webGLContext(canvas)) {
  if(!context)return
  const {gl}=context
  let program,activeKey,photoSettings
  const parallel=context.background&&gl.getExtension('KHR_parallel_shader_compile')
  const timing=!source&&!context.software&&gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const queries=[]
  let ready
  const uniforms=new Map()
  const programs=source?null:shaderCache(3,p=>gl.deleteProgram(p))
  function compile(fragment){
    program=gl.createProgram()
    const stages=[]
    function shader(type,source){
      const sh=gl.createShader(type)
      gl.shaderSource(sh,'#version 300 es\n'+source)
      gl.compileShader(sh)
      gl.attachShader(program,sh)
      stages.push(sh)
    }
    shader(gl.VERTEX_SHADER,`void main(){
      gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
    }`)
    shader(gl.FRAGMENT_SHADER,fragment)
    gl.linkProgram(program)
    // Submit both stages and the link before reading any status. Where
    // supported, yield to the worker loop while the driver compiles.
    function finish(){
      const ok=gl.getProgramParameter(program,gl.LINK_STATUS)
      const log=ok?'':stages.map(sh=>gl.getShaderInfoLog(sh)).join(' ')+gl.getProgramInfoLog(program)
      for(const sh of stages){gl.detachShader(program,sh);gl.deleteShader(sh)}
      if(!ok){gl.deleteProgram(program);throw Error(log||'Shader link failed')}
      gl.useProgram(program)
    }
    if(parallel)ready=(async()=>{
      while(!gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR)){
        if(gl.isContextLost())throw Error('WebGL context lost during compilation')
        await new Promise(resolve=>setTimeout(resolve,4))
      }
      finish()
    })()
    else finish()
  }
  if(source)compile(source)
  const loc=k=>{
    if(!uniforms.has(k))uniforms.set(k,gl.getUniformLocation(program,k))
    return uniforms.get(k)
  }
  const draw=(s,offscreen=false)=>{
    // Uniform locations are scoped to a linked program.
    if(!source){
      const key=[s.kind,s.variant,s.studio,s.photoGL||false].join('/')
      if(key!==activeKey){
        if(program)programs.park(activeKey,program)
        uniforms.clear()
        program=programs.take(key)
        if(program)gl.useProgram(program)
        else compile(shapeShader(s.kind,s.studio,s.variant,false,s.photoGL))
        activeKey=key
      }
    }
    if(!offscreen){
      if(canvas.width!==s.w)canvas.width=s.w
      if(canvas.height!==s.h)canvas.height=s.h
      gl.viewport(0,0,s.w,s.h)
    }
    configureShader(s,gl,loc)
    if(s.studio&&s.photoGL){photoSettings??=photoUniforms(gl);photoSettings(s,loc)}
    let query
    if(timing&&s.studio&&s.preview&&!offscreen){
      const disjoint=gl.getParameter(timing.GPU_DISJOINT_EXT)
      draw.gpuMs=null
      while(queries.length&&(disjoint||gl.getQueryParameter(queries[0].q,gl.QUERY_RESULT_AVAILABLE))){
        const {q,key}=queries.shift()
        if(!disjoint&&key===activeKey)draw.gpuMs=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
        gl.deleteQuery(q)
      }
      if(queries.length<8)query=gl.createQuery()
      if(query)gl.beginQuery(timing.TIME_ELAPSED_EXT,query)
    }
    gl.drawArrays(gl.TRIANGLES,0,3)
    if(query){gl.endQuery(timing.TIME_ELAPSED_EXT);queries.push({q:query,key:activeKey})}
  }
  draw.ready=ready
  draw.device=context.device
  draw.software=context.software
  if(normalOnly){
    draw.strip=(s,from,rows)=>{
      if(canvas.width!==s.w)canvas.width=s.w
      if(canvas.height<rows)canvas.height=rows
      gl.viewport(0,0,s.w,rows)
      draw({...s,strip:from},true)
      const pixels=new Uint8Array(s.w*rows*4)
      gl.readPixels(0,0,s.w,rows,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      if(gl.isContextLost()||gl.getError())throw Error('WebGL readback failed')
      return pixels
    }
  }else if(gl.getExtension('EXT_color_buffer_float')){
    const maskTexture=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,maskTexture)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([255]))
    const target=gl.createFramebuffer()
    const attachments=[gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]
    const textures=attachments.map(()=>gl.createTexture())
    let width=0,height=0,presenter
    // The presentation channel may run while an asynchronous strip
    // fence is pending. Every command restores the ordinary trace state.
    let realtime
    function restore(){
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
      gl.disable(gl.DEPTH_TEST)
      for(let unit=3;unit>0;unit--){
        gl.activeTexture(gl.TEXTURE0+unit)
        gl.bindTexture(gl.TEXTURE_2D,null)
      }
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D,maskTexture)
      gl.useProgram(program)
    }
    function trace(s,mask=maskTexture){
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D,mask)
      gl.useProgram(program)
      draw({...s,linear:true,strip:0},true)
    }
    let accumulate,idle
    draw.batch=async(s,from,rows)=>{
      try{
        clearTimeout(idle)
        accumulate??=progressiveGL(gl,trace)
        const result=await accumulate(s,from,rows)
        if(result.data)idle=setTimeout(()=>{accumulate.release();restore()},8000)
        return result
      }finally{restore()}
    }
    draw.stream=async(s,from,rows)=>{
      let result
      try{
        realtime??=realtimeGL(gl,canvas,trace)
        result=realtime.strip(s,from,rows)
      }finally{restore()}
      await glStripDone(gl)
      return result
    }
    draw.reframe=(to,id,warp)=>{
      try{return realtime?.reframe(to,id,warp)||{}}
      finally{restore()}
    }
    draw.present=(s,to)=>{
      try{
        presenter??=glPresentation(gl,canvas,textures)
        return presenter(s,to)
      }finally{
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null)
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,maskTexture)
        gl.useProgram(program)
      }
    }
    draw.sample=(s,from,rows,mask)=>{
      gl.bindFramebuffer(gl.FRAMEBUFFER,target)
      try{
        const required=s.resident?s.h:rows
        if(width!==s.w||height<required){
          width=s.w;height=required
          textures.forEach((t,i)=>{
            gl.bindTexture(gl.TEXTURE_2D,t)
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,width,height,0,gl.RGBA,gl.FLOAT,null)
            gl.framebufferTexture2D(gl.FRAMEBUFFER,attachments[i],gl.TEXTURE_2D,t,0)
          })
          gl.drawBuffers(attachments)
          if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Floating point framebuffer unavailable')
        }
        gl.viewport(0,s.resident?from:0,s.w,rows)
        gl.bindTexture(gl.TEXTURE_2D,maskTexture)
        if(mask)gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,s.w,rows,0,gl.RED,gl.UNSIGNED_BYTE,mask)
        draw({...s,strip:s.resident?0:from,linear:true,masked:!!mask},true)
        if(s.resident)return glStripDone(gl)
        const buffers=attachments.map((a,i)=>{
          if(i===1&&s.skipGuide)return null
          const buffer=new Float32Array(s.w*rows*4)
          gl.readBuffer(a)
          gl.readPixels(0,0,s.w,rows,gl.RGBA,gl.FLOAT,buffer)
          return buffer
        })
        if(gl.isContextLost()||gl.getError())throw Error('WebGL sample failed')
        return buffers
      }finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
    }
  }
  return draw
}

function configureShader(s,gl,loc){
    const pass=s.pass||0, multi=s.linear&&s.samples>1
    const dx=multi?(pass+1)*.754877666%1-.5:0,dy=multi?(pass+1)*.569840291%1-.5:0
    const sector=Math.PI/(s.blades||1)
    const apertureShape=s.blades?Math.cos(sector)/Math.cos(pass*2.4%(2*sector)-sector):1
    const radius=multi&&s.dof?apertureShape*s.distance*.025*(s.focal/32)**2/s.aperture*Math.sqrt((pass+1)*.618034%1):0
    gl.uniform4fv(loc('frame'),[s.frameWidth||s.w,s.frameHeight||s.h,s.left||0,s.top||0])
    gl.uniform4fv(loc('jitter'),s.shift?[...s.shift,0,0]:[dx,dy,0,0])
    const squeeze=Math.sqrt(s.squeeze||1)
    gl.uniform4fv(loc('lens'),[radius*Math.cos(pass*2.4)*squeeze,radius*Math.sin(pass*2.4)/squeeze,radius?s.focus*s.distance:0,s.distortion||0])
    gl.uniform1f(loc('strip'),s.strip||0)
    gl.uniform1f(loc('sequence'),pass)
    gl.uniform1f(loc('bound'),marchRadius(s))
    gl.uniform1f(loc('form'),s.form||0)
    gl.uniform1i(loc('linearPass'),s.linear?1:0)
    gl.uniform1i(loc('masked'),s.masked?1:0)
    gl.uniform1i(loc('cutout'),s.transparent?1:0)
    gl.uniform1i(loc('bounces'),s.linear?s.bounces||0:0)
    if(s.kind===7)gl.uniform3fv(loc('boxSettings'),mandelboxSettings(s.variant))
    if(s.kind===6){
      gl.uniform1f(loc('bendLimit'),gasketLimit(s))
      const cluster=s.studio&&gl.getUniformLocation&&loc('clusters[0]')
      const data=gasketSpheres(s.iterations,s.variant,!!cluster)
      const balls=cluster?data.balls:data
      if(cluster&&data.bounds.length)gl.uniform4fv(cluster,data.bounds)
      if(balls.length)gl.uniform4fv(loc('balls[0]'),balls)
      gl.uniform1i(loc('ballCount'),balls.length/4)
    }
    const look=appearance(s)
    const {finish,id,sources,colors}=look
    gl.uniform1i(loc('material'),Object.keys(materials).indexOf(id))
    gl.uniform1i(loc('metal'),finish.metal?1:0)
    gl.uniform3fv(loc('tint'),finish.tint)
    gl.uniform1f(loc('diffuseWeight'),finish.diffuse)
    gl.uniform1f(loc('edgeStrength'),finish.edge)
    gl.uniform1f(loc('floorY'),look.floor)
    for(const k of ['gloss','shine','mirror'])gl.uniform1f(loc(k),finish[k])
    for(const k of ['occlusion','reflection','exposure','contrast','sharpness'])gl.uniform1f(loc(k),look[k])
    gl.uniform3fv(loc('skyTop'),look.top)
    gl.uniform3fv(loc('skyBottom'),look.bottom)
    gl.uniform1i(loc('ortho'),s.ortho?1:0)
    if(s.studio){
      const props=s.properties??surfaceDefaults[id]
      const room=studios[s.environment]||studios['Infinity studio']
      const white=((s.temperature??6500)-6500)/4000
      gl.uniform3fv(loc('balance'),[2**(.57*white),2**(-.1*Math.abs(white)),2**(-.64*white)])
      gl.uniform1i(loc('filmic'),s.filmic===false?0:1)
      gl.uniform1f(loc('vignette'),s.vignette??0)
      gl.uniform4fv(loc('surfaceA'),props.slice(0,4))
      gl.uniform4fv(loc('surfaceB'),props.slice(4,8))
      gl.uniform1f(loc('scattering'),props[8])
      gl.uniform3fv(loc('lightSize'),s.sizes??[1.3,1.7,.85])
      gl.uniform3fv(loc('ambientRGB'),room.ambient)
      gl.uniform1f(loc('rotation'),(s.rotation??0)*Math.PI/180)
      gl.uniform1f(loc('envPower'),s.envPower??1)
      gl.uniform1i(loc('panelCount'),room.panels.length)
      gl.uniform4fv(loc('panels[0]'),room.panels.flatMap(p=>p.slice(0,4)))
      gl.uniform3fv(loc('energy[0]'),room.panels.flatMap(p=>p.slice(4)))
      if(multi&&!s.cards)sources.forEach((src,i)=>{
        const size=s.sizes[i]
        src[0]+=size*((pass*.618034+i*.43+.25)%1-.5)
        src[2]+=size*((pass*.414214+i*.61+.75)%1-.5)
      })
      gl.uniform4fv(loc('sources[0]'),sources.flat())
      gl.uniform3fv(loc('lightColors[0]'),colors.flat())
    }
    gl.uniform4fv(loc('julia'),s.julia)
    gl.uniform1f(loc('camDistance'),s.distance)
    for(const k of ['lift','twist','power','scale','light','w','h','refH'])gl.uniform1f(loc(k),s[k])
    for(const k of ['studio','variant','kind'])gl.uniform1i(loc(k),+s[k])
    const depth=foldDepth(s)
    gl.uniform1i(loc('iterations'),Math.ceil(depth))
    gl.uniform1f(loc('fade'),Math.ceil(depth)-depth)
    for(const k of ['eye','forward','right','up'])gl.uniform3fv(loc(k),s[k])
    s.palette.forEach((p,i)=>gl.uniform3fv(loc('p'+i),p))
 }

// Cache one panorama per context. Texture units 0–3 belong to the motion
// and sampling paths. Bind a complete neutral texture when no map is set.
function photoUniforms(gl){
  const textures=[4,5,6].map(()=>gl.createTexture())
  let key,info,ambient
  function image(level,{width,height,data},scalar=false){
    gl.texImage2D(gl.TEXTURE_2D,level,scalar?gl.R32F:gl.RGB32F,width,height,0,scalar?gl.RED:gl.RGB,gl.FLOAT,data)
  }
  return (s,loc)=>{
    const id=s.hdrId||''
    if(key!==id){
      const map=s.hdr||(id&&typeof panoramas!=='undefined'&&panoramas.get(id))
      if(id&&(!map||!gl.getExtension('OES_texture_float_linear')))throw Error('HDR filtering unavailable')
      const base=map?.levels?.[0]||{width:1,height:1,data:new Float32Array(3)}
      let last=0
      textures.forEach((texture,i)=>{
        gl.activeTexture(gl.TEXTURE4+i)
        gl.bindTexture(gl.TEXTURE_2D,texture)
        const filter=id&&i!==1?gl.LINEAR:gl.NEAREST
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
        if(!id)image(0,base)
        else if(i===1)image(0,{...base,data:map.cdf},true)
        else if(i===2)image(0,map.irradiance)
        else{
          for(const [level,m] of map.levels.entries()){
            if(m.width!==(base.width>>level)||m.height!==(base.height>>level)){
              // Imported panoramas may have odd sizes. WebGL requires
              // floor-sized mip levels, while CPU filters use ceil.
              const width=base.width>>level,height=base.height>>level
              const data=new Float32Array(width*height*3)
              for(let y=0;y<height;y++)data.set(m.data.subarray(y*m.width*3,(y*m.width+width)*3),y*width*3)
              image(level,{width,height,data})
            }else image(level,m)
            last=level
          }
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,last)
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
        }
      })
      info=id?[map.gain,base.width*base.height/(2*Math.PI**2*map.total),last,0]:[0,0,0,0]
      ambient=map?.ambient
      key=id
    }
    ;['panorama','cumulative','diffuseMap'].forEach((name,i)=>{
      gl.activeTexture(gl.TEXTURE4+i)
      gl.bindTexture(gl.TEXTURE_2D,textures[i])
      gl.uniform1i(loc(name),4+i)
    })
    gl.activeTexture(gl.TEXTURE0)
    gl.uniform4fv(loc('hdrInfo'),info)
    gl.uniform3fv(loc('hdrSettings'),[(s.elevation||0)*Math.PI/180,s.hdrBlur||0,0])
    if(ambient)gl.uniform3fv(loc('ambientRGB'),ambient)
    gl.uniform1i(loc('showMap'),s.showHDR?1:0)
    gl.uniform1i(loc('hasCards'),s.cards?1:0)
    const floors=['None','White stone','Concrete','Black lacquer','Mirror','Brass']
    gl.uniform4fv(loc('receiver'),[Math.max(0,floors.indexOf(s.floorMaterial)),Math.max(0,floors.indexOf(s.pedestal)),
      s.pedestalRadius??1.46,s.pedestalHeight??.22])
    gl.uniform4fv(loc('medium'),[s.dispersion||0,s.absorption??.55,s.diffusion||0,s.preview?1:0])
    gl.uniform1i(loc('traceGloss'),s.traced?1:0)
    gl.uniform1i(loc('grounded'),s.contactY!=null?1:0)
    gl.uniform1i(loc('multi'),s.linear&&s.samples>1?1:0)
    const global=s.transport==='Global illumination'&&s.bounces>0
    gl.uniform1i(loc('physicalGI'),s.transport==='Physical'||global?1:0)
    gl.uniform1i(loc('globalLight'),global?1:0)
    gl.uniform1i(loc('areaShadows'),s.areaShadows&&s.linear&&s.samples>1?1:0)
    gl.uniform1i(loc('spectralGlass'),s.spectral?1:0)
    gl.uniform4fv(loc('optics'),[s.aoRadius??1,s.reflectPower??1,s.floorRough||0,+!!s.agx])
    if(s.cards){
      gl.uniform4fv(loc('cardU[0]'),s.cards.flatMap(c=>[...c.u,c.type]))
      gl.uniform4fv(loc('cardV[0]'),s.cards.flatMap(c=>[...c.v,c.falloff]))
      gl.uniform4fv(loc('cardAxis[0]'),s.cards.flatMap(c=>[...c.axis,c.cone]))
      if(s.linear&&s.samples>1)gl.uniform1f(loc('sharpness'),300)
    }
  }
}
