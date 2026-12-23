// Stable 32-bit sequence. A seed describes geometry, independent of the
// current camera, material, lights and rendering device.
function generatedShape(seed,catalog){
  let state=Math.imul(seed,0x9e3779b1)>>>0
  function next(n){
    state=(Math.imul(1664525,state)+1013904223)>>>0
    return Math.floor(state/4294967296*n)
  }
  // Preserve the first draw of v0.6 seeds for surviving families.
  const id=next(25),index=catalog.findIndex(shape=>shape.id===id)
  const kind=index<0?next(catalog.length):index,variant=next(catalog[kind].variants.length)
  return {kind,variant,form:next(161)-80,twist:next(61)-30,power:kind?8:5+next(7),iterations:10+next(9)}
}

function createGallery(){
  const category=$('#category'),list=$('#shapes'),saved=$('#savedShapes'),seed=$('#shapeSeed')
  const stars=new Map(),key='forma.favourites'
  const icon=(i,j)=>swatch(i*5+j,5,shapes.length*5)
  const title=(i,j)=>shapes[i].name+(j==null?'':' · '+shapes[i].variants[j])
  function open(i,j=0){
    choose(i,j)
    request()
  }
  function card(i,j){
    const button=document.createElement('button'),caption=document.createElement('span')
    button.title=title(i,j)
    button.setAttribute('aria-label',button.title)
    caption.textContent=button.title
    button.append(icon(i,j??0),caption)
    button.onclick=()=>open(i,j)
    return button
  }
  for(const name of new Set(shapes.map(s=>s.category)))category.add(new Option(name,name))
  shapes.forEach((item,i)=>list.append(card(i)))
  // Only accept known family and variation IDs from local storage.
  try{
    const ids=new Set(JSON.parse(localStorage.getItem(key)||'[]'))
    shapes.forEach(({variants},i)=>{
      for(const j of [null,...variants.keys()]){
        const id=shapes[i].id+'/'+(j??'')
        if(ids.has(id))stars.set(id,[i,j])
      }
    })
  }catch{}
  function filter(){
    const value=category.value
    list.hidden=value==='stars'
    saved.hidden=!list.hidden
    if(list.hidden){
      saved.replaceChildren()
      for(const [i,j] of stars.values()){
        const button=card(i,j??undefined)
        button.setAttribute('aria-pressed',i===kind&&(j===null||variant===j))
        saved.append(button)
      }
      if(!stars.size)saved.textContent='Use the stars to save shapes and variations here.'
    }
    Array.from(list.children).forEach((b,i)=>b.hidden=!!value&&value!==shapes[i].category)
  }
  category.onchange=()=>{filter();list.scrollTop=0;saved.scrollTop=0}
  function star(button,j){
    const id=shapes[kind].id+'/'+(j??''),active=stars.has(id)
    button.setAttribute('aria-pressed',active)
    button.textContent=active?'★':'☆'
    button.title=(active?'Remove favourite · ':'Favourite · ')+title(kind,j)
    button.onclick=()=>{
      if(active)stars.delete(id)
      else stars.set(id,[kind,j])
      try{localStorage.setItem(key,JSON.stringify([...stars.keys()]))}catch{}
      refresh()
    }
  }
  function refresh(){
    if(category.value!=='stars'&&category.value!==shapes[kind].category)category.value=''
    $('#variant').selectedIndex=variant
    $('#variations').replaceChildren(...shapes[kind].variants.map((name,j)=>{
      const b=document.createElement('button')
      b.title=name
      b.setAttribute('aria-label',name)
      b.setAttribute('aria-pressed',j===variant)
      b.append(icon(kind,j))
      b.onclick=()=>{
        $('#variant').selectedIndex=j
        $('#variant').dispatchEvent(new Event('change'))
        $('#variations').children[j].focus({preventScroll:true})
      }
      return b
    }))
    star($('#starShape'),null)
    star($('#starVariant'),variant)
    filter()
  }
  function generate(){
    if(!seed.reportValidity())return
    const params=generatedShape(seed.valueAsNumber,shapes)
    category.value=''
    choose(params.kind,params.variant)
    for(const [el,value] of [[shapeForm,params.form],[twist,params.twist],[power,params.power],[detail,params.iterations]]){
      el.value=value;el.sync()
    }
    const selected=list.children[kind]
    list.scrollTop=selected.offsetTop-list.offsetTop
    request()
  }
  $('#shuffleShape').onclick=()=>{
    seed.value=crypto.getRandomValues(new Uint32Array(1))[0]
    generate()
  }
  $('#generateShape').onclick=generate
  seed.onkeydown=e=>{if(e.key==='Enter')generate()}
  return {refresh}
}
if(typeof module!=='undefined')module.exports={generatedShape}
