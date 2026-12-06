(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const dictionary = {
    en: {intro:'Find food assistance, free resources, community events, job fairs and ways to lend a hand. Dallas and Oak Cliff first, with opportunities across DFW.',tabs:['Today','Tomorrow','This week','Upcoming'],update:'Last reviewed',missing:'No verified listings for this period yet. Try another date or use the official resource directories below.',disclaimer:'Community schedules may change. Always confirm with the organizer before traveling. Project SOL does not operate these events or guarantee availability.',back:'← Project SOL Home',foot:'← Return to Project SOL',source:'Official event information',organizer:'Organizer',status:'Checking community announcements…',error:'Community updates are temporarily unavailable. Try refreshing or use the official resource directories below.',stale:'This bulletin has not been reviewed recently. Confirm every listing directly with its organizer.',switch:'Cambiar a español',search:'Search listings',placeholder:'Event, neighborhood, ZIP code…',category:'Category',all:'All categories',clear:'Clear search filters',noMatch:'No matching listings for these filters. Try another search or date.',count:n=>`${n} ${n===1?'listing':'listings'} found`,detail:'Listings appear only after their organizer, date and source have been checked.',dateFilters:'Date filters',searchGroup:'Search community announcements'},
    es: {intro:'Encuentra ayuda alimentaria, recursos gratuitos, eventos comunitarios, ferias de empleo y oportunidades de voluntariado. Primero Dallas y Oak Cliff, además de otras zonas de DFW.',tabs:['Hoy','Mañana','Esta semana','Próximamente'],update:'Última revisión',missing:'Todavía no hay anuncios verificados para este período. Prueba otra fecha o consulta los directorios oficiales de abajo.',disclaimer:'Los horarios pueden cambiar. Confirma con el organizador antes de salir. Project SOL no organiza estos eventos ni garantiza disponibilidad.',back:'← Inicio de Project SOL',foot:'← Volver a Project SOL',source:'Información oficial del evento',organizer:'Organizador',status:'Consultando anuncios comunitarios…',error:'Las novedades comunitarias no están disponibles temporalmente. Actualiza la página o consulta los directorios oficiales de abajo.',stale:'Este boletín no se ha revisado recientemente. Confirma cada anuncio directamente con su organizador.',switch:'Switch to English',search:'Buscar anuncios',placeholder:'Evento, barrio, código postal…',category:'Categoría',all:'Todas las categorías',clear:'Quitar filtros de búsqueda',noMatch:'No hay anuncios que coincidan con estos filtros. Prueba otra búsqueda o fecha.',count:n=>`${n} ${n===1?'anuncio encontrado':'anuncios encontrados'}`,detail:'Los anuncios aparecen después de revisar el organizador, la fecha y la fuente.',dateFilters:'Filtros de fecha',searchGroup:'Buscar anuncios comunitarios'}
  };
  const LANGUAGE_KEY='projectsol-language';
  function readLanguage(){try{return localStorage.getItem(LANGUAGE_KEY)==='es'?'es':'en';}catch{return 'en';}}
  let language=readLanguage(), filter='today', category='', query='', state='loading', feed={verified_at:null,events:[]};
  const normalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
  const categoryKey=e=>typeof e.category==='string'&&e.category.trim()?e.category.trim():'Community';
  function searchable(e){return normalize([e.title,e.title_es,e.address,e.organizer,e.details,e.details_es,e.category,e.category_es].join(' '));}
  function validUpcoming(){return feed.events.filter(e=>e&&validDate(e.date)&&e.verified===true&&cleanUrl(e.source_url)&&dayDelta(e.date)>=0);}
  function renderCategories(){
    const t=dictionary[language], select=$('#event-category'), options=new Map();
    if(state==='ready')for(const e of validUpcoming()){
      const key=categoryKey(e);if(!options.has(key))options.set(key,language==='es'?(e.category_es||key):key);
    }
    if(category&&!options.has(category))category='';
    select.replaceChildren();const all=document.createElement('option');all.value='';all.textContent=t.all;select.append(all);
    for(const [key,label] of [...options].sort((a,b)=>a[1].localeCompare(b[1],language))){const opt=document.createElement('option');opt.value=key;opt.textContent=label;select.append(opt);}
    select.value=category;
  }
  const tz='America/Chicago';
  const dateAtDallas=(date=new Date())=>{
    const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).map(x=>[x.type,x.value]));
    return `${p.year}-${p.month}-${p.day}`;
  };
  const validDate=iso=>{
    if(typeof iso!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(iso))return false;
    const d=new Date(iso+'T12:00:00Z');
    return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===iso;
  };
  const dayDelta=iso=>Math.round((new Date(iso+'T12:00:00Z')-new Date(dateAtDallas()+'T12:00:00Z'))/86400000);
  const cleanUrl=u=>{try{const x=new URL(u);return ['http:','https:'].includes(x.protocol)?x.href:null;}catch{return null;}};
  const text=(el,value)=>{el.textContent=value??'';};
  const localDate=iso=>new Intl.DateTimeFormat(language==='es'?'es-US':'en-US',{dateStyle:'full',timeZone:'UTC'}).format(new Date(iso+'T12:00:00Z'));
  function message(list,value){const p=document.createElement('p');p.className='board-empty';text(p,value);list.append(p);}
  function render({refreshCategories=false}={}){
    const t=dictionary[language];document.documentElement.lang=language;
    text($('#search-label'),t.search);text($('#category-label'),t.category);text($('#clear-filters'),t.clear);text($('#status-detail'),t.detail);
    $('#event-search').placeholder=t.placeholder;$('#search-controls').setAttribute('aria-label',t.searchGroup);$('.board-controls').setAttribute('aria-label',t.dateFilters);
    if(refreshCategories)renderCategories();text($('#result-count'),'');
    text($('#intro'),t.intro);text($('#disclaimer'),t.disclaimer);text($('#back'),t.back);text($('#foot-link'),t.foot);
    const button=$('#language');text(button,language==='en'?'ES':'EN');button.setAttribute('aria-label',t.switch);button.setAttribute('aria-pressed',String(language==='es'));
    document.querySelectorAll('[data-filter]').forEach((b,i)=>{text(b,t.tabs[i]);b.setAttribute('aria-pressed',String(b.dataset.filter===filter));});
    const list=$('#items');list.replaceChildren();list.setAttribute('aria-busy',String(state==='loading'));
    if(state!=='ready'){const msg=state==='error'?t.error:t.status;text($('#update'),msg);message(list,msg);return;}
    const reviewTime=Date.parse(feed.verified_at);
    const age=Date.now()-reviewTime;
    text($('#update'),t.update+': '+new Intl.DateTimeFormat(language==='es'?'es-US':'en-US',{dateStyle:'medium',timeStyle:'short',timeZone:tz}).format(new Date(reviewTime))+' CT'+(age>36*3600000?' · '+t.stale:''));
    const periodItems=validUpcoming().filter(e=>{const d=dayDelta(e.date);return filter==='today'?d===0:filter==='tomorrow'?d===1:filter==='week'?d<=6:true;});
    const terms=normalize(query).split(/\s+/).filter(Boolean);
    const items=periodItems.filter(e=>(!category||categoryKey(e)===category)&&terms.every(term=>searchable(e).includes(term))).sort((a,b)=>a.date.localeCompare(b.date));
    text($('#result-count'),t.count(items.length));
    if(!items.length){message(list,periodItems.length?t.noMatch:t.missing);return;}
    for(const e of items){
      const a=document.createElement('article');a.className='board-item';
      const c=document.createElement('div');c.className='category';text(c,language==='es'?(e.category_es||e.category):(e.category||'Community'));
      const h=document.createElement('h2');text(h,language==='es'?(e.title_es||e.title):e.title);
      const when=document.createElement('p');text(when,localDate(e.date)+(e.time_local?' · '+e.time_local+' CT':''));
      const where=document.createElement('p');text(where,e.address);
      const org=document.createElement('p');text(org,t.organizer+': '+(e.organizer||''));
      const note=document.createElement('p');text(note,(language==='es'?e.details_es:e.details)||e.details);
      const link=document.createElement('a');link.href=cleanUrl(e.source_url);link.rel='noopener noreferrer';link.target='_blank';text(link,t.source+' ↗');
      a.append(c,h,when,where,org,note,link);list.append(a);
    }
  }
  document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;render();}));
  $('#language').addEventListener('click',()=>{language=language==='en'?'es':'en';try{localStorage.setItem(LANGUAGE_KEY,language);}catch{}render({refreshCategories:true});});
  $('#event-search').addEventListener('input',event=>{query=event.target.value.slice(0,120);render();});
  $('#event-category').addEventListener('change',event=>{category=event.target.value;render();});
  $('#clear-filters').addEventListener('click',()=>{query='';category='';$('#event-search').value='';$('#event-category').value='';render();});
  render({refreshCategories:true});
  // Direct bulletin visitors must update the worker even without opening Home.
  if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
    navigator.serviceWorker.register('./service-worker.js', {updateViaCache:'none'})
      .then(registration => registration.update()).catch(() => {});
  }
  // v6 intercepts requests before cache:no-store reaches the network. Give the
  // first request on each page a new cache key while the newer worker activates.
  const feedNonce=typeof crypto!=='undefined' && typeof crypto.randomUUID==='function'
    ? crypto.randomUUID() : Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  fetch('community-events.json?bulletin='+encodeURIComponent(feedNonce),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('feed');return r.json();}).then(x=>{
    if(!x||!Array.isArray(x.events)||typeof x.verified_at!=='string'||!Number.isFinite(Date.parse(x.verified_at)))throw Error('invalid feed');
    feed=x;state='ready';render({refreshCategories:true});
  }).catch(()=>{feed={events:[],verified_at:null};state='error';render({refreshCategories:true});});
})();
