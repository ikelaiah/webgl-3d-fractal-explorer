// A finite construction is compiled once per depth and parameter setting.
// Preorder skip indices let every renderer traverse the same hierarchy
// without a per-ray stack. Each record occupies three RGBA32F texels.
function construction(s){
  const {kind,variant:v=0,form=0}=s
  if(![15,17,18,19,22,24].includes(kind))return null
  const {min,max,cos,sin,sqrt,PI,hypot,abs}=Math
  const level=min(30,s.iterations||14),key=[kind,v,form,level].join('/')
  if(construction.last?.key===key)return construction.last
  const leaves=[],tau=2*PI,Y=[0,1,0],X=[1,0,0]
  const add=(p,q,k=1)=>p.map((x,i)=>x+q[i]*k)
  const unit=p=>p.map(x=>x/(hypot(...p)||1))
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
  const blend=(u,w,a)=>add(u.map(x=>x*cos(a)),w,sin(a))
  const perpendicular=n=>unit(cross(n,abs(n[1])>.9?X:Y))
  const radial=(n,a)=>{const u=perpendicular(n);return blend(u,cross(n,u),a)}
  // For segments B is a displacement. For rings, boxes and petals B
  // is a unit axis. The last texel supplies the local transverse axis.
  function primitive(p,r,b,t,extent,u=X,width=0){
    leaves.push({p,r,b,t,u,width,extent})
  }
  function segment(a,b,r,t){
    const delta=add(b,a,-1)
    primitive(add(a,delta,.5),r,delta,t,delta.map(x=>abs(x)*.5+max(r,t)))
  }
  if(kind===15){
    // Rows of progressively smaller florets follow a phyllotactic spiral.
    const turn=[2.39996323,2.749,2.18,2.39996323,1.755][v]+.19*form
    const height=[2.2,2.45,1.63,2.95,2.1][v]
    function cone(base,n,r,h,depth,phase){
      segment(base,add(base,n,h),r*(depth?.62:.88),.025*r)
      if(!depth)return
      const count=depth===2?min(52,18+level):depth===1?10:6
      for(let i=0;i<count;i++){
        const a=i*turn+phase,f=1-Math.pow(.092,(i+.5)/count)
        const ray=radial(n,a)
        const root=add(add(base,n,h*f),ray,r*(1-f)*.77)
        const axis=blend(n,ray,(v===2?.99:.74)*(1-.24*f))
        const size=(depth===2?.405:.43)*sqrt(1-f)
        cone(root,axis,r*size,h*size,depth-1,a)
      }
    }
    cone([0,0,0],Y,1,height,level>=9?2:1,0)
  }
  if(kind===17){
    const count=[6,4,8,5,3][v],ratio=[.37,.49,.29,.425,.54][v]
    function ring(p,n,r,depth,phase){
      const tube=r*(.108+.045*form)
      primitive(p,r,n,tube,n.map(x=>r*sqrt(max(0,1-x*x))+tube))
      if(!depth)return
      for(let i=0;i<count;i++){
        const a=tau*i/count+phase,dir=radial(n,a)
        const axis=blend(n,cross(dir,n),v===3?.57:v===2?1.09:PI/2)
        ring(add(p,dir,r*(v===1?.85:1.04)),axis,r*ratio,depth-1,v===4?.7:0)
      }
    }
    ring([0,0,0],Y,1,min(count>=5?3:4,1+Math.floor(level/7)),0)
  }
  if(kind===18){
    // Skilling's inverse Gray transform maps consecutive Hilbert indices
    // to face-adjacent lattice points, including all octant transitions.
    const order=level<7?1:level<20?2:3,N=1<<order
    const point=index=>{
      const x=[0,0,0]
      for(let i=0;i<order*3;i++)x[2-i%3]|=((index>>i)&1)<<Math.floor(i/3)
      let t=x[2]>>1
      x[2]^=x[1];x[1]^=x[0];x[0]^=t
      for(let q=2;q<N;q*=2)for(let k=2;k>=0;k--){
        if(x[k]&q)x[0]^=q-1
        else{t=(x[0]^x[k])&(q-1);x[0]^=t;x[k]^=t}
      }
      const [a,b,c]=x.map(t=>(2*t+1-N)/N)
      if(v===1)return [a*cos(b)-c*sin(b),b,c*cos(b)+a*sin(b)]
      if(v===2)return [a,b,c].map(t=>t/(.6+.6*hypot(a,b,c)))
      if(v===3)return [a+.28*b,b*.66,c+.28*b]
      if(v===4)return [(1+.42*c)*cos(2.94*a),.58*b,(1+.42*c)*sin(2.94*a)]
      return [a,b,c]
    }
    const tube=(.41+.19*form)/N
    let p=point(0)
    for(let i=1;i<N**3;i++){
      const q=point(i)
      segment(p,q,tube,tube);p=q
    }
  }
  if(kind===19){
    // Children sit on the legs of a right triangle spanning the parent.
    const angle=[45,32,39,45,26][v]*PI/180+.17*form
    function branch(base,n,u,r,depth){
      const w=cross(n,u)
      primitive(add(base,n,r),r,n,r,n.map((x,i)=>r*(abs(x)+abs(u[i])+abs(w[i]))),u,r)
      if(!depth)return
      const top=add(base,n,2*r)
      const turn=[0,.22,.58,PI/2,-.43][v]
      const across=blend(u,w,turn)
      for(const sign of [-1,1]){
        const a=sign<0?angle:angle-PI/2
        const next=r*cos(a),axis=blend(across,n,a)
        const foot=add(add(top,across,sign*r),axis,-sign*next)
        branch(foot,blend(n,across,-a),axis,next,depth-1)
      }
    }
    branch([0,0,0],Y,X,.5,min(8,3+Math.floor(level/4)))
  }
  if(kind===22){
    const spread=[.52,.34,.73,.47,.83][v]+.19*form
    function grow(p,n,len,r,depth,phase){
      const end=add(p,n,len)
      segment(p,end,r,r*.72)
      if(!depth)return
      const count=v===1||v===4?2:3
      for(let i=0;i<count;i++){
        const a=phase+i*tau/count
        const outward=v===4?[i?1:-1,0,0]:radial(n,a)
        const dir=unit(add(blend(n,outward,spread*(1+.23*sin(a*3+depth))),Y,v===2?.03:.24))
        grow(add(p,n,len*(i?.82:1)),dir,len*(v===1?.84:.75),r*.69,depth-1,a+1.87)
      }
    }
    const depth=min(v===1||v===4?8:5,2+Math.floor(level/(v===1||v===4?3:5)))
    grow([0,0,0],Y,1,v===3?.21:.135,depth,0)
  }
  if(kind===24){
    const count=[8,12,6,5,10][v],layers=min(8,2+Math.floor(level/4))
    for(let j=0;j<layers;j++){
      const len=.61*.77**j,angle=[.32,.16,.64,.25,.44][v]+.24*form+j*.19
      for(let i=0;i<count;i++){
        const a=tau*(i+j*(v===3?.29:.5))/count
        const dir=[cos(a),0,sin(a)],axis=blend(dir,Y,angle)
        const n=blend(Y,dir,-angle),width=len*(v===2?.48:2.93/count),t=len*.135
        const p=add([0,.68*(1-.8**j),0],axis,len*.97)
        primitive(p,len,n,t,n.map((x,k)=>len*abs(axis[k])+abs(x)*t+width*abs(cross(n,axis)[k])),axis,width)
      }
    }
  }
  function bounds(list){
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x)
    for(const {p,extent} of list)for(let j=0;j<3;j++){
      lo[j]=min(lo[j],p[j]-extent[j]);hi[j]=max(hi[j],p[j]+extent[j])
    }
    return {lo,hi}
  }
  const {lo,hi}=bounds(leaves),center=lo.map((x,i)=>(x+hi[i])/2)
  const scale=2.12/max(...hi.map((x,i)=>x-lo[i]))
  for(const leaf of leaves){
    leaf.p=leaf.p.map((x,i)=>(x-center[i])*scale)
    leaf.extent=leaf.extent.map(x=>x*scale+.00001)
    if([15,18,22].includes(kind))leaf.b=leaf.b.map(x=>x*scale)
    leaf.r*=scale;leaf.t*=scale;leaf.width*=scale
  }
  const data=[]
  function pack(list){
    if(list.length<=3){
      for(const {p,r,b,t,u,width} of list)data.push(...p,r,...b,t,...u,width)
      return
    }
    const {lo,hi}=bounds(list),index=data.length
    data.push(...lo,0,...hi,0,0,0,0,0)
    const span=lo.map((x,i)=>hi[i]-x),axis=span.indexOf(max(...span))
    list.sort((a,b)=>a.p[axis]-b.p[axis])
    const mid=list.length>>1
    pack(list.slice(0,mid));pack(list.slice(mid))
    data[index+3]=-data.length/12
  }
  pack(leaves)
  const packed=new Float32Array(Math.ceil(data.length/1024)*1024)
  packed.set(data)
  return construction.last={key,count:data.length/12,data:packed}
}

