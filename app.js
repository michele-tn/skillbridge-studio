(() => {
  'use strict';
  const catalog=window.TASTE_CATALOG.effects;
  const selected=new Set();
  const byKey=new Map(catalog.map(item=>[item.key,item]));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const presets={Quiet:['CSS backgrounds:mist','Micro-interactions:hero-entrance','Micro-interactions:keyboard-focus'],Interactive:['Shader effects:gradient-mesh','Moments:word-highlight','Micro-interactions:linked-card-lift'],Cinematic:['Scenes:product-assembles-into-its-action','Moments:word-highlight','Micro-interactions:hero-entrance']};
  const descriptions={
    'gradient-mesh':['Gradient mesh','Mesh','Color islands with a slow, folded movement.'],
    'caustics':['Water caustics','Light','Drifting light patterns, like sunlight beneath water.'],
    'silk-folds':['Silk folds','Material','A soft satin surface with broad, shifting folds.'],
    'grid-pulse':['Grid pulse','Pattern','Signals travel along a precise, illuminated grid.'],
    'fluted-glass':['Fluted glass','Material','Ribbed glass bending the color behind it.'],
    'bayer-dither':['Bayer dither','Dither','Ordered pixels translating light into a graphic texture.'],
    'contour-lines':['Contour lines','Pattern','Topographic contours with a measured, organic rhythm.'],
    'soft-light-bars':['Light bars','Light','Soft columns of light arranged across the surface.']
  };
  window.studioPreview={effect:'gradient-mesh',accent:'#185cdb',pace:40,paused:false};
  window.studioMotionPaused=reduced.matches;
  let visibleLimit=8;
  let searchTimer;
  const menu=document.querySelector('#nav-links');
  const menuButton=document.querySelector('#menu-toggle');
  function closeMenu(){menu.classList.remove('open');menuButton.setAttribute('aria-expanded','false');}
  menuButton.addEventListener('click',()=>{const open=!menu.classList.contains('open');menu.classList.toggle('open',open);menuButton.setAttribute('aria-expanded',String(open));});
  menu.querySelectorAll('a').forEach(link=>link.addEventListener('click',closeMenu));
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu.classList.contains('open')){closeMenu();menuButton.focus();}});
  function motionState(paused){
    window.studioMotionPaused=paused;
    document.documentElement.dataset.effects=paused?'paused':'active';
    document.documentElement.dataset.motion=paused?'off':'live';
    const button=document.querySelector('#motion-toggle');
    button.setAttribute('aria-pressed',String(paused));
    button.setAttribute('aria-label',paused?'Play decorative motion':'Pause decorative motion');
    button.title=button.getAttribute('aria-label');button.firstElementChild.textContent=paused?'▷':'Ⅱ';
    dispatchEvent(new CustomEvent('studio:motion',{detail:{paused}}));
  }
  document.querySelector('#motion-toggle').addEventListener('click',()=>motionState(!window.studioMotionPaused));
  reduced.addEventListener('change',event=>motionState(event.matches));
  motionState(reduced.matches);
  function preset(name){
    selected.clear();presets[name].forEach(key=>{if(byKey.has(key))selected.add(key);});
    document.querySelectorAll('[data-preset]').forEach(button=>{const on=button.dataset.preset===name;button.classList.toggle('active',on);button.setAttribute('aria-pressed',String(on));});
    document.querySelector('#hero-preset-label').textContent=name;
    document.querySelector('#editor-art').className='editor-art '+name.toLowerCase();
    const chips=document.querySelector('#hero-chips');chips.replaceChildren();presets[name].forEach(key=>{const span=document.createElement('span');span.textContent=key.split(':')[1];chips.append(span);});
    document.querySelector('#motion-level').value={Quiet:'Quiet',Interactive:'Balanced',Cinematic:'Expressive'}[name];
    renderCatalog();compose();
  }
  document.querySelectorAll('[data-preset]').forEach(button=>button.addEventListener('click',()=>preset(button.dataset.preset)));
  const workflow=[
    ['Existing directories are preserved. Preview checks the plan before setup creates links.','The desktop app runs setup in the background and keeps the operation log visible.'],
    ['Selections survive filtering. Restricted assets and retired entries are clearly distinguished.','Search by family or visual idea, then review the compatibility notes beside the creative brief.'],
    ['Generated prompts name the chosen effects and include responsive, accessibility and verification requirements.','Copy the English prompt or save a text file. Nothing is sent to an AI service by Studio.']
  ];
  document.querySelectorAll('[data-step]').forEach(button=>button.addEventListener('click',()=>{
    const index=Number(button.dataset.step);
    document.querySelectorAll('[data-step]').forEach(item=>{item.classList.toggle('active',item===button);item.setAttribute('aria-pressed',String(item===button));});
    document.querySelector('#workflow-note').textContent=workflow[index][0];document.querySelector('#workflow-detail').textContent=workflow[index][1];
  }));
  document.querySelectorAll('[data-effect]').forEach(button=>button.addEventListener('click',()=>{
    const id=button.dataset.effect;window.studioPreview.effect=id;
    document.querySelectorAll('[data-effect]').forEach(item=>{item.classList.toggle('active',item===button);item.setAttribute('aria-pressed',String(item===button));});
    document.querySelector('#effect-name').textContent=descriptions[id][0];document.querySelector('#effect-family').textContent=descriptions[id][1]+' / Taste Skill';
    document.querySelector('#effect-short').textContent=descriptions[id][2];document.querySelector('#effect-stage').setAttribute('aria-label',descriptions[id][0]+' effect preview');
    dispatchEvent(new CustomEvent('studio:effect',{detail:{...window.studioPreview}}));
  }));
  document.querySelectorAll('[data-color]').forEach(button=>button.addEventListener('click',()=>{
    window.studioPreview.accent=button.dataset.color;
    document.querySelectorAll('[data-color]').forEach(item=>{item.classList.toggle('active',item===button);item.setAttribute('aria-pressed',String(item===button));});
    dispatchEvent(new CustomEvent('studio:color',{detail:{accent:button.dataset.color}}));
  }));
  document.querySelector('#effect-speed').addEventListener('input',event=>{
    window.studioPreview.pace=Number(event.target.value);document.querySelector('#speed-value').textContent=event.target.value==='0'?'Still':Number(event.target.value)<35?'Slow':Number(event.target.value)<70?'Balanced':'Expressive';
    dispatchEvent(new CustomEvent('studio:pace',{detail:{pace:Number(event.target.value)}}));
  });
  document.querySelector('#shader-pause').addEventListener('click',()=>{
    window.studioPreview.paused=!window.studioPreview.paused;const on=window.studioPreview.paused;
    document.querySelector('#shader-pause').textContent=on?'Play preview':'Pause preview';document.querySelector('#shader-pause').setAttribute('aria-pressed',String(on));
    dispatchEvent(new CustomEvent('studio:preview-pause',{detail:{paused:on}}));
  });
  document.querySelector('#add-effect').addEventListener('click',()=>{selected.add('Shader effects:'+window.studioPreview.effect);renderCatalog();compose();document.querySelector('#prompt').scrollIntoView({behavior:reduced.matches?'auto':'smooth'});document.querySelector('#prompt-status').textContent=descriptions[window.studioPreview.effect][0]+' added to the prompt.';});
  const family=document.querySelector('#catalog-family');
  [...new Set(catalog.map(item=>item.category))].sort().forEach(name=>{const option=document.createElement('option');option.value=name;option.textContent=name;family.append(option);});
  function renderCatalog(){
    const query=document.querySelector('#catalog-search').value.trim().toLowerCase();const category=family.value;const showUnavailable=document.querySelector('#catalog-unavailable').checked;
    const matches=catalog.filter(item=>(category==='all'||item.category===category)&&(showUnavailable||item.status==='active')&&(item.name+' '+item.id+' '+item.description).toLowerCase().includes(query));
    const results=document.querySelector('#catalog-results');results.replaceChildren();
    matches.slice(0,visibleLimit).forEach(item=>{
      const label=document.createElement('label');label.className='catalog-choice';
      const input=document.createElement('input');input.type='checkbox';input.checked=selected.has(item.key);input.disabled=item.status==='retired';input.dataset.key=item.key;
      input.addEventListener('change',()=>{input.checked?selected.add(item.key):selected.delete(item.key);compose();});
      const text=document.createElement('span');const title=document.createElement('b');title.textContent=item.name;
      if(item.status!=='active'){const badge=document.createElement('span');badge.className='asset-state';badge.textContent=item.status;title.append(badge);}
      const detail=document.createElement('small');detail.textContent=item.category+' / '+item.id;detail.title=item.description;
      text.append(title,detail);label.append(input,text);results.append(label);
    });
    if(!matches.length){const empty=document.createElement('p');empty.className='subtle-note';empty.textContent='No matching effects. Change the search or family filter.';results.append(empty);}
    document.querySelector('#catalog-count').textContent=matches.length+' matching entries · '+catalog.length+' in the catalog';
    document.querySelector('#catalog-more').hidden=matches.length<=visibleLimit;
  }
  function constraints(items,kind){
    const notes=[];items.forEach(item=>{if(item.status!=='active')notes.push(item.id+': '+item.status+'. '+(item.note||''));if(!item.pages.includes(kind))notes.push(item.id+' is not enabled for '+kind+' by the inspected Taste rules.');});
    const main=items.filter(item=>['Shader effects','Scenes','3D objects'].includes(item.category)||['fx-dither-object','fx-headline','fx-stat','fx-button','fx-prompt','fx-spotlight','fx-globe','fx-avatar','fx-pricing','fx-progress'].includes(item.id)||['grain','paper'].includes(item.id));
    if(main.length>1)notes.push('Use one main effect. Treat these selections as alternatives, not simultaneous layers.');
    if(items.filter(item=>item.category==='Moments').length>2)notes.push('Use at most two section moments on a long page.');
    if(items.filter(item=>['cursor-spotlight','liquid-hover','liquid-type','fx-button','fx-spotlight'].includes(item.id)).length>1)notes.push('Use only one pointer-driven effect.');
    if(items.reduce((sum,item)=>sum+(item.webgl||0),0)>4)notes.push('This selection may exceed the four-context live WebGL budget.');
    if(items.some(item=>item.category==='3D objects'))notes.push('A 3D object must represent the actual subject and be explicitly requested in the brief.');
    if(items.some(item=>item.id==='photo-chapters')&&items.some(item=>item.id==='pinned-chapters'))notes.push('Photo chapters and pinned chapters should not share a page.');
    return [...new Set(notes)];
  }
  function compose(){
    const items=[...selected].map(key=>byKey.get(key)).filter(Boolean);const kind=document.querySelector('#page-kind').value;const notes=constraints(items,kind);
    const brief=document.querySelector('#brief').value.trim();const box=document.querySelector('#compatibility');box.classList.toggle('warning',!!notes.length);box.replaceChildren();
    if(notes.length){const list=document.createElement('ul');notes.forEach(note=>{const li=document.createElement('li');li.textContent=note;list.append(li);});box.append(list);}else box.textContent=items.length?'The current selection has no conflicts detected by this guide. Confirm it against the installed skill.':'Choose an effect or let the skill pick a compatible direction.';
    const chips=document.querySelector('#selected-effects');chips.replaceChildren();items.forEach(item=>{const chip=document.createElement('span');chip.className='selected-chip';chip.append(document.createTextNode(item.id));const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Remove '+item.id);remove.addEventListener('click',()=>{selected.delete(item.key);renderCatalog();compose();});chip.append(remove);chips.append(chip);});
    document.querySelector('#selection-count').textContent=items.length+' selected';
    const lines=['Use the current design-taste-frontend skill from Leonxlnx/taste-skill. Read the installed SKILL.md and relevant effect references first.','Page kind: '+kind+'. Public copy: English. Palette: light, Material-inspired, electric blue and teal. Motion: '+document.querySelector('#motion-level').value+'.','','TASK',brief||'Describe the page and its main action before using this prompt.','','REQUESTED EFFECTS',...(items.length?items.map(item=>'- '+item.category+' / '+item.id+': '+item.description):['- Choose a compatible effect direction for the brief.']),'','HCI AND RESPONSIVE BEHAVIOR','- Make the primary action obvious. Use semantic controls, visible keyboard focus and actionable errors.','- Preserve readable static content, reduced-motion variants and usable desktop, tablet and phone layouts.','- Give ongoing motion a pause control. Keep private prompts and development files outside the public directory.'];
    if(notes.length)lines.push('','COMPATIBILITY REVIEW',...notes.map(note=>'- '+note),'Propose a compatible subset or alternative. Explain any changes; never silently drop a selected effect.');
    lines.push('','VERIFICATION','- Preserve the existing stack. Run applicable installed Taste checks and test real interactions.','- Report actual results and anything not verified. Do not invent product metrics or claim a gate pass without a successful run.');
    document.querySelector('#generated-prompt').value=lines.join('\n')+'\n';document.querySelector('#prompt-status').textContent='';
  }
  document.querySelector('#catalog-search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{visibleLimit=8;renderCatalog();},150);});
  [family,document.querySelector('#catalog-unavailable')].forEach(input=>input.addEventListener('change',()=>{visibleLimit=8;renderCatalog();}));
  document.querySelector('#catalog-more').addEventListener('click',()=>{visibleLimit+=12;renderCatalog();});
  ['brief','page-kind','motion-level'].forEach(id=>document.getElementById(id).addEventListener('input',compose));
  document.querySelector('#clear-selection').addEventListener('click',()=>{selected.clear();renderCatalog();compose();});
  document.querySelector('#copy-prompt').addEventListener('click',async()=>{if(!document.querySelector('#brief').value.trim()){document.querySelector('#prompt-status').textContent='Describe the page before copying the prompt.';document.querySelector('#brief').focus();return;}try{await navigator.clipboard.writeText(document.querySelector('#generated-prompt').value);document.querySelector('#prompt-status').textContent='Prompt copied.';}catch{document.querySelector('#prompt-status').textContent='Clipboard unavailable. Select and copy the prompt text.';document.querySelector('#generated-prompt').focus();document.querySelector('#generated-prompt').select();}});
  document.querySelector('#save-prompt').addEventListener('click',()=>{if(!document.querySelector('#brief').value.trim()){document.querySelector('#prompt-status').textContent='Describe the page before saving the prompt.';document.querySelector('#brief').focus();return;}const url=URL.createObjectURL(new Blob([document.querySelector('#generated-prompt').value],{type:'text/plain;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='taste-skill-prompt.txt';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);document.querySelector('#prompt-status').textContent='Text download requested. No copy is stored by this page.';});
  const updateProgress=()=>{const max=document.documentElement.scrollHeight-innerHeight;document.querySelector('.reading-line').style.width=(max>0?scrollY/max*100:0)+'%';};
  addEventListener('scroll',updateProgress,{passive:true});addEventListener('resize',()=>{updateProgress();if(innerWidth>900)closeMenu();});
  preset('Quiet');updateProgress();

})();
setTimeout(()=>{if(!document.documentElement.dataset.tasteReady)document.querySelector('#effect-status').textContent='Static preview · open a hosted page for live effects.';},4000);

(() => {
  const dialog=document.querySelector('#screenshot-dialog');
  const buttons=[...document.querySelectorAll('[data-screenshot]')];
  const image=document.querySelector('#screenshot-full');
  let current=0;
  let previousFocus=null;
  function show(index){
    current=(index+buttons.length)%buttons.length;
    const source=buttons[current].querySelector('img');
    image.src=source.getAttribute('src');image.alt=source.alt;
    document.querySelector('#screenshot-dialog-title').textContent=buttons[current].closest('article').querySelector('h3').textContent;
    document.querySelector('#screenshot-position').textContent='Screen '+(current+1)+' of '+buttons.length;
  }
  buttons.forEach((button,index)=>button.addEventListener('click',()=>{
    if(typeof dialog.showModal!=='function'){window.open(button.querySelector('img').src,'_blank','noopener');return;}
    previousFocus=button;show(index);dialog.showModal();document.querySelector('#screenshot-close').focus();
  }));
  document.querySelector('#screenshot-close').addEventListener('click',()=>dialog.close());
  document.querySelector('#screenshot-prev').addEventListener('click',()=>show(current-1));
  document.querySelector('#screenshot-next').addEventListener('click',()=>show(current+1));
  dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}});
  dialog.addEventListener('keydown',event=>{if(event.key==='ArrowRight'){event.preventDefault();show(current+1);}else if(event.key==='ArrowLeft'){event.preventDefault();show(current-1);}});
  dialog.addEventListener('close',()=>previousFocus?.focus());
})();
