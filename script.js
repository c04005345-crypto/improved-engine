const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const timeEl = document.getElementById('time');
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const muteBtn = document.getElementById('muteBtn');
const restartBtn = document.getElementById('restartBtn');
const highScoreEl = document.getElementById('highScore');

let W = canvas.width = 800;
let H = canvas.height = 500;

let targets = [];
let knives = [];
let particles = []; // slice particles
let score = 0;
let highScore = 0;
let timeLeft = 90; // seconds (1:30)
let running = false;
let paused = false;
let soundEnabled = true;
let lastSpawn = 0;
let spawnDifficulty = 1; // difficulty counter: spawns N targets per wave
let hardModeSpawnTimer = 0; // timer for hard mode (every 4 seconds after halfway)

const HS_KEY = 'knife_highscore';

// Audio context for sound effects
let audioContext = null;
function getAudioContext(){
  if(!audioContext){
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioContext;
}

function playSliceSound(){
  if(!soundEnabled) return; // respect mute setting
  try{
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    // high-pitched "whoosh" sound
    osc.frequency.setValueAtTime(2000, now);
    osc.frequency.exponentialRampToValueAtTime(400, now + 0.1);
    
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    
    osc.start(now);
    osc.stop(now + 0.1);
  }catch(e){
    // audio context not available, silently fail
  }
}

function loadHighScore(){
  try{
    const val = localStorage.getItem(HS_KEY);
    highScore = val ? parseInt(val,10) || 0 : 0;
  }catch(e){ highScore = 0; }
  if(highScoreEl) highScoreEl.textContent = highScore;
}

function saveHighScore(){
  try{ localStorage.setItem(HS_KEY, String(highScore)); }catch(e){ }
}

// Toast element for short notifications (created once)
let toastEl = null;
let toastTimer = null;
function ensureToast(){
  if(toastEl) return;
  toastEl = document.createElement('div');
  toastEl.className = 'toast';
  document.body.appendChild(toastEl);
}

function showToast(msg, duration=1500){
  ensureToast();
  toastEl.textContent = msg;
  // show
  toastEl.classList.add('show');
  if(toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>{ toastEl.classList.remove('show'); toastTimer = null; }, duration);
}

class Target {
  // type: 'hat', 'ornament', or 'bunny'
  constructor(x,y,r,speed,dir, type='hat', color=null){
    this.x = x; this.y = y; this.r = r; this.speed = speed; this.dir = dir; this.type = type; this.color = color;
    if(type === 'bunny') this.points = -5;
    else if(type === 'ornament') this.points = 15;
    else this.points = 10; // hat
  }
  update(dt){
    // if falling (Keyboard Ninja style), move downwards and apply slight horizontal drift
    if(this.falling){
      this.y += this.speed * dt; // speed interpreted as vertical fall speed when falling
      this.x += this.dir * dt;   // dir used as small horizontal velocity for drift
    } else {
      // legacy horizontal movement (keeps compatibility if used elsewhere)
      this.x += this.dir * this.speed * dt;
      // bounce on edges
      if(this.x - this.r < 0){ this.x = this.r; this.dir *= -1; }
      if(this.x + this.r > W){ this.x = W - this.r; this.dir *= -1; }
      // slight vertical bob
      this.y += Math.sin((this.x/40)) * 0.1;
    }
  }
  draw(ctx){
    if(this.type === 'bunny'){
      ctx.save();
      ctx.translate(this.x, this.y);
      
      // body (white circle)
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, this.r*0.1, this.r*0.7, 0, Math.PI*2);
      ctx.fill();
      ctx.stroke();
      
      // head (white circle, slightly higher)
      ctx.beginPath();
      ctx.arc(0, -this.r*0.4, this.r*0.6, 0, Math.PI*2);
      ctx.fill();
      ctx.stroke();
      
      // left ear
      ctx.beginPath();
      ctx.ellipse(-this.r*0.25, -this.r*1.1, this.r*0.2, this.r*0.5, -0.3, 0, Math.PI*2);
      ctx.fill();
      ctx.stroke();
      
      // right ear
      ctx.beginPath();
      ctx.ellipse(this.r*0.25, -this.r*1.1, this.r*0.2, this.r*0.5, 0.3, 0, Math.PI*2);
      ctx.fill();
      ctx.stroke();
      
      // ear inner (pink)
      ctx.fillStyle = '#ffb6c1';
      ctx.beginPath();
      ctx.ellipse(-this.r*0.25, -this.r*1.0, this.r*0.12, this.r*0.35, -0.3, 0, Math.PI*2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(this.r*0.25, -this.r*1.0, this.r*0.12, this.r*0.35, 0.3, 0, Math.PI*2);
      ctx.fill();
      
      // eyes (black)
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(-this.r*0.15, -this.r*0.55, this.r*0.08, 0, Math.PI*2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(this.r*0.15, -this.r*0.55, this.r*0.08, 0, Math.PI*2);
      ctx.fill();
      
      // nose (pink)
      ctx.fillStyle = '#ffb6c1';
      ctx.beginPath();
      ctx.arc(0, -this.r*0.35, this.r*0.06, 0, Math.PI*2);
      ctx.fill();
      
      // mouth (simple curve)
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, -this.r*0.3, this.r*0.1, 0, Math.PI);
      ctx.stroke();
      
      ctx.restore();
    } else if(this.type === 'ornament'){
      ctx.save();
      ctx.translate(this.x, this.y);

      // bauble body with radial gradient for sheen
      const grad = ctx.createRadialGradient(-this.r*0.3, -this.r*0.3, this.r*0.1, 0, 0, this.r);
      grad.addColorStop(0, 'rgba(255,255,255,0.9)');
      grad.addColorStop(0.08, 'rgba(255,255,255,0.6)');
      grad.addColorStop(0.2, this.color || '#c41e3a');
      grad.addColorStop(1, this._darken(this.color || '#c41e3a', 0.2));
      ctx.beginPath();
      ctx.fillStyle = grad;
      ctx.arc(0, 0, this.r, 0, Math.PI*2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 1; ctx.stroke();

      // cap
      ctx.fillStyle = '#bbb';
      ctx.fillRect(-this.r*0.25, -this.r - this.r*0.14, this.r*0.5, this.r*0.12);
      ctx.fillStyle = '#888';
      ctx.fillRect(-this.r*0.15, -this.r - this.r*0.18, this.r*0.3, this.r*0.04);

      // hanging loop
      ctx.strokeStyle = '#666'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, -this.r - this.r*0.175, this.r*0.12, this.r*0.18, 0, Math.PI, 0); ctx.stroke();

      // simple decorative dots (static, no moving elements)
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.arc(-this.r*0.15, -this.r*0.05, Math.max(1, this.r*0.06), 0, Math.PI*2);
      ctx.arc(this.r*0.2, -this.r*0.15, Math.max(1, this.r*0.05), 0, Math.PI*2);
      ctx.arc(0, this.r*0.25, Math.max(1, this.r*0.04), 0, Math.PI*2);
      ctx.fill();

      // highlight ellipse
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.ellipse(-this.r*0.35, -this.r*0.35, this.r*0.35, this.r*0.55, -0.5, 0, Math.PI*2); ctx.fill();

      ctx.restore();
    } else {
      // Santa hat target based on reference image
      ctx.save();
      ctx.translate(this.x, this.y);
      
      // white curved brim
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, this.r*0.3, this.r*1.0, this.r*0.45, 0, 0, Math.PI*2);
      ctx.fill();
      ctx.stroke();
      
      // red cone hat
      ctx.fillStyle = this.color || '#d32f2f';
      ctx.beginPath();
      ctx.moveTo(-this.r*0.9, this.r*0.2);  // left brim
      ctx.lineTo(this.r*0.9, this.r*0.2);   // right brim
      ctx.lineTo(this.r*0.3, -this.r*1.3);  // right side to point
      ctx.lineTo(0, -this.r*1.5);           // top point
      ctx.lineTo(-this.r*0.3, -this.r*1.3); // left side to point
      ctx.closePath();
      ctx.fill();
      
      // darker red shading on left side
      ctx.fillStyle = this._darken(this.color || '#d32f2f', 0.18);
      ctx.beginPath();
      ctx.moveTo(-this.r*0.9, this.r*0.2);
      ctx.lineTo(0, -this.r*1.5);
      ctx.lineTo(-this.r*0.2, -this.r*0.9);
      ctx.closePath();
      ctx.fill();
      
      // white pom-pom at top
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(0, -this.r*1.5, this.r*0.55, 0, Math.PI*2);
      ctx.fill();
      ctx.stroke();
      
      // highlight on hat cone
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.ellipse(this.r*0.2, -this.r*0.8, this.r*0.3, this.r*0.4, 0.4, 0, Math.PI*2);
      ctx.fill();
      
      ctx.restore();
    }
  }

  // small helper to darken a hex color by amount (0..1)
  _darken(hex, amt){
    try{
      const c = hex.replace('#','');
      const num = parseInt(c,16);
      let r = (num >> 16) & 0xFF;
      let g = (num >> 8) & 0xFF;
      let b = num & 0xFF;
      r = Math.max(0, Math.floor(r * (1-amt)));
      g = Math.max(0, Math.floor(g * (1-amt)));
      b = Math.max(0, Math.floor(b * (1-amt)));
      return '#' + ((1<<24) + (r<<16) + (g<<8) + b).toString(16).slice(1);
    }catch(e){ return hex; }
  }
}

