const NS='http://www.w3.org/2000/svg';
const mk=(tag,attrs,parent)=>{const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);parent&&parent.appendChild(e);return e;};
function rosette(cx,cy,R,n,k,a){let d='';for(let j=0;j<n;j++){const ph=j/n*Math.PI*2;for(let i=0;i<=360;i++){const t=i/360*Math.PI*2,r=R+a*Math.sin(k*t+ph)+a*.45*Math.sin((2*k+1)*t-ph);d+=(i?'L':'M')+(cx+r*Math.cos(t)).toFixed(1)+' '+(cy+r*Math.sin(t)).toFixed(1);}}return d;}
const deco=document.getElementById('deco'), deco2=document.getElementById('deco2');
mk('path',{d:rosette(800,190,125,24,9,28),stroke:'#1f3a34','stroke-width':.6,opacity:.5},deco);
mk('path',{d:rosette(800,190,68,16,7,15),stroke:'#a8455a','stroke-width':.55,opacity:.55},deco);
mk('path',{d:rosette(500,245,210,28,11,36),stroke:'#1f3a34','stroke-width':.45,opacity:.35},deco2);

/* strings: guilloché lines that ring when plucked */
const S=document.getElementById('strings'), FREQ=[329.63,261.63,196,130.81,110,87.31] /* FACGCE, low to high read right to left */, N=6;
const strings=FREQ.map((f,i)=>{const y=22+i*31; const g=mk('g',{},S); const lines=[];
  for(let j=0;j<5;j++)lines.push(mk('path',{fill:'none',stroke:j%2?'#a8455a':'#1f3a34','stroke-width':.5+i*.12,opacity:.6,'vector-effect':'non-scaling-stroke'},g));
  return {f,y,lines,amp:0,phase:0,base:2+i*.6};});
function draw(t){strings.forEach((s,i)=>{s.lines.forEach((p,j)=>{let d='';const A=s.base+s.amp, ph=j/5*Math.PI;
  for(let k=0;k<=120;k++){const u=k/120,x=u*1000;const y=s.y+A*Math.sin(Math.PI*u)*Math.sin(ph+6*u+t*.004*(1+s.amp*.4))+A*.4*Math.sin(3*Math.PI*u)*Math.cos(ph+t*.003);d+=(k?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);}
  p.setAttribute('d',d);}); s.amp*=.95;}); requestAnimationFrame(draw);}
requestAnimationFrame(draw);
let ctx=null, out=null; const bufs={};
/* a warmer plucked string: Karplus-Strong with a soft, pluck-position-filtered excitation,
   then a guitar-body resonance (a few filters) and a small room (generated reverb) */
function ks(f){const sr=ctx.sampleRate,len=Math.floor(sr*3),b=ctx.createBuffer(1,len,sr),d=b.getChannelData(0),P=Math.max(2,Math.round(sr/f));
  let r=new Float32Array(P);for(let i=0;i<P;i++)r[i]=Math.random()*2-1;
  for(let pass=0;pass<3;pass++){const t=new Float32Array(P);for(let i=0;i<P;i++)t[i]=(r[(i+P-1)%P]+2*r[i]+r[(i+1)%P])/4;r=t;}
  const pos=Math.floor(P*.18),e=new Float32Array(P);for(let i=0;i<P;i++)e[i]=r[i]-r[(i+pos)%P];r=e;
  const loss=.4985+Math.min(.0012,f/400000);
  for(let i=0;i<len;i++){const k=i%P,nx=(k+1)%P;d[i]=r[k];r[k]=loss*(r[k]+r[nx]);}
  for(let i=0;i<Math.min(len,sr*.004);i++)d[i]*=i/(sr*.004);
  return b;}
function room(){const sr=ctx.sampleRate,len=Math.floor(sr*1.6),b=ctx.createBuffer(2,len,sr);
  for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.2)*(i<sr*.012?0:1);}return b;}
