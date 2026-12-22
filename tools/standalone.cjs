// Run from the repository root. Keep embedded RGBE data encoded until selected.
const fs=require('node:fs')
const read=file=>fs.readFileSync(file,'utf8')
const lights=fs.readdirSync('environments').filter(name=>name.endsWith('.hdr.js')).map(name=>{
  const [,id,data]=read('environments/'+name).trim().match(/^registerLight\('([\w.-]+)','([\w+/=]+)'\)$/)
  return '<script type="application/octet-stream" id="light-'+id+'">'+data+'</script>'
})
const html=read('index.html')
  .replace(/<link rel="stylesheet" href="style\.css(?:\?[^"]*)?">/,()=>'<style>'+read('style.css')+'</style>')
  .replace(/<script src="([\w.-]+)(?:\?[^"]*)?"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'\n</script>')
  .replace(/previews\/[a-z]+\.webp(?:\?v=\w+)?/g,file=>'data:image/webp;base64,'+fs.readFileSync(file.split('?')[0]).toString('base64'))
  .replace('</html>',()=>lights.join('\n')+'\n</html>')
fs.writeFileSync(process.argv[2]||'Forma.html',html)