class Snowball {
  constructor(x,y,vx,vy){
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.speed = Math.hypot(vx,vy);
    this.radius = 8; // visual radius of snowball
  }
  update(dt){ this.x += this.vx * dt; this.y += this.vy * dt; }
  draw(ctx){
    ctx.save();
    ctx.translate(this.x, this.y);
    // white snowball with subtle bluish highlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0,0,this.radius,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = 'rgba(180,200,255,0.25)';
    ctx.beginPath(); ctx.arc(-this.radius*0.35, -this.radius*0.35, this.radius*0.45, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.05)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(0,0,this.radius,0,Math.PI*2); ctx.stroke();
    ctx.restore();
  }
}

class SliceParticle {
  // slice line that travels across the screen when a target is hit
  constructor(x,y,r,angle){
    this.x = x; this.y = y; this.r = r; this.angle = angle;
    this.life = 0.15; // duration in seconds
    this.maxLife = 0.15;
    this.speed = 800; // pixels per second along the slice direction
  }
  update(dt){
    this.life -= dt;
    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;
  }
  draw(ctx){
    const progress = 1 - (this.life / this.maxLife); // 0 to 1
    const opacity = Math.max(0, 1 - progress * 1.5); // fade out
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const len = this.r * 2;
    const sx = this.x - Math.cos(this.angle) * len / 2;
    const sy = this.y - Math.sin(this.angle) * len / 2;
    const ex = this.x + Math.cos(this.angle) * len / 2;
    const ey = this.y + Math.sin(this.angle) * len / 2;
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.restore();
  }
}

