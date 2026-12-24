// ===== Sonidos de computador antiguo, creados por código (no hay archivos que descargar) =====
(() => {
const VOLUMEN = .6;                  // volumen general, de 0 a 1
const ZUMBIDO = .008;                // zumbido de fondo del computador (0 = sin zumbido)
// Para usar un sonido tuyo: sube el archivo junto a la página y escribe su nombre, por ejemplo error:'error.mp3'
const ARCHIVOS = {
  boton:'', letra:'', tecla:'', abrir:'', cerrar:'', error:'', exito:'', luz:'', unir:'', sospechoso:'', victoria:'',
  datos:'', papel:'', corte:'', palanca:'', tic:'', alarma:'', trampa:'',
};

let ctx = null, salida = null, fondo = null, ruidoBase = null, mudo = false;
const cargados = {}, ultimo = {};
try { mudo = localStorage.santaMudo === '1'; } catch(e) {}

function ruido(c){ if(ruidoBase?.sampleRate === c.sampleRate) return ruidoBase;
  const b = c.createBuffer(1, c.sampleRate*2, c.sampleRate), d = b.getChannelData(0); for(let i=0;i<d.length;i++) d[i] = Math.random()*2-1; return ruidoBase = b; }
// Pitido: forma de onda, de una frecuencia a otra
function pito(c, s, t, dura, f0, f1=f0, vol=.2, tipo='square'){
  const o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f0,t); if(f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dura);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+.004); g.gain.setValueAtTime(vol,t+Math.max(.004,dura-.02)); g.gain.linearRampToValueAtTime(0,t+dura);
  o.connect(g).connect(s); o.start(t); o.stop(t+dura+.02);
}
// Soplido o golpe: ruido filtrado que se apaga
function soplo(c, s, t, dura, f0, f1=f0, vol=.2, q=1, tipo='bandpass'){
  const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = ruido(c); n.loop = true;
  f.type = tipo; f.Q.value = q; f.frequency.setValueAtTime(f0,t); f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+dura);
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.0008,t+dura); n.connect(f).connect(g).connect(s); n.start(t,Math.random()); n.stop(t+dura+.02);
}
const disco = (c,s,t,n,vol=.16) => { for(let i=0;i<n;i++){ const k = t+i*.075+(i%3)*.012; soplo(c,s,k,.035,900+(i*613)%1500,500,vol,3); pito(c,s,k,.018,90+(i*37)%70,60,vol*.8); } };   // cabezal de disquetera

const SONIDOS = {
  boton:(c,s,t) => { soplo(c,s,t,.03,2600,900,.32,1.5); pito(c,s,t+.004,.028,210,140,.12); },
  letra:(c,s,t) => pito(c,s,t,.012,880+Math.random()*160,undefined,.035),
  tecla:(c,s,t) => { soplo(c,s,t,.022,3400,1800,.26,2); pito(c,s,t,.014,320,240,.06); },
  abrir:(c,s,t) => { pito(c,s,t,.16,90,1500,.07,'sawtooth'); soplo(c,s,t,.22,500,5200,.1,1); pito(c,s,t+.17,.06,1240,undefined,.07); },
  cerrar:(c,s,t) => { pito(c,s,t,.15,1300,70,.07,'sawtooth'); soplo(c,s,t+.1,.06,1200,300,.14,1); },
  error:(c,s,t) => { for(const k of [0,.17]){ pito(c,s,t+k,.13,132,118,.17,'sawtooth'); pito(c,s,t+k,.13,139,124,.11); } },
  exito:(c,s,t) => [523,659,784,1047].forEach((f,i) => pito(c,s,t+i*.085,i === 3 ? .22 : .08,f,f,.11)),
  luz:(c,s,t) => { soplo(c,s,t,.07,300,120,.6,1); pito(c,s,t,.06,70,45,.35,'sine'); for(const k of [.12,.2,.34,.4]) pito(c,s,t+k,.05,100,undefined,.09,'sawtooth'); pito(c,s,t+.52,.7,100,undefined,.045,'sawtooth'); },
  unir:(c,s,t) => { [1200,2100,1200,2100,1650].forEach((f,i) => pito(c,s,t+i*.06,.055,f,f,.055,'sine')); soplo(c,s,t+.32,.2,2300,1500,.09,5); pito(c,s,t+.54,.1,880,undefined,.07); },
  sospechoso:(c,s,t) => { disco(c,s,t,20,.13); soplo(c,s,t,1.7,1800,3400,.05,.7); pito(c,s,t,1.75,55,49,.16,'sawtooth'); pito(c,s,t,1.75,58.3,51.5,.1,'sawtooth'); pito(c,s,t+1.8,.5,82,78,.2,'sawtooth'); soplo(c,s,t+1.8,.45,400,90,.4,.8); },
  victoria:(c,s,t) => { disco(c,s,t,8,.1); [[0,392],[.16,392],[.32,466],[.48,587],[.72,554],[.96,392],[1.2,784]].forEach(([k,f],i) => { pito(c,s,t+.6+k,i === 6 ? .8 : .15,f,f,.1); pito(c,s,t+.6+k,i === 6 ? .8 : .15,f/2,f/2,.08,'triangle'); }); },
  datos:(c,s,t) => { for(let i=0;i<9;i++) pito(c,s,t+i*.045,.03,600+Math.random()*1900,undefined,.05); },
  papel:(c,s,t) => { soplo(c,s,t,.28,1500,4200,.2,.8); soplo(c,s,t+.3,.22,3800,1300,.16,.8); },
  corte:(c,s,t) => { soplo(c,s,t,.05,5200,2200,.5,1.5); pito(c,s,t+.02,.05,1900,300,.12); },
  palanca:(c,s,t) => { soplo(c,s,t,.05,700,260,.55,1.5); pito(c,s,t+.01,.04,150,80,.2); },
  tic:(c,s,t) => { soplo(c,s,t,.02,2900,2100,.2,5); },
  alarma:(c,s,t) => pito(c,s,t,.09,1480,undefined,.1),
  trampa:(c,s,t) => { for(let i=0;i<4;i++) pito(c,s,t+i*.09,.07,1480,undefined,.1); soplo(c,s,t+.38,1.1,1400,50,.75,.6,'lowpass'); pito(c,s,t+.38,.9,110,28,.3,'sawtooth'); },
};
const NOTAS = [330,392,494,587,698,831];     // un tono por color del Simón dice
const fabricar = (c,s,nombre,t,n) => nombre === 'color' ? (pito(c,s,t,.3,NOTAS[n],NOTAS[n],.13), pito(c,s,t,.3,NOTAS[n]/2,NOTAS[n]/2,.07,'triangle')) : SONIDOS[nombre](c,s,t);

