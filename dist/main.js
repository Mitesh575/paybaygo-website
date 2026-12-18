(() => {
  "use strict";
  const $ = (query, el=document) => el.querySelector(query);
  const all = (query, el=document) => [...el.querySelectorAll(query)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width:1110px)');
  const header = $('#header');
  const menuToggle = $('#menu-toggle'), nav = $('#navigation');
  const clamp = v => Math.max(0, Math.min(1,v));
  const destinations = all('a[href^="#"]',nav).map(link=>({
    link, section:document.getElementById(link.getAttribute('href').slice(1))
  }));
  function showMenu(state) {
    if(state===document.body.classList.contains('menu-open'))return;
    document.body.classList.toggle('menu-open', state);
    for(const el of [$('#main'),$('#site-footer')])el.inert=state;
    schedule();
    menuToggle.setAttribute('aria-expanded', String(state));
    menuToggle.setAttribute('aria-label', state ? 'Close navigation' : 'Open navigation');
    if(state){
      nav.scrollTop=0;
      if(menuToggle.matches(':focus-visible'))$('a',nav).focus({preventScroll:true});
    }
  }
  menuToggle.addEventListener('click',()=>showMenu(!document.body.classList.contains('menu-open')));
  small.addEventListener('change',()=>showMenu(false));
  document.addEventListener('click',e=>{
    if(e.target.closest('a, [data-open]') || !header.contains(e.target)) showMenu(false);
  });
  document.addEventListener('focusin',e=>{
    if(!header.contains(e.target)) showMenu(false);
  });
  document.addEventListener('keydown', e=>{
    if(e.key==='Escape' && document.body.classList.contains('menu-open')){
      showMenu(false);
      menuToggle.focus();
    }
  });

  const lights=$('.light-control');
  lights.addEventListener('click',()=>{
    const night=$('.hero').classList.toggle('night');
    lights.setAttribute('aria-pressed',String(night));
  });
  // Keep the native document scrollbar as the single timeline. Horizontal
  // gestures are optional shortcuts and never cancel vertical touch scrolling.
  function swipe(surface,index,length,select){
    let start=null;
    surface.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      start={id:e.pointerId,x:e.clientX,y:e.clientY};
      surface.setPointerCapture(e.pointerId);
    });
    surface.addEventListener('pointerup',e=>{
      if(!start||e.pointerId!==start.id)return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      start=null;
      if(Math.abs(dx)<Math.min(64,surface.clientWidth*.135)||Math.abs(dx)<Math.abs(dy)*1.35)return;
      const target=index()+(dx>0?-1:1);
      if(target>=0&&target<length)select(target);
    });
    surface.addEventListener('lostpointercapture',()=>{start=null});
    surface.addEventListener('pointercancel',()=>{start=null});
  }
  // An unusually large font or a short landscape window can leave less room
  // than one panel requires. Let its upper edge scroll past the toolbar first.
  function trackInfo(track,stage){
    const rect=track.getBoundingClientRect();
    const distance=Math.max(1,rect.height-stage.offsetHeight);
    const top=parseFloat(getComputedStyle(stage).top)||0;
    return {distance,start:rect.top-top,visible:rect.bottom>0&&rect.top<innerHeight};
  }
  function moveTo(info,fraction,direct){
    const target=scrollY+info.start+info.distance*fraction;
    window.scrollTo({top:target,behavior:direct||reduced.matches?'instant':'smooth'});
  }
  const principles=all('.principles-list article');
  const products=all('.product');
  const gallery=$('.principles-image');
  for(const item of principles)gallery.append($('img',item));

  function sequence(track, items, panels, isProduct){
    const stage=$('.reel-stage',track);
    const controls=items.map(item=>$('h3 button',item));
    const frame=panels[0].parentElement;
    let current=-1, position=-1;
    let animations=[];
    function animate(el,keys,ms,easing='cubic-bezier(.2,.75,.23,1)'){
      if(el)animations.push(el.animate(keys,{duration:ms,easing}));
    }
    function show(index,motion){
      if(current===index)return;
      const old=current;
      const sign=index>old ? 1 : -1;
      current=index;
      for(const a of animations)a.cancel();
      animations=[];
      items.forEach((item,i)=>{
        const on=i===index;
        item.classList.toggle(isProduct?'selected':'current',on);
        controls[i].setAttribute(isProduct?'aria-expanded':'aria-pressed',String(on));
        if(isProduct) $('.product-info',item).inert=!on;
        panels[i].classList.toggle('on-stage',on);
      });
      frame.dataset.item=String(index);
      if(!motion||old<0||reduced.matches)return;

      // Each reveal settles completely even if scrolling stops mid-gesture.
      const incoming=panels[index], outgoing=panels[old];
      const wipe=sign>0?'inset(100% 0 0 0)':'inset(0 0 100% 0)';
      const ms=small.matches?(isProduct?500:455):(isProduct?720:640);
      animate(outgoing,[
        {visibility:'visible',opacity:1,zIndex:1,transform:'none'},
        {visibility:'visible',opacity:1,zIndex:1,transform:'translateY('+(-4*sign)+'%) scale(1.09)'}
      ],ms);
      animate(incoming,[{clipPath:wipe},{clipPath:'inset(0 0 0 0)'}],ms,'cubic-bezier(.65,0,.19,1)');
      if(!isProduct){
        animate(incoming,[{transform:'scale(1.14)'},{transform:'scale(1)'}],ms*1.4);
        animate($('p',items[index]),[{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],360);
        return;
      }
      const object=$('.turntable',incoming);
      if(object){
        // Separate the scroll movement from the pointer tilt on the model.
        const start=index===1 ?
          'translate3d(8%,'+(sign*42)+'%,-300px) rotateX('+(-54*sign)+'deg) rotateZ(23deg)' :
          'translate3d(-6%,'+(sign*35)+'%,-210px) rotateY('+(-48*sign)+'deg) rotateZ(-18deg)';
        animate(object,[{transform:start},{transform:'none'}],ms*1.42,'cubic-bezier(.23,.69,.16,1)');
      }else{
        animate($('img',incoming),[{transform:'scale(1.21) translateY('+(sign*6)+'%)'},{transform:'none'}],ms*1.55);
      }
      animate($('.product-info>div',items[index]),[
        {transform:'translateY('+(sign*14)+'px)',opacity:0},
        {transform:'none',opacity:1}
      ],510);
    }
    const read=()=>trackInfo(track,stage);
    function update({distance,start,visible}=read()){
      const progress=clamp(-start/distance);
      if(progress===position)return;
      position=progress;
      const cursor=progress*(items.length-1);
      const index=Math.round(cursor);
      show(index,visible);
      // The end chapters also have time on screen during entry and release.
      const phase=cursor-index;
      frame.style.setProperty('--phase',reduced.matches?'0':phase.toFixed(4));
      items.forEach((item,i)=>{
        const fraction=i===0 ? clamp(cursor*2) :
          i===items.length-1 ? clamp((cursor-i+.5)*2) : clamp(cursor-i+.5);
        item.style.setProperty('--fill',fraction.toFixed(4));
      });
    }
    function seek(index,fromLink=false){
      const info=read();
      // Direct controls should land on the selected panel even if the browser
      // has not pinned the section yet or a touch fling is still settling.
      moveTo(info,index/(items.length-1),true);
      update();
      if(fromLink)controls[index].focus({preventScroll:true});
    }
    swipe(frame,()=>current,items.length,seek);
    items.forEach((item,i)=>{
      (isProduct?controls[i]:item).addEventListener('click',()=>seek(i));
      controls[i].addEventListener('keydown',e=>{
        const next=({'ArrowRight':i+1,'ArrowDown':i+1,'ArrowLeft':i-1,'ArrowUp':i-1})[e.key];
        if(next===undefined||next<0||next>=items.length)return;
        e.preventDefault();
        controls[next].focus({preventScroll:true});
        seek(next);
      });
    });
    reduced.addEventListener('change',()=>{animations.forEach(a=>a.cancel());position=-1;update()});
    return {read,update,seek};
  }
  const sequences=[
    sequence($('#principle-reel'),principles,all('img',gallery),false),
    sequence($('#product-reel'),products,all('.showcase .art'),true)
  ];
  all('[data-product]').forEach(link=>{
    const index=products.findIndex(item=>$('.product-info',item).id===link.dataset.product);
    if(index<0)return;
    link.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      if(location.hash!=='#products')history.pushState(null,'','#products');
      sequences[1].seek(index,true);
    });
  });

  const visual=$('.showcase');
  visual.addEventListener('pointermove',e=>{
    if(reduced.matches||e.pointerType!=='mouse')return;
    const r=visual.getBoundingClientRect();
    visual.style.setProperty('--tiltX',12-24*(e.clientY-r.top)/r.height+'deg');
    visual.style.setProperty('--tiltY',32*(e.clientX-r.left)/r.width-16+'deg');
  });
  visual.addEventListener('pointerleave',()=>{
    visual.style.removeProperty('--tiltX');visual.style.removeProperty('--tiltY');
  });
  const hero=$('.hero'),journey=$('.journey'),cityStage=$('.city-stage');
  const steps=all('.step'),district=$('#district'),demo=$('#demo');
  const pictures=all('#city-alt img'),building=$('.architecture'),partners=$('.partners');
  const finalBay=$('.footer-bay'),finalLane=$('.footer-hero');
  const portrait=matchMedia('(max-aspect-ratio:1/1) and (max-width:1100px)');
  let selectedStep=0,pending=false,lastSection=null,heroPhase=-1,parkPhase=-1;
  function chooseStep(step){
    selectedStep=step;
    steps.forEach((el,i)=>{
      el.classList.toggle('chosen',i===step);
      $('button',el).setAttribute('aria-expanded',String(i===step));
      $('div',el).setAttribute('aria-hidden',String(i!==step));
      pictures[i].classList.toggle('visible',i===step);
    });
  }
  function seekStep(i){
    moveTo(trackInfo(journey,cityStage),[.02,.5,.98][i],true);
    update();
  }
  steps.forEach((el,i)=>$('button',el).addEventListener('click',()=>seekStep(i)));
  swipe(district,()=>selectedStep,steps.length,seekStep);
  let cityProgress=-1;
  let pinned=null,viewportWidth=innerWidth,landscape=innerWidth>innerHeight;
  function update(){
    pending=false;
    // Rotation changes the length and position of every earlier track.
    // Keep the active panel and its scroll fraction without taking over
    // ordinary scroll, browser toolbar changes or soft keyboard resizes.
    const rotated=landscape!==(innerWidth>innerHeight)&&Math.abs(innerWidth-viewportWidth)>36;
    if(rotated&&pinned){
      const state=pinned.index===sequences.length?trackInfo(journey,cityStage):sequences[pinned.index].read();
      moveTo(state,pinned.fraction,true);
    }
    viewportWidth=innerWidth;
    landscape=innerWidth>innerHeight;
    const y=window.scrollY,h=innerHeight;
    const info=trackInfo(journey,cityStage);
    const pos=sequences.map(sequence=>sequence.read());
    const tracks=[...pos,info];
    const index=tracks.findIndex(item=>item.start<=1&&item.start+item.distance>=-1);
    pinned=index<0?null:{index,fraction:clamp(-tracks[index].start/tracks[index].distance)};
    const progress=reduced.matches?0:clamp(y/hero.offsetHeight);
    const atEnd=y+h>=document.documentElement.scrollHeight-2;
    const marker=Math.min(h*.33,220);
    const active=atEnd ? destinations.at(-1) :
      destinations.filter(item=>item.section.getBoundingClientRect().top<=marker).pop() || destinations[0];
    const b=partners.getBoundingClientRect(),f=finalLane.getBoundingClientRect();
    const arrival=reduced.matches?1:clamp((h-f.top)/(f.height*.94));
    // Read geometry before writing styles to avoid repeated page layout.
    header.classList.toggle('scrolled',y>38);
    if(lastSection!==active){
      destinations.forEach(item=>item===active ? item.link.setAttribute('aria-current','location') : item.link.removeAttribute('aria-current'));
      lastSection=active;
    }
    if(progress!==heroPhase){
      const pullout=portrait.matches?clamp((progress-.105)/.53):clamp(progress*1.86);
      hero.style.setProperty('--travel',(-118*pullout**1.65).toFixed(2)+'%');
      hero.style.setProperty('--progress',progress.toFixed(4));
      heroPhase=progress;
    }
    sequences.forEach((sequence,i)=>sequence.update(pos[i]));
    const p=clamp(-info.start/info.distance);
    if(p!==cityProgress){
      const next=p<.28?0:p<.72?1:2;
      if(next!==selectedStep)chooseStep(next);
      const fill=[p/.28,(p-.28)/.44,(p-.72)/.28][next];
      steps[next].style.setProperty('--completion',clamp(fill).toFixed(4));
      district.style.setProperty('--camera',reduced.matches?1:(1.025+p*.145).toFixed(3));
      cityProgress=p;
    }
    if(window.cityView)window.cityView(p,selectedStep,info.visible&&!$('dialog[open]')&&!document.body.classList.contains('menu-open'));
    if(!reduced.matches&&b.top<h+100&&b.bottom>-100){
      const off=(clamp((h-b.top)/(b.height+h))-.5)*12;
      building.style.transform='translateY('+off.toFixed(2)+'%)';
    }else if(reduced.matches)building.style.removeProperty('transform');
    if(parkPhase!==arrival){
      finalBay.style.setProperty('--park',(115*(1-arrival)**2).toFixed(2)+'%');
      parkPhase=arrival;
    }
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(update)}}
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  window.addEventListener('pageshow',schedule);
  document.fonts.ready.then(schedule);
  const resizeObserver=new ResizeObserver(entries=>{
    for(const entry of entries){
      const el=entry.target;
      // A flex item in a min-height hero can have an indefinite block size
      // while the first layout is being calculated. Use the measured bay.
      if(el.classList.contains('lot')){
        if(entry.contentRect.height)el.style.setProperty('--bay-size',Math.round(entry.contentRect.height*.92)+'px');
        continue;
      }
      if(!el.matches('.reel-stage,.city-stage'))continue;
      const base=parseFloat(getComputedStyle(el).minHeight);
      if(!Number.isFinite(base))continue;
      const extra=Math.max(0,Math.ceil(el.offsetHeight-base-1));
      if(extra!==(parseFloat(el.style.getPropertyValue('--extra'))||0))el.style.setProperty('--extra',extra+'px');
    }
    schedule();
  });
  all('.reel-stage,.city-stage,.vision-layout,.welcome,.hero,.hero .lot').forEach(el=>resizeObserver.observe(el));
  window.addEventListener('districtready',schedule);
  reduced.addEventListener('change',()=>{cityProgress=-1;heroPhase=-1;schedule()});
  portrait.addEventListener('change',()=>{heroPhase=-1;schedule()});
  update();

  // The form prepares a draft locally. No addresses or messages are stored.
  const form=$('#email-form'), topic=form.elements.topic, hint=$('.hint',form);
  const recipients=all('.contact-info a[href^="mailto:"]').map(link=>link.textContent);
  const guidance={
    general:['For help with your account, parking or payments.','How can we help?'],
    api:['API integration for real-time parking dashboard analysis.','Which dashboard do you use and what data do you need?'],
    operations:['For automatic fee collection and ticketless parking.','Tell us about your facility and how you collect fees today.'],
    listing:['For listing space with PayBayGo Pass.','Where is the space, how many bays do you have and when are they available?'],
    fleet:['For questions about our upcoming Fleet service.','Tell us about your fleet and your parking needs.'],
    valet:['For questions about our upcoming Valet service.','Tell us about your venue and valet operations.']
  };
  const email=()=>recipients[topic.value==='general'?0:1];
  const emailSubject=()=>'PayBayGo | '+(topic.value==='api'?'API Integration for real-time parking dashboard analysis':$('option[value="'+topic.value+'"]',topic).textContent);
  const emailText=()=>[
    form.elements.body.value.trim(),'',
    form.elements.fromName.value.trim(),
    form.elements.fromEmail.value.trim(),
    form.elements.mobile.value.trim()
  ].join('\r\n');
  function clearStatus(){
    hint.style.whiteSpace='';
    hint.textContent='Review and send the message in your email app.';
  }
  function changeTopic(){
    $('#mail-link').textContent=email();
    $('#mail-link').href='mailto:'+email();
    const [description,example]=guidance[topic.value];
    $('#topic-detail').textContent=description;
    form.elements.body.placeholder=example;
    clearStatus();
  }
  all('[data-topic]').forEach(link=>link.addEventListener('click',()=>{
    topic.value=link.dataset.topic;
    changeTopic();
  }));
  topic.addEventListener('change',changeTopic);
  window.addEventListener('pageshow',changeTopic);
  changeTopic();
  form.addEventListener('input',e=>{e.target.setCustomValidity('');clearStatus()});
  function validEnquiry(){
    for(const field of [form.elements.fromName,form.elements.body]){
      field.setCustomValidity(field.value.trim()?'':'Please fill in this field.');
    }
    const mobile=form.elements.mobile;
    const number=mobile.value.replace(/[\s().-]/g,'');
    mobile.setCustomValidity(/^\+?[0-9]{7,15}$/.test(number)?'':'Please enter a valid mobile number, including your country code if needed.');
    return form.reportValidity();
  }
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(!validEnquiry())return;
    hint.textContent='Send the draft in your email app. If it didn’t open, copy the details and paste them into a new email.';
    location.href='mailto:'+email()+'?subject='+encodeURIComponent(emailSubject())+'&body='+encodeURIComponent(emailText());
  });
  $('#copy-draft').addEventListener('click',async()=>{
    if(!validEnquiry())return;
    const text=[email(),emailSubject(),emailText()].join('\n\n');
    try{
      await navigator.clipboard.writeText(text);
      hint.textContent='Copied. Paste the address, subject and message into your email app.';
    }catch{
      hint.textContent=text;hint.style.whiteSpace='pre-wrap';
      const range=document.createRange();range.selectNodeContents(hint);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
    }
  });
  all('button',form).forEach(el=>el.disabled=false);
  $('footer .stores').innerHTML=$('#download-app .stores').innerHTML;

  // Each position on the timeline is one original frame of the 24 fps master.
  const film=$('.film'), video=$('#trip'), toggle=$('#toggle-play'), audio=$('#toggle-audio');
  const slider=$('#scrubber'), rail=$('.rail'), expand=$('#expand-trip');
  const chapters=all('.chapters button',film), starts=chapters.map(item=>+item.dataset.frame);
  const fps=24, last=Number(slider.max), frame=value=>Math.round(clamp(value/last)*last);
  const cues=[
    [0,   'Drive up to a participating PayBayGo gate.'],
    [87,  'The camera recognises your registered vehicle.'],
    [127, 'You’re checked in. The barrier opens automatically.'],
    [186, 'Drive through to the parking bays.'],
    [249, 'Pull into bay B07. There’s no paper ticket to keep.'],
    [338, 'Your parking session stays active while you’re away.'],
    [396, 'In this example, one hour in B07 costs ₹40.'],
    [477, '₹40 paid from your wallet. Receipt saved.'],
    [525, 'The exit barrier opens. You’re ready to go.'],
    [612, 'Drive in. Park smart.']
  ];
  const currentIndex=(list,value)=>{
    let i=list.length-1;
    while(i>0&&list[i]>value)i--;
    return i;
  };
  const times=cues.map(cue=>cue[0]);
  for(const start of starts.slice(1)){
    const tick=document.createElement('b');
    tick.style.left=start/last*100+'%';
    rail.append(tick);
  }
  const icon=(button,id,label)=>{
    $('use',button).setAttribute('href','#'+id);
    button.setAttribute('aria-label',label);
    button.title=label;
  };
  let shown=-1, segment=-1, line=-1, desired=0, cursor=0, queued=null;
  let transport=0, glide=0, lastTick=0, drag=null;
  function state(){
    const done=video.ended||video.paused&&shown===last;
    if(done)icon(toggle,'replay','Replay demo');
    else if(video.paused)icon(toggle,'play','Play demo');
    else icon(toggle,'pause','Pause demo');
  }
  function draw(at){
    if(at===shown)return;
    const fromEnd=shown===last;
    shown=at;
    slider.value=String(at);
    slider.parentElement.style.setProperty('--progress',at/last*100+'%');
    const stamp='00:'+String(at===last?28:Math.floor(at/fps)).padStart(2,'0');
    $('#time-now').textContent=stamp;
    $('#frame-count').textContent=String(at+1).padStart(3,'0')+' / '+(last+1);
    const index=currentIndex(starts,at);
    if(index!==segment){
      chapters[segment]?.removeAttribute('aria-current');
      chapters[index].setAttribute('aria-current','step');
      segment=index;
    }
    const cue=currentIndex(times,at);
    if(cue!==line){
      $('#trip-caption').textContent=cues[cue][1];
      line=cue;
    }
    slider.setAttribute('aria-valuetext',chapters[index].textContent+', frame '+(at+1)+' of '+(last+1));
    if(at===last||fromEnd)state();
  }
  function stopMotion(){
    cancelAnimationFrame(glide);glide=0;
    cancelAnimationFrame(transport);transport=0;
  }
  // Seek to the inside of each frame to avoid rounding down at a time boundary.
  // One pending decode at a time keeps a rapid scroll from starving the decoder.
  function flush(){
    if(queued===null||!demo.open||video.readyState<1||video.seeking)return;
    const at=queued;queued=null;
    video.currentTime=(at+.28)/fps;
  }
  function seek(at){
    draw(at);queued=at;flush();
  }
  video.addEventListener('loadedmetadata',flush);
  video.addEventListener('seeked',flush);
  video.addEventListener('canplay',flush);
  function follow(){
    transport=0;
    if(!demo.open||video.paused)return;
    if(queued===null&&!video.seeking){
      desired=cursor=frame(Math.floor(video.currentTime*fps+.0001));
      draw(cursor);
    }
    transport=requestAnimationFrame(follow);
  }
  function pause(){
    stopMotion();
    video.pause();
    state();
  }
  function play(){
    stopMotion();
    if(shown===last||video.ended){
      desired=cursor=0;
      seek(0);
    }
    video.play().catch(()=>{if(demo.open)state()});
  }
  function toggleFilm(){
    if(video.paused)play();else pause();
  }
  function jump(value,keepPlaying=false){
    const resume=keepPlaying&&!video.paused;
    if(!resume)pause();
    else{cancelAnimationFrame(glide);glide=0}
    desired=cursor=frame(value);
    seek(desired);state();
  }
  function drift(now){
    const dt=Math.max(1,Math.min(50,now-lastTick));lastTick=now;
    cursor+=(desired-cursor)*(1-Math.exp(-dt/61));
    if(Math.abs(desired-cursor)<.35)cursor=desired;
    if(frame(cursor)!==shown)seek(frame(cursor));
    glide=cursor===desired?0:requestAnimationFrame(drift);
  }
  function scrollFrames(e){
    if(!demo.open||e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    const delta=Math.abs(e.deltaY)>=Math.abs(e.deltaX)?e.deltaY:e.deltaX;
    if(!delta)return;
    const pixels=delta*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
    if(!video.paused)pause();
    desired=last*clamp((desired+pixels/4.25)/last);
    if(reduced.matches){
      cursor=desired;
      if(frame(cursor)!==shown)seek(frame(cursor));
    }else if(!glide){
      lastTick=performance.now()-10;glide=requestAnimationFrame(drift);
    }
  }
  video.addEventListener('play',()=>{
    if(!demo.open){video.pause();return}
    state();
    if(!transport)transport=requestAnimationFrame(follow);
  });
  video.addEventListener('pause',state);
  video.addEventListener('ended',()=>{
    if(!demo.open)return;
    stopMotion();desired=cursor=last;draw(last);state();
  });
  video.addEventListener('error',()=>{$('.film-error').hidden=false});
  $('#retry-trip').addEventListener('click',()=>{
    $('.film-error').hidden=true;
    queued=null;video.load();jump(0);play();
  });
  toggle.addEventListener('click',toggleFilm);
  audio.addEventListener('click',()=>{video.muted=!video.muted});
  function audioState(){
    if(video.muted)icon(audio,'muted','Unmute demo');
    else icon(audio,'sound','Mute demo');
  }
  video.addEventListener('volumechange',audioState);
  slider.addEventListener('input',()=>jump(slider.valueAsNumber));
  chapters.forEach((button,i)=>button.addEventListener('click',()=>jump(starts[i],true)));

  video.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,base:shown,moved:false};
    video.setPointerCapture(e.pointerId);
  });
  video.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const x=e.clientX-drag.x,y=drag.y-e.clientY;
    if(!drag.moved){
      if(Math.max(Math.abs(x),Math.abs(y))<5)return;
      drag.moved=true;drag.horizontal=Math.abs(x)>=Math.abs(y);
    }
    const distance=drag.horizontal?x/video.clientWidth:y/Math.max(600,video.clientHeight*2.35);
    jump(drag.base+distance*last);
  });
  video.addEventListener('pointerup',e=>{
    if(drag?.id===e.pointerId&&!drag.moved)toggleFilm();
    drag=null;
  });
  video.addEventListener('lostpointercapture',()=>{drag=null});
  video.addEventListener('pointercancel',()=>{drag=null});
  // Some embedded browsers reject the Fullscreen API. In those browsers the
  // same control expands the dialog within its own viewport.
  const wide=()=>demo.classList.contains('wide');
  function expansionState(){
    if(document.fullscreenElement===film||wide())icon(expand,'shrink','Exit fullscreen');
    else icon(expand,'expand','Enter fullscreen');
  }
  expand.hidden=false;
  expand.addEventListener('click',async()=>{
    if(wide()){
      demo.classList.remove('wide');
    }else if(document.fullscreenElement===film){
      await document.exitFullscreen().catch(()=>{});
    }else{
      try{
        if(document.fullscreenEnabled&&film.requestFullscreen)await film.requestFullscreen();
        else if(video.webkitEnterFullscreen)video.webkitEnterFullscreen();
        else demo.classList.add('wide');
      }catch{demo.classList.add('wide')}
    }
    expansionState();
  });
  document.addEventListener('fullscreenchange',expansionState);
  demo.addEventListener('cancel',e=>{
    if(wide()){
      e.preventDefault();
      demo.classList.remove('wide');
      expansionState();
    }
  });
  demo.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    switch(e.key){
      case 'ArrowLeft':case 'ArrowRight':jump(shown+(e.key==='ArrowLeft'?-1:1));break;
      case 'ArrowUp':case 'ArrowDown':jump(shown+(e.key==='ArrowDown'?12:-12));break;
      case 'Home':jump(0);break;
      case 'End':jump(last);break;
      case 'PageUp':jump(starts[Math.max(0,segment-1)]);break;
      case 'PageDown':jump(starts[segment+1]??last);break;
      case ' ':
        if(e.target.closest('button')&&e.target.closest('button')!==toggle)return;
        toggleFilm();break;
      case 'k':toggleFilm();break;
      case 'm':audio.click();break;
      case 'f':if(!expand.hidden)expand.click();break;
      default:return;
    }
    e.preventDefault();
  });
  function startFilm(){
    window.addEventListener('wheel',scrollFrames,{passive:false});
    video.muted=true;audioState();
    video.preload='auto';
    if(video.readyState<1)video.load();
    jump(0);
    if(!reduced.matches)play();
  }
  demo.addEventListener('close',()=>{
    window.removeEventListener('wheel',scrollFrames);
    pause();queued=null;drag=null;
    demo.classList.remove('wide');
    expansionState();
    if(document.fullscreenElement===film)document.exitFullscreen().catch(()=>{});
    if(location.hash==='#demo')history.replaceState(null,'',location.pathname+location.search);
  });

  all('[data-open]').forEach(btn=>btn.addEventListener('click',()=>{
    const modal=document.getElementById(btn.dataset.open);
    if(document.body.classList.contains('menu-open'))menuToggle.focus({preventScroll:true});
    showMenu(false);
    modal.showModal();schedule();
    if(modal===demo)startFilm();
  }));
  all('dialog').forEach(modal=>{
    modal.addEventListener('close',schedule);
    $('.dismiss',modal).addEventListener('click',()=>modal.close());
    modal.addEventListener('click',e=>{
      if(e.target!==modal)return;
      const rect=modal.getBoundingClientRect();
      if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom) modal.close();
    });
  });
  function openFromLink(){
    if(location.hash==='#demo'&&!document.querySelector('dialog[open]'))$('[data-open="demo"]').click();
  }
  window.addEventListener('hashchange',openFromLink);
  openFromLink();
})();