function spawnTarget(){
  // randomly spawn a Santa hat or an ornament with varied sizes/colors
  const isOrnament = Math.random() < 0.45; // ~45% ornaments
  let r, color;
  if(isOrnament){
    r = 14 + Math.random()*12; // ornament radius ~14-26 (increased from 10-22)
    const palette = ['#c41e3a','#d4af37','#2e8b57','#1e90ff','#9b30ff','#ff6f61'];
    color = palette[Math.floor(Math.random()*palette.length)];
  } else {
    r = 16 + Math.random()*12; // hat radius ~16-28 (increased from 12-24)
    color = '#d32f2f';
  }
  // spawn at the top and let the targets fall down (Keyboard Ninja style)
  const x = r + Math.random()*(W - 2*r);
  const y = -r - 10;
  // small horizontal drift velocity (px per second)
  const dir = (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random()*40);
  // vertical fall speed
  const speed = 80 + Math.random()*160;
  const type = isOrnament ? 'ornament' : 'hat';
  const t = new Target(x,y,r,speed,dir, type, color);
  t.falling = true; // mark as falling so update() moves vertically
  targets.push(t);
}

function spawnWave(){
  // alternate between 1 and 2 targets: wave 1 = 1, wave 2 = 2, wave 3 = 1, wave 4 = 2, etc.
  const targetCount = (spawnDifficulty % 2 === 0) ? 2 : 1;
  for(let i = 0; i < targetCount; i++){
    spawnTarget();
  }
  // spawn bunny only on even-numbered waves
  if(spawnDifficulty % 2 === 0){
    spawnBunny();
  }
  spawnDifficulty += 1; // increment wave counter
}

