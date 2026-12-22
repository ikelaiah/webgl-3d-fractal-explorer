// Local, dependency-free scene-linear image I/O. Radiance uses shared exponents.
const formats=(()=>{
  const text=s=>new TextEncoder().encode(s)
  function decodeHDR(bytes,limit=1024){
    let pos=0
    function line(){
      const start=pos
      while(pos<bytes.length&&bytes[pos]!==10)pos++
      if(pos>65536||pos===bytes.length)throw Error('Incomplete HDR header')
      return new TextDecoder().decode(bytes.subarray(start,pos++)).trim()
    }
    if(!/^#\?(RADIANCE|RGBE)$/.test(line()))throw Error('Choose a Radiance .hdr image')
    let format=false
    for(let row;(row=line());)if(row==='FORMAT=32-bit_rle_rgbe')format=true
    const dims=line().match(/^([-+])Y\s+(\d+)\s+([-+])X\s+(\d+)$/)
    if(!format||!dims)throw Error('Expected an RGBE panorama in Y X order')
    const w=+dims[4],h=+dims[2]
    if(w<1||h<1||w>32767||w*h>70000000)throw Error('HDR dimensions out of range')
    const step=Math.max(1,Math.ceil(Math.max(w,h*2)/limit))
    const width=Math.ceil(w/step),height=Math.ceil(h/step)
    const data=new Float32Array(width*height*3),scan=new Uint8Array(w*4)
    for(let y=0;y<h;y++){
      if(w>=8&&bytes[pos]===2&&bytes[pos+1]===2&&bytes[pos+2]*256+bytes[pos+3]===w){
        pos+=4
        for(let c=0;c<4;c++)for(let x=0;x<w;){
          const code=bytes[pos++],count=code>128?code-128:code
          if(!count||x+count>w)throw Error('Invalid RGBE scanline')
          const value=code>128?bytes[pos++]:0
          for(let i=0;i<count;i++)scan[4*(x++)+c]=code>128?value:bytes[pos++]
        }
      }else {scan.set(bytes.subarray(pos,pos+4*w));pos+=4*w}
      if(pos>bytes.length)throw Error('Incomplete HDR data')
      for(let x=0;x<w;x++){
        const j=4*x,exp=scan[j+3]
        if(!exp)continue
        const col=Math.floor((dims[3]==='+'?x:w-1-x)/step),row=Math.floor((dims[1]==='-'?y:h-1-y)/step)
        const k=(row*width+col)*3
        const factor=2**(Math.min(168,exp)-136)/(Math.min(step,w-col*step)*Math.min(step,h-row*step))
        for(let c=0;c<3;c++)data[k+c]+=(scan[j+c]+.5)*factor
      }
    }
    return {width,height,data}
  }
  function rgbe(rgb,i,out,k){
    const max=Math.max(rgb[i],rgb[i+1],rgb[i+2])
    if(!(max>1e-32))return
    const exponent=Math.floor(Math.log2(max))+1,scale=2**(8-exponent)
    for(let c=0;c<3;c++)out[k+c]=Math.max(0,rgb[i+c])*scale
    out[k+3]=exponent+128
  }
  const hdrHeader=(w,h)=>text('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y '+h+' +X '+w+'\n')
  function hdrRows(rgb,w,stride=4){
    const n=rgb.length/stride,h=n/w,row=new Uint8Array(w*4)
    const out=new Uint8Array(h*(4+4*(w+Math.ceil(w/128))))
    let k=0
    for(let y=0;y<h;y++){
      row.fill(0)
      for(let x=0;x<w;x++)rgbe(rgb,(y*w+x)*stride,row,x*4)
      if(w<8){out.set(row,k);k+=row.length;continue}
      out.set([2,2,w>>8,w&255],k);k+=4
      for(let c=0;c<4;c++)for(let x=0;x<w;){
        const len=Math.min(w-x,128)
        out[k++]=len
        for(let i=0;i<len;i++)out[k++]=row[4*(x++)+c]
      }
    }
    return out.subarray(0,k)
  }
  function prepareHDR(map){
    const {width,height,data}=map,n=width*height
    let total=0,area=0
    const avg=[0,0,0],cdf=new Float32Array(n)
    for(let i=0;i<n;i++){
      const dy=Math.sin(Math.PI*(Math.floor(i/width)+.5)/height)
      area+=dy
      for(let c=0;c<3;c++)avg[c]+=data[i*3+c]*dy
      total+=dy*(.213*data[i*3]+.715*data[i*3+1]+.072*data[i*3+2]+1e-6)
      cdf[i]=total
    }
    const gain=Math.min(20,.35*area/total)
    for(let i=0;i<n;i++)cdf[i]=Math.min(1,cdf[i]/total)
    cdf[n-1]=1
    const levels=[map]
    let prev=map
    while(prev.width>4&&prev.height>2){
      const w=Math.ceil(prev.width/2),h=Math.ceil(prev.height/2),a=new Float32Array(w*h*3)
      for(let y=0;y<prev.height;y++)for(let x=0;x<prev.width;x++){
        const to=(Math.floor(y/2)*w+Math.floor(x/2))*3
        for(let c=0;c<3;c++)a[to+c]+=prev.data[(y*prev.width+x)*3+c]/(Math.min(2,prev.width-(x&~1))*Math.min(2,prev.height-(y&~1)))
      }
      prev={width:w,height:h,data:a};levels.push(prev)
    }
    // Convolve a low-resolution mip with the clamped cosine kernel once.
    // Retain the HDR radiance range and store the normalized irradiance.
    const coarse=levels.find(m=>m.width<=32&&m.height<=16)||prev
    const directions=Array.from({length:coarse.width*coarse.height},(_,i)=>{
      const a=2*Math.PI*((i%coarse.width+.5)/coarse.width-.5)
      const b=Math.PI*(Math.floor(i/coarse.width)+.5)/coarse.height
      return [Math.sin(b)*Math.sin(a),Math.cos(b),Math.sin(b)*Math.cos(a),Math.sin(b)]
    })
    const diffuse=new Float32Array(coarse.data.length)
    directions.forEach(([x,y,z],i)=>{
      let weight=0
      directions.forEach(([a,b,c,area],j)=>{
        const w=Math.max(0,a*x+b*y+c*z)*area
        for(let k=0;k<3;k++)diffuse[3*i+k]+=w*coarse.data[3*j+k]
        weight+=w
      })
      for(let k=0;k<3;k++)diffuse[3*i+k]/=weight
    })
    const irradiance={width:coarse.width,height:coarse.height,data:diffuse}
    return {levels,cdf,irradiance,ambient:avg.map(v=>v*gain/area),gain,total}
  }
  const crcTable=Uint32Array.from({length:256},(_,v)=>{
    for(let i=0;i<8;i++)v=(v&1)?(v>>>1)^0xedb88320:v>>>1
    return v
  })
  function crc(...arrays){
    let state=-1
    for(const a of arrays)for(let i=0;i<a.length;i++)state=(state>>>8)^crcTable[(state^a[i])&255]
    return (state^-1)>>>0
  }
  function pack(...values){
    const a=new Uint8Array(values.length*4),view=new DataView(a.buffer)
    values.forEach((v,i)=>view.setUint32(i*4,v))
    return a
  }
  function chunk(type,data){
    const name=text(type)
    return new Blob([pack(data.length),name,data,pack(crc(name,data))])
  }
  function png(w,h,bits=16,frames=1,fps=24){
    const parts=[new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',new Uint8Array([...pack(w,h),bits,6,0,0,0])),chunk('sRGB',new Uint8Array([0]))]
    if(frames>1)parts.push(chunk('acTL',pack(frames,0)))
    let sequence=0,index=0,writer,compressed
    async function rows(rgba){
      if(!writer){
        const stream=new CompressionStream('deflate')
        writer=stream.writable.getWriter()
        compressed=new Response(stream.readable).arrayBuffer()
      }
      const stride=w*4,bytes=stride*bits/8+1
      const raw=new Uint8Array(bytes*rgba.length/stride)
      for(let j=0;j<rgba.length/stride;j++){
        let k=j*bytes+1
        if(bits===8)raw.set(rgba.subarray(j*stride,(j+1)*stride),k)
        else for(let i=j*stride;i<(j+1)*stride;i++){raw[k++]=rgba[i]>>8;raw[k++]=rgba[i]&255}
      }
      await writer.write(raw)
    }
    async function frame(){
      await writer.close();writer=null
      const payload=new Uint8Array(await compressed)
      if(frames>1)parts.push(chunk('fcTL',new Uint8Array([...pack(sequence++,w,h,0,0),0,1,0,fps,0,0])))
      if(!index++)parts.push(chunk('IDAT',payload))
      else{
        const bytes=new Uint8Array(payload.length+4)
        bytes.set(pack(sequence++));bytes.set(payload,4)
        parts.push(chunk('fdAT',bytes))
      }
    }
    return {rows,frame,blob:()=>new Blob([...parts,chunk('IEND',new Uint8Array())],{type:'image/png'})}
  }
  // Store already-compressed PNG files without recompressing them.
  async function zip(files){
    const data=[],directory=[]
    let offset=0,size=0
    function header(bytes,fields){
      const out=new Uint8Array(bytes),v=new DataView(out.buffer)
      for(const [at,x,n=2] of fields)n===4?v.setUint32(at,x,true):v.setUint16(at,x,true)
      return out
    }
    for(const {name,blob} of files){
      const path=text(name),sum=crc(new Uint8Array(await blob.arrayBuffer()))
      const fields=[[4,20],[6,2048],[12,33],[14,sum,4],[18,blob.size,4],[22,blob.size,4],[26,path.length]]
      data.push(header(30,[[0,0x04034b50,4],...fields]),path,blob)
      directory.push(header(46,[[0,0x02014b50,4],[4,20],...fields.map(([k,...rest])=>[k+2,...rest]),[42,offset,4]]),path)
      offset+=30+path.length+blob.size;size+=46+path.length
    }
    const end=header(22,[[0,0x06054b50,4],[8,files.length],[10,files.length],[12,size,4],[16,offset,4]])
    return new Blob([...data,...directory,end],{type:'application/zip'})
  }
  return {decodeHDR,hdrHeader,hdrRows,prepareHDR,png,zip}
})()
if(typeof module!=='undefined')module.exports=formats
