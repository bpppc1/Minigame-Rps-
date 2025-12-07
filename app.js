
/* app.js - Combined Original + Peak AI + Optimized (Synth Clean, VFX Lite, responsive)
   This file merges original working logic with AI improvements, safer input handling,
   VFX enhanced-lite, and clean SFX (synth clean).
*/
"use strict";

/* -------------------------
   Elements
--------------------------*/
const el = {
  wrap: document.getElementById('wrap'),
  cpuHPbar: document.getElementById('cpuHPbar'),
  playerHPbar: document.getElementById('playerHPbar'),
  cpuHPnum: document.getElementById('cpuHPnum'),
  playerHPnum: document.getElementById('playerHPnum'),
  result: document.getElementById('result'),
  roundLog: document.getElementById('roundLog'),
  streakNum: document.getElementById('streakNum'),
  mode: document.getElementById('mode'),
  reset: document.getElementById('reset'),
  specsHost: document.getElementById('specsHost'),
  cpuSpec: document.getElementById('cpuSpec'),
  playerSpec: document.getElementById('playerSpec'),
  vfxCanvas: document.getElementById('vfx'),
  endBox: document.getElementById('endBox'),
  endText: document.getElementById('endText'),
  ultFill: null, // placeholder if not present in HTML
  ultBtn: null
};