function spawnBunny(){
  // spawn a bunny (avoid this!)
  const r = 14 + Math.random()*10; // bunny radius ~14-24
  const x = r + Math.random()*(W - 2*r);
  const y = -r - 10;
  const dir = (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random()*40);
  const speed = 80 + Math.random()*160;
  const t = new Target(x,y,r,speed,dir, 'bunny', null);
  t.falling = true;
  targets.push(t);
}

function resetGame(){
  targets = []; knives = []; particles = []; score = 0; timeLeft = 90; running=false; paused = false; spawnDifficulty = 1; hardModeSpawnTimer = 0;
  scoreEl.textContent = score; timeEl.textContent = timeLeft;
  if(highScoreEl) highScoreEl.textContent = highScore;
  pauseBtn.disabled = true;
  pauseBtn.textContent = 'Pause';
}

function startGame(){
  resetGame(); running = true; lastTime = performance.now(); lastSpawn = 0; spawnWave(); loop(lastTime);
  pauseBtn.disabled = false;
}

startBtn.addEventListener('click', ()=>{ if(!running) startGame(); });
restartBtn.addEventListener('click', ()=>{ resetGame(); });

// Pause button
pauseBtn.addEventListener('click', ()=>{
  if(running){
    paused = !paused;
    pauseBtn.textContent = paused ? 'Resume' : 'Pause';
  }
});

// Mute button
muteBtn.addEventListener('click', ()=>{
  soundEnabled = !soundEnabled;
  muteBtn.textContent = soundEnabled ? '🔊 Sound' : '🔇 Muted';
});

// --- Hover-to-slice controls (Keyboard Ninja style) ---
// canvas mousemove handler: detect hover over targets and remove them
canvas.addEventListener('mousemove', (e) => {
  if(!running) return;
  const rect = canvas.getBoundingClientRect();
  const cx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const cy = (e.clientY - rect.top) * (canvas.height / rect.height);
  // check all targets more carefully
  for(let i = targets.length-1; i>=0; i--){
    const t = targets[i];
    const dx = cx - t.x, dy = cy - t.y;
    const dist = Math.hypot(dx,dy);
    // hit radius is slightly larger than visual radius for easier targeting
    if(dist < t.r * 1.15){
      // play slice sound
      playSliceSound();
      // create slice particles in multiple directions
      for(let j = 0; j < 3; j++){
        const angle = (j / 3) * Math.PI * 2;
        particles.push(new SliceParticle(t.x, t.y, t.r, angle));
      }
      score += t.points; scoreEl.textContent = score;
      if(score > highScore){ highScore = score; saveHighScore(); if(highScoreEl) highScoreEl.textContent = highScore; showToast('New High Score!', 1200); }
      targets.splice(i,1);
    }
  }
});

