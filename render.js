// Self-contained so the same distance field can run in workers and pick points on the main thread.
function renderer(s) {
  const {studio,lift=0,variant,twist,julia,kind,power,iterations,eye,forward,right,up,scale,palette,light,w,h,refH=h,offsetX=0,offsetY=0,thumb}=s
  const {abs,min,max,sqrt,sin,cos,acos,atan2,pow,log}=Math
  let trap
  // Rotate the sample around Y and compensate for stretching in the distance bound.
  function field(x,y,z) {
    if(!twist)return raw(x,y,z)
    const angle=twist*y,co=cos(angle),si=sin(angle)
    return raw(co*x-si*z,y,si*x+co*z)/(1+abs(twist)*min(1.5,sqrt(x*x+z*z)))
  }
  function raw(x,y,z) {
    let a=x,b=y,c=z,r=0,d=1,t
    trap=2
    if(kind===4){
      // Quaternion Julia, sampled on a three-dimensional slice.
      let u=0
      for(let i=0;i<iterations;i++){
        r=sqrt(a*a+b*b+c*c+u*u)
        if(r>4)break
        trap=min(trap,abs(b)+abs(u)+.22*r)
        d*=2*r
        t=a*a-b*b-c*c-u*u+julia[0]
        b=2*a*b+julia[1];c=2*a*c+julia[2];u=2*a*u+julia[3];a=t
      }
      return r<=1?0:.5*log(r)*r/max(d,1e-15)
    }
    if(kind===5){
      const bound=sqrt(x*x+y*y+z*z)-1.22
      if(bound>.02)return bound
      const factor=variant===1?1.55:variant===2?2.42:2
      a*=1.55;b*=1.55;c*=1.55;d=1.55
      for(let i=0;i<iterations;i++){
        a-=2*Math.floor(.5*a+.5);b-=2*Math.floor(.5*b+.5);c-=2*Math.floor(.5*c+.5)
        r=a*a+b*b+c*c
        if(i<4)trap=min(trap,abs(c)+.28*r)
        t=factor/max(1e-16,r)
        a*=t;b*=t;c*=t;d*=t
      }
      return max(bound,.25*abs(c)/d)
    }
    if(kind===0){
      for(let i=0;i<iterations;i++){
        r=sqrt(a*a+b*b+c*c)
        if(r>2)break
        trap=min(trap,abs(c)+.25*r)
        if(r<1e-15)return 0
        // Three angle doublings compute the eighth power without inverse trig.
        if(power===8){
          const xy=sqrt(a*a+b*b)
          let ct=c/r,st=xy/r,cp=xy?a/xy:1,sp=xy?b/xy:0
          for(let j=0;j<3;j++){
            t=ct*ct-st*st;st=2*ct*st;ct=t
            t=cp*cp-sp*sp;sp=2*cp*sp;cp=t
          }
          if(variant===1){t=ct;ct=-st;st=t}
          if(variant===2)sp=-sp
          const r2=r*r,r4=r2*r2,r8=r4*r4
          d=8*r4*r2*r*d+1
          a=r8*st*cp+x;b=r8*st*sp+y;c=r8*ct+z
          continue
        }
        let theta=acos(max(-1,min(1,c/r)))*power,phi=atan2(b,a)*power
        if(variant===1)theta+=.5*Math.PI
        if(variant===2)phi=-phi
        let m=pow(r,power-1)
        d=power*m*d+1
        m*=r
        a=m*sin(theta)*cos(phi)+x
        b=m*sin(theta)*sin(phi)+y
        c=m*cos(theta)+z
      }
      return max(0,.5*log(r)*r/d)
    }
    for(let i=0;i<iterations;i++){
      if(a*a+b*b+c*c>16)break
      if(variant){
        t=a
        if(variant===1){a=.8*a-.6*b;b=.6*t+.8*b}
        else{a=.96*a+.28*c;c=.96*c-.28*t}
      }
      if(kind===2){
        if(a+b<0){t=a;a=-b;b=-t}
        if(a+c<0){t=a;a=-c;c=-t}
        if(b+c<0){t=b;b=-c;c=-t}
        a=2*a-.79;b=2*b-.79;c=2*c-.79;d*=2
      }else{
        a=abs(a);b=abs(b);c=abs(c)
        if(a<b){t=a;a=b;b=t}
        if(a<c){t=a;a=c;c=t}
        if(b<c){t=b;b=c;c=t}
        if(kind===1){
          a=3*a-1.5;b=3*b-1.5;c=3*c
          if(c>.75)c-=1.5
          d*=3
        }else{
          a=2*a-1.28;b*=2;c*=2;d*=2
        }
      }
      trap=min(trap,abs(b)+.35*abs(c))
    }
    return (kind===1?max(abs(a),abs(b),abs(c))-.75:sqrt(a*a+b*b+c*c)-1.37)/d
  }
  function ray(u,v){
    let x=forward[0]+u*right[0]+v*up[0],y=forward[1]+u*right[1]+v*up[1],z=forward[2]+u*right[2]+v*up[2]
    let n=sqrt(x*x+y*y+z*z)
    return [x/n,y/n,z/n]
  }
  function trace(dir,picking=false){
    let t=0
    for(let i=0;i<(picking?450:180);i++){
      let x=eye[0]+t*dir[0],y=eye[1]+t*dir[1],z=eye[2]+t*dir[2]
      let e=max(2e-14,(t+.015*s.distance)*(picking?1e-8:.46*scale/refH))
      let dist=field(x,y,z)
      if(dist<e)return [x,y,z,e,trap,i,t]
      t+=dist*.85
      if(t>8)break
    }
  }
  // March from the actual shading point toward each light. The smallest
  // angular clearance along this segment estimates the shadow penumbra.
  function visibility(x,y,z,lx,ly,lz,range,e){
    const b=x*lx+y*ly+z*lz
    const disc=b*b+2.56-x*x-y*y-z*z
    if(disc<=0)return 1
    const edge=sqrt(disc),end=min(range,edge-b)
    let t=max(e*3,-b-edge),vis=1
    for(let i=0;i<48&&t<end;i++){
      const d=field(x+t*lx,y+t*ly,z+t*lz)
      vis=min(vis,11*d/t)
      if(vis<.015)return 0
      t+=max(d,e*.5)
    }
    return vis*vis*(3-2*vis)
  }
  function lamp(x,y,z,a,b,c,dir,e,px,py,pz,watts,ground){
    let lx=px-x,ly=py-y,lz=pz-z
    const r2=lx*lx+ly*ly+lz*lz,r=sqrt(r2)
    lx/=r;ly/=r;lz/=r
    const diffuse=max(0,a*lx+b*ly+c*lz)
    if(!diffuse)return [0,0]
    const power=watts*visibility(x+2*e*a,y+2*e*b,z+2*e*c,lx,ly,lz,r,e)/r2
    if(ground)return [diffuse*power,0]
    const hx=lx-dir[0],hy=ly-dir[1],hz=lz-dir[2]
    const spec=max(0,(a*hx+b*hy+c*hz)/max(1e-8,sqrt(hx*hx+hy*hy+hz*hz)))
    return [diffuse*power,power*pow(spec,42)*.36]
  }
  function backdrop(dir,floorT,pixels,k){
    const x=eye[0]+floorT*dir[0],z=eye[2]+floorT*dir[2]
    const radius=sqrt(x*x+z*z)
    const wall=169-130*max(-.22,min(1,dir[1]+.28)) - 90*(dir[0]*right[0]+dir[2]*right[2])**2
    let tone=wall
    if(radius<8&&floorT>0){
      const key=lamp(x,-1.55,z,0,1,0,dir,.001,-2.3,3.6,2.85,35,true)
      const fill=lamp(x,-1.55,z,0,1,0,dir,.001,3.65,3.5,-.35,25,true)
      const l=.22-.08/(1+radius*radius)+light*.84*(key[0]+fill[0])
      const blend=min(1,max(0,(radius-3)/5))
      tone=222*sqrt(l/(1+.4*l))*(1-.14/(1+radius*radius))
      tone+=(wall-tone)*blend*blend*(3-2*blend)
    }
    pixels[k]=tone*.965;pixels[k+1]=tone*.985;pixels[k+2]=tone*1.025;pixels[k+3]=255
  }
  function tile(start,end,depth){
    let pixels=new Uint8ClampedArray(w*(end-start)*4),k=0
    for(let j=start;j<end;j++)for(let i=0;i<w;i++){
      let u=(i+.5+offsetX-w/2)*scale/h,v=(.5-(j+.5+offsetY)/h-lift)*scale,dir=ray(u,v)
      let hit=trace(dir)
      if(studio){
        const floorT=dir[1]<0?(-1.55-eye[1])/dir[1]:Infinity
        if(!hit||hit[6]>=floorT){
          backdrop(dir,floorT,pixels,k)
          if(depth)depth[k>>2]=-min(floorT,12)/sqrt(1+u*u+v*v)
          k+=4
          continue
        }
      }
      if(!hit){
        let g=1/(1+9*(u*u+v*v)/(scale*scale))
        pixels[k++]=4+9*g;pixels[k++]=7+17*g;pixels[k++]=12+21*g;pixels[k++]=thumb?0:255
        continue
      }
      let [x,y,z,e,q,steps,t]=hit
      // Forward depth, measured relative to the eye (even at microscopic scales).
      if(depth)depth[k>>2]=t/sqrt(1+u*u+v*v)
      e*=1.6
      let a=field(x+e,y,z)-field(x-e,y,z),b=field(x,y+e,z)-field(x,y-e,z),c=field(x,y,z+e)-field(x,y,z)
      let n=sqrt(a*a+b*b+c*c)||1
      a/=n;b/=n;c/=n
      let ao=0
      for(let m=1;m<=5;m++){
        let r=e*pow(2.8,m)
        ao+=max(0,1-field(x+a*r,y+b*r,z+c*r)/r)
      }
      let facing=max(0,-a*dir[0]-b*dir[1]-c*dir[2])
      let diff=max(0,b*.72+.44*facing-.55*(a*right[0]+b*right[1]+c*right[2]))

      let f=min(1.999,max(0,q*2.45+.24*sin(8*y+5*x+3*z)+.15)),idx=f|0
      if(studio){
        const key=lamp(x,y,z,a,b,c,dir,e,-2.3,3.6,2.85,35,false)
        const fill=lamp(x,y,z,a,b,c,dir,e,3.65,3.5,-.35,25,false)
        const ambient=max(.12,1-ao*.17)
        const irradiance=(.24+.12*b)*ambient+light*(key[0]+fill[0])*(.45+.55*ambient)
        const spec=(light*(key[1]+fill[1])+.14*pow(1-min(1,facing),4))*ambient
        for(let l=0;l<3;l++){
          const base=(palette[idx][l]*(1-f+idx)+palette[idx+1][l]*(f-idx))/255
          const linear=base*base*irradiance+spec
          pixels[k++]=255*sqrt(linear/(1+.66*linear))
        }
      }else{
        const lx=-.55*right[0]-.44*dir[0],ly=.72-.44*dir[1],lz=-.55*right[2]-.44*dir[2]
        const len=sqrt(lx*lx+ly*ly+lz*lz)
        const sun=diff>0?visibility(x+2*e*a,y+2*e*b,z+2*e*c,lx/len,ly/len,lz/len,4,e):0
        const shade=(.34+light*diff*(.58+.42*sun)+.23*(1-facing))*max(.15,1-ao*.17)*max(.52,1-steps*.004)
        const spec=light*pow(min(1,diff),14)*sun*25
        for(let l=0;l<3;l++)pixels[k++]=shade*(palette[idx][l]*(1-f+idx)+palette[idx+1][l]*(f-idx))+spec+4
      }
      pixels[k++]=255
    }
    return pixels
  }
  return {tile,pick:(u,v)=>trace(ray(u,v),true)?.slice(0,3)}
}

if(typeof module!=="undefined")module.exports=renderer