function chain(){const body=[[100,1.1,6],[205,1.6,4],[420,2,2],[2600,1,-4]].map(([f,q,g])=>{const b=ctx.createBiquadFilter();b.type='peaking';b.frequency.value=f;b.Q.value=q;b.gain.value=g;return b;});
  const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=4800;
  const dry=ctx.createGain();dry.gain.value=.85;const wet=ctx.createGain();wet.gain.value=.22;const rv=ctx.createConvolver();rv.buffer=room();
  const comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=3;
  const inp=ctx.createGain();let n=inp;for(const b of body){n.connect(b);n=b;}n.connect(lp);lp.connect(dry);lp.connect(rv);rv.connect(wet);dry.connect(comp);wet.connect(comp);comp.connect(ctx.destination);return inp;}
function pluck(i){if(!ctx)return;if(!out)out=chain();strings[i].amp=14;const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=bufs[i]||(bufs[i]=ks(strings[i].f));src.playbackRate.value=1+(Math.random()-.5)*.002;g.gain.value=.5;src.connect(g).connect(out);src.start(ctx.currentTime+Math.random()*.006);}
let last=null;
function yToString(ev){const r=S.getBoundingClientRect();return (ev.clientY-r.top)/r.height*200;}
S.addEventListener('pointerdown',ev=>{if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();}last=yToString(ev);
  let best=0;strings.forEach((s,i)=>{if(Math.abs(s.y-last)<Math.abs(strings[best].y-last))best=i;});pluck(best);S.setPointerCapture(ev.pointerId);});
S.addEventListener('pointermove',ev=>{const y=yToString(ev);if(last===null){last=y;return;}
  strings.forEach((s,i)=>{if((last-s.y)*(y-s.y)<0){if(ctx&&ev.buttons)pluck(i);else s.amp=Math.max(s.amp,6);}});last=y;});
S.addEventListener('pointerleave',()=>last=null);

const note=document.getElementById('note'),flip=document.getElementById('flip');
flip.onclick=()=>{const f=note.classList.toggle('flipped');flip.textContent=f?'Turn it back':'Turn it over';};