// touch support: treat touch move as mouse move for mobile
canvas.addEventListener('touchmove', (e)=>{
  if(!running) return;
  if(!e.touches || e.touches.length === 0) return;
  const t0 = e.touches[0];
  const rect = canvas.getBoundingClientRect();
  const cx = (t0.clientX - rect.left) * (canvas.width / rect.width);
  const cy = (t0.clientY - rect.top) * (canvas.height / rect.height);
  // check all targets more carefully
  for(let i = targets.length-1; i>=0; i--){
    const t = targets[i];
    const dx = cx - t.x, dy = cy - t.y;
    const dist = Math.hypot(dx,dy);
    // hit radius is slightly larger than visual radius for easier targeting
    if(dist < t.r * 1.15){
      // play slice sound
      playSliceSound();
      // create slice particles in multiple directions
      for(let j = 0; j < 3; j++){
        const angle = (j / 3) * Math.PI * 2;
        particles.push(new SliceParticle(t.x, t.y, t.r, angle));
      }
      score += t.points; scoreEl.textContent = score;
      if(score > highScore){ highScore = score; saveHighScore(); if(highScoreEl) highScoreEl.textContent = highScore; showToast('New High Score!', 1200); }
      targets.splice(i,1);
    }
  }
  e.preventDefault();
});

// Pre-start warning modal: require acknowledgement before enabling Start
const warningModal = document.getElementById('warningModal');
const ackBtn = document.getElementById('ackBtn');
if(warningModal && ackBtn){
  // Start button initially disabled in HTML. Show modal until acknowledged.
  ackBtn.addEventListener('click', ()=>{
    warningModal.setAttribute('hidden','');
    startBtn.disabled = false;
    // focus to capture keyboard
    window.focus();
  });
}

let lastTime = 0;
function loop(now){
  const dt = (now - lastTime) / 1000; lastTime = now;
  if(!running) return;

  // if paused, don't update time or entities, but still draw and request next frame
  if(!paused){
    // update timer
    timeLeft -= dt;
    if(timeLeft <= 0){ timeLeft = 0; running = false; timeEl.textContent = 0; showGameOver(); }
    timeEl.textContent = Math.ceil(timeLeft);

    // spawn periodically (falling targets)
    lastSpawn += dt;
    if(lastSpawn > 0.9){ spawnWave(); lastSpawn = 0; }

    // hard mode: after 45 seconds (halfway), spawn 2 extra objects every 4 seconds
    if(timeLeft <= 45){
      hardModeSpawnTimer += dt;
      if(hardModeSpawnTimer >= 4){
        spawnTarget();
        spawnTarget();
        hardModeSpawnTimer = 0;
      }
    }

    // update entities
    targets.forEach(t=>t.update(dt));
    particles.forEach(p=>p.update(dt));

    // remove targets that fell past bottom
    for(let i = targets.length-1; i>=0; i--){
      const t = targets[i];
      if(t.y - t.r > H + 50){ targets.splice(i,1); }
    }

    // remove expired particles
    for(let i = particles.length-1; i>=0; i--){
      if(particles[i].life <= 0){ particles.splice(i,1); }
    }
  }

  // draw
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle = '#08121b';
  ctx.fillRect(0,0,W,H);
  targets.forEach(t=>t.draw(ctx));
  particles.forEach(p=>p.draw(ctx));

  // draw ground on top
  ctx.fillStyle = 'rgba(8,32,38,0.6)'; ctx.fillRect(0,H-40,W,40);

  // draw pause overlay if paused
  if(paused){
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0,0,W,H);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 36px sans-serif'; ctx.textAlign='center';
    ctx.fillText('PAUSED', W/2, H/2 - 20);
    ctx.font = '16px sans-serif'; ctx.fillText('Click Pause to resume', W/2, H/2 + 20);
  }

  if(running) requestAnimationFrame(loop);
}

function showGameOver(){
  // simple overlay
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0,0,W,H);
  ctx.fillStyle = '#fff'; ctx.font = '28px sans-serif'; ctx.textAlign='center';
  ctx.fillText('Time! Final Score: ' + score, W/2, H/2 - 26);
  ctx.font = '20px sans-serif'; ctx.fillText('High Score: ' + highScore, W/2, H/2 + 6);
  ctx.font = '16px sans-serif'; ctx.fillText('Press Start to play again', W/2, H/2 + 36);
}

// responsive canvas scaling to container width
function fitCanvas(){
  const containerW = canvas.clientWidth;
  const scale = containerW / W;
  canvas.style.height = Math.round(H * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// initialize
loadHighScore();
resetGame();
