const destinations=[
  {id:'coding-lab',title:'Coding lab',detail:'Pick a verified programming experiment',mark:'↗'},
  {id:'voice-viva',title:'Voice Viva',detail:'Listen, explain, confirm and test',mark:'♩'},
  {id:'student-desk',title:'My desk',detail:'Your course and next small step',mark:'01'},
  {id:'my-week',title:'My week',detail:'Plan a lab, assignment or viva',mark:'02'},
  {id:'revision-queue',title:'Recall & revise',detail:'Return to your latest practice attempts',mark:'↺'},
  {id:'debug-notebook',title:'Debug notebook',detail:'Expected, observed and one next test',mark:'03'},
  {id:'doubt-clinic',title:'Doubt Clinic',detail:'Prepare a specific question for a teacher',mark:'04'},
  {id:'study-resources',title:'Study kit',detail:'Export your work and open references',mark:'05'}
];

export function initInterface({getCatalog,startLesson,beforeOpen,isBusy=()=>false}) {
  const $=selector=>document.querySelector(selector),dialog=$('#navigator-dialog'),search=$('#navigator-search'),results=$('#navigator-results');
  let focus=false;
  function setFocus(value,scroll=true){
    focus=value;document.body.classList.toggle('lab-focus',value);
    $('#focus-lab').setAttribute('aria-pressed',String(value));$('#focus-lab').textContent=value?'⛶ Exit focus view':'⛶ Focus on this lab';
    if(scroll)$('.workspace-heading').scrollIntoView({behavior:'instant',block:'start'});
    refreshLocation();
  }
  function draw(){
    const query=search.value.trim().toLowerCase();
    const items=[...getCatalog().map(item=>({lessonId:item.id,title:item.title,detail:`${item.language} · ${item.concept}`,mark:item.languageId==='python'?'Py':item.languageId==='javascript'?'JS':item.languageId==='cpp'?'C++':'CSS'})),...destinations];
    const matches=items.filter(item=>`${item.title} ${item.detail}`.toLowerCase().includes(query));
    results.replaceChildren();$('#navigator-count').textContent=`${matches.length} ${matches.length===1?'destination':'destinations'}. Use Tab or arrow keys to choose.`;
    if(!matches.length){const p=document.createElement('p');p.className='navigator-empty';p.textContent='No match yet. Try “C++”, “loops”, “viva” or “notebook”.';results.append(p);return;}
    for(const item of matches){
      const button=document.createElement('button');button.type='button';button.className='navigator-result';
      button.disabled=Boolean(item.lessonId&&isBusy());
      const mark=document.createElement('span');mark.className='navigator-result-icon';mark.textContent=item.mark;mark.setAttribute('aria-hidden','true');
      const text=document.createElement('span'),name=document.createElement('strong'),detail=document.createElement('small');name.textContent=item.title;detail.textContent=item.detail;text.append(name,detail);
      const arrow=document.createElement('span');arrow.className='navigator-result-arrow';arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');button.append(mark,text,arrow);
      button.onclick=()=>{
        dialog.close();
        if(item.lessonId)startLesson(item.lessonId);
        else {setFocus(false,false);const target=document.getElementById(item.id);target.scrollIntoView({behavior:'instant',block:'start'});target.setAttribute('tabindex','-1');target.focus({preventScroll:true});history.replaceState(null,'','#'+item.id);refreshLocation();}
      };
      results.append(button);
    }
  }
  function open(){
    if(dialog.open)return;
    // Never let a hidden conversation keep listening behind the navigator.
    beforeOpen();search.value='';draw();dialog.showModal();search.focus();
  }
  $('#open-navigator').onclick=open;$('#close-navigator').onclick=()=>dialog.close();search.oninput=draw;
  dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}});
  dialog.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&document.activeElement===search){const first=results.querySelector('button:not(:disabled)');if(first){event.preventDefault();first.click();}return;}
    if(!['ArrowDown','ArrowUp'].includes(event.key))return;
    const buttons=[...results.querySelectorAll('button:not(:disabled)')];if(!buttons.length)return;event.preventDefault();
    const current=buttons.indexOf(document.activeElement),next=event.key==='ArrowDown'?(current+1)%buttons.length:current<=0?buttons.length-1:current-1;buttons[next].focus();
  });
  document.addEventListener('keydown',event=>{
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
      // Respect another modal's focus trap, including the Viva permission notice.
      if(document.querySelector('dialog[open]')&&!dialog.open)return;
      event.preventDefault();if(dialog.open)dialog.close();else open();
    }
    if(event.key==='Escape'&&focus&&!document.querySelector('dialog[open]')){event.preventDefault();setFocus(false);$('#focus-lab').focus({preventScroll:true});}
  });
  $('#focus-lab').onclick=()=>setFocus(!focus);
  $('.skip-link').addEventListener('click',()=>{if(focus)setFocus(false,false);});
  const links=[...$('.study-nav').querySelectorAll('a')];
  links.forEach(link=>link.addEventListener('click',()=>{if(focus)setFocus(false,false);}));
  const anchors=destinations.map(item=>({id:item.id,node:item.id==='coding-lab'?$('.lab-chooser'):document.getElementById(item.id)}));
  anchors.push({id:'coding-lab',node:$('.workspace-heading')});
  function refreshLocation(){
    if(focus)return;
    const positions=anchors.map(item=>({...item,top:item.node.getBoundingClientRect().top})).sort((a,b)=>a.top-b.top);
    const current=positions.filter(item=>item.top<=180).at(-1)?.id;
    for(const link of links){if(link.hash==='#'+current)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');}
  }
  let scheduled=false;window.addEventListener('scroll',()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;refreshLocation();});},{passive:true});
  window.addEventListener('resize',refreshLocation);refreshLocation();
}