/* walking robot: Verlet ragdoll with motors in hips and knees */
(() => {
  const cv = document.getElementById('walker'), c2 = cv.getContext('2d');
  const out = document.getElementById('wdist'), msg = document.getElementById('wmsg');
  let GYRO = 40, GD = 6, KP = 120, KD = 10, TMAX = 90, FALL_H = .75, FALL_P = .38, IDLE = .5, HT = .7, HS = .5, KT = 1.3, FR = .85; const G = 9.8, DT = 1 / 60, SUB = 4, h = DT / SUB, PX = 110;
  const LEN = { head: .22, torso: .5, thigh: .42, shin: .42, foot: .2 };

  function make() {
    const P = (x, y) => ({ x, y, px: x, py: y });
    const hipY = -(LEN.thigh + LEN.shin) + .001;
    const b = { H: P(0, hipY - LEN.torso - LEN.head), N: P(0, hipY - LEN.torso), P: P(0, hipY),
      KL: P(.02, hipY + LEN.thigh), FL: P(.02, 0), TL: P(.02 + LEN.foot, 0), KR: P(-.02, hipY + LEN.thigh), FR: P(-.02, 0), TR: P(-.02 + LEN.foot, 0), fallen: false, t: 0 };
    b.cons = [['H','N',LEN.head],['N','P',LEN.torso],['H','P',LEN.head+LEN.torso],['P','KL',LEN.thigh],['KL','FL',LEN.shin],['P','KR',LEN.thigh],['KR','FR',LEN.shin],
      ['FL','TL',LEN.foot],['KL','TL',Math.hypot(LEN.shin,LEN.foot)],['FR','TR',LEN.foot],['KR','TR',Math.hypot(LEN.shin,LEN.foot)]];
    return b;
  }
  const ang = (ax, ay, bx, by) => Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
  const clamp = (v, m) => Math.max(-m, Math.min(m, v));

  // Joint motors as real torques: a force on the child limb, an opposite one on the parent limb and the
  // rest on the joint, so the forces sum to zero. Motors can bend the robot but cannot push it along.
  const perp = (x, y) => [-y, x];
  function torque(b, pivot, child, parent, tau) {
    const o = b[pivot], c = b[child], q = b[parent];
    const cx = c.x - o.x, cy = c.y - o.y, qx = q.x - o.x, qy = q.y - o.y;
    const rc = cx * cx + cy * cy || 1e-6, rq = qx * qx + qy * qy || 1e-6, k = tau * h * h;
    const [pcx, pcy] = perp(cx, cy), [pqx, pqy] = perp(qx, qy);
    const fcx = pcx / rc * k, fcy = pcy / rc * k, fqx = -pqx / rq * k, fqy = -pqy / rq * k;
    c.x += fcx; c.y += fcy; q.x += fqx; q.y += fqy; o.x -= fcx + fqx; o.y -= fcy + fqy;
  }
  function hipAngle(b, K, prev) { const X = prev ? 'px' : 'x', Y = prev ? 'py' : 'y';
    return -ang(b.P[X] - b.N[X], b.P[Y] - b.N[Y], b[K][X] - b.P[X], b[K][Y] - b.P[Y]); }      // forward is positive
  function kneeAngle(b, K, F, prev) { const X = prev ? 'px' : 'x', Y = prev ? 'py' : 'y';
    return ang(b[K][X] - b.P[X], b[K][Y] - b.P[Y], b[F][X] - b[K][X], b[F][Y] - b[K][Y]); }  // bent back is positive
  function hipMotor(b, K, target, k) {
    const cur = hipAngle(b, K), w = (cur - hipAngle(b, K, true)) / h;
    const tau = clamp(k * KP * (target - cur) - KD * w, TMAX);
    torque(b, 'P', K, 'N', -tau);           // positive torque swings the thigh back, so flip it
  }
  function kneeMotor(b, K, F, target, k) {
    const t = Math.max(0, Math.min(2.3, target)), cur = kneeAngle(b, K, F), w = (cur - kneeAngle(b, K, F, true)) / h;
    const tau = clamp(k * KP * (t - cur) - KD * w, TMAX);
    torque(b, K, F, 'P', tau);
  }
  function step(b, ctl) {
    for (let s = 0; s < SUB; s++) {
      for (const n of ['H','N','P','KL','FL','TL','KR','FR','TR']) { const p = b[n];
        const vx = (p.x - p.px) * .999, vy = (p.y - p.py) * .999; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + G * h * h; }
      hipMotor(b, 'KL', ctl.hl, ctl.sl); hipMotor(b, 'KR', ctl.hr, ctl.sr);
      kneeMotor(b, 'KL', 'FL', ctl.kl, 1); kneeMotor(b, 'KR', 'FR', ctl.kr, 1);
      // gyroscope: nudges the torso upright, a little
      const up = ang(0, -1, b.N.x - b.P.x, b.N.y - b.P.y), upP = ang(0, -1, b.N.px - b.P.px, b.N.py - b.P.py); { const tau = clamp(-GYRO * up - GD * (up - upP) / h, TMAX); const n = b.N, o = b.P, dx = n.x - o.x, dy = n.y - o.y, r = dx * dx + dy * dy, k = tau * h * h / r; n.x += -dy * k; n.y += dx * k; o.x -= -dy * k; o.y -= dx * k; }
      for (let it = 0; it < 6; it++) {
        for (const [a, c, L] of b.cons) { const A = b[a], C = b[c], dx = C.x - A.x, dy = C.y - A.y, d = Math.hypot(dx, dy) || 1e-6, f = (d - L) / d * .5;
          A.x += dx * f; A.y += dy * f; C.x -= dx * f; C.y -= dy * f; }
        for (const n of ['H','N','P','KL','FL','TL','KR','FR','TR']) { const p = b[n];
          if (p.y > 0) { p.y = 0; const fr = n[0] === 'F' || n[0] === 'T' ? FR : .5; p.px = p.x - (p.x - p.px) * (1 - fr); if (p.py < 0) p.py = 0; } }
      }
    }
    b.t += DT;
    if (b.H.y > -FALL_H || b.P.y > -FALL_P) b.fallen = true;
  }
  const keyCtl = keys => {
    const fwdL = keys.a ? 1 : keys.d ? -1 : 0;
    return { hl: fwdL * HT, hr: -fwdL * HT, sl: fwdL ? HS : IDLE, sr: fwdL ? HS : IDLE, kl: keys.j ? KT : .05, kr: keys.l ? KT : .05 };
  };
  const policyCtl = (q, t) => { const s = Math.sin(q.w * t), s2 = Math.sin(q.w * t + Math.PI);
    return { hl: q.ah * s + q.hb, hr: q.ah * s2 + q.hb, sl: 1, sr: 1,
      kl: q.kb + q.ak * Math.max(0, Math.sin(q.w * t + q.pk)), kr: q.kb + q.ak * Math.max(0, Math.sin(q.w * t + q.pk + Math.PI)) }; };

  function simulate(q, secs) { const b = make(); for (let i = 0; i < secs * 60 && !b.fallen; i++) step(b, policyCtl(q, b.t)); return b.P.x; }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const randomPolicy = () => ({ w: rnd(3, 9), ah: rnd(.2, 1.1), hb: rnd(-.2, .4), ak: rnd(.2, 1.6), kb: rnd(0, .5), pk: rnd(0, 6.28) });
  const mutate = q => { const r = {}; for (const k in q) r[k] = q[k] * (1 + rnd(-.15, .15)) + rnd(-.05, .05); r.w = Math.max(2, r.w); return r; };

  let body = make(), keys = {}, best = 0, mode = 'you', pol = null, gen = 0, bestPol = null, bestAI = -Infinity;
  const reset = () => { body = make(); msg.textContent = mode === 'ai' ? `Generation ${gen}. Best so far: ${bestAI.toFixed(1)} m.` : 'A / D swing the thighs, J / L bend the knees. R starts over.'; };

  function draw() {
    const s = devicePixelRatio, W = Math.round(cv.clientWidth * s), Hh = Math.round(cv.clientHeight * s);
    if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; }
    const camX = body.P.x, gy = Hh - 34 * s;
    const X = x => W * .38 + (x - camX) * PX * s, Y = y => gy + y * PX * s;
    c2.clearRect(0, 0, W, Hh);
    c2.strokeStyle = '#1f3a34'; c2.lineWidth = 1.2 * s; c2.beginPath(); c2.moveTo(0, gy); c2.lineTo(W, gy); c2.stroke();
    c2.font = `${10 * s}px "Work Sans", sans-serif`; c2.fillStyle = '#56685f';
    for (let r = Math.floor((camX - 4) * 10); r < (camX + 6) * 10; r++) { const m = r / 10, x = X(m);
      c2.beginPath(); c2.moveTo(x, gy); c2.lineTo(x, gy + (r % 10 === 0 ? 10 : r % 5 === 0 ? 6 : 3) * s); c2.lineWidth = .7 * s; c2.stroke();
      if (r % 10 === 0) c2.fillText(r ? `${r < 0 ? '−' : ''}${Math.abs(r / 10)} m` : 'start', x + 3 * s, gy + 22 * s); }
    if (best > 0) { const bx = X(best); c2.strokeStyle = '#a8455a'; c2.setLineDash([4 * s, 4 * s]); c2.beginPath(); c2.moveTo(bx, gy - 120 * s); c2.lineTo(bx, gy); c2.stroke(); c2.setLineDash([]); c2.fillStyle = '#a8455a'; c2.fillText('your best', bx + 4 * s, gy - 110 * s); }
    const seg = (a, b, w, col) => { c2.strokeStyle = col; c2.lineWidth = w * s; c2.lineCap = 'round'; c2.beginPath(); c2.moveTo(X(body[a].x), Y(body[a].y)); c2.lineTo(X(body[b].x), Y(body[b].y)); c2.stroke(); };
    seg('P', 'KR', 7, '#7d8f83'); seg('KR', 'FR', 6, '#7d8f83'); seg('FR', 'TR', 5, '#7d8f83');
    seg('N', 'P', 12, '#1f3a34');
    seg('P', 'KL', 7, '#a8455a'); seg('KL', 'FL', 6, '#a8455a'); seg('FL', 'TL', 5, '#a8455a');
    const hx = X(body.H.x), hy = Y(body.H.y), a = Math.atan2(body.H.y - body.N.y, body.H.x - body.N.x) + Math.PI / 2;
    c2.save(); c2.translate(hx, hy); c2.rotate(a); c2.fillStyle = '#dfe5cf'; c2.strokeStyle = '#1f3a34'; c2.lineWidth = 2 * s;
    c2.beginPath(); c2.roundRect(-13 * s, -11 * s, 26 * s, 22 * s, 5 * s); c2.fill(); c2.stroke();
    c2.fillStyle = '#a8455a'; c2.beginPath(); c2.arc(5 * s, -1 * s, 3 * s, 0, 7); c2.fill();
    c2.beginPath(); c2.moveTo(0, -11 * s); c2.lineTo(0, -19 * s); c2.stroke(); c2.beginPath(); c2.arc(0, -21 * s, 2.5 * s, 0, 7); c2.stroke(); c2.restore();
    for (const n of ['P', 'KL', 'KR']) { c2.fillStyle = '#e9ecdf'; c2.strokeStyle = '#1f3a34'; c2.lineWidth = 1.6 * s; c2.beginPath(); c2.arc(X(body[n].x), Y(body[n].y), 4 * s, 0, 7); c2.fill(); c2.stroke(); }
  }
  let acc = 0, lastT = performance.now();
  function loop(now) {
    acc += Math.min(.1, (now - lastT) / 1000); lastT = now;
    while (acc >= DT) { acc -= DT;
      if (!body.fallen && (mode === 'you' || pol)) { step(body, mode === 'ai' ? policyCtl(pol, body.t) : keyCtl(keys));
        out.textContent = `${body.P.x < -.05 ? '−' + (-body.P.x).toFixed(1) : Math.max(0, body.P.x).toFixed(1)} m`;
        if (mode === 'you') backwards(body);
        if (mode === 'ai' && body.t > 10) { body.fallen = true; body.timeout = true; } }
      else if (body.fallen && !body.reported) { body.reported = true; const d = Math.max(0, body.P.x);
        if (mode === 'you') { if (d > best) best = d;
          msg.textContent = body.P.x < -.5 ? `Fell over at −${(-body.P.x).toFixed(1)} m. Backwards and down. Bold strategy. Press R.` : `Fell over at ${d.toFixed(1)} m. Best: ${best.toFixed(1)} m. Press R.`; }
        else msg.textContent = body.P.x < -.5 ? `The computer walked backwards (−${(-body.P.x).toFixed(1)} m). It must have watched you play.` : d < 3 ? `The computer fell over at ${d.toFixed(1)} m after ${gen} generations. Give it more training.` : `The computer got ${d.toFixed(1)} m after ${gen} generations. It's random search, not a neural network. Still beats most people.`; } }
    draw(); requestAnimationFrame(loop);
  }
  const map = { KeyA: 'a', KeyD: 'd', KeyJ: 'j', KeyL: 'l' };
  cv.addEventListener('keydown', e => { if (map[e.code]) { keys[map[e.code]] = true; e.preventDefault(); if (mode === 'ai' && !trainBtn.disabled) { mode = 'you'; reset(); } } if (e.code === 'KeyR' && !trainBtn.disabled) { mode = 'you'; reset(); } });
  cv.addEventListener('keyup', e => { if (map[e.code]) keys[map[e.code]] = false; });
  cv.addEventListener('blur', () => keys = {});
  cv.addEventListener('pointerdown', () => cv.focus());
  document.querySelectorAll('[data-key]').forEach(btn => {
    const k = btn.dataset.key;
    btn.addEventListener('pointerdown', e => { e.preventDefault(); if (trainBtn.disabled) return; if (k === 'r') { mode = 'you'; reset(); return; } if (mode === 'ai') { mode = 'you'; reset(); } keys[k] = true; });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => btn.addEventListener(ev, () => keys[k] = false));
  });
  // walking backwards: one line per milestone, each said once per run
  const BACK = [[.5, 'Wrong way. The CV is to the right.'], [1.5, 'Still backwards. Technically that\'s a moonwalk.'],
    [3, 'You are now walking away from the job offer.'], [5, 'Five metres in reverse. Is this a rollback?'],
    [8, 'At this point you\'re undoing my whole career.'], [12, 'git revert, but with legs. Respect.']];
  function backwards(b) { const d = -b.P.x; while ((b.back || 0) < BACK.length && d > BACK[b.back || 0][0]) { msg.textContent = BACK[b.back || 0][1]; b.back = (b.back || 0) + 1; } }

  // training in small batches, so you can watch it learn (and read its excuses)
  const TRAIN_LINES = [[0, 'Initialising some random legs.'], [10, 'Mostly falls over, but with confidence.'], [25, 'Has discovered that legs exist.'],
    [45, 'Tried the moonwalk. Rejected.'], [65, 'Walking. Well, controlled falling.'], [90, 'Almost has rhythm.'], [110, 'Good enough to ship.'],
    [130, 'Now overthinking it.'], [170, 'Asking for a raise.'], [220, 'Has started writing its own CV.'], [300, 'Refuses to do standups.'],
    [400, 'Considering a career in PKI.'], [600, 'Out-walks the author. You can stop now.']];
  const trainBtn = document.getElementById('train');
  trainBtn.onclick = () => {
    if (trainBtn.disabled) return; trainBtn.disabled = true; mode = 'ai'; pol = null; body = make(); body.fallen = true; body.reported = true;
    const goal = gen + 120;
    const batch = () => {
      for (let i = 0; i < 8 && gen < goal; i++) { gen++; const q = bestPol && Math.random() < .75 ? mutate(bestPol) : randomPolicy(); const d = simulate(q, 10); if (d > bestAI) { bestAI = d; bestPol = q; } }
      msg.textContent = `Generation ${gen}, best ${Math.max(0, bestAI).toFixed(1)} m. ${TRAIN_LINES.filter(([g]) => g <= gen).pop()[1]}`;
      if (gen < goal) setTimeout(batch, 110);
      else { pol = bestPol; body = make(); trainBtn.disabled = false; trainBtn.textContent = 'Train 120 more generations'; cv.focus(); }
    };
    batch();
  };
  reset(); requestAnimationFrame(loop);
})();