function primitiveField(tree,kind){
  const {data:a,count}=tree,{sqrt,abs,min,max}=Math
  // Neighbouring ray steps often hit the same primitive. Test it first
  // to tighten the search, then traverse in order to resolve ties.
  let hint=-1
  function distance(x,y,z){
    let best=1e8,winner=-1
    for(let cursor=hint<0?0:-1;cursor<count*12;){
      const i=cursor<0?hint:cursor
      const r=a[i+3]
      if(r<0){
        const lower=max(a[i]-x,a[i+1]-y,a[i+2]-z,x-a[i+4],y-a[i+5],z-a[i+6])
        cursor=lower>max(0,best)?-12*r:i+12
        continue
      }
      const dx=x-a[i],dy=y-a[i+1],dz=z-a[i+2]
      const u=a[i+4],v=a[i+5],w=a[i+6],t=a[i+7],dot=dx*u+dy*v+dz*w
      let d
      if(kind===17){
        const q=sqrt(max(0,dx*dx+dy*dy+dz*dz-dot*dot))-r
        d=sqrt(q*q+dot*dot)-t
      }else if(kind===19||kind===24){
        const l=dx*a[i+8]+dy*a[i+9]+dz*a[i+10]
        const q=sqrt(max(0,dx*dx+dy*dy+dz*dz-dot*dot-l*l))
        // Euclidean distance to the oriented box is also a lower
        // bound on distance to an inscribed ellipsoid.
        const ex=abs(l)-r,ey=abs(dot)-t,ez=q-a[i+11]
        const outer=sqrt(max(ex,0)**2+max(ey,0)**2+max(ez,0)**2)
        if(kind===19)d=outer+min(0,max(ex,ey,ez))
        else{
          const A=l/r,B=dot/t,C=q/a[i+11]
          const f=A*A+B*B+C*C
          // Ellipsoid distance estimate, with a box bound away from the surface.
          const k=sqrt(A*A/(r*r)+B*B/(t*t)+C*C/(a[i+11]**2))
          d=f<1?(sqrt(f)-1)*t:max(outer,(f-sqrt(f))/max(.00001,k))
        }
      }else{
        const len2=u*u+v*v+w*w
        const h=min(.5,max(-.5,dot/len2))
        const radius=(.5-h)*r+(.5+h)*t
        const radial=sqrt((dx-u*h)**2+(dy-v*h)**2+(dz-w*h)**2)
        d=max(radial-max(r,t),(radial-radius)*sqrt(len2/(len2+(t-r)**2)))
      }
      if(d<best||d===best&&i<winner){best=d;winner=i}
      cursor=cursor<0?0:i+12
    }
    hint=winner
    distance.trap=.2+1.5*(winner/12/count)
    return best
  }
  return distance
}
if(typeof module!=='undefined')module.exports={construction,primitiveField}
