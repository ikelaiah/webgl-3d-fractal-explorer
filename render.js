// A unit enclosing sphere and four equal tangent spheres form a 3D Descartes
// configuration. Store each as (signed curvature, curvature * center).
function gasketSpheres(iterations,variant){
  // Curvature 42 gives 124 distinct representatives, within the 128 WebGL slots.
  const maxBend=42
  if(!gasketSpheres.all){
    const b=1+Math.sqrt(1.5),k=Math.SQRT1_2
    const seeds=[[-1,0,0,0],[b,k,k,k],[b,k,-k,-k],[b,-k,k,-k],[b,-k,-k,k]]
    const unique=new Map()
    function record([bend,x,y,z]){
      // The tetrahedral symmetries permute axes and flip pairs of signs.
      // Store only the chamber x >= y >= |z| and fold queries into it.
      const [a,b,c]=[Math.abs(x),Math.abs(y),Math.abs(z)].sort((u,v)=>v-u)
      const ball=[a/bend,b/bend,(x*y*z<0?-c:c)/bend,1/bend]
      unique.set(ball.map(v=>Math.round(v*1e8)).join(),ball)
    }
    function fill(previous){
      for(let i=0;i<5;i++){
        if(i===previous)continue
        // Reflect one sphere through the other four to fill the next gap.
        const old=seeds[i]
        const next=old.map((v,j)=>seeds.reduce((sum,s)=>sum+s[j],-2*v))
        if(next[0]<=old[0]+1e-8||next[0]>maxBend)continue
        record(next)
        seeds[i]=next
        fill(i)
        seeds[i]=old
      }
    }
    record(seeds[1])
    fill(-1)
    gasketSpheres.all=[...unique.values()].sort((a,b)=>b[3]-a[3])
  }
  const limit=Math.min(maxBend,1.4*iterations)
  if(gasketSpheres.limit!==limit||gasketSpheres.variant!==variant){
    const balls=gasketSpheres.all.filter(([x,y,z,r])=>{
      if(r<1/limit)return false
      if(variant===1)return r<.4
      if(variant===2)return r>.4||Math.hypot(x,y,z)+r<1-1e-7
      return true
    })
    gasketSpheres.data=new Float32Array(balls.flat())
    gasketSpheres.limit=limit
    gasketSpheres.variant=variant
  }
  return gasketSpheres.data
}

// Fold scale, world-to-fractal scale and minimum squared inversion radius.
function mandelboxSettings(variant){
  return [[2,6.1,.25],[2.8,4.9,.25],[-2.2,2.24,.4]][variant]
}