/* counterfeit detector */
const det=document.getElementById('det');
document.getElementById('check').onclick=async()=>{
  const steps=[['Loading model','1 banknote, 3 layers'],['Checking guilloché','sharp'],['Checking microprint','says "keycloak"'],['Checking serial','PKI 2026 000001'],['Checking the strings','FACGCE, in tune'],['Checking the handshake','1 round trip']];
  det.innerHTML='<div class="meter"><i></i></div>';const bar=det.querySelector('i');
  for(let i=0;i<steps.length;i++){await new Promise(r=>setTimeout(r,450));const row=document.createElement('div');row.className='row';row.innerHTML=`<span>${steps[i][0]}</span><span>${steps[i][1]}</span>`;det.appendChild(row);bar.style.width=((i+1)/steps.length*100)+'%';}
  await new Promise(r=>setTimeout(r,400));
  const v=document.createElement('div');v.className='verdict';v.textContent='Genuine. 100% confident.';det.appendChild(v);
  const p=document.createElement('p');p.style.cssText='margin:.2rem 0 0;color:#56685f';p.textContent='It was trained on exactly one banknote, this one. In machine learning that\'s called overfitting. In a CV it\'s called focus.';det.appendChild(p);
};

const io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&e.target.classList.add('seen')),{threshold:.25});
document.querySelectorAll('.msg').forEach(m=>io.observe(m));
