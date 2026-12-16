// Theater mode: the trailer, big, on a dark backdrop. Click the picture to pause or play, click the dark area or press Esc to close.
import { $ } from '../core/utils.js';

export const closeTheater = () => $('#theater')?._close?.();

const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const I = {
  play: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  vol: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 10v4h4l5 4V6L7 10zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill-opacity="1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  mute: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 10v4h4l5 4V6L7 10z"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/></svg>',
  full: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
};

/** `onClose(seconds)` lets the small player pick up where you stopped. */
export function openTheater({ key, title = '', start = 0, onClose }) {
  closeTheater();
  const el = document.createElement('div'); el.id = 'theater'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Trailer: ' + title);
  el.innerHTML = `<div class="th-stage" data-state="loading">
      <iframe title="Trailer" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?autoplay=1&controls=0&rel=0&playsinline=1&enablejsapi=1&modestbranding=1&iv_load_policy=3&disablekb=1&fs=0&start=${Math.floor(start)}"></iframe>
      <button class="th-hit" type="button" aria-label="Pause or play"></button>
      <div class="th-spin" aria-hidden="true"><i></i></div>
      <div class="th-flash" aria-hidden="true"></div>
      <div class="th-msg" hidden></div>
      <div class="th-top"><span class="th-title"></span><button class="th-x" type="button" aria-label="Close trailer">✕</button></div>
      <div class="th-ctrl">
        <button class="th-b" data-pp type="button" aria-label="Pause">${I.pause}</button>
        <span class="th-t" data-now>0:00</span>
        <input class="th-seek" type="range" min="0" max="1000" value="0" step="1" aria-label="Seek">
        <span class="th-t" data-dur>0:00</span>
        <button class="th-b" data-mute type="button" aria-label="Mute">${I.vol}</button>
        <button class="th-b" data-fs type="button" aria-label="Full screen">${I.full}</button>
      </div></div>`;
  $('.th-title', el).textContent = title;
  document.body.appendChild(el); document.body.classList.add('noscroll');
  el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
  const stage = $('.th-stage', el), fr = $('iframe', el), seek = $('.th-seek', el), pp = $('[data-pp]', el), mb = $('[data-mute]', el), msg = $('.th-msg', el), flash = $('.th-flash', el);
  let t = start, dur = 0, playing = false, muted = false, closed = false, shown = false, drag = false, idle = 0, got = false;
  const listen = () => fr.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 2, channel: 'widget' }), '*');
  const cmd = (func, args = []) => fr.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  fr.addEventListener('load', listen); const lt = setInterval(() => { listen(); if (!got) cmd('playVideo'); }, 1000);

  const state = s => { stage.dataset.state = s; };
  const paint = () => {
    pp.innerHTML = playing ? I.pause : I.play; pp.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    mb.innerHTML = muted ? I.mute : I.vol; mb.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
    $('[data-now]', el).textContent = fmt(t); $('[data-dur]', el).textContent = fmt(dur);
    if (!drag && dur) seek.value = Math.round(t / dur * 1000);
    seek.style.setProperty('--p', (dur ? t / dur * 100 : 0) + '%');
  };
  // YouTube paints its own play/pause icon while a video starts; the picture only appears once it is really playing.
  const reveal = () => { if (shown || closed) return; shown = true; fr.classList.add('ready'); state(playing ? 'playing' : 'paused'); };
  const fail = text => { if (closed) return; state('error'); msg.hidden = false; msg.innerHTML = `<b>${text}</b><a href="https://www.youtube.com/watch?v=${encodeURIComponent(key)}" target="_blank" rel="noopener">Watch on YouTube</a>`; };
  const slow = setTimeout(() => { if (!shown) { msg.hidden = false; msg.innerHTML = `<span>This is taking a while.</span><a href="https://www.youtube.com/watch?v=${encodeURIComponent(key)}" target="_blank" rel="noopener">Watch on YouTube</a>`; } }, 9000);
  const hear = e => {
    if (closed || e.source !== fr.contentWindow) return;
    try {
      const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; if (!d) return;
      if (d.event === 'onError') { fail(d.info === 101 || d.info === 150 ? 'The owner does not allow this trailer to play here.' : 'This trailer could not be loaded.'); return; }
      const i = d.info; if (!i) return; got = true;
      if (typeof i.currentTime === 'number' && !drag) t = i.currentTime;
      if (typeof i.duration === 'number' && i.duration > 0) dur = i.duration;
      if (typeof i.muted === 'boolean') muted = i.muted;
      if (typeof i.playerState === 'number') {
        const ps = i.playerState; playing = ps === 1 || ps === 3;
        if (ps === 1) { if (!shown) setTimeout(reveal, 1300); else state('playing'); msg.hidden = true; }
        else if (ps === 3 || ps === -1) { if (shown) state('loading'); }
        else if (ps === 2 && shown) state('paused');
        if (ps === 0) { cmd('seekTo', [0, true]); cmd('playVideo'); }
      }
      paint();
    } catch {}
  };
  addEventListener('message', hear);

  const toggle = () => { if (!shown) return; playing = !playing; cmd(playing ? 'playVideo' : 'pauseVideo'); state(playing ? 'playing' : 'paused'); paint(); flash.classList.remove('go'); void flash.offsetWidth; flash.innerHTML = playing ? I.play : I.pause; flash.classList.add('go'); };
  const wake = () => { stage.classList.add('awake'); clearTimeout(idle); idle = setTimeout(() => { if (playing) stage.classList.remove('awake'); }, 2600); };
  stage.addEventListener('mousemove', wake); stage.addEventListener('touchstart', wake, { passive: true }); wake();
  $('.th-hit', el).addEventListener('click', e => { e.stopPropagation(); toggle(); wake(); });
  pp.addEventListener('click', e => { e.stopPropagation(); toggle(); wake(); });
  mb.addEventListener('click', e => { e.stopPropagation(); muted = !muted; cmd(muted ? 'mute' : 'unMute'); if (!muted) cmd('setVolume', [100]); paint(); wake(); });
  $('[data-fs]', el).addEventListener('click', e => { e.stopPropagation(); if (document.fullscreenElement) document.exitFullscreen?.(); else el.requestFullscreen?.().catch(() => {}); wake(); });
  seek.addEventListener('click', e => e.stopPropagation());
  seek.addEventListener('input', () => { drag = true; t = dur * seek.value / 1000; paint(); wake(); });
  seek.addEventListener('change', () => { cmd('seekTo', [t, true]); drag = false; });
  $('.th-ctrl', el).addEventListener('click', e => e.stopPropagation());
  $('.th-x', el).addEventListener('click', e => { e.stopPropagation(); close(); });
  msg.addEventListener('click', e => e.stopPropagation());
  stage.addEventListener('click', e => e.stopPropagation());
  el.addEventListener('click', close);                     // the dark area around the picture closes it
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
  document.addEventListener('keydown', onKey, true);
  function close() {
    if (closed) return; closed = true; clearInterval(lt); clearTimeout(slow); clearTimeout(idle);
    removeEventListener('message', hear); document.removeEventListener('keydown', onKey, true);
    if (document.fullscreenElement) document.exitFullscreen?.();
    cmd('pauseVideo');
    const done = () => { el.remove(); if (!$('#rs') && !$('.modal')) document.body.classList.remove('noscroll'); onClose?.(t); };
    if (el.animate) el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = done; else done();
  }
  el._close = close;
  return el;
}