/* -------------------------
   Audio (Synth Clean)
--------------------------*/
let audioCtx = null;
function ensureAudio(){
  try{ if(!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){ audioCtx=null; }
}
function unlockAudioOnFirstGesture(){
  ensureAudio();
  if(!audioCtx) return;
  const resume = () => { if(audioCtx.state === 'suspended') audioCtx.resume().catch(()=>{}); document.removeEventListener('pointerdown', resume); };
  document.addEventListener('pointerdown', resume, { once:true });
}
unlockAudioOnFirstGesture();

function playTone({freq=440, type='sine', dur=0.08, vol=0.06, attack=0.005}){
  if(!audioCtx){ ensureAudio(); if(!audioCtx) return; }
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.value = 0.0001;
  o.connect(g); g.connect(audioCtx.destination);
  const now = audioCtx.currentTime;
  g.gain.cancelScheduledValues(now);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(vol, now + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.start(now);
  setTimeout(()=>{ try{ o.stop(); } catch(e){} }, (dur+0.05)*1000);
}

function playNoise({duration=0.08, vol=0.04}){
  if(!audioCtx){ ensureAudio(); if(!audioCtx) return; }
  const bufferSize = Math.floor(audioCtx.sampleRate * duration);
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for(let i=0;i<bufferSize;i++) data[i] = (Math.random()*2-1);
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  const g = audioCtx.createGain();
  g.gain.value = vol;
  src.connect(g); g.connect(audioCtx.destination);
  src.start();
  setTimeout(()=>{ try{ src.stop(); } catch(e){} }, (duration+0.02)*1000);
}

function playSfx(name){
  ensureAudio();
  if(!audioCtx) return;
  switch(name){
    case 'punch':
      playNoise({duration:0.08, vol:0.06});
      playTone({freq:230, type:'sawtooth', dur:0.10, vol:0.06, attack:0.003});
      break;
    case 'block':
      playTone({freq:160, type:'square', dur:0.10, vol:0.05});
      break;
    case 'dodge':
      playTone({freq:520, type:'sine', dur:0.10, vol:0.04});
      break;
    case 'player_damage':
      playTone({freq:180, type:'sawtooth', dur:0.14, vol:0.06});
      playNoise({duration:0.06, vol:0.03});
      break;
    case 'enemy_damage':
      playTone({freq:720, type:'sawtooth', dur:0.12, vol:0.06});
      playNoise({duration:0.06, vol:0.03});
      break;
    case 'win':
      playTone({freq:1100, type:'sine', dur:0.28, vol:0.09, attack:0.002});
      setTimeout(()=>playTone({freq:1400, dur:0.18, vol:0.07}), 120);
      break;
    case 'lose':
      playTone({freq:120, type:'sine', dur:0.42, vol:0.09});
      break;
    case 'click':
      playTone({freq:880, type:'square', dur:0.06, vol:0.05});
      break;
    case 'streak_up':
      playTone({freq:880, type:'sine', dur:0.12, vol:0.07});
      setTimeout(()=>playTone({freq:980, dur:0.10, vol:0.06}), 90);
      break;
    case 'streak_break':
      playTone({freq:260, type:'sawtooth', dur:0.14, vol:0.07});
      playNoise({duration:0.06, vol:0.03});
      break;
    default:
      playTone({freq:520, dur:0.06, vol:0.04});
  }
}

/* -------------------------
   VFX Particles - Enhanced Lite
--------------------------*/
const canvas = el.vfxCanvas;
const ctx = canvas ? canvas.getContext('2d') : null;
let particles = [];
let perf = { frameTimes:[], last: performance.now(), fps:60, drop:0, enable:true };
function resizeCanvas(){
  if(!canvas || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(600, window.innerWidth) * dpr;
  canvas.height = Math.max(300, window.innerHeight) * dpr;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  ctx.setTransform(dpr,0,0,dpr,0,0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function spawnBurst(x,y,color,count=28,speed=10){
  if(!ctx || !perf.enable) return;
  count = Math.min(count, 60);
  for(let i=0;i<count;i++){
    particles.push({
      x, y,
      vx: (Math.random()*2-1)*speed,
      vy: (Math.random()*-(Math.random()*speed*0.8)+Math.random()*speed*0.2),
      life: 50 + Math.random()*40,
      size: 2 + Math.random()*4,
      clr: color,
      friction: 0.97
    });
  }
}

function loopParticles(){
  if(!ctx) return;
  const t = performance.now();
  const dt = t - perf.last;
  perf.frameTimes.push(dt);
  if(perf.frameTimes.length>60) perf.frameTimes.shift();
  perf.last = t;
  const avg = perf.frameTimes.reduce((a,b)=>a+b,0)/perf.frameTimes.length;
  perf.fps = avg ? Math.round(1000/avg) : 60;
  if(perf.fps < 30) perf.drop++;
  if(perf.fps > 45 && perf.drop>0) perf.drop--;
  perf.enable = perf.drop < 2;

  ctx.clearRect(0,0,canvas.width,canvas.height);
  for(const p of particles){
    p.vy += 0.35;
    p.vx *= p.friction; p.vy *= p.friction;
    p.x += p.vx; p.y += p.vy;
    p.life--;
    ctx.globalAlpha = Math.max(0, p.life/90);
    ctx.fillStyle = p.clr;
    ctx.beginPath();
    ctx.arc(p.x,p.y,p.size,0,Math.PI*2);
    ctx.fill();
  }
  particles = particles.filter(p=>p.life>0);
  requestAnimationFrame(loopParticles);
}
requestAnimationFrame(loopParticles);

/* -------------------------
   Game state & AI
--------------------------*/
const moves = ['r','p','s'];
const winsAgainst = { r:'s', p:'r', s:'p' };

let state = {
  playerHP:100, cpuHP:100, MAX:100,
  history:[], freq:{r:0,p:0,s:0}, ngram:{}, recent:[],
  weights:{freq:1, ngram:2, recent:1, markov:1},
  playerSpecs:3, cpuSpecs:3,
  streak: parseInt(localStorage.getItem('rps_streak')||'0',10) || 0,
  combo:0, ult:0,
  inputIntervals:[], lastInputTime:0
};

const DIFFICULTY = {
  easy:{ explore:0.65, smartMul:0.65, adaptRate:0.6 },
  normal:{ explore:0.25, smartMul:1.0, adaptRate:1.0 },
  hard:{ explore:0.08, smartMul:2.5, adaptRate:1.8 }
};
function getDiffCfg(){ const k = el.mode?.value || 'normal'; return DIFFICULTY[k] || DIFFICULTY.normal; }

/* -------------------------
   UI helpers
--------------------------*/
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
function logLine(m){ const t=new Date().toLocaleTimeString(); if(el.roundLog) el.roundLog.textContent = `[${t}] ${m}\n` + el.roundLog.textContent; }
function updateUI(){
  state.playerHP = clamp(Math.round(state.playerHP),0,state.MAX);
  state.cpuHP = clamp(Math.round(state.cpuHP),0,state.MAX);
  if(el.playerHPbar) el.playerHPbar.style.width = (state.playerHP/state.MAX*100)+'%';
  if(el.cpuHPbar) el.cpuHPbar.style.width = (state.cpuHP/state.MAX*100)+'%';
  if(el.playerHPnum) el.playerHPnum.textContent = state.playerHP;
  if(el.cpuHPnum) el.cpuHPnum.textContent = state.cpuHP;
  if(el.streakNum) el.streakNum.textContent = state.streak;
  renderSpecs();
  if(el.playerHPbar) updateHPColor(el.playerHPbar, state.playerHP);
  if(el.cpuHPbar) updateHPColor(el.cpuHPbar, state.cpuHP);
  // ult UI if present
  if(el.ultFill) el.ultFill.style.width = clamp(state.ult,0,100) + '%';
}
function renderSpecs(){
  if(el.specsHost) el.specsHost.innerHTML = `<div class="spec-btn">Player Specials: ${state.playerSpecs}</div>`;
  if(el.playerSpec) el.playerSpec.innerHTML = `<div class="spec-btn">Player Specials: ${state.playerSpecs}</div>`;
  if(el.cpuSpec) el.cpuSpec.innerHTML = `<div class="spec-btn">CPU Specials: ${state.cpuSpecs}</div>`;
}
function updateHPColor(barEl, val){ const p = clamp(val/state.MAX,0,1); if(p>0.6) barEl.style.background='linear-gradient(90deg,#39ff8a,#12c2e9)'; else if(p>0.3) barEl.style.background='linear-gradient(90deg,#ffde59,#ff7a2d)'; else barEl.style.background='linear-gradient(90deg,#ff7a7a,#ff4d6d)'; }

/* -------------------------
   Predictions / AI (Peak)
   - Bayesian smoothing
   - ngram support threshold
   - exponential smoothing of combined pred
--------------------------*/
function updateNgram(){
  state.ngram = {};
  for(let n=2;n<=4;n++){
    for(let i=0;i+n<state.history.length+1;i++){
      const k = state.history.slice(i,i+n).join('|');
      const nx = state.history[i+n];
      if(!nx) continue;
      if(!state.ngram[k]) state.ngram[k] = { total:0, counts:{} };
      state.ngram[k].total++;
      state.ngram[k].counts[nx] = (state.ngram[k].counts[nx]||0) + 1;
    }
  }
}

function predFreq(){ const pseudo=1; const s=[(state.freq.r||0)+pseudo,(state.freq.p||0)+pseudo,(state.freq.s||0)+pseudo]; const t=s.reduce((a,b)=>a+b,0)||1; return s.map(x=>x/t); }
function predRecent(){ const last=state.history.slice(-6); if(last.length===0) return [1/3,1/3,1/3]; const c={r:0,p:0,s:0}; last.forEach(m=>c[m]++); const s=[c.r,c.p,c.s]; const t=s.reduce((a,b)=>a+b,0)||1; return s.map(x=>x/t); }
function predNgram(){ for(let n=4;n>=2;n--){ if(state.history.length<n) continue; const k=state.history.slice(-n).join('|'); const e=state.ngram[k]; if(e && e.total>=3){ const o=moves.map(m=>e.counts[m]||0); const t=o.reduce((a,b)=>a+b,0)||1; return o.map(x=>x/t); } } return [1/3,1/3,1/3]; }
function predMarkov(){ const trans={r:{},p:{},s:{}}; for(let i=0;i+1<state.history.length;i++){ const a=state.history[i], b=state.history[i+1]; trans[a][b] = (trans[a][b]||0)+1; } const last = state.history[state.history.length-1]; if(!last) return [1/3,1/3,1/3]; const row = trans[last]||{}; const arr = moves.map(m=>row[m]||1); const t = arr.reduce((a,b)=>a+b,0)||1; return arr.map(x=>x/t); }

let smoothing = { last:[1/3,1/3,1/3], alpha:0.12 };
function combinePred(){
  const a = predFreq(), b = predRecent(), c = predNgram(), d = predMarkov();
  const w = state.weights;
  let raw = [0,0,0];
  for(let i=0;i<3;i++) raw[i] = a[i]*w.freq + b[i]*w.recent + c[i]*w.ngram + d[i]*w.markov;
  const s = raw.reduce((u,v)=>u+v,0)||1;
  raw = raw.map(x=>x/s);
  // exponential smoothing to prevent false triggers
  const smoothed = raw.map((v,i)=> smoothing.alpha * v + (1 - smoothing.alpha) * smoothing.last[i]);
  smoothing.last = smoothed;
  const t = smoothed.reduce((u,v)=>u+v,0)||1;
  return smoothed.map(x=>x/t);
}

function softmax(a,t=1){ const m=Math.max(...a); const ex = a.map(x=>Math.exp((x-m)/t)); const s = ex.reduce((u,v)=>u+v,0)||1; return ex.map(e=>e/s); }
function sample(w){ let r=Math.random(), s=0; for(let i=0;i<w.length;i++){ s+=w[i]; if(r<=s) return i; } return w.length-1; }

function detectSpam(){ if(state.history.length<6) return null; const tail = state.history.slice(-6); const u = new Set(tail); return u.size===1 ? tail[0] : null; }
function analyzeTiming(){ if(state.inputIntervals.length<4) return 'normal'; const avg = state.inputIntervals.reduce((a,b)=>a+b,0)/state.inputIntervals.length; if(avg<320) return 'fast'; if(avg>1200) return 'slow'; return 'normal'; }

function aiPick(){
  const cfg = getDiffCfg();
  if(Math.random() < cfg.explore) return moves[Math.floor(Math.random()*3)];
  const pred = combinePred();
  const scaled = pred.map(p => Math.pow(p, 1 / cfg.smartMul));
  const u=[];
  for(let i=0;i<3;i++){
    const cpu = moves[i]; let sc=0;
    for(let j=0;j<3;j++){
      const pl=moves[j];
      if(cpu===pl) sc += 0 * scaled[j];
      else if(winsAgainst[cpu]===pl) sc += 1 * scaled[j];
      else sc += -1 * scaled[j];
    }
    u.push(sc);
  }
  const prob = softmax(u.map(x=>x*8), 0.9);
  return moves[sample(prob)];
}

function aiSmart(){
  const last = state.history[state.history.length-1];
  if(!last) return moves[Math.floor(Math.random()*3)];
  const spam = detectSpam(); if(spam) return winsAgainst[spam];
  const timing = analyzeTiming(); if(timing==='fast') return winsAgainst[winsAgainst[last]];
  const dd = (state.playerHP < 30 && state.streak < 2) ? 'softer' : 'normal';
  if(dd === 'softer') return aiPick();
  if(Math.random() < 0.06) return moves[Math.floor(Math.random()*3)];
  return aiPick();
}

/* -------------------------
   Specials
--------------------------*/
const specials = [{id:'pierce',name:'Pierce'},{id:'drain',name:'Drain'},{id:'stun',name:'Stun'},{id:'shield',name:'Shield'}];
function pickSpecial(side){ const r = { easy:0.22, normal:0.28, hard:0.35 }[el.mode?.value] || 0.28; if(Math.random()>r) return null; const w=[0.38,0.32,0.18,0.12]; return specials[sample(w)]; }
function applySpecial(sp, side){
  if(!sp) return;
  if(sp.id==='pierce'){ if(side==='cpu') state.cpuHP -= 35; else state.playerHP -= 35; playSfx('punch'); }
  else if(sp.id==='drain'){ if(side==='cpu'){ state.cpuHP -= 22; state.playerHP += 11; playSfx('enemy_damage'); } else { state.playerHP -= 22; state.cpuHP += 11; playSfx('player_damage'); } }
  else if(sp.id==='stun'){ if(side==='cpu') state.playerStun = true; else state.cpuStun = true; playSfx('dodge'); }
  else if(sp.id==='shield'){ if(side==='cpu') state.cpuHP += 12; else state.playerHP += 12; playSfx('block'); }
  updateUI();
}

/* -------------------------
   Round resolution
--------------------------*/
state.playerStun = false; state.cpuStun = false;
function floatText(t,x,y,c){
  const d = document.createElement('div');
  d.style.position='fixed'; d.style.left = x + 'px'; d.style.top = y + 'px';
  d.style.color = c; d.style.fontWeight='800'; d.style.fontSize='18px'; d.style.pointerEvents='none';
  d.style.opacity='1'; d.style.transform='translate(-50%,-20px)'; d.textContent = t;
  document.body.appendChild(d);
  let a=1, Y=y;
  const v = setInterval(()=>{ Y -= 1.6; a -= 0.03; d.style.top = Y + 'px'; d.style.opacity = a; if(a<=0){ clearInterval(v); d.remove(); } }, 16);
}

function resolveRound(player, cpu){
  const spP = pickSpecial('player');
  if(spP && state.playerSpecs>0){ state.playerSpecs--; applySpecial(spP,'cpu'); spawnBurst(window.innerWidth/2, window.innerHeight/2,'#7efc9f',56,18); updateUI(); return { txt:'Player SPECIAL: '+spP.name, type:'player-special' }; }
  const spC = pickSpecial('cpu');
  if(spC && state.cpuSpecs>0){ state.cpuSpecs--; applySpecial(spC,'player'); spawnBurst(window.innerWidth/2, window.innerHeight/2,'#ff9393',56,18); updateUI(); return { txt:'CPU SPECIAL: '+spC.name, type:'cpu-special' }; }

  if(player === cpu){ spawnBurst(window.innerWidth/2, window.innerHeight/2,'#cfeee0',20,8); playSfx('click'); return { txt:'Draw', type:'draw' }; }

  const win = (player==='r'&&cpu==='s') || (player==='p'&&cpu==='r') || (player==='s'&&cpu==='p');
  if(win){
    let dmg = 20 + Math.min(30, Math.floor(state.combo * 2));
    state.cpuHP -= dmg; playSfx('enemy_damage'); floatText('-'+dmg, window.innerWidth/2, window.innerHeight/2, '#7efc9f'); spawnBurst(window.innerWidth/2, window.innerHeight/2,'#7efc9f',40,14);
    return { txt:'You WIN — CPU -'+dmg, type:'win' };
  }
  let dmg = 20;
  state.playerHP -= dmg; playSfx('player_damage'); floatText('-'+dmg, window.innerWidth/2, window.innerHeight/2, '#ff7a7a'); spawnBurst(window.innerWidth/2, window.innerHeight/2,'#ff9393',40,14);
  return { txt:'You LOSE — -'+dmg+' HP', type:'lose' };
}

/* animations */
function applyLoseAnim(){ if(el.wrap){ el.wrap.classList.remove('bounce'); void el.wrap.offsetWidth; el.wrap.classList.add('shake'); setTimeout(()=>el.wrap.classList.remove('shake'),500); } }
function applyWinAnim(){ if(el.wrap){ el.wrap.classList.remove('shake'); void el.wrap.offsetWidth; el.wrap.classList.add('bounce'); setTimeout(()=>el.wrap.classList.remove('bounce'),600); } }

/* -------------------------
   Play round (debounce + safe)
--------------------------*/
let lastPlayTs = 0; const MIN_INPUT_GAP = 140;
function playRound(move){
  const now = performance.now();
  if(now - lastPlayTs < MIN_INPUT_GAP) return; lastPlayTs = now;
  ensureAudio(); if(audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  playSfx('click');

  if(state.lastInputTime) state.inputIntervals.push(now - state.lastInputTime);
  state.lastInputTime = now;
  state.inputIntervals = state.inputIntervals.slice(-60);

  if(state.playerStun){ if(el.result) el.result.textContent = 'You are stunned — skipped'; state.playerStun=false; logLine('Player stunned — skipped'); playSfx('streak_break'); return; }

  state.history.push(move); state.freq[move] = (state.freq[move]||0) + 1; updateNgram();

  const cfg = getDiffCfg();
  const ai = (cfg.smartMul > 1.2) ? aiSmart() : aiPick();

  if(el.result) el.result.classList.add('fade');
  setTimeout(()=>{
    const out = resolveRound(move, ai);
    updateUI();
    if(el.result) el.result.textContent = `You: ${move}  •  CPU: ${ai}\n${out.txt}`;
    logLine(`You:${move} CPU:${ai} → ${out.txt}`);

    const pred = combinePred();
    const prI = pred.indexOf(Math.max(...pred));
    state.recent.push(prI === moves.indexOf(move) ? 1 : 0); if(state.recent.length>80) state.recent.shift();
    const acc = state.recent.reduce((a,b)=>a+b,0)/(state.recent.length||1);
    state.weights.freq = clamp(1 + (0.45-acc), 0.2, 3);
    state.weights.ngram = clamp(1 + (acc-0.35), 0.3, 6);
    state.weights.recent = clamp(1 + (acc-0.5), 0.2, 3);
    state.weights.markov = clamp(1 + (acc-0.4), 0.3, 5);

    if(out.type==='win'){ applyWinAnim(); playSfx('punch'); state.combo = Math.min(9, state.combo + 1); }
    else if(out.type==='lose'){ applyLoseAnim(); playSfx('block'); state.combo = 0; }
    else playSfx('click');

    // STREAK increment only when a win caused CPU HP <= 0
    if(out.type === 'win' && state.cpuHP <= 0){
      state.streak++; localStorage.setItem('rps_streak', state.streak);
      playSfx('streak_up'); logLine(`STREAK++ → ${state.streak}`);
    }
    if(out.type === 'lose'){
      if(state.streak > 0) playSfx('streak_break');
      state.streak = 0; localStorage.setItem('rps_streak', 0);
    }

    // ult charging
    if(out.type === 'win') state.ult = clamp(state.ult + 18 + Math.floor(state.combo*2), 0, 100);
    else if(out.type === 'draw') state.ult = clamp(state.ult + 6, 0, 100);
    else state.ult = clamp(state.ult + 4, 0, 100);

    updateUI();

    if(state.cpuHP <= 0){
      playSfx('win');
      showEnd('YOU WIN');
    }
    if(state.playerHP <= 0){
      playSfx('lose');
      state.streak = 0; localStorage.setItem('rps_streak', 0);
      showEnd('YOU LOSE');
    }
    if(el.result) el.result.classList.remove('fade');
  }, 120);
}

/* -------------------------
   AI helper used earlier
--------------------------*/
function getDiffCfg(){ return DIFFICULTY[el.mode?.value] || DIFFICULTY.normal; }

/* aiSmart uses timing/spam detection - kept above */

/* -------------------------
   End / Reset
--------------------------*/
function floatEnd(text){ if(el.endText) el.endText.textContent = text; if(el.endBox) el.endBox.style.display = 'flex'; setTimeout(()=>{ if(el.endBox) el.endBox.style.display='none'; resetGame(); }, 1600); }
function showEnd(t){ floatEnd(t); }
function resetGame(){
  state.playerHP=state.MAX; state.cpuHP=state.MAX; state.history=[]; state.freq={r:0,p:0,s:0}; state.ngram={}; state.recent=[]; state.weights={freq:1,ngram:2,recent:1,markov:1}; state.playerSpecs=3; state.cpuSpecs=3; state.playerStun=false; state.cpuStun=false; state.inputIntervals=[]; state.lastInputTime=0; state.combo=0; state.ult=0; updateUI(); if(el.roundLog) el.roundLog.textContent=''; if(el.result) el.result.textContent='Be Careful!'; playSfx('click');
}

/* -------------------------
   Binds
--------------------------*/
document.querySelectorAll('.move').forEach(btn => { btn.addEventListener('click', ()=> playRound(btn.dataset.m)); });
if(el.reset) el.reset.addEventListener('click', ()=> { playSfx('click'); resetGame(); });
if(el.mode) el.mode.addEventListener('change', ()=> { localStorage.setItem('rps_mode', el.mode.value); playSfx('click'); });

/* enable ult if present */
(function initUlt(){
  // if HTML doesn't have ult elements, skip
  el.ultFill = document.getElementById('ultFill');
  el.ultBtn = document.getElementById('ultBtn');
  if(el.ultBtn){
    el.ultBtn.addEventListener('click', ()=> {
      if(state.ult >= 100){
        state.ult = 0;
        state.cpuHP -= 50;
        spawnBurst(window.innerWidth/2, window.innerHeight/2, '#ffd86b', 140, 24);
        playSfx('win'); updateUI(); logLine('ULTIMATE USED — CPU -50');
        if(state.cpuHP <= 0) showEnd('YOU WIN');
      }
    });
    setInterval(()=>{ el.ultBtn.disabled = state.ult < 100; }, 200);
  }
})();

/* init */
renderSpecs(); updateUI();
if(localStorage.getItem('rps_mode')) el.mode.value = localStorage.getItem('rps_mode');
window._rpsState = state;

/* mobile improvements */
function vibrate(ms){ try{ if(navigator.vibrate) navigator.vibrate(ms); }catch(e){} }
document.querySelectorAll('.move').forEach(b=> b.addEventListener('pointerdown', ()=> vibrate(8)));

/* prevent accidental nav */
window.addEventListener('beforeunload', (e)=>{ if(state.history.length>0){ e.preventDefault(); e.returnValue='Game in progress — stay?'; } });

/* small alias for spawnBurst (used above) */
function spawnBurst(x,y,color,count,speed){ spawnBurstInternal(x,y,color,count,speed); }
// create internal function that actual spawns (so we don't shadow)
function spawnBurstInternal(x,y,color,count=28,speed=10){
  if(!ctx) return;
  count = Math.min(count, 120);
  for(let i=0;i<count;i++){
    particles.push({ x,y, vx:(Math.random()*2-1)*speed, vy:(-Math.random()*speed*0.9), life:50 + Math.random()*40, size:2 + Math.random()*5, clr: color, friction:0.985 });
  }
}

/* Ensure functions exist (some older variables) */
function logLineSafe(m){ try{ logLine(m); }catch(e){ console.log(m); } }

/* End of combined file */
