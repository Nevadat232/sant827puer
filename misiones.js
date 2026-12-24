// ===== Minijuegos: la señal (misión 3) y la caja con trampa (misión 4) =====
(() => {
// Ajustes rápidos
const SIMON_RONDAS = [4,5];        // cuántos colores hay que repetir en cada ronda
const SIMON_RITMO = 620;           // ms por color
const CAJA_SEGUNDOS = 240;         // tiempo para abrir la caja
const CAJA_CASTIGO = 20;           // segundos que se pierden por error

const nodo = (tag, clase, padre, texto) => { const e = document.createElement(tag); if(clase) e.className = clase; if(texto != null) e.textContent = texto; padre?.appendChild(e); return e; };
const boton = (padre, texto, clase, f) => { const b = nodo('button', clase, padre, texto); b.type = 'button'; b.onclick = f; return b; };
const azar = n => Math.random()*n|0, espera = ms => new Promise(r => setTimeout(r,ms));
const mezclar = l => { l = [...l]; for(let i=l.length-1;i>0;i--){ const j = azar(i+1); [l[i],l[j]] = [l[j],l[i]]; } return l; };
const sacudir = e => { Sonido.tocar('error'); e.classList.remove('error'); void e.offsetWidth; e.classList.add('error'); };

// ---------- MISIÓN 3: infiltrarse en la señal ----------
function senal({listo, avisa}){
  const caja = nodo('div','cuerpo senal'), luces = nodo('div','luces',caja), focos = [0,1].map(() => nodo('i','',luces));
  const titulo = nodo('h3','',caja), zona = nodo('div','zona',caja);
  simon();

  function simon(){                             // Panel 1: repetir los colores
    titulo.textContent = 'Panel 1'; focos[0].className = 'activo';
    const COLORES = ['rojo','verde','azul','amarillo','morado','naranjo'];
    const placa = nodo('div','simon',zona), info = nodo('p','estado',zona), ver = boton(zona,'Empezar','principal',() => mostrar());
    let ronda = 0, orden = [], van = 0, puede = false;
    const nueva = () => { orden = []; while(orden.length < SIMON_RONDAS[ronda]){ const c = azar(6); if(c !== orden.at(-1)) orden.push(c); } };
    const decir = t => info.textContent = `Ronda ${ronda+1} de ${SIMON_RONDAS.length}${t ? ' · '+t : ''}`;
    const teclas = COLORES.map((c,i) => { const b = boton(placa,'','color '+c,() => tocar(i)); b.setAttribute('aria-label',c); return b; });
    const encender = (i,ms) => { Sonido.tocar('color',i); teclas[i].classList.add('luz'); setTimeout(() => teclas[i].classList.remove('luz'),ms); };
    async function mostrar(){
      puede = false; van = 0; ver.disabled = true; ver.textContent = 'Repetir'; placa.classList.add('mirando'); decir('Miren');
      await espera(600); for(const c of orden){ encender(c,SIMON_RITMO*.62); await espera(SIMON_RITMO); }
      placa.classList.remove('mirando'); puede = true; ver.disabled = false; decir('Repitan');
    }
    async function tocar(i){
      if(!puede) return; encender(i,220);
      if(i !== orden[van]){ puede = false; ver.disabled = true; sacudir(placa); decir('Error'); avisa('falló el panel 1'); await espera(900); return mostrar(); }
      if(++van < orden.length) return decir(`${van} de ${orden.length}`);
      puede = false; ver.disabled = true; decir('Correcto'); Sonido.tocar('exito'); placa.classList.add('bien'); await espera(900); placa.classList.remove('bien');
      if(++ronda < SIMON_RONDAS.length){ avisa(`panel 1, ronda ${ronda+1}`); nueva(); return mostrar(); }
      avisa('pasó el panel 1'); zona.replaceChildren(); onda();
    }
    nueva(); decir('');
  }

  function onda(){                              // Panel 2: calzar la onda con la señal
    titulo.textContent = 'Panel 2'; focos[0].className = 'si'; focos[1].className = 'activo';
    const c = nodo('canvas','onda',zona); c.width = 220; c.height = 96; const g = c.getContext('2d');
    const info = nodo('p','estado',zona);
    const control = (nombre,min,max,paso,valor) => { const l = nodo('label','perilla',zona); nodo('span','',l,nombre); const r = nodo('input','',l); Object.assign(r,{type:'range',min,max,step:paso}); r.value = valor; return r; };
    const frec = control('Frecuencia',1,9,.1,1), alto = control('Potencia',10,44,.5,12);
    const mf = 3.5+Math.random()*4.5, ma = 24+Math.random()*18; let firme = 0, fin = false, t = 0;
    const cuadro = () => {
      if(fin) return; setTimeout(cuadro,60); if(!c.isConnected) return Sonido.estatica(null); t += .06;
      const df = Math.abs(frec.value-mf), da = Math.abs(alto.value-ma), calza = Math.max(0,1-df/2.4-da/40), bien = df <= .22 && da <= 2.6;
      Sonido.estatica(1-calza, bien ? 660 : 120+frec.value*40);
      firme = bien ? firme+60 : Math.max(0,firme-120);
      g.fillStyle = '#050c07'; g.fillRect(0,0,220,96); g.fillStyle = '#132a16'; for(let x=0;x<220;x+=20) g.fillRect(x,0,1,96); for(let y=8;y<96;y+=20) g.fillRect(0,y,220,1);
      const trazar = (f,a,color,ruido,gr) => { g.fillStyle = color; for(let x=0;x<220;x++){ const y = 48+Math.sin(x/220*Math.PI*2*f+t*3)*a+(Math.random()-.5)*ruido, y2 = 48+Math.sin((x+1)/220*Math.PI*2*f+t*3)*a;
        g.fillRect(x,Math.round(Math.min(y,y2)),1,Math.max(gr,Math.round(Math.abs(y2-y)))); } };
      trazar(mf,ma,'#3f7a3a',(1-calza)*7,3); trazar(+frec.value,+alto.value,bien ? '#e9ffd6' : '#ffb08a',0,2);
      info.textContent = bien ? 'Señal fija. No la suelten...' : `Señal ${Math.round(calza*88)}%`; info.style.setProperty('--n', bien ? .88+.12*Math.min(1,firme/1800) : calza*.88);
      if(firme >= 1800){ fin = true; Sonido.estatica(null); Sonido.tocar('exito'); focos[1].className = 'si'; frec.disabled = alto.disabled = true; titulo.textContent = 'Acceso concedido'; info.textContent = 'Recibiendo mensaje...'; info.style.setProperty('--n',1); avisa('entró en la señal'); setTimeout(listo,1300); }
    };
    cuadro();
  }
  return caja;
}

// ---------- MISIÓN 4: la caja con trampa ----------
const SIMBOLOS = [
  '..####...|.###.....|###......|###......|###......|###......|###......|.###.....|..####...',   // 0 luna hacia un lado
  '...####..|.....###.|......###|......###|......###|......###|......###|.....###.|...####..',   // 1 luna hacia el otro
  '....#....|....#....|...###...|#########|.#######.|..#####..|..#####..|.##...##.|.#.....#.',   // 2 estrella llena
  '....#....|...#.#...|####.####|.#.....#.|..#...#..|..#...#..|.#..#..#.|.#.#.#.#.|.##...##.',   // 3 estrella vacía
  '.........|..#####..|.#.....#.|#..###..#|#..#.#..#|#..###..#|.#.....#.|..#####..|.........',   // 4 ojo abierto
  '.........|.........|#.......#|.#.....#.|..#####..|.#..#..#.|#...#...#|.........|.........',   // 5 ojo cerrado
  '..###....|.#...#...|.#...#...|..###....|...#.....|...#.....|...###...|...#.....|...###...',   // 6 llave
  '....#....|...###...|..#####..|..#####..|..#####..|.#######.|#########|.........|....#....',   // 7 campana
  '#...#...#|.#..#..#.|..#.#.#..|...###...|#########|...###...|..#.#.#..|.#..#..#.|#...#...#',   // 8 copo
  '..#####..|.#######.|#..###..#|#..###..#|####.####|.#######.|..#.#.#..|..#.#.#..|.........',   // 9 calavera
];
const COLUMNAS = [[4,2,0,7,9],[3,5,0,6,8],[1,4,3,9,8]];              // solo una tiene los 4 símbolos de la caja
const LUCES = {roja:[1,0,0,1], verde:[0,1,0,1], azul:[1,1,0,0], amarilla:[0,0,1,1]};   // 1 = arriba
function simbolo(padre, n){
  const c = nodo('canvas','simbolo',padre); c.width = c.height = 9; const g = c.getContext('2d'); g.fillStyle = '#c9f5a4';
  SIMBOLOS[n].split('|').forEach((f,y) => [...f].forEach((p,x) => p === '#' && g.fillRect(x,y,1,1))); return c;
}
// Regla de los cables (la misma que sale en el manual)
function cableCorrecto(c){
  if(c.filter(x => x === 'rojo').length >= 2) return c.lastIndexOf('rojo');
  if(!c.includes('azul')) return 1;
  if(c.at(-1) === 'amarillo') return 0;
  return c.indexOf('azul');
}
function caja({listo, avisa}){
  const raiz = nodo('div','cuerpo caja'); elegir();
  function elegir(){
    raiz.replaceChildren(); const g = nodo('div','papeles',raiz);
    boton(g,'Estoy adentro','papel',abrir); boton(g,'Estoy afuera','papel',manual);
  }
  function abrir(){
    raiz.replaceChildren();
    const cab = nodo('div','reloj',raiz), luces = nodo('div','luces',cab), focos = [0,1,2].map(() => nodo('i','',luces)), hora = nodo('b','',cab), zona = nodo('div','zona',raiz);
    let queda = CAJA_SEGUNDOS, etapa = 0, viva = true, antes = performance.now();
    const pintarHora = () => { const s = Math.max(0,Math.ceil(queda)); hora.textContent = (s/60|0)+':'+String(s%60).padStart(2,'0'); cab.classList.toggle('poco', s <= 30); };
    const fallar = () => { queda -= CAJA_CASTIGO; sacudir(zona); pintarHora(); avisa(`se equivocó en la cerradura ${etapa+1}`); };
    const seguir = () => { Sonido.tocar('exito'); focos[etapa].className = 'si'; etapa++; avisa(`abrió ${etapa} de 3 cerraduras`); zona.replaceChildren();
      if(etapa === 3){ viva = false; cab.classList.remove('poco'); nodo('h3','abierta',zona,'Caja abierta'); return setTimeout(listo,1400); } etapas[etapa](); focos[etapa].className = 'activo'; };
    const tic = () => { if(!viva) return; setTimeout(tic,250); const n = performance.now(), dt = (n-antes)/1000; antes = n; if(!raiz.isConnected) return; const seg = Math.ceil(queda); queda -= dt; pintarHora(); if(Math.ceil(queda) !== seg && queda > 0) Sonido.tocar(queda <= 30 ? 'alarma' : 'tic');
      if(queda <= 0){ viva = false; Sonido.tocar('trampa'); avisa('se le acabó el tiempo'); zona.replaceChildren(); cab.classList.remove('poco'); nodo('h3','abierta',zona,'La trampa se activó'); boton(zona,'Intentar de nuevo','principal',abrir); } };

    function cables(){
      zona.replaceChildren(); nodo('p','numero',zona,'Cerradura 1');
      const TODOS = ['rojo','azul','amarillo','verde','blanco'], hay = Array.from({length:5},() => TODOS[azar(5)]), bien = cableCorrecto(hay); let ya = false;
      const lista = nodo('div','cables',zona);
      hay.forEach((c,i) => { const b = boton(lista,'','cable '+c,async () => { if(ya) return; ya = true; Sonido.tocar('corte'); b.classList.add('cortado'); await espera(500);
        if(i === bien) return seguir(); fallar(); await espera(450); if(viva) cables(); }); nodo('span','',b,c); nodo('i','',b); });
    }
    function simbolos(){
      zona.replaceChildren(); nodo('p','numero',zona,'Cerradura 2');
      const col = COLUMNAS[azar(3)], usa = mezclar(col).slice(0,4), orden = col.filter(n => usa.includes(n)); let van = 0;
      const placa = nodo('div','simbolos',zona);
      usa.forEach(n => { const b = boton(placa,'','',() => { if(b.disabled) return;
        if(n !== orden[van]){ fallar(); van = 0; [...placa.children].forEach(x => x.disabled = false); return; }
        b.disabled = true; if(++van === 4) setTimeout(seguir,400); }); b.setAttribute('aria-label','Símbolo'); simbolo(b,n); });
    }
    function palancas(){
      zona.replaceChildren(); nodo('p','numero',zona,'Cerradura 3');
      const color = Object.keys(LUCES)[azar(4)], est = [0,0,0,0];
      const l = nodo('div','ampolleta '+color,zona); nodo('span','',l,'Luz '+color);
      const f = nodo('div','palancas',zona); est.forEach((_,i) => { const b = boton(f,'','',() => { est[i] ^= 1; Sonido.tocar('palanca'); b.classList.toggle('arriba',!!est[i]); b.setAttribute('aria-pressed',!!est[i]); }); b.setAttribute('aria-label','Palanca '+(i+1)); b.setAttribute('aria-pressed',false); nodo('i','',b); });
      boton(zona,'Abrir','principal',() => { if(!viva || etapa !== 2) return; est.join() === LUCES[color].join() ? seguir() : fallar(); });
    }
    const etapas = [cables,simbolos,palancas]; cables(); focos[0].className = 'activo'; pintarHora(); tic(); avisa('empezó a abrir la caja');
  }
  function manual(){
    raiz.replaceChildren(); const tabs = nodo('div','paginas',raiz), hoja = nodo('div','manual',raiz);
    const paginas = [
      () => { nodo('p','',hoja,'Pregunta qué cables hay, de arriba hacia abajo. Usa la primera regla que se cumpla:'); const o = nodo('ol','',hoja);
        ['Hay 2 rojos o más: corta el último rojo.','No hay ningún azul: corta el segundo cable.','El último es amarillo: corta el primer cable.','Si nada calza: corta el primer azul.'].forEach(t => nodo('li','',o,t)); },
      () => { nodo('p','',hoja,'Solo una columna tiene los 4 símbolos de la caja. Hay que tocarlos en ese orden, de arriba hacia abajo.');
        const g = nodo('div','columnas',hoja); COLUMNAS.forEach(c => { const d = nodo('div','',g); c.forEach(n => simbolo(d,n)); }); },
      () => { nodo('p','',hoja,'Pregunta de qué color es la luz y dile cómo poner las palancas, de izquierda a derecha.');
        const g = nodo('div','tabla',hoja); Object.entries(LUCES).forEach(([c,v]) => { const f = nodo('div','',g); nodo('span','',f,c); const p = nodo('div','palancas mini',f); v.forEach(x => nodo('i',x ? 'arriba' : '',p)); f.setAttribute('aria-label', c+': '+v.map(x => x ? 'arriba' : 'abajo').join(', ')); }); },
    ];
    const bs = paginas.map((f,i) => boton(tabs,i+1,'',() => { bs.forEach((b,j) => b.setAttribute('aria-pressed',i === j)); hoja.replaceChildren(); f(); }));
    bs[0].click(); boton(raiz,'Volver','volver',elegir);
  }
  return raiz;
}
window.Misiones = {senal, caja, cableCorrecto, COLUMNAS, LUCES};
})();