function preparar(){
  if(ctx){ if(ctx.state !== 'running') ctx.resume().catch(() => {}); return; }
  const A = window.AudioContext || window.webkitAudioContext; if(!A) return;
  ctx = new A(); salida = ctx.createGain(); salida.gain.value = mudo ? 0 : VOLUMEN*2.6;
  const parlante = ctx.createBiquadFilter(), tope = ctx.createDynamicsCompressor();            // parlante chico: sin graves profundos ni agudos finos
  parlante.type = 'lowpass'; parlante.frequency.value = 6200; salida.connect(parlante).connect(tope).connect(ctx.destination); ctx.resume?.();
  if(ZUMBIDO) for(const [f,v] of [[60,1],[120,.6],[182,.25]]){ const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.value = ZUMBIDO*v; o.connect(g).connect(salida); o.start(); }
  window.Musica?.iniciar(ctx, salida);
  for(const [n,a] of Object.entries(ARCHIVOS)) if(a) fetch(a).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => ctx.decodeAudioData(b)).then(b => cargados[n] = b).catch(() => {});
}
function tocar(nombre, n){
  if(!ctx || mudo || ctx.state !== 'running' || document.hidden) return;
  const ahora = ctx.currentTime, minimo = nombre === 'letra' ? .045 : .03; if(ahora-(ultimo[nombre] ?? -1) < minimo) return; ultimo[nombre] = ahora;
  const pausa = {sospechoso:2.6, victoria:3, trampa:1.8}[nombre]; if(pausa) window.Musica?.bajar(pausa);
  if(cargados[nombre]){ const b = ctx.createBufferSource(); b.buffer = cargados[nombre]; b.connect(salida); b.start(); return; }
  fabricar(ctx, salida, nombre, ahora+.002, n);
}
// Estática continua de la señal: nivel 0..1 y un tono que se aclara al sintonizar. estatica(null) la apaga
function estatica(nivel, tono=220){
  if(!ctx) return; const t = ctx.currentTime;
  if(nivel === null){ if(fondo){ const f = fondo; fondo = null; f.g.gain.setTargetAtTime(0,t,.05); f.go.gain.setTargetAtTime(0,t,.05); setTimeout(() => { f.n.stop(); f.o.stop(); }, 500); } return; }
  window.Musica?.bajar(.8);
  if(!fondo){ const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), o = ctx.createOscillator(), go = ctx.createGain();
    n.buffer = ruido(ctx); n.loop = true; f.type = 'bandpass'; f.Q.value = .6; g.gain.value = go.gain.value = 0; o.type = 'square'; n.connect(f).connect(g).connect(salida); o.connect(go).connect(salida); n.start(); o.start(); fondo = {n,f,g,o,go}; }
  fondo.g.gain.setTargetAtTime(.015+nivel*.17,t,.06); fondo.f.frequency.setTargetAtTime(1200+nivel*1700,t,.06); fondo.go.gain.setTargetAtTime(.012+(1-nivel)*.035,t,.06); fondo.o.frequency.setTargetAtTime(tono,t,.04);
}

// Todo lo que se toca suena; los que tienen sonido propio se saltan el clic
const PROPIO = '.color,.cable,.palancas button,#sonido';
addEventListener('pointerdown', e => { preparar(); const b = e.target.closest?.('button'); if(b && !b.disabled && !b.matches(PROPIO)) tocar('boton'); }, true);
addEventListener('pointerup', preparar, true);     // iPhone recién permite el sonido al soltar
addEventListener('keydown', e => { preparar(); if(e.target.matches?.('input:not([type=range])') && !e.repeat) tocar('tecla'); }, true);
document.addEventListener('visibilitychange', () => { if(ctx) document.hidden ? ctx.suspend().catch(() => {}) : ctx.resume().catch(() => {}); });
const icono = document.getElementById('sonido');
const pintar = () => { icono.setAttribute('aria-pressed', mudo); icono.setAttribute('aria-label', mudo ? 'Activar sonido' : 'Silenciar'); };
icono.onclick = () => { mudo = !mudo; try { localStorage.santaMudo = mudo ? '1' : '0'; } catch(e) {} if(salida) salida.gain.setTargetAtTime(mudo ? 0 : VOLUMEN*2.6, ctx.currentTime, .02); pintar(); if(!mudo) setTimeout(() => tocar('exito'),60); };
pintar();
window.Sonido = {tocar, estatica, fabricar, nombres:Object.keys(SONIDOS), estado:() => ctx?.state, historial:ultimo};
})();
