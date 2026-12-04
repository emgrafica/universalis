/* Native Semplice Page adapter: never replace the persistent audio owner. */
(() => {
'use strict';if(window.MUExperience)return;
const player=window.StudioSoundCloudPlayer;if(!player)return;
let active=false,intro=null,mark=null,timers=[],queued=false;
function clearIntro(){timers.forEach(clearTimeout);timers=[];mark?.destroy();mark=null;intro?.remove();intro=null;}
function finish(){if(!active)return;timers.forEach(clearTimeout);timers=[];player.setExperience(true);player.element.querySelector('.ssc-close')?.setAttribute('aria-label','Return to the MU case study; keep music playing');intro?.classList.add('is-finished');timers.push(setTimeout(clearIntro,850));}
function enter(){active=true;document.body.classList.add('mu-experience-active');player.element.dataset.muPageState='introduction';intro=document.createElement('div');intro.className='mu-introduction';intro.setAttribute('aria-label','Musica Universalis introduction');intro.innerHTML='<div class="mu-intro-mark"></div><button type="button">Skip introduction</button>';document.body.appendChild(intro);player.setExperience(true);intro.querySelector('button').addEventListener('click',finish);mark=window.MUOrbitLauncher?.create(intro.querySelector('.mu-intro-mark'));const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reduced){timers.push(setTimeout(finish,500));return;}
 // Exact homepage mark: closed rings → full outside-in opening → closed rings.
 timers.push(setTimeout(()=>{mark?.play(true);intro.dataset.stage='opening';},400));timers.push(setTimeout(()=>{mark?.play(false);intro.dataset.stage='closing';},7500));timers.push(setTimeout(()=>{player.element.dataset.muPageState='alpha';finish();},11900));
}
function leave(){active=false;clearIntro();document.body.classList.remove('mu-experience-active');player.setExperience(false);player.element.querySelector('.ssc-close')?.setAttribute('aria-label','Hide player; keep music playing');delete player.element.dataset.muPageState;}
function sync(){queued=false;const version=document.querySelector('#mu-case-study p:last-child');if(version&&/^Current implementation: MU v/.test(version.textContent)&&version.textContent!=='Current implementation: MU v1.18.4.')version.textContent='Current implementation: MU v1.18.4.';const present=!!document.querySelector('div[data-mu-experience]');if(present&&!active)enter();else if(!present&&active)leave();}
const observer=new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(sync);}});observer.observe(document.body,{childList:true,subtree:true});
player.element.querySelector('.ssc-close')?.addEventListener('click',()=>{if(!active)return;const link=document.querySelector('[data-mu-experience-back]');if(link)link.click();else location.assign('/musica-universalis-case-study/');});
sync();window.MUExperience=Object.freeze({version:'1.18.4'});
})();
