(() => {
'use strict';
if (window.StudioSoundCloudPlayer) return;
const config=window.StudioSoundCloudConfig;
if (!config || !config.playlist) return;
const icons={
play:'<path d="m9 5 11 7-11 7Z" fill="currentColor" stroke="none"/>',
pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
prev:'<path d="M5 5v14m14-14L7 12l12 7Z"/>',
next:'<path d="M19 5v14M5 5l12 7-12 7Z"/>',
stop:'<rect x="6" y="6" width="12" height="12" fill="currentColor" stroke="none"/>',
small:'<rect x="7" y="8" width="10" height="8" rx="1"/>',
bar:'<rect x="3" y="9" width="18" height="6" rx="1"/>',
large:'<rect x="3" y="4" width="18" height="16" rx="1"/>',
wave:'<path d="M3 10v4m4-7v10m5-14v18m5-14v10m4-7v4"/>',
camera:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
tracks:'<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>',
max:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>',
dock:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 14h9m-9 0v7"/>',
float:'<rect x="3" y="8" width="13" height="13" rx="2"/><path d="M13 3h8v8m0-8-9 9"/>',
drag:'<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
close:'<path d="m6 6 12 12M18 6 6 18"/>',
broadcast:'<circle class="ssc-broadcast-dot" cx="12" cy="12" r="2" fill="currentColor" stroke="none"/><path class="ssc-broadcast-wave ssc-broadcast-inner" d="M8 8a5.7 5.7 0 0 0 0 8m8-8a5.7 5.7 0 0 1 0 8"/><path class="ssc-broadcast-wave ssc-broadcast-outer" d="M4.5 4.5a10.6 10.6 0 0 0 0 15m15-15a10.6 10.6 0 0 1 0 15"/>',
muted:'<path d="M4 9h4l5-4v14l-5-4H4Z"/><path d="m17 9 5 6m0-6-5 6"/>',
volume:'<path d="M4 9h4l5-4v14l-5-4H4Zm12-1c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/>'
};
const iconAssetBase=new URL('assets/',document.currentScript.src);
const suppliedIcon=name=>'<img alt="" aria-hidden="true" width="17" height="17" src="'+new URL(name+'.svg',iconAssetBase).href+'">';
const svg=name=>name==='art'||name==='response'?suppliedIcon(name==='art'?'art':'wave'):'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
const button=(cls,label,icon,disabled=false)=>'<button type="button" class="'+cls+'" aria-label="'+label+'" title="'+label+'"'+(disabled?' disabled':'')+'>'+svg(icon)+'</button>';
let widget=null,iframe=null,ready=false,playing=false,loading=false,stopped=false,timer=null,startRequested=false;
let opened=false,trackRead=0;
let size='small',compact=true,docked=true,drag=null,soundsCount=0,currentIndex=0,duration=0,muted=false,lastVolume=60;
const root=document.createElement('aside');
root.id='studio-soundcloud'; root.hidden=true; root.className='ssc-small ssc-compact ssc-docked ssc-custom-waveform';
root.setAttribute('aria-label','Musica Universalis™');root.setAttribute('data-mu-version','1.19.26');
root.innerHTML='<div class="ssc-top">'+'<button type="button" class="ssc-dock ssc-header-logo" aria-label="Show MU logo in expanded view" aria-pressed="false" aria-controls="mu-artwork-stage"></button>'+button('ssc-drag','Drag player; arrow keys move it','drag')+
'<a class="ssc-mini-title" target="_blank" rel="noopener noreferrer"><span class="ssc-marquee-track"><span class="ssc-marquee-text"></span><span class="ssc-marquee-copy" aria-hidden="true"></span></span></a><a class="ssc-brand" target="_blank" rel="noopener noreferrer"><span class="mu-wordmark">Musica Universalis™</span><span class="mu-provider"> · SoundCloud</span></a><div class="ssc-window">'+
'<div class="ssc-sizes" role="group" aria-label="Player size">'+button('ssc-size-small','Controls only','small')+button('ssc-size-bar','Wide mini player','bar')+button('ssc-size-large','Expanded player','large')+'</div>'+button('ssc-close','Hide player; keep music playing','close')+'<span class="ssc-window-divider" aria-hidden="true"></span>'+'</div></div>'+
'<div class="ssc-cover"><img class="ssc-cover-image" alt=""><div class="ssc-cover-copy"><h2 class="ssc-cover-title"></h2><a class="ssc-cover-link" target="_blank" rel="noopener noreferrer"></a></div></div><div class="ssc-controls"><div class="ssc-transport">'+button('ssc-prev','Previous track','prev',true)+
button('ssc-play','Play playlist','play')+button('ssc-next','Next track','next',true)+button('ssc-stop','Stop and rewind current track','stop',true)+'</div>'+
'<div class="ssc-track"><a class="ssc-title" target="_blank" rel="noopener noreferrer"></a><div class="ssc-timeline"><span class="ssc-elapsed">0:00</span><a class="ssc-publisher" target="_blank" rel="noopener noreferrer"></a><span aria-hidden="true">/</span><span class="ssc-duration">0:00</span></div></div>'+
'<div class="ssc-volume-group">'+button('ssc-toggle-tracks','Show playlist tracks','tracks')+button('mu-artwork-toggle','Artwork options','art')+button('mu-camera-toggle','Camera particles','camera')+button('mu-audio-toggle','Audio response','response')+button('ssc-toggle-waveform','Hide waveform','wave')+button('ssc-mute','Mute','volume',true)+'<input class="ssc-volume mu-slider" type="range" min="0" max="100" step="10" value="60" aria-label="Volume" disabled></div></div>'+
'<div class="ssc-bottom"><p class="ssc-status" role="status" aria-live="polite">Press Play to listen.</p><small class="mu-version">MU v1.19.26</small>'+'</div><div class="ssc-waveform" id="ssc-waveform"></div><section class="ssc-playlist"></section><div class="ssc-embed" id="ssc-embed"><p class="ssc-embed-help">Press Play to load the SoundCloud waveform.</p></div>';
const q=s=>root.querySelector(s), title=q('.ssc-title'),play=q('.ssc-play'),prev=q('.ssc-prev'),next=q('.ssc-next'),stop=q('.ssc-stop'),sizeButtons={small:q('.ssc-size-small'),bar:q('.ssc-size-bar'),large:q('.ssc-size-large')},dock=q('.ssc-dock'),handle=q('.ssc-drag'),status=q('.ssc-status'),close=q('.ssc-close'),volume=q('.ssc-volume'),mute=q('.ssc-mute');
const headerOrbit=window.MUOrbitLauncher?.create(dock);headerOrbit?.visible(false);
const profiles=window.MU_IISA_PROFILES||[];
const accentProfile=profiles[Math.floor(Math.random()*profiles.length)];
const accentPalette=accentProfile?.canonicalParameters.palette||[];
const accent=accentPalette.reduce((first,colour)=>!first||colour.weight>first.weight?colour:first,null)?.hex||'#dce6ef';
const blocks=accentPalette.length?Array.from({length:8},(_,index)=>accentPalette[Math.floor(index*accentPalette.length/8)].hex):[accent];
root.dataset.muAccentProfile=accentProfile?.name||'';
root.style.setProperty('--ssc-accent',accent);
const waveform=window.StudioSoundCloudWaveform?.create(q('.ssc-waveform'),ms=>{if(ready)widget.seekTo(ms);},blocks);
if(!waveform)root.classList.remove('ssc-custom-waveform');
const responseToggle=q('.mu-audio-toggle');
responseToggle.setAttribute('aria-controls','mu-audio-sources');
responseToggle.setAttribute('aria-expanded','false');
const responsePanel=document.createElement('section');
responsePanel.id='mu-audio-sources';
responsePanel.className='mu-audio-sources';
responsePanel.hidden=true;
responsePanel.setAttribute('aria-label','Audio displacement sources');
responsePanel.innerHTML=`
 <div class="mu-audio-source"><label><input type="checkbox" data-mu-music> Soundwaves</label>
 <meter data-mu-music-level min="0" max="1" value="0" aria-label="Soundwave level"></meter>
 <label>Strength <input data-mu-music-strength class="mu-slider" type="range" min="0" max="1" step=".1" value=".7" aria-label="Soundwave displacement strength"></label></div>
 <div class="mu-audio-source"><label><input type="checkbox" data-mu-mic> Microphone</label>
 <meter data-mu-mic-level min="0" max="1" value="0" aria-label="Microphone level"></meter>
 <label>Strength <input data-mu-mic-strength class="mu-slider" type="range" min="0" max="1" step=".1" value=".7" aria-label="Microphone displacement strength"></label></div>
 <p data-mu-audio-status role="status"></p>`;
q('.ssc-controls').after(responsePanel);
const audioResponse=window.MUAudioResponse?.create(responseToggle,responsePanel,waveform,()=>muted?0:lastVolume/100,suppliedIcon('wave'));
if(!audioResponse)responseToggle.hidden=true;

const playlist=window.StudioSoundCloudPlaylist?.create(q('.ssc-playlist'),index=>{
 if(!ready||index<0||index>=soundsCount)return;stopped=false;startRequested=true;widget.skip(index);widget.play();updateTrack();
});
const presentation=window.StudioSoundCloudPresentation?.create(root,config,()=>setMode('large'),()=>updateGutters());
const ambience=window.StudioSoundCloudAmbience?.create(root,config.artwork||{});
let camera;
const visuals=window.MUVisuals?.create(root,hiddenArt=>{ambience?.visible(opened&&!hiddenArt);dock.setAttribute('aria-pressed',String(visuals?.isLogo()));dock.setAttribute('aria-label',visuals?.isLogo()?'Show artwork in expanded view':'Show MU logo in expanded view');},()=>setMode('large'),()=>camera?.stop(),palette=>camera?.setPalette(palette));
if(!visuals)q('.mu-artwork-toggle').hidden=true;
const cameraToggle=q('.mu-camera-toggle');
camera=window.MUCameraParticles?.create(root,cameraToggle,()=>setMode('large'),active=>{
 visuals?.syncPalette();
 visuals?.visible(opened&&!compact&&!active);
});
if(!camera)cameraToggle.hidden=true;
else camera.setPalette(visuals?.cameraPalette());
const toggleWaveform=q('.ssc-toggle-waveform');
toggleWaveform.setAttribute('aria-controls','ssc-waveform');toggleWaveform.setAttribute('aria-expanded','true');toggleWaveform.setAttribute('aria-pressed','true');
toggleWaveform.addEventListener('click',()=>{const hidden=root.classList.toggle('ssc-hide-waveform');q('.ssc-waveform').hidden=hidden;toggleWaveform.setAttribute('aria-expanded',String(!hidden));toggleWaveform.setAttribute('aria-pressed',String(!hidden));label(toggleWaveform,hidden?'Show waveform':'Hide waveform');if(docked)positionDock();});
const toggleTracks=q('.ssc-toggle-tracks');toggleTracks.setAttribute('aria-expanded','false');
const updateListButton=()=>{const show=size==='large'?!root.classList.contains('ssc-hide-tracks'):root.classList.contains('ssc-show-tracks');toggleTracks.setAttribute('aria-expanded',String(show));label(toggleTracks,show?'Hide playlist tracks':'Show playlist tracks');};
toggleTracks.addEventListener('click',()=>{if(size==='large')root.classList.toggle('ssc-hide-tracks');else root.classList.toggle('ssc-show-tracks');updateListButton();if(docked)positionDock();});
const launcher=document.createElement('div');
launcher.type='button';launcher.className='ssc-launcher ssc-launcher-fallback';
launcher.setAttribute('aria-controls','studio-soundcloud');launcher.setAttribute('aria-expanded','false');
launcher.setAttribute('aria-label','Open Musica Universalis music player');launcher.title='Open music player';
launcher.innerHTML='<button type="button" class="ssc-launcher-open" aria-label="Open Musica Universalis music player" aria-controls="studio-soundcloud" aria-expanded="false"></button><span class="ssc-orbit-host" aria-hidden="true"></span><span class="studio-reader-caption ssc-launcher-label"><span>Musica</span><span>Universalis<sup>™</sup></span></span><button type="button" class="ssc-orbit-toggle" aria-label="Play music" aria-pressed="false"></button>';
const launcherOrbit=window.MUOrbitLauncher?.create(launcher.querySelector('.ssc-orbit-host'));
const launcherToggle=launcher.querySelector('.ssc-orbit-toggle'),launcherOpen=launcher.querySelector('.ssc-launcher-open');
launcherToggle.innerHTML=svg('play');
launcherToggle.addEventListener('click',event=>{event.stopPropagation();play.click();});

const miniTitle=q('.ssc-mini-title'),marquee=q('.ssc-marquee-track'),marqueeText=q('.ssc-marquee-text'),marqueeCopy=q('.ssc-marquee-copy');
const refreshMarquee=()=>{
 const width=marqueeText.scrollWidth||0,available=miniTitle.clientWidth||0;
 const overflow=size==='small'&&available>0&&width>available;
 miniTitle.classList.toggle('ssc-scrolling',overflow);
 root.style.setProperty('--ssc-marquee-distance',(width+24)+'px');
 root.style.setProperty('--ssc-marquee-duration',Math.max(10,(width+24)/28)+'s');
};
const setTrackTitle=(name,url)=>{
 title.textContent=name;title.href=url;
 const marqueeLabel=name+' · Musica Universalis™ · SoundCloud';
 miniTitle.href=config.profile;miniTitle.title=marqueeLabel;miniTitle.setAttribute('aria-label',marqueeLabel);
 for(const node of [marqueeText,marqueeCopy]){node.textContent=name+' · ';const brand=document.createElement('span');brand.className='mu-wordmark';brand.textContent='Musica Universalis™';node.appendChild(brand);const provider=document.createElement('span');provider.className='mu-provider';provider.textContent=' · SoundCloud';node.appendChild(provider);}refreshMarquee();
};
q('.ssc-brand').href=config.profile;setTrackTitle(config.title||'Studio mixes',config.profile);
const label=(el,text)=>{el.setAttribute('aria-label',text);el.title=text;};
const time=ms=>{const s=Math.floor(Math.max(0,ms||0)/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const place=(x,y)=>{
 const r=root.getBoundingClientRect();
 root.style.left=clamp(x,8,Math.max(8,window.innerWidth-r.width-8))+'px';
 root.style.top=clamp(y,8,Math.max(8,window.innerHeight-r.height-8))+'px';
 root.style.right='auto';root.style.bottom='auto';
};
const keepVisible=()=>{if(opened&&!docked&&!presentation?.isActive()){const r=root.getBoundingClientRect();place(r.left,r.top);}};
const setMode=value=>{
 const selected=value===true?'bar':value===false?'large':value;
 if(!['small','bar','large'].includes(selected))return;
 size=selected;compact=size!=='large';
 if(size!=='large'){camera?.stop();if(presentation?.isActive())presentation.exit();}
 if(size==='large')presentation?.loadArtwork();
 root.classList.toggle('ssc-small',size==='small');
 root.classList.toggle('ssc-bar-size',size==='bar');
 root.classList.toggle('ssc-compact',compact);
 root.classList.toggle('ssc-expanded',!compact);
 visuals?.visible(opened&&!compact);
 Object.entries(sizeButtons).forEach(([key,el])=>{
  el.setAttribute('aria-pressed',String(key===size));
  el.setAttribute('aria-controls','ssc-embed');
 });
 presentation?.updateButton(size==='large');updateListButton();
 keepVisible();refreshMarquee();if(docked)positionDock();
};
const setDock=value=>{
 const r=root.getBoundingClientRect();docked=value;
 root.classList.toggle('ssc-docked',docked);root.classList.toggle('ssc-floating',!docked);
 dock.hidden=false;handle.hidden=false;
 if(docked){positionDock();}
 else place(r.left,r.top);
};
const paint=value=>{
 playing=value;audioResponse?.playback(value);headerOrbit?.play(value);visuals?.play(value);launcherToggle.innerHTML=svg(value?'pause':'play');launcherToggle.setAttribute('aria-label',value?'Pause music':'Play music');launcherToggle.setAttribute('aria-pressed',String(value));launcherOrbit?.play(value);ambience?.play(value);launcher.classList.toggle('ssc-playing',value);launcher.setAttribute('data-playing',String(value));launcher.setAttribute('aria-label',(opened?'Hide':'Open')+' Musica Universalis music player'+(value?' — music playing':''));play.innerHTML=svg(value?'pause':'play');label(play,value?'Pause':'Play');
 play.setAttribute('aria-pressed',String(value));status.textContent=value?'Playing':stopped?'Stopped · rewound to start':'Paused';
};
const updateTrack=()=>{
 if(!ready)return;const request=++trackRead;
 widget.getCurrentSound(sound=>{
  if(request!==trackRead||!sound)return; setTrackTitle(sound.title||config.title,sound.permalink_url||config.profile);
  duration=Number(sound.duration)||0;q('.ssc-duration').textContent=time(duration);
  if(waveform)waveform.track(sound);
  const publisher=q('.ssc-publisher');publisher.textContent=sound.user?.username||'';publisher.href=sound.user?.permalink_url||sound.permalink_url||config.profile;
 });
 widget.getCurrentSoundIndex(i=>{if(request!==trackRead)return;currentIndex=i;if(playlist)playlist.setCurrent(i);prev.disabled=i<=0;next.disabled=soundsCount>0&&i>=soundsCount-1;});
};
const fail=message=>{audioResponse?.playback(false);root.classList.add('ssc-native-fallback');clearTimeout(timer);loading=false;status.textContent=message;setMode(false);};
const connect=()=>{
 if(!iframe||widget||!window.SC||!window.SC.Widget)return;
 widget=window.SC.Widget(iframe);const E=window.SC.Widget.Events;
 widget.bind(E.READY,()=>{
  clearTimeout(timer);root.classList.remove('ssc-native-fallback');ready=true;loading=false;play.disabled=false;stop.disabled=false;volume.disabled=false;mute.disabled=false;
  widget.setVolume(lastVolume);widget.getSounds(list=>{const sounds=Array.isArray(list)?list:[];soundsCount=sounds.length;if(playlist)playlist.setTracks(sounds);updateTrack();});
  label(play,playing?'Pause':'Play');
  if(startRequested&&!playing){
   status.textContent='Starting playback…';
   widget.play();
   setTimeout(()=>{
    if(startRequested&&!playing)status.textContent='Press Play again if your browser blocked playback.';
   },1800);
  }
 });
 widget.bind(E.PLAY,()=>{startRequested=false;stopped=false;paint(true);updateTrack();});
 widget.bind(E.PAUSE,()=>paint(false));
 widget.bind(E.FINISH,()=>{paint(false);updateTrack();});
 widget.bind(E.PLAY_PROGRESS,event=>{
  q('.ssc-elapsed').textContent=time(event.currentPosition);if(waveform)waveform.progress(event.currentPosition);audioResponse?.progress(event.currentPosition);
 });
 widget.bind(E.SEEK,event=>{q('.ssc-elapsed').textContent=time(event.currentPosition);if(waveform)waveform.progress(event.currentPosition);audioResponse?.progress(event.currentPosition);});
 widget.bind(E.ERROR,()=>fail('SoundCloud could not load this selection. See its player below.'));
};
const initialise=()=>{
 if(iframe||loading)return;
 startRequested=true;loading=true;play.disabled=true;label(play,'Loading SoundCloud');status.textContent='Loading SoundCloud…';
 iframe=document.createElement('iframe');iframe.id='ssc-widget';iframe.title='Emgrafica SoundCloud playlist';iframe.allow='autoplay; encrypted-media';iframe.setAttribute('scrolling','no');
 const params=new URLSearchParams({url:config.playlist,auto_play:'true',visual:'false',show_artwork:'true',show_user:'true',sharing:'true',show_comments:'false',show_reposts:'false',single_active:'true',color:accent});
 iframe.src='https://w.soundcloud.com/player/?'+params.toString();q('.ssc-embed').textContent='';q('.ssc-embed').appendChild(iframe);
 timer=setTimeout(()=>fail('Use the SoundCloud controls below if playback controls are unavailable.'),20000);
 if(window.SC&&window.SC.Widget)connect();
 else{
  let api=document.getElementById('ssc-widget-api');
  if(!api){api=document.createElement('script');api.id='ssc-widget-api';api.src='https://w.soundcloud.com/player/api.js';api.async=true;
   api.addEventListener('load',connect,{once:true});api.addEventListener('error',()=>fail('Custom controls unavailable. Use the SoundCloud player below.'),{once:true});document.head.appendChild(api);
  }else api.addEventListener('load',connect,{once:true});
 }
};
play.addEventListener('click',()=>{
 if(!iframe){initialise();return;}if(!ready){setMode(false);return;}
 if(playing){startRequested=false;widget.pause();}else{startRequested=true;stopped=false;widget.play();status.textContent='Starting playback. Maximise for SoundCloud controls if silent.';}
});
stop.addEventListener('click',()=>{
 if(!ready)return;startRequested=false;stopped=true;widget.pause();widget.seekTo(0);q('.ssc-elapsed').textContent='0:00';if(waveform)waveform.progress(0);paint(false);
});
prev.addEventListener('click',()=>{if(ready){stopped=false;widget.prev();updateTrack();}});
next.addEventListener('click',()=>{if(ready){stopped=false;widget.next();updateTrack();}});
const paintMute=()=>{mute.innerHTML=svg(muted?'muted':'volume');label(mute,muted?'Unmute':'Mute');mute.setAttribute('aria-pressed',String(muted));volume.value=String(muted?0:lastVolume);};
volume.addEventListener('input',()=>{if(ready){const level=Number(volume.value);if(level>0)lastVolume=level;muted=level===0;widget.setVolume(level);paintMute();}});
mute.addEventListener('click',()=>{if(!ready)return;muted=!muted;widget.setVolume(muted?0:lastVolume||60);paintMute();});
paintMute();
Object.entries(sizeButtons).forEach(([key,el])=>el.addEventListener('click',()=>{
 if(key==='large'&&size==='large'&&presentation){setDock(true);presentation.toggle();return;}
 setMode(key);setDock(true);
}));dock.addEventListener('click',()=>{setMode('large');visuals?.toggleLogo();if(docked)positionDock();});
handle.addEventListener('pointerdown',event=>{
 if(presentation?.isActive()||event.button!==0)return;event.preventDefault();setDock(false);
 const r=root.getBoundingClientRect();drag={id:event.pointerId,dx:event.clientX-r.left,dy:event.clientY-r.top};
 handle.setPointerCapture(event.pointerId);root.classList.add('ssc-dragging');
});
handle.addEventListener('pointermove',event=>{if(drag&&drag.id===event.pointerId)place(event.clientX-drag.dx,event.clientY-drag.dy);});
const endDrag=()=>{drag=null;root.classList.remove('ssc-dragging');};
handle.addEventListener('pointerup',endDrag);handle.addEventListener('pointercancel',endDrag);handle.addEventListener('lostpointercapture',endDrag);
handle.addEventListener('keydown',event=>{
 const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
 if(presentation?.isActive()||!directions[event.key])return;event.preventDefault();if(docked)setDock(false);
 const r=root.getBoundingClientRect(),step=event.shiftKey?40:10,d=directions[event.key];place(r.left+d[0]*step,r.top+d[1]*step);
});
const openPlayer=()=>{
 opened=true;root.hidden=false;headerOrbit?.visible(true);ambience?.visible(!visuals?.hidesArtwork());visuals?.visible(size==='large');launcher.setAttribute('aria-expanded','true');launcherOpen.setAttribute('aria-expanded','true');launcherOpen.setAttribute('aria-label','Hide Musica Universalis music player');
 launcher.setAttribute('aria-label','Hide Musica Universalis music player'+(playing?' — music playing':''));
 updateGutters();if(docked)positionDock();else keepVisible();refreshMarquee();
};
const hidePlayer=()=>{
 if(presentation?.isActive())presentation.exit();
 opened=false;camera?.stop();root.hidden=true;headerOrbit?.visible(false);ambience?.visible(false);visuals?.visible(false);launcher.setAttribute('aria-expanded','false');launcherOpen.setAttribute('aria-expanded','false');launcherOpen.setAttribute('aria-label','Open Musica Universalis music player');
 // Closing is a visibility operation: do not pause, seek, unload, reparent or recreate the widget.
 launcher.setAttribute('aria-label','Open Musica Universalis music player'+(playing?' — music playing':''));
 launcherOpen.focus({preventScroll:true});
};
launcherOpen.addEventListener('click',event=>{event.stopPropagation();opened?hidePlayer():openPlayer();});
close.addEventListener('click',hidePlayer);
root.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();if(presentation?.isActive())presentation.exit();else hidePlayer();}});
const mountLauncher=()=>{
 launcher.classList.add('ssc-launcher-fallback');
 if(launcher.parentNode!==document.body)document.body.appendChild(launcher);
};
const positionLauncher=()=>{
 const exact=document.querySelector('[data-mu-footer-divider]')||document.querySelector('#content_0a384f23d .spacer');
 const candidates=Array.from(document.querySelectorAll('#content-holder .spacer'));
 const boundary=exact||candidates.filter(e=>{const section=e.closest('smp-section, footer');return section&&/Copyright|Contact the studio/i.test(section.textContent);}).pop();
 const toolbar=document.querySelector('#wpadminbar');
 const toolbarRect=toolbar?.getBoundingClientRect();
 const toolbarAtBottom=toolbarRect&&toolbarRect.width>0&&toolbarRect.height>0&&toolbarRect.bottom>=window.innerHeight-1&&toolbarRect.top>window.innerHeight/2&&window.getComputedStyle(toolbar).position==='fixed';
 const clearance=toolbarAtBottom?window.innerHeight-toolbarRect.top+12:16;
 let center=null;
 if(boundary){const section=boundary.closest('smp-section,footer');const controls=section?.querySelector('[data-mu-footer-controls]');const socials=section?.querySelector('.ap-studio-socials')||section?.querySelector('smp-subrow:has(.socialprofiles)')||section?.querySelector('.socialprofiles');
  if(controls){const r=controls.getBoundingClientRect();center=r.top+r.height/2;}
  else if(socials){center=(socials.getBoundingClientRect().bottom+boundary.getBoundingClientRect().top)/2;center=Math.min(center,boundary.getBoundingClientRect().top-40);}
  else center=boundary.getBoundingClientRect().top-40;
 }
 const bottom=center===null?clearance:Math.max(clearance,window.innerHeight-center-32);
 const backToTop=document.querySelector('.back-to-top');if(backToTop){backToTop.style.setProperty('--mu-footer-arrow-bottom',(bottom+10)+'px');backToTop.style.setProperty('--mu-footer-gutter',(Number.parseFloat(launcher.style.getPropertyValue('--ssc-site-gutter'))||32)+'px');}
 
 launcher.style.setProperty('--mu-launcher-bottom',bottom+'px');
};
const positionDock=()=>{
 if(!docked||!opened||presentation?.isActive())return;
 const gutter=Number.parseFloat(root.style.getPropertyValue('--ssc-site-gutter'))||16;
 const r=root.getBoundingClientRect(),anchor=launcher.getBoundingClientRect();
 const shown=anchor.width>0&&anchor.height>0&&anchor.top>=0&&anchor.bottom<=window.innerHeight;
 const left=shown?anchor.left:gutter;
 root.style.left=clamp(left,8,Math.max(8,window.innerWidth-r.width-8))+'px';root.style.right='auto';
 root.style.top='';root.style.bottom='max('+Math.min(window.innerHeight-anchor.top+16,Math.max(16,window.innerHeight-r.height-8))+'px, env(safe-area-inset-bottom))';
};
const updateGutters=()=>{
 const header=document.querySelector('#row-navbar-top smp-nav-content[data-module="link"] a, .ap-nav .ap-brand');
 const footer=Array.from(document.querySelectorAll('p')).find(e=>!root.contains(e)&&e.textContent.includes('Copyright')&&e.getBoundingClientRect().width>0);
 const lefts=[header,footer].filter(Boolean).map(e=>e.getBoundingClientRect().left).filter(v=>v>=0&&v<window.innerWidth/3);
 const gutter=Math.max(12,...lefts);
 root.style.setProperty('--ssc-site-gutter',gutter+'px');
 launcher.style.setProperty('--ssc-site-gutter',gutter+'px');
 root.style.setProperty('--ssc-available-width',Math.max(0,window.innerWidth-2*gutter)+'px');
 mountLauncher();positionLauncher();if(docked)positionDock();keepVisible();refreshMarquee();
};
window.addEventListener('resize',updateGutters);
window.addEventListener('scroll',()=>{positionLauncher();if(opened&&docked)positionDock();},{passive:true});
if(typeof ResizeObserver!=='undefined')new ResizeObserver(refreshMarquee).observe(miniTitle);
const holder=document.getElementById('content-holder');
// Muuri sets its grid height after mounting. Child-list mutations do not report
// that change, so track the content box as well as navigation replacements.
let launcherPositionFrame=null;
const queueLauncherPosition=()=>{
 if(launcherPositionFrame!==null)return;
 launcherPositionFrame=requestAnimationFrame(()=>{launcherPositionFrame=null;positionLauncher();if(opened&&docked)positionDock();});
};
const launcherLayoutObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(queueLauncherPosition):null;
const launcherLayoutTargets=new Set();
const watchLauncherLayout=()=>{
 if(!launcherLayoutObserver)return;
 for(const element of launcherLayoutTargets)if(!element.isConnected){launcherLayoutObserver.unobserve(element);launcherLayoutTargets.delete(element);}
 // Semplice's content-holder has a fixed viewport height. Observe the actual
 // growing grid and footer boxes rather than relying on that outer wrapper.
 for(const element of document.querySelectorAll('.ap-grid,.studio-portfolio-grid,.ap-studio-footer,smp-section:has(.studio-footer-credit)')){
  if(!launcherLayoutTargets.has(element)){launcherLayoutTargets.add(element);launcherLayoutObserver.observe(element);}
 }
};
watchLauncherLayout();
window.addEventListener('load',queueLauncherPosition,{once:true});
window.addEventListener('pageshow',queueLauncherPosition);
if(document.fonts?.ready)document.fonts.ready.then(queueLauncherPosition);

if(holder&&typeof MutationObserver!=='undefined'){
 let queued=false;
 new MutationObserver(()=>{
  if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;watchLauncherLayout();updateGutters();});
 }).observe(holder,{childList:true,subtree:true});
}
// Never reparent, reload, or recreate this iframe during navigation or layout changes.
document.body.appendChild(root);setMode('large');setDock(true);updateGutters();
window.StudioSoundCloudPlayer=Object.freeze({element:root,getIframe:()=>iframe,getState:()=>({ready,playing,loading,size,compact,docked,opened}),getLauncher:()=>launcher,togglePlayback:()=>play.click(),mountAudioControls:audioResponse?.mountControls,open:openPlayer,hide:hidePlayer,setMode,setDock,selectVisual:value=>visuals?.select(value),setExperience(value){root.classList.toggle('mu-page-player',Boolean(value));if(value){openPlayer();setMode('large');visuals?.select('chaos');}else{camera?.stop();setMode('large');updateGutters();}}});
window.dispatchEvent(new Event('mu-player-ready'));
})();
