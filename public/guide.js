const $=id=>document.getElementById(id)
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const link=(title,id)=>{
  const a=document.createElement('a')
  a.textContent=title
  a.href='#'+id
  return a
}

export function guide(){
  const search=$('guideSearch'),nav=$('chaptersNav')
  let part
  const sections={'guide-start':'Primeros pasos','guide-control':'Análisis','guide-export':'Desarrollo'}
  const entries=Array.from(document.querySelectorAll('#docs .chapters>details'),details=>{
    const title=details.querySelector('summary').textContent.trim()
    if(sections[details.id])part=sections[details.id]
    const article=document.createElement('article')
    article.id=details.id
    const heading=document.createElement('h2')
    heading.textContent=title
    details.querySelector('summary').remove()
    article.append(heading,...details.childNodes)
    details.replaceWith(article)
    const a=link(title,article.id)
    if(sections[article.id]){
      const h=document.createElement('h3')
      h.textContent=part
      nav.append(h)
    }
    nav.append(a)
    const headings=[...article.querySelectorAll('h3')]
    headings.forEach((h,n)=>h.id=article.id+'--'+(n+1))
    return {a,title,article,headings,part}
  })
  const mobile=$('guideMobile')
  mobile.onchange=()=>{if(mobile.value)location.hash=mobile.value}
  function filter(){
    const term=normalize(search.value.trim())
    let count=0
    mobile.replaceChildren(new Option('Selecciona un tema',''))
    for(const {a,article} of entries){
      a.hidden=!normalize(article.textContent).includes(term)
      if(!a.hidden){
        count++
        mobile.add(new Option(a.textContent,article.id))
      }
    }
    for(const h of nav.querySelectorAll('h3')){
      let a=h.nextElementSibling
      while(a?.tagName==='A'&&a.hidden)a=a.nextElementSibling
      h.hidden=a?.tagName!=='A'
    }
    $('guideCount').textContent=count===1?'1 tema':count?count+' temas':'Sin resultados. Prueba con mapa o CSV.'
  }
  search.oninput=filter
  search.onkeydown=e=>{
    if(e.key==='Enter')nav.querySelector('a:not([hidden])')?.click()
    if(e.key==='Escape'){search.value='';filter()}
  }
  document.addEventListener('keydown',e=>{
    if($('docs').hidden||!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='k')return
    e.preventDefault()
    search.focus();search.select()
  })
  return anchor=>{
    const id=anchor.split('--')[0]
    const i=Math.max(0,entries.findIndex(e=>e.article.id===id))
    const current=entries[i]
    search.value=''
    filter()
    for(const entry of entries){
      entry.article.hidden=entry!==current
      if(entry===current)entry.a.setAttribute('aria-current','page')
      else entry.a.removeAttribute('aria-current')
    }
    mobile.value=current.article.id
    $('crumb').textContent=current.part+' / '+String(i+1).padStart(2,'0')
    $('onPage').hidden=!current.headings.length
    $('anchors').replaceChildren(...current.headings.map(h=>link(h.textContent,h.id)))
    for(const [control,chapter,prev] of [[$('guidePrev'),entries[i-1],true],[$('guideNext'),entries[i+1],false]]){
      control.hidden=!chapter
      if(!chapter)continue
      control.textContent=prev?'← '+chapter.title:chapter.title+' →'
      control.href='#'+chapter.article.id
    }
    return current.headings.find(h=>h.id===anchor)||
      (matchMedia('(max-width:940px)').matches&&anchor!=='docs'?current.article:$('docs'))
  }
}
