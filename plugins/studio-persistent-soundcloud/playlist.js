(function(){
'use strict';
if(window.StudioSoundCloudPlaylist)return;
const safeImage=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&(u.hostname==='sndcdn.com'||u.hostname.endsWith('.sndcdn.com'))?u.href:null;}catch(e){return null;}};
const time=value=>{if(!Number.isFinite(value)||value<=0)return '';const s=Math.floor(value/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
function create(host,select){
 host.setAttribute('aria-label','Playlist tracks');
 const caption=document.createElement('p');caption.className='ssc-playlist-label';caption.textContent='Tracks appear after the player loads.';
 const list=document.createElement('ol');list.className='ssc-track-list';host.appendChild(caption);host.appendChild(list);
 let buttons=[];
 function setTracks(tracks){
  list.textContent='';buttons=[];const sounds=Array.isArray(tracks)?tracks:[];
  caption.textContent=sounds.length?'Playlist · '+sounds.length+' track'+(sounds.length===1?'':'s'):'No tracks returned by SoundCloud.';
  sounds.forEach((sound,index)=>{
   sound=sound||{};const li=document.createElement('li'),button=document.createElement('button');button.type='button';button.className='ssc-track-select';
   const artwork=safeImage(sound.artwork_url)||safeImage(sound.user?.avatar_url),picture=document.createElement('span');picture.className='ssc-track-artwork';picture.setAttribute('aria-hidden','true');
   const fallback=document.createElement('span');fallback.className='ssc-artwork-placeholder';fallback.textContent='♪';picture.appendChild(fallback);
   if(artwork){const image=document.createElement('img');image.alt='';image.loading='lazy';image.decoding='async';image.referrerPolicy='no-referrer';image.src=artwork;image.addEventListener('error',()=>image.remove());picture.appendChild(image);}
   const info=document.createElement('span');info.className='ssc-track-info';
   const title=document.createElement('span');title.className='ssc-track-name';title.textContent=sound.title||'Untitled track';
   const meta=document.createElement('span');meta.className='ssc-track-meta';const publisher=document.createElement('span');publisher.className='ssc-list-publisher';publisher.textContent=sound.user?.username||'';
   const duration=document.createElement('span');duration.className='ssc-list-duration';duration.textContent=time(sound.duration);
   const access=document.createElement('span');access.className='ssc-list-access';access.textContent=sound.access==='preview'?'Preview':sound.access==='blocked'?'Unavailable':'';
   meta.appendChild(publisher);meta.appendChild(duration);if(access.textContent)meta.appendChild(access);
   info.appendChild(title);info.appendChild(meta);button.appendChild(picture);button.appendChild(info);
   button.disabled=sound.access==='blocked';button.setAttribute('aria-label','Play '+title.textContent+([publisher.textContent,duration.textContent,access.textContent].filter(Boolean).length?' · '+[publisher.textContent,duration.textContent,access.textContent].filter(Boolean).join(' · '):''));
   button.addEventListener('click',()=>{if(!button.disabled)select(index);});li.appendChild(button);list.appendChild(li);buttons.push(button);
  });
 }
 function setCurrent(index){buttons.forEach((button,i)=>{button.classList.toggle('ssc-current-track',i===index);if(i===index)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');});}
 return {setTracks,setCurrent};
}
window.StudioSoundCloudPlaylist={create};
})();
