// Convert locally downloaded Poly Haven Radiance panoramas to offline lighting probes.
const fs=require('node:fs'),fmt=require('../formats.js')
for(const key of fs.readdirSync(process.argv[2]).filter(name=>name.endsWith('.hdr'))){
  const {width,height,data}=fmt.decodeHDR(fs.readFileSync(process.argv[2]+'/'+key),512)
  const bytes=Buffer.concat([fmt.hdrHeader(width,height),fmt.hdrRows(data,width,3)])
  fs.writeFileSync('environments/'+key+'.js',"registerLight('"+key+"','"+bytes.toString('base64')+"')\n")
}