// Workers and main-thread picking share the same distance field.
function renderer(s) {
  const {studio,lift=0,variant,twist,julia,kind,power,iterations,eye,forward,right,up,scale,palette,light,keyLight=35,fillLight=20,w,h,refH=h,offsetX=0,offsetY=0,thumb}=s
  const {abs,min,max,sqrt,sin,cos,acos,atan2,pow,log}=Math
  const balls=kind===6?gasketSpheres(iterations,variant):null
  const box=kind===7?mandelboxSettings(variant):null
  let trap
  // Rotate the sample around Y and compensate for stretching in the distance bound.
  function field(x,y,z,picking=false) {
    if(!twist)return raw(x,y,z,picking)
    const angle=twist*y,co=cos(angle),si=sin(angle)
    return raw(co*x-si*z,y,si*x+co*z,picking)/(1+abs(twist)*min(1.5,sqrt(x*x+z*z)))
  }
  function raw(x,y,z,picking) {
    let a=x,b=y,c=z,r=0,d=1,t
    trap=2
    if(kind===8){
      // Invert in the nearest of eight mirror spheres at the corners of a cube.
      const radius2=variant===1?1:4/3
      const unit=variant===1?1.38:1.12
      // All mirrors meet this sphere orthogonally. Its shell bounds the
      // repeated motif and prevents false hits near the inversion poles.
      const invariant=sqrt(3-radius2)
      let bound=(abs(sqrt(x*x+y*y+z*z)*unit-invariant)-.18)/unit
      if(bound>.32)return bound
      a*=unit;b*=unit;c*=unit;d=unit
      for(let i=0;i<iterations;i++){
        a=abs(a)-1;b=abs(b)-1;c=abs(c)-1
        r=a*a+b*b+c*c
        if(i<6)trap=min(trap,.2*r+.4*abs(a))
        t=max(1,radius2/max(r,1e-12))
        a=a*t+1;b=b*t+1;c=c*t+1
        if(t===1)break
        d*=t
        bound=max(bound,(abs(sqrt(a*a+b*b+c*c)-invariant)-.18)/d)
      }
      r=a*a+b*b+c*c
      const axis=max(abs(a),abs(b),abs(c))
      const tube=sqrt(max(0,r-axis*axis))
      const shell=sqrt(r)-invariant
      const dist=variant===2?sqrt(shell*shell+(tube-.31)**2)-.12:max(abs(shell)-.18,.27-tube)
      return max(bound,dist/d)
    }
    if(kind===10&&variant!==2){
      // Fold a hexagonal prism into a 30-degree sector. As in the Menger
      // sponge, remove the central cell and subdivide by three.
      a=x/1.26;b=y/1.26;c=z/1.26;d=1/1.26
      for(let i=0;i<iterations;i++){
        if(a*a+b*b+c*c>6)break
        a=abs(a);b=abs(b);c=abs(c)
        t=max(0,.866025404*b-.5*a)
        a+=t;b-=1.732050808*t
        if(i<5)trap=min(trap,abs(b)+.65*a+.45*c)
        a*=3;b*=3;c*=3;d*=3
        if(a>1){
          a-=2
          if(c>1&&variant===0)c-=1.2
        }else c-=variant===0?1.2:1.1
        if(variant===1){t=b;b=c;c=t}
      }
      return (sqrt(a*a+b*b+c*c)-1)/d
    }
    if(kind===9||kind===10||kind===13){
      // Jerusalem cube, Menger snowflake and Koch surface share an ordered octant.
      const large=variant===1 ? .38 : variant===2 ? .439:Math.SQRT2-1
      const gap=1-2*large
      const size=kind===13?1.36:kind===10 ? .76 : .81
      a=abs(x)/size;b=abs(y)/size;c=abs(z)/size;d=1/size
      for(let i=0;i<iterations;i++){
        if(a*a+b*b+c*c>12)break
        if(a<b){t=a;a=b;b=t}
        if(a<c){t=a;a=c;c=t}
        if(b<c){t=b;b=c;c=t}
        if(i<5)trap=min(trap,abs(b)+.32*abs(c))
        if(kind===9){
          // Eight corner cubes and twelve smaller edge cubes.
          if(c>gap||b<1-2*gap){
            a=(a-1+large)/large;b=(b-1+large)/large;c=(c-1+large)/large;d/=large
          }else{
            a=(a-1+gap)/gap;b=(b-1+gap)/gap;c/=gap;d/=gap
          }
        }else if(kind===10){
          a=3*a-2;b=3*b;c=3*c;d*=3
          if(b>1){b-=2;if(c>1)c-=2}
          t=a;a=.5*t+.8660254*b;b=.5*b-.8660254*t
        }else{
          // Unfold a tetrahedral bump onto the parent octahedron face
          // across its angle bisector, then zoom into the nearest corner.
          const fold=max(0,-.459700843*(a-.5)+.62796303*(b+c-.5))
          a=2*(a+.919401686*fold)-1
          b=2*(b-1.25592606*fold);c=2*(c-1.25592606*fold)
          d*=2
          if(variant===1&&i>=2+Math.floor(iterations/16))break
          if(variant===2){t=a;a=.8660254*a-.5*b;b=.5*t+.8660254*b}
          continue
        }
        a=abs(a);b=abs(b);c=abs(c)
      }
      if(kind===13)return (a+b+c-1)*.577350269/d
      return (max(a,b,c)-1)/d
    }
    if(kind===11){
      // Choose the nearest of the twenty vertices by projection. Finish
      // with the twelve face planes so the last generation stays faceted.
      const phi=1.618033989,k=variant===1?3.618033989:3.12
      a*=1.29;b*=1.29;c*=1.29;d=1.29
      for(let i=0;i<iterations;i++){
        if(a*a+b*b+c*c>14||i>=(variant===2?2:3)+Math.floor(iterations/16))break
        a=abs(a);b=abs(b);c=abs(c)
        const ab=a/phi+b*phi,bc=b/phi+c*phi,ca=c/phi+a*phi
        const best=max(ab,bc,ca)
        if(i<4)trap=min(trap,abs(best-a-b-c)+.5*c)
        const shift=k-1
        if(best<a+b+c){a=k*a-shift;b=k*b-shift;c=k*c-shift}
        else if(best===ab){a=k*a-shift/phi;b=k*b-shift*phi;c*=k}
        else if(best===bc){a*=k;b=k*b-shift/phi;c=k*c-shift*phi}
        else{a=k*a-shift*phi;b*=k;c=k*c-shift/phi}
        if(variant===2){t=a;a=.8*a-.6*b;b=.6*t+.8*b}
        d*=k
      }
      a=abs(a);b=abs(b);c=abs(c)
      return (max(phi*a+b,phi*b+c,phi*c+a)-phi-1)*.525731112/d
    }
    if(kind===12){
      const unit=variant===1?1.1:variant===2?1.25:1.08
      // The sample supplies the constant quaternion, unlike the Julia slice.
      const real=x*unit-(variant===0 ? .55 : 0),j=y*unit,k=z*unit
      let u=0
      a=real;b=j;c=k
      const limit=picking?iterations+18:iterations
      for(let i=0;i<limit;i++){
        const v=b*b+c*c+u*u
        r=sqrt(a*a+v)
        if(r>6)break
        trap=min(trap,.38*r+abs(u)+.35*abs(b))
        if(variant===1){
          t=3*a*a-v
          a=a*(a*a-3*v)
          d=3*r*r*d+1
        }else{
          t=2*a;a=a*a-v
          d=2*r*d+1
        }
        b*=t;c*=t;u*=t
        if(variant===2){
          // Right multiplication by the quaternion unit i.
          t=a;a=-b;b=t;t=c;c=u;u=-t
        }
        a+=real;b+=j;c+=k
      }
      return r>1 ? .5*r*log(r)/(d*unit) : 0
    }
    if(kind===14){
      // Amazing Surf folds only the XY plane before sphere inversion and rotation.
      const factor=variant===1?-1.68:variant===2?-1.65:-1.5
      const unit=variant===1?2.06:2.17
      x*=unit;y*=unit;z*=unit
      a=x;b=y;c=z
      const limit=picking?max(34,iterations+20):iterations
      for(let i=0;i<limit;i++){
        a=2*max(-1,min(1,a))-a
        b=2*max(-1,min(1,b))-b
        r=a*a+b*b+c*c
        if(i<6)trap=min(trap,.55*abs(b)+.2*r)
        t=factor/max(.25,min(1,r))
        a=a*t+x;b=b*t+y;c=c*t+z
        d=abs(t)*d+1
        if(variant===2){t=a;a=.8*a-.6*b;b=.6*t+.8*b}
        if(variant===1){t=b;b=.6*b-.8*c;c=.8*t+.6*c}
        else{t=b;b=.8*b-.6*c;c=.6*t+.8*c}
        if(a*a+b*b+c*c>400)break
      }
      return sqrt(a*a+b*b+c*c)/(d*unit)
    }
    if(kind===7){
      // Picking uses a much smaller hit tolerance than pixel sampling.
      // Extra folds let the distance converge before the ray crosses a face.
      const limit=picking?max(30,iterations+16):iterations
      const unit=box[1]
      x*=unit;y*=unit;z*=unit
      a=x;b=y;c=z
      for(let i=0;i<limit;i++){
        // Reflect through the cube faces, then invert inside the unit sphere.
        a=2*max(-1,min(1,a))-a
        b=2*max(-1,min(1,b))-b
        c=2*max(-1,min(1,c))-c
        r=a*a+b*b+c*c
        if(i<5)trap=min(trap,.65*abs(c)+.22*r)
        t=box[0]/max(box[2],min(1,r))
        a=a*t+x;b=b*t+y;c=c*t+z
        d=abs(t)*d+1
        if(a*a+b*b+c*c>400)break
      }
      return sqrt(a*a+b*b+c*c)/(d*unit)
    }
    if(kind===6){
      const bound=sqrt(x*x+y*y+z*z)-1.35
      if(bound>.25)return bound
      a=abs(x)/1.35;b=abs(y)/1.35;c=abs(z)/1.35
      if(a<b){t=a;a=b;b=t}
      if(a<c){t=a;a=c;c=t}
      if(b<c){t=b;b=c;c=t}
      if(x*y*z<0)c=-c
      let nearest=Infinity
      for(let i=0;i<balls.length;i+=4){
        const dx=a-balls[i],dy=b-balls[i+1],dz=c-balls[i+2]
        const radius=balls[i+3],squared=dx*dx+dy*dy+dz*dz
        if(squared<(nearest+radius)**2){
          nearest=sqrt(squared)-radius
          trap=radius*1.8
          if(nearest<=0)break
        }
      }
      return nearest*1.35
    }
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
      // The quaternion and Surf derivative bounds can converge very slowly.
      // Accept a subpixel hit on a difficult ray before abandoning the pick.
      if(picking&&i>=350&&(kind===12||kind===14))e=max(e,1e-5*s.distance)
      let dist=field(x,y,z,picking)
      if(dist<e)return [x,y,z,e,trap,i,t]
      t+=dist*.85
      if(t>8)break
    }
  }
  // March from the actual shading point toward each light. The smallest
  // angular clearance along this segment estimates the shadow penumbra.
  function visibility(x,y,z,lx,ly,lz,range,e){
    const b=x*lx+y*ly+z*lz
    // Allow room for the broad porcelain penumbra beyond the object silhouette.
    const disc=b*b+(kind>=7||s.porcelain?9:2.56)-x*x-y*y-z*z
    if(disc<=0)return 1
    const edge=sqrt(disc),end=min(range,edge-b)
    let t=max(e*3,-b-edge),vis=1
    for(let i=0;i<48&&t<end;i++){
      const d=field(x+t*lx,y+t*ly,z+t*lz)
      vis=min(vis,(s.porcelain?5:11)*d/t)
      if(vis<.015)return 0
      t+=max(d,e*.5)
    }
    return vis*vis*(3-2*vis)
  }
  function lamp(x,y,z,a,b,c,dir,e,px,py,pz,watts,ground){
    if(!watts)return [0,0]
    let lx=px-x,ly=py-y,lz=pz-z
    const r2=lx*lx+ly*ly+lz*lz,r=sqrt(r2)
    lx/=r;ly/=r;lz/=r
    const diffuse=max(0,a*lx+b*ly+c*lz)
    if(!diffuse)return [0,0]
    const power=watts*visibility(x+2*e*a,y+2*e*b,z+2*e*c,lx,ly,lz,r,e)/r2
    if(ground)return [diffuse*power,0]
    const hx=lx-dir[0],hy=ly-dir[1],hz=lz-dir[2]
    const spec=max(0,(a*hx+b*hy+c*hz)/max(1e-8,sqrt(hx*hx+hy*hy+hz*hz)))
    return [diffuse*power,power*(s.porcelain?1.65*pow(spec,120)+.24*pow(spec,22):pow(spec,42)*.36)]
  }
  function backdrop(dir,floorT,pixels,k){
    const x=eye[0]+floorT*dir[0],z=eye[2]+floorT*dir[2]
    const radius=sqrt(x*x+z*z)
    const wall=169-130*max(-.22,min(1,dir[1]+.28)) - 90*(dir[0]*right[0]+dir[2]*right[2])**2
    let tone=wall
    if(radius<8&&floorT>0){
      const key=lamp(x,-1.55,z,0,1,0,dir,.001,-2.3,3.6,2.85,keyLight,true)
      const fill=lamp(x,-1.55,z,0,1,0,dir,.001,3.65,3.5,-.35,fillLight,true)
      const l=.22-.08/(1+radius*radius)+.84*(key[0]+fill[0])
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
      let a=field(x+e,y,z)-field(x-e,y,z),b=field(x,y+e,z)-field(x,y-e,z),c=field(x,y,z+e)-field(x,y,z-e)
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
        const key=lamp(x,y,z,a,b,c,dir,e,-2.3,3.6,2.85,keyLight,false)
        const fill=lamp(x,y,z,a,b,c,dir,e,3.65,3.5,-.35,fillLight,false)
        const ambient=max(.12,1-ao*.17)
        const irradiance=(.24+.12*b)*ambient+(key[0]+fill[0])*(.45+.55*ambient)
        const spec=(key[1]+fill[1]+.14*pow(1-min(1,facing),4))*ambient
        for(let l=0;l<3;l++){
          const base=(palette[idx][l]*(1-f+idx)+palette[idx+1][l]*(f-idx))/255
          const linear=base*base*irradiance*(s.porcelain?1.38:1)+spec
          pixels[k++]=255*sqrt(linear/(1+(s.porcelain ? .92 : .66)*linear))
        }
      }else{
        const lx=-.55*right[0]-.44*dir[0],ly=.72-.44*dir[1],lz=-.55*right[2]-.44*dir[2]
        const len=sqrt(lx*lx+ly*ly+lz*lz)
        const sun=diff>0?visibility(x+2*e*a,y+2*e*b,z+2*e*c,lx/len,ly/len,lz/len,4,e):0
        const shade=(.34+light*diff*(.58+.42*sun)+.23*(1-facing))*max(.15,1-ao*.17)*max(.52,1-steps*.004)
        const spec=light*pow(min(1,diff),s.porcelain?48:14)*sun*(s.porcelain?72:25)
        for(let l=0;l<3;l++)pixels[k++]=shade*(palette[idx][l]*(1-f+idx)+palette[idx+1][l]*(f-idx))+spec+4
      }
      pixels[k++]=255
    }
    return pixels
  }
  return {tile,pick:(u,v)=>trace(ray(u,v),true)?.slice(0,3)}
}

if(typeof module!=="undefined")module.exports=renderer
