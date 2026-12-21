// Store actual ray hits. Each sample is transformed from its original camera
// to the current camera, never from an already resampled image.
function createMotionBuffer(canvas,context,maxPixels=315000,report){
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  let frames=[],key,width,height,image,rgba,depth,sky,backdrop
  const pyramid=[]
  function resize(w,h){
    if(width===w&&height===h)return
    width=w;height=h
    const n=w*h
    image=context.createImageData(w,h)
    rgba=new Uint32Array(image.data.buffer)
    depth=new Float32Array(n)
    sky=new Uint32Array(n)
    backdrop=new Uint32Array(n)
    const bytes=new Uint8ClampedArray(sky.buffer)
    for(let i=0;i<n;i++){
      const x=(i%w+.5-w/2)/h,y=((i/w|0)+.5-h/2)/h
      const g=1/(1+9*(x*x+y*y))
      bytes[4*i]=4+9*g;bytes[4*i+1]=7+17*g;bytes[4*i+2]=12+21*g;bytes[4*i+3]=255
    }
    pyramid.length=0
    for(let level=0;level<5;level++){
      pyramid.push({w,h,data:level?new Uint32Array(w*h):rgba})
      w=Math.ceil(w/2);h=Math.ceil(h/2)
    }
  }

  function remember(frame){
    if(key!==frame.s.key){frames=[];key=frame.s.key}
    if(!frame.s.preview)frames=[]
    // Bound the cost of a redraw independently of the time spent moving.
    if(frames[0]?.partial)frames.shift()
    frames.unshift(frame)
    let count=0
    frames=frames.filter(f=>{
      if(!f.s.preview)return true
      count+=f.s.w*f.s.h
      return count<=180000||f===frame
    })
  }

  function project(frame,to,delta,confidence){
    const {s,depths,pixels}=frame
    const colors=new Uint32Array(pixels.buffer)
    // A point in the old camera is depth * (forward + u*right + v*up).
    // Subtract the two eye positions in double precision before projecting.
    const focal=height/to.scale
    const stride=Math.max(1,Math.round(Math.sqrt(s.w*s.h/235000)))
    const step=s.scale/s.h
    const u0=(.5+s.offsetX-s.w/2)*step
    const v0=(s.h/2-.5-s.offsetY-s.lift*s.h)*step
    function axis(v){
      const a=dot(s.right,v),b=dot(s.up,v)
      return [dot(delta,v),dot(s.forward,v)+a*u0+b*v0,step*a,-step*b]
    }
    const [tx,x0,xi,xj]=axis(to.right)
    const [ty,y0,yi,yj]=axis(to.up)
    const [tz,z0,zi,zj]=axis(to.forward)
    for(let j=0;j<s.h;j+=stride){
      const x=x0+xj*j,y=y0+yj*j,z=z0+zj*j
      for(let i=0,p=j*s.w;i<s.w;i+=stride,p+=stride){
        const d=Math.abs(depths[p])
        if(!d)continue
        const distance=tz+d*(z+zi*i)
        if(distance<=0)continue
        const size=focal/distance
        const px=width*.5+(tx+d*(x+xi*i))*size
        const py=height*(.5-to.lift)-(ty+d*(y+yi*i))*size
        if(px<0||py<0||px>=width||py>=height)continue
        const col=px|0,row=py|0,index=row*width+col
        if(depths[p]<0){
          if(!backdrop[index])backdrop[index]=colors[p]
          continue
        }
        const dx=px-col-.5,dy=py-row-.5
        const score=distance*(1+.03*(dx*dx+dy*dy)+.025*(1-confidence))
        if(score<depth[index]){
          depth[index]=score
          rgba[index]=colors[p]
        }
      }
    }
  }

  // Only fill gaps between samples. Do not blur pixels with a valid depth.
  function mean(a,b){
    if(!a||!b)return a||b
    return ((a&b)+(((a^b)&0xfefefefe)>>>1))>>>0
  }
  function fillGaps(target,levels){
    pyramid[0].data=target
    for(let l=1;l<=levels;l++){
      const {w,h,data:src}=pyramid[l-1],dst=pyramid[l].data
      let k=0
      for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
        const i=y*w+x
        let c=mean(src[i],x+1<w?src[i+1]:0)
        if(y+1<h)c=mean(c,mean(src[i+w],x+1<w?src[i+w+1]:0))
        dst[k++]=c
      }
    }
    for(let l=levels;l>0;l--){
      const {w,data:src}=pyramid[l],{w:dw,h:dh,data:dst}=pyramid[l-1]
      for(let y=0;y<dh;y++){
        const offset=(y>>1)*w
        for(let x=0,i=y*dw;x<dw;x++,i++){
          if(dst[i])continue
          const j=offset+(x>>1),c=src[j]
          const dx=x%2?1:-1,dy=y%2?w:-w
          const a=(x+dx<0||x+dx>=dw)?0:src[j+dx],b=src[j+dy]
          if(c)dst[i]=mean(c,mean(a,b))
          else if(a&&b)dst[i]=mean(a,b)
        }
      }
    }
  }
  function present(s){
    if(key!==s.key||!frames.length)return false
    const ratio=Math.min(1,Math.sqrt(maxPixels/(s.refW*s.refH)))
    resize(Math.max(2,Math.round(s.refW*ratio)),Math.max(2,Math.round(s.refH*ratio)))
    rgba.fill(0);depth.fill(Infinity)
    if(s.studio)backdrop.fill(0)
    let density=0
    frames=frames.filter(frame=>{
      const from=frame.s,delta=from.eye.map((x,i)=>x-s.eye[i])
      const shift=Math.sqrt(dot(delta,delta))/from.distance
      const angle=1-dot(from.forward,s.forward)
      if(shift>.65||angle>.09)return false
      const confidence=Math.exp(-shift*3-angle*15)
      project(frame,s,delta,confidence)
      density+=Math.min(300000,from.w*from.h)*confidence
      return true
    })
    if(!density)return false
    if(report){
      // Depth holes next to a real hit indicate a newly exposed edge.
      // Prefer these over solid sky and already well-sampled surfaces.
      const map=new Uint8Array(16*12)
      for(let y=1;y<height-1;y+=2)for(let x=1,i=y*width+1;x<width-1;x+=2,i+=2){
        const k=Math.floor(y*12/height)*16+Math.floor(x*16/width)
        if(rgba[i])map[k]=Math.min(255,map[k]+1)
        else if(rgba[i-1]||rgba[i+1]||rgba[i-width]||rgba[i+width])map[k]=Math.min(255,map[k]+6)
      }
      report(map)
    }
    const levels=Math.max(1,Math.min(4,Math.ceil(Math.log2(width*height/density)/2)+1))
    fillGaps(rgba,s.distance<.5?4:levels)
    if(s.studio){
      fillGaps(backdrop,4)
      // Newly exposed edges may have no projected samples yet. Continue the
      // selected backdrop there until the next frame resolves the floor.
      const gain=2**(s.exposure/2)
      for(let i=0;i<rgba.length;i++){
        if(rgba[i])continue
        if(backdrop[i]){rgba[i]=backdrop[i];continue}
        const u=(i%width+.5-width/2)*s.scale/height
        const v=(.5-((i/width|0)+.5)/height-s.lift)*s.scale
        const y=(s.forward[1]+s.up[1]*v)/Math.sqrt(1+u*u+v*v)
        const fraction=Math.min(1,Math.max(0,.38-1.45*y))
        for(let c=0;c<3;c++){
          const color=s.backgroundTop[c]*(1-fraction)+s.backgroundBottom[c]*fraction
          image.data[i*4+c]=255*((color*gain-.5)*s.contrast+.5)
        }
        image.data[i*4+3]=255
      }
    }else{
      for(let i=0;i<rgba.length;i++)if(!rgba[i])rgba[i]=sky[i]
    }
    if(canvas.width!==width)canvas.width=width
    if(canvas.height!==height)canvas.height=height
    context.putImageData(image,0,0)
    return true
  }
  return {remember,present}
}
