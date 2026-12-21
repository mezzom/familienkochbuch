'use strict';
(() => {
 const button = document.getElementById('keep-awake');
 const status = document.getElementById('awake-status');
 if (!button || !status) return;
 let requested = false, audio = null, wakeLock = null, generation = 0;
 // Local, silent PCM audio: no remote media or third-party script.
 function silentAudio() {
  const rate = 8000, samples = rate * 8, bytes = new Uint8Array(44 + samples * 2);
  const view = new DataView(bytes.buffer);
  const word = (offset, value) => { for (let i=0;i<value.length;i++) bytes[offset+i]=value.charCodeAt(i); };
  word(0,'RIFF'); view.setUint32(4,bytes.length-8,true); word(8,'WAVE');
  word(12,'fmt '); view.setUint32(16,16,true); view.setUint16(20,1,true);
  view.setUint16(22,1,true); view.setUint32(24,rate,true); view.setUint32(28,rate*2,true);
  view.setUint16(32,2,true); view.setUint16(34,16,true);
  word(36,'data'); view.setUint32(40,samples*2,true);
  let binary=''; for(let i=0;i<bytes.length;i+=4096) binary+=String.fromCharCode(...bytes.subarray(i,i+4096));
  const media = new Audio('data:audio/wav;base64,'+btoa(binary));
  media.loop = true; media.preload = 'auto'; return media;
 }
 function render(message) {
  button.setAttribute('aria-pressed',String(requested));
  button.textContent = requested ? 'Offenhalten beenden' : 'Beim Kochen offen halten';
  status.textContent = message;
 }
 async function screenLock(token) {
  if (!navigator.wakeLock || document.visibilityState !== 'visible') return;
  try {
   const lock = await navigator.wakeLock.request('screen');
   if (!requested || token !== generation) { await lock.release(); return; }
   wakeLock=lock;
   lock.addEventListener('release',()=>{if(wakeLock===lock)wakeLock=null;});
  } catch (_) { /* Silk can still use the silent-media workaround. */ }
 }
 function stop() {
  requested=false; generation++;
  if(audio){audio.pause();audio.removeAttribute('src');audio.load();audio=null;}
  const lock=wakeLock;wakeLock=null;if(lock)lock.release().catch(()=>{});
  render('Offenhalten ausgeschaltet.');
 }
 button.addEventListener('click',async()=>{
  if(requested){stop();return;}
  requested=true; const token=++generation; button.disabled=true;
  render('Offenhalten wird gestartet …');
  try {
   if(!audio)audio=silentAudio();
   // Must begin inside the user's tap for browser autoplay permission.
   const playback=audio.play();
   const lock=screenLock(token);
   await playback; await lock;
   if(requested&&token===generation)render('Offenhalten aktiv · bitte am Echo Show testen.');
  } catch (_) {
   if(requested&&token===generation){
    stop();
    render('Browser blockiert Offenhalten. Bitte erneut antippen.');
   }
  } finally {button.disabled=false;}
 });
 document.addEventListener('visibilitychange',()=>{
  if(!requested||document.visibilityState!=='visible')return;
  const token=generation;
  if(!wakeLock)screenLock(token);
  if(audio&&audio.paused)audio.play().catch(()=>{
   if(requested&&token===generation){stop();render('Offenhalten unterbrochen · bitte erneut antippen.');}
  });
 });
 window.addEventListener('pagehide',stop);
 render('Für Silk ausprobieren · einmal antippen.');
})();
