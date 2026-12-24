// ===== Música de fondo: vals de 8 bits en re menor, original y creado por código =====
(() => {
const VOLUMEN_MUSICA = .75;          // de 0 a 1 (0 = sin música)
const TEMPO = 74;                    // pulsos por minuto
const ARCHIVO = '';                  // para usar una canción tuya: súbela junto a la página y escribe su nombre, por ejemplo 'cancion.mp3'

const NOTA = {C:0,'C#':1,D:2,Eb:3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,Bb:10,B:11};
const hz = n => { const [,l,o] = n.match(/^([A-G][#b]?)(\d)$/); return 440*2**((NOTA[l]+(+o+1)*12-69)/12); };
// Cada compás: [bajo, acorde, melodía en 6 corcheas ('.' = silencio)]
const PARTES = {
  caja:[                             // la caja de música, casi sola
    ['D2','D3 F3 A3','D5 . A5 . F5 .'],['D2','D3 F3 A3','E5 . . . . .'],['Bb1','D3 F3 Bb3','D5 . Bb5 . F5 .'],['Bb1','D3 F3 Bb3','A5 . . . . .'],
    ['G1','D3 G3 Bb3','G5 . D5 . Bb4 .'],['Eb2','Eb3 G3 Bb3','Eb5 . G5 . Bb5 .'],['A1','C#3 E3 A3','A5 . . . C#5 .'],['A1','C#3 E3 G3','E5 . . . . .']],
  marcha:[                           // entra el acompañamiento y sube la tensión
    ['G1','G3 Bb3 D4','Bb4 . D5 . G5 F5'],['D2','F3 A3 D4','F5 . . . D5 .'],['Eb2','G3 Bb3 Eb4','G5 . Eb5 . Bb4 .'],['D2','F3 A3 D4','A4 . . . . .'],
    ['G1','G3 Bb3 D4','D5 . G5 . Bb5 A5'],['G#1','G#3 B3 D4','G#5 . . . F5 .'],['A1','G3 C#4 E4','E5 . G5 . C#5 .'],['A1','G3 C#4 E4','A4 . . . . .']],
  vacio:[                            // casi nada: zumbido y campanas lejanas
    ['D1','','. . . . . .'],['D1','','A5 . . . . .'],['D1','','G#5 . . . . .'],['D1','','. . . . D5 .'],
    ['Eb1','','. . . . . .'],['Eb1','','Bb5 . . . A5 .'],['D1','','. . F5 . . .'],['A1','','C#5 . . . . .']],
};
const ORDEN = ['caja','marcha','caja','vacio','marcha','vacio'], CANCION = ORDEN.flatMap((p,v) => PARTES[p].map((c,i) => ({c, parte:p, vuelta:v, i})));
const PULSO = 60/TEMPO, COMPAS = PULSO*3;

const ondas = new WeakMap();
function pulso(c, ancho=.25){           // onda de pulso angosta, como las consolas antiguas
  if(ondas.has(c)) return ondas.get(c); const n = 24, re = new Float32Array(n), im = new Float32Array(n);
  for(let k=1;k<n;k++) re[k] = 2/(k*Math.PI)*Math.sin(Math.PI*k*ancho); const w = c.createPeriodicWave(re,im); ondas.set(c,w); return w;
}
function voz(c, s, t, f, dura, vol, {tipo, ataque=.006, cola=dura, desafina=0, vibra=0}={}){
  const o = c.createOscillator(), g = c.createGain(); if(tipo) o.type = tipo; else o.setPeriodicWave(pulso(c));
  o.frequency.setValueAtTime(f,t); o.detune.setValueAtTime(desafina,t); if(vibra) for(let i=1;i*.12<dura;i++) o.detune.linearRampToValueAtTime(desafina+(i%2 ? vibra : -vibra),t+i*.12);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+ataque); g.gain.exponentialRampToValueAtTime(.0006,t+ataque+cola);
  o.connect(g).connect(s); o.start(t); o.stop(t+ataque+cola+.03);
}
let nieve = null;
function viento(c, s, t, dura, vol){    // soplo que crece y se va
  if(nieve?.sampleRate !== c.sampleRate){ nieve = c.createBuffer(1,c.sampleRate*2,c.sampleRate); const d = nieve.getChannelData(0); for(let i=0;i<d.length;i+=3) d[i] = d[i+1] = d[i+2] = Math.random()*2-1; }
  const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = nieve; n.loop = true; f.type = 'bandpass'; f.Q.value = 2.2;
  f.frequency.setValueAtTime(420,t); f.frequency.linearRampToValueAtTime(980,t+dura*.5); f.frequency.linearRampToValueAtTime(380,t+dura);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+dura*.5); g.gain.linearRampToValueAtTime(0,t+dura); n.connect(f).connect(g).connect(s); n.start(t); n.stop(t+dura+.05);
}
function tocarCompas(c, s, t, n){
  const {c:[bajo,acorde,melodia],parte,vuelta,i} = CANCION[n % CANCION.length], solo = parte === 'vacio', corchea = PULSO/2;
  // Bajo triangular; en el vacío queda un zumbido con una segunda menor encima
  if(solo){ voz(c,s,t,hz(bajo)*2,COMPAS,.13,{tipo:'triangle',ataque:.5,cola:COMPAS}); if(i%4 === 2) voz(c,s,t,hz(bajo)*2*2**(1/12),COMPAS,.035,{ataque:1,cola:COMPAS}); if(i%4 === 0) viento(c,s,t,COMPAS*3,.1); }
  else { voz(c,s,t,hz(bajo)*2,PULSO*1.6,.17,{tipo:'triangle'}); if(parte === 'marcha') voz(c,s,t+PULSO*2.5,hz(bajo)*2,corchea,.09,{tipo:'triangle'}); }
  // Acompañamiento de vals, muy suave
  const notas = acorde ? acorde.split(' ') : [];
  if(parte === 'marcha') for(let k=0;k<6;k++) voz(c,s,t+k*corchea,hz(notas[[0,1,2,1,2,1][k]]),corchea*.9,k%2 ? .02 : .028);
  else if(notas.length && vuelta) for(const k of [1,2]) notas.slice(1).forEach(x => voz(c,s,t+k*PULSO,hz(x),PULSO*.4,.02));
  // Melodía: campanita algo desafinada, con su eco
  melodia.split(' ').forEach((x,k) => { if(x === '.') return; const f = hz(x), q = t+k*corchea, des = [0,-9,5,-14,7,-6][(k+i)%6], v = solo ? .05 : .062;
    voz(c,s,q,f,1.5,v,{cola:solo ? 2.4 : 1.3,desafina:des,vibra:solo ? 11 : 0}); voz(c,s,q,f*2,.6,v*.42,{tipo:'square',cola:.45,desafina:des+4});
    voz(c,s,q+PULSO*.75,f,1,v*.3,{cola:.9,desafina:des-12}); if(solo) voz(c,s,q+PULSO*1.5,f/2,1.4,v*.35,{cola:1.6,desafina:-18}); });
  // Cascabeles lejanos
  if(parte === 'marcha') for(const k of [0,2,4]) for(const f of [5200,5930]) voz(c,s,t+k*corchea,f,.09,k ? .004 : .008,{tipo:'square',cola:.09});
}

let ctx = null, salida = null, proximo = 0, compas = 0, vuelve = 0;
function iniciar(c, destino){
  if(ctx || !VOLUMEN_MUSICA) return; ctx = c; salida = c.createGain(); salida.gain.value = 0; salida.connect(destino); salida.gain.setTargetAtTime(VOLUMEN_MUSICA,c.currentTime,1.5);
  if(ARCHIVO){ fetch(ARCHIVO).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => c.decodeAudioData(b)).then(b => { const n = c.createBufferSource(); n.buffer = b; n.loop = true; n.connect(salida); n.start(); }).catch(arrancar); }
  else arrancar();
}
function arrancar(){
  proximo = ctx.currentTime+.6;
  setInterval(() => { if(ctx.state !== 'running') return; if(proximo < ctx.currentTime) proximo = ctx.currentTime+.1;
    while(proximo < ctx.currentTime+1.4){ tocarCompas(ctx, salida, proximo, compas++); proximo += COMPAS; } }, 250);
}
// Baja la música unos segundos para que se escuche algo importante
function bajar(segundos){
  if(!salida) return; const t = ctx.currentTime; if(t+segundos <= vuelve) return; vuelve = t+segundos;
  salida.gain.cancelScheduledValues(t); salida.gain.setTargetAtTime(VOLUMEN_MUSICA*.22,t,.12); salida.gain.setTargetAtTime(VOLUMEN_MUSICA,vuelve,.9);
}
window.Musica = {iniciar, bajar, tocarCompas, COMPAS, total:CANCION.length, volumen:VOLUMEN_MUSICA, estado:() => ({compas, tocando:ctx?.state, nivel:salida?.gain.value})};
})();
