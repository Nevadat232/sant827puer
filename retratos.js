// ===== Retratos de los sospechosos: pixel art de 64x64 dibujado por código =====
// Cada retrato usa 6 tonos de fósforo verde + 1 color propio, con tramado de computador antiguo.
// Se dibujan por capas (cuerpo, cabeza, rasgos, ojos, manos) que se mueven de a un píxel, sin deformarse.
(() => {
const L = 64, VERDES = [[5,12,7],[17,38,20],[38,76,36],[78,128,62],[138,192,98],[208,246,164]];
const BAYER = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];

function lienzo(semilla){
  const v = new Float32Array(L*L), a = new Uint8Array(L*L); let s = semilla;
  let ox = 0, oy = 0; const en = (x,y) => { ox = Math.round(x); oy = Math.round(y); };   // mueve la capa que se dibuja
  const azar = () => (s = (s*16807) % 2147483647) / 2147483647;
  const punto = (x,y,t,ac=0) => { x = Math.round(x)+ox; y = Math.round(y)+oy; if(x<0||y<0||x>=L||y>=L) return; v[y*L+x] = t; a[y*L+x] = ac; };
  const suma = (x,y,t) => { x = Math.round(x)+ox; y = Math.round(y)+oy; if(x>=0&&y>=0&&x<L&&y<L) v[y*L+x] = Math.max(0, v[y*L+x]+t); };
  // Óvalo con volumen: luz desde arriba a la izquierda
  function ovalo(cx,cy,rx,ry,t,{luz=.3,borde=true,ac=0}={}){
    for(let y=Math.floor(cy-ry);y<=cy+ry;y++) for(let x=Math.floor(cx-rx);x<=cx+rx;x++){
      const nx = (x-cx)/rx, ny = (y-cy)/ry, d = nx*nx+ny*ny; if(d>1) continue;
      const ex = (Math.abs(x-cx)+1)/rx, ey = (Math.abs(y-cy)+1)/ry;
      const orilla = borde && (ex*ex+ny*ny>1 || nx*nx+ey*ey>1);
      punto(x,y, orilla ? .04 : t - luz*(nx*.55+ny*.65) - luz*.7*d*d, ac);
    }
  }
  function forma(pts,t,{luz=0,borde=true,ac=0}={}){ // polígono; luz = se oscurece hacia la derecha y abajo
    const xs = pts.map(p=>p[0]), ys = pts.map(p=>p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const dentro = (x,y) => { let d = false; for(let i=0,j=pts.length-1;i<pts.length;j=i++){ const [xi,yi]=pts[i],[xj,yj]=pts[j];
      if((yi>y)!==(yj>y) && x<(xj-xi)*(y-yi)/(yj-yi)+xi) d = !d; } return d; };
    for(let y=Math.floor(y0);y<=y1;y++) for(let x=Math.floor(x0);x<=x1;x++) if(dentro(x+.01,y+.01)){
      const o = borde && !(dentro(x-1,y)&&dentro(x+1,y)&&dentro(x,y-1)&&dentro(x,y+1));
      punto(x,y, o ? .04 : t - luz*((x-x0)/(x1-x0+1)*.6+(y-y0)/(y1-y0+1)*.6-.5), ac);
    }
  }
  function linea(pts,t,g=1,g2=g,ac=0){ // trazo que puede afinarse
    let total = 0, pasado = 0; for(let i=1;i<pts.length;i++) total += Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
    for(let i=1;i<pts.length;i++){ const [x0,y0]=pts[i-1],[x1,y1]=pts[i], n = Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)*2));
      for(let k=0;k<=n;k++){ const x = x0+(x1-x0)*k/n, y = y0+(y1-y0)*k/n, q = g+(g2-g)*(pasado+k/2)/total, r = q/2;
        if(q<=1.2) punto(x,y,t,ac); else for(let j=-Math.ceil(r);j<=r;j++) for(let h=-Math.ceil(r);h<=r;h++) if(h*h+j*j<=r*r) punto(x+h,y+j, t-(h+j)/r*.13, ac); }
      pasado += n/2; }
  }
  const tubo = (pts,t,g,g2) => { linea(pts,.03,g+2,g2+2); linea(pts,t,g,g2); };         // trazo grueso con contorno
  const par = f => { f(x=>x,1); f(x=>63-x,-1); };                                         // dibuja a ambos lados
  // Humo: lleva cada píxel hacia un gris, para que se note tanto sobre la nieve como en lo oscuro
  const mezcla = (x,y,f) => { x = Math.round(x)+ox; y = Math.round(y)+oy; if(x<0||y<0||x>=L||y>=L) return; const i = y*L+x; v[i] += (.63-v[i])*Math.min(1,f); if(f>.45) a[i] = 0; };
  const niebla = (cx,cy,r,f) => { for(let y=-Math.ceil(r);y<=r;y++) for(let x=-Math.ceil(r);x<=r;x++) if(x*x+y*y<=r*r) mezcla(cx+x,cy+y,f); };
  // Párpado: baja sobre el ojo según k (0 abierto, 1 cerrado); desdeAbajo = ojos entrecerrados al reír
  function parpado(cx,cy,rx,ry,t,k,desdeAbajo=false){
    if(k <= .05) return; const alto = Math.round((ry*2+1)*k);
    for(let i=0;i<alto;i++){ const y = desdeAbajo ? Math.round(cy+ry)-i : Math.round(cy-ry)+i;
      for(let x=Math.ceil(cx-rx);x<=cx+rx;x++){ const q = ((x-cx)/(rx+.4))**2+((y-cy)/(ry+.6))**2; if(q<=1) punto(x,y, i===alto-1 ? .05 : t); } }
  }
  // Fondo de ficha policial: regla de estatura
  for(let y=0;y<L;y++) for(let x=0;x<L;x++) v[y*L+x] = .13 - Math.hypot(x-32,y-30)/64*.13;
  for(let y=6;y<L;y+=9) for(let x=0;x<L;x++) if(x<7 || x>56 || x%2) suma(x,y, x<7||x>56 ? .3 : .1);
  return {v,a,en,parpado,mezcla,niebla,azar,punto,suma,ovalo,forma,linea,tubo,par};
}

// e = pose del momento: b (cuerpo), cx/cy (cabeza), gx (giro), mx/my (mirada), p (párpados) y lo propio de cada uno
const DIBUJOS = {
  'Rodolfo': [11,[214,142,52], (d,e) => {
    d.en(0,e.b);
    d.forma([[8,68],[14,53],[24,49],[40,49],[50,53],[56,68]],.3,{luz:.3});
    d.linea([[17,55],[25,58],[38,58],[46,55]],.12,4);
    [21,31.5,42].forEach((x,i) => d.ovalo(x,59+(e.risa ? Math.round(Math.sin(e.t/70+i*2)) : 0),3,3,.8,{luz:.4,ac:1}));   // cascabeles
    d.en(e.cx,e.cy);
    d.tubo([[17,12],[9,11],[4,4]],.66,4,2.5); d.tubo([[21,13],[22,3]],.62,3.5,2); d.tubo([[26,18],[20,13],[15,9],[13,1]],.72,5,2.5);
    d.tubo([[45,12],[53,11],[58,6]],.58,4,2); d.tubo([[37,18],[43,13],[48,9],[49,6]],.64,5,4);
    d.punto(48,6,.9); d.punto(50,5,.9); d.punto(49,4,.7);
    d.par((X,s) => { const o = (s>0 ? e.oreja : 0)*2; d.forma([[X(22),21],[X(8),17+o],[X(5),21+o],[X(11),27+o],[X(21),28]],.4,{luz:.15}); d.forma([[X(20),23],[X(10),20+o],[X(13),25+o],[X(20),26]],.14,{borde:false}); });
    d.ovalo(31.5,27,13,13,.55);
    d.en(e.cx+e.gx*.6,e.cy); d.forma([[21,28],[42,28],[40,47],[23,47]],.5,{luz:.2,borde:false});
    d.en(e.cx,e.cy); for(let i=0;i<46;i++){ const x = 23+d.azar()*17, y = 15+d.azar()*12; d.suma(x,y,-.12); d.suma(x,y+1,-.12); }
    d.linea([[35,15],[39,20],[38,25]],.95); d.linea([[36,19],[39,17]],.95); d.linea([[36,23],[40,22]],.95);   // cicatriz
    d.en(e.cx+e.gx,e.cy);
    d.par(X => { d.ovalo(X(24),29,4.6,4.6,.02,{luz:0}); });
    for(const x of [24,39]){ const px = x+Math.round(e.mx*2.4), py = 29+Math.round(e.my); d.punto(px,py,.9,1); d.punto(px+1,py,.9,1); d.punto(px+(x>30?0:0),py+1,.6,1);
      d.parpado(x+(x>30?-.5+.5:0),29,4.4,4.4,.5,e.p); d.parpado(x,29,4.4,4.4,.56,e.sonrisa*.34+e.risa*.22,true); }
    d.par(X => { const c = e.sonrisa*1.4; d.linea([[X(18),23-c],[X(23),23-c],[X(28),26-c*.4]],.05,2); d.linea([[X(20),35-c],[X(24),36-c],[X(27),34]],.2); });
    d.en(e.cx+e.gx*2,e.cy);
    d.ovalo(31.5,43,12,9,.66,{luz:.35});
    d.ovalo(31.5,39,6,4,.16,{luz:.25}); d.linea([[28,37],[31,36]],.6); d.par(X => d.ovalo(X(28.5),40,1.3,1.3,.01,{luz:0,borde:false}));
    d.linea([[31.5,43],[31.5,45.5]],.06);
    const s = e.sonrisa; d.linea([[22-s*1.6,45-s*3.4],[25-s,48-s*1.6],[31.5,46],[38+s,48-s*1.6],[41+s*1.6,45-s*3.4]],.05);
    if(e.boca > .15){ const h = 2+e.boca*3.5; d.forma([[23,45.5],[31.5,46.5],[41,45.5],[38,46.5+h],[31.5,47.6+h],[26,46.5+h]],.02); d.linea([[27,47],[36,47]],.9,1.6); }
    if(s > .5) d.par(X => { d.suma(X(20),43,.2); d.suma(X(21),44,.2); });
  }],
  'Krampus': [23,[196,172,84], (d,e) => {
    d.en(0,e.b);
    for(let i=0;i<70;i++){ const a = -.35+i/69*3.85, r = 21+d.azar()*7; d.linea([[31.5+Math.cos(a)*14,40+Math.sin(a)*13],[31.5+Math.cos(a)*r,42+Math.sin(a)*r]],.14+d.azar()*.24,2.5,1); }
    const cuerno = []; for(let k=0;k<=16;k++){ const a = 1.2+k/16*4.3, r = 12-k*.42; cuerno.push([14-Math.cos(a)*r*-.95, 13+Math.sin(a)*r*.98]); }
    d.en(e.cx,e.cy);
    d.par(X => { const c = cuerno.map(([x,y])=>[X(x),y]); d.tubo(c,.5,7,2); c.forEach(([x,y],i)=>{ if(i%2 && i<14) d.linea([[x-2,y-1],[x+2,y+1]],.16); }); });
    d.par((X,s) => { const o = s<0 ? e.oreja*2 : 0; d.forma([[X(20),29],[X(5),30-o],[X(2),34-o],[X(12),37-o],[X(20),36]],.4,{luz:.1}); d.linea([[X(8),33-o],[X(17),33]],.1,2); });
    d.forma([[21,17],[42,17],[46,29],[42,42],[37,53],[26,53],[21,42],[17,29]],.5,{luz:.4});
    d.ovalo(31.5,21,10,6,.58,{borde:false,luz:.2});
    d.par(X => { d.forma([[X(17),25],[X(28),29],[X(29),33],[X(19),31]],.04); d.linea([[X(16),23],[X(22),24],[X(29),28]],.72,2);
      if(e.p < .5){ d.linea([[X(22),29],[X(26),31]],.95-e.p*.5,1.9-e.p*1.6,1,1); } else d.linea([[X(19),30],[X(27),32]],.42,1.6);
      d.linea([[X(19),35],[X(22),39],[X(23),43]],.16); d.linea([[X(22),35],[X(25),38]],.22); });
    if(e.p < .5){ d.punto(24,30,.02); d.punto(39,30,.02); }
    d.linea([[29,17],[30,22]],.2); d.linea([[34,17],[33,23]],.2);
    d.forma([[29,28],[34,28],[37,38],[31.5,41],[26,38]],.64,{luz:.35,borde:false}); d.par(X=>d.ovalo(X(28.5),38,1.6+e.nariz*.7,1.3+e.nariz*.5,.02,{luz:0,borde:false}));
    const q = Math.round(e.boca*2);                                              // la mandíbula baja al toser
    d.forma([[22,42],[31.5,44],[41,42],[38,50+q],[25,50+q]],.02);
    for(let x=24;x<40;x+=3){ d.forma([[x-1,43],[x+2,43],[x+.5,47]],.92,{borde:false}); }
    for(const x of [27,36]) d.linea([[x,50+q],[x,47+q]],.85);
    d.linea([[31.5,48],[32,54],[34,59]],.42,5,3); d.linea([[32,50],[33,57]],.2);
    d.en(e.cx,e.cy+q);
    for(let i=0;i<16;i++){ const x = 24+i; d.linea([[x,51+Math.abs(i-7.5)*-.2],[x+(d.azar()-.5)*3,57+d.azar()*6-Math.abs(i-7.5)*.6]],.1+d.azar()*.42); }
    d.en(0,e.b);
    for(let i=0;i<9;i++){ const x = 8+i*6, y = 57+Math.sin(i/8*Math.PI)*4+(e.boca>.5&&i%2?1:0); d.ovalo(x,y,4,2.8,.8,{luz:.3}); d.linea([[x-1.5,y],[x+1.5,y]],.03); }
    if(e.mano > .02){                                                            // garra que tapa la boca
      const x = 33+(1-e.mano)*16, y = 47+(1-e.mano)*34; d.en(e.cx*e.mano,e.cy*e.mano);
      d.tubo([[x+20,y+28],[x+13,y+14],[x+4,y+3]],.34,11,9);
      for(let i=0;i<14;i++){ const k = i/13; d.linea([[x+4+k*15,y+k*24],[x+8+k*15+(i%3),y+5+k*24]],i%2?.16:.5); }
      d.ovalo(x+6,y+1,8,7.5,.44,{luz:.35});
      [[-8,-9,2],[-3,-13,0],[2,-12,0],[6.5,-8,3]].forEach(([dy,dx,ini],i) => {     // dedos abiertos en abanico, con nudillos y uñas
        d.tubo([[x+6,y-3+i*2.4],[x-3,y+dy*.8],[x+dx+ini,y+dy]],.6-i*.05,3.6,2.4); d.punto(x-2,y+dy*.8-1,.85); d.punto(x-3,y+dy*.8-1,.85);
        d.linea([[x+dx+ini-1,y+dy],[x+dx+ini-5,y+dy+1.5]],.96,2,1); });
      d.tubo([[x+9,y-3],[x+12,y-9],[x+9,y-14]],.54,3.6,2.4); d.linea([[x+9,y-15],[x+6,y-18]],.96,2,1);
    }
  }],
  'Muñeco de Nieve': [37,[206,112,48], (d,e) => {
    d.en(0,e.b); d.ovalo(31.5,69,25,19,.72,{luz:.4});
    if(e.mano < .02) d.tubo([[8,66],[5,54],[2,48]],.25,2,1); d.tubo([[55,66],[59,55],[62,50]],.25,2,1);
    d.en(e.cx,e.cy);
    d.ovalo(31.5,35,19,18,.84,{luz:.42});
    for(let i=0;i<60;i++) d.suma(15+d.azar()*33,20+d.azar()*30,-.1);
    // Balde oxidado, ladeado
    d.forma([[17,4],[42,1],[48,18],[14,22]],.34,{luz:.45}); d.linea([[13,22],[31,20],[49,17]],.05,5); d.linea([[13,22],[31,20],[49,17]],.55,2.5);
    d.linea([[18,8],[42,5]],.14); for(const [x,y] of [[23,12],[24,13],[36,9],[37,14],[29,16],[41,12]]) d.ovalo(x,y,1.8,1.4,.1,{borde:false,luz:0});
    d.linea([[21,7],[19,18]],.62);
    d.linea([[45,28],[42,33],[46,37],[44,42],[47,45]],.12); d.linea([[46,37],[49,36]],.12); d.linea([[42,33],[39,37]],.3);  // grieta
    d.en(e.cx+e.gx*1.4,e.cy);
    d.ovalo(23,33,5,5.6,.02,{luz:0}); d.ovalo(40,32,4,4.4,.02,{luz:0});
    const mx = Math.round(e.mx*2.6), my = Math.round(e.my*1.5); d.punto(24+mx,33+my,.95); d.punto(23+mx,32+my,.6); d.punto(40+mx,32+my,.95);
    d.parpado(23,33,5,5.6,.74,e.p); d.parpado(40,32,4,4.4,.6,e.p);
    d.linea([[17,26],[26,28]],.2,2); d.linea([[37,27],[45,24]],.2,2);
    const boca = [[19,43],[22,46],[26,48],[31,49],[36,48.5],[40,47]]; boca.forEach(([x,y],i) => d.ovalo(x+(e.sopla&&i===2?0:0),y,1.7,1.7,.02,{luz:0,borde:false}));
    if(e.sopla) d.ovalo(26,48,2.6,2.3,.02,{luz:0});
    d.en(e.cx+e.gx*2.4,e.cy);
    d.forma([[29,35],[35,35],[50,42],[33,41]],.7,{luz:.4,ac:1}); for(const x of [35,39,43]) d.linea([[x,37+(x-35)*.35],[x-1,40]],.3,1,1,1);
    d.en(e.cx,e.cy);
    d.par((X,s) => { d.linea([[X(16),45],[X(16),51+s]],.9,2); });
    const gota = (e.t/2600)%1; if(gota > .55) d.punto(16,53+(gota-.55)*22,.85); d.punto(47,52,.7);      // se derrite de a poco
    d.en(0,e.b);
    d.forma([[13,50],[31.5,54],[50,50],[52,56],[31.5,60],[11,56]],.3,{luz:.2}); for(let x=14;x<50;x+=5) d.linea([[x,51+3*Math.sin((x-12)/39*3.1)],[x-1,57+3*Math.sin((x-12)/39*3.1)]],.62,2);
    d.forma([[39,56],[47,54],[50,68],[41,68]],.34); d.linea([[41,60],[49,59]],.62,2);
    if(e.mano >= .02){                                                           // mano de ramas con el cigarrillo
      const baja = (1-e.mano)*26, x = 12-(1-e.mano)*3, y = 52+baja, b = 47+baja; d.en(e.cx*e.mano,e.cy*e.mano);
      d.tubo([[3,72],[1,63+baja*.5],[x-2,y+4],[x,y]],.42,3,2.2);
      d.linea([[x-6,b+2],[x+10,b]],.02,5); d.linea([[x-5,b+1.8],[x+6,b+.4]],1,2.6); d.linea([[x+7,b+.3],[x+10,b]],.5,2.6);
      for(let i=-1;i<2;i++){ d.punto(x-6,b+2+i,.6+e.brasa*.5,1); d.punto(x-7,b+2+i,.4+e.brasa*.6,1); if(e.brasa>.5) d.punto(x-8,b+2+i,.35,1); }
      d.tubo([[x,y],[x+3,b-2.5]],.5,1.8,1.4); d.tubo([[x,y],[x+5,b+3.4]],.5,1.8,1.4); d.tubo([[x,y],[x-3,b-2]],.42,1.8,1.4);
      for(let i=0;i<13;i++) d.niebla(x-7+Math.sin(e.t/420+i*.7)*(i*.3), b-1-i*2, 1.1+i*.1, .75*(1-i/13)*Math.min(1,e.mano*1.6));   // hilo de humo
    }
        d.en(0,0); for(const h of e.humo) for(let y=-h.r;y<=h.r;y++) for(let x=-h.r;x<=h.r;x++){ const q = (x*x+y*y)/(h.r*h.r); if(q<1) d.mezcla(h.x+x,h.y+y,h.f*(1-q*q)); }
  }],
  'Duende Chispa': [51,[92,170,156], (d,e) => {
    d.en(0,e.b);
    d.forma([[12,68],[18,54],[45,54],[51,68]],.28,{luz:.2});
    d.en(e.cx,e.cy);
    d.par((X,s) => { const o = Math.round(e.miedo*2); d.forma([[X(20),30],[X(8),22+o],[X(0),15+o*2],[X(4),30+o],[X(12),38],[X(20),40]],.56,{luz:.2}); d.forma([[X(18),32],[X(7),23+o],[X(9),31+o],[X(17),37]],.2,{borde:false}); });
    d.ovalo(5,31+Math.round(e.miedo*2),2.2,2.6,.9,{ac:1}); d.ovalo(5,31+Math.round(e.miedo*2),.9,1.2,.05,{borde:false,luz:0});
    d.forma([[18,22],[45,22],[47,33],[43,44],[35,53],[28,53],[20,44],[16,33]],.64,{luz:.42});
    d.en(e.cx+e.gx*1.4,e.cy);
    d.par(X => { d.ovalo(X(24),33,5.6,5.6,.96,{luz:.2}); d.linea([[X(18),40],[X(23),41],[X(28),39]],.22); });
    const mx = Math.round(e.mx*3), my = Math.round(e.my*2), rp = e.miedo>.5 ? 1.2 : 1.7;   // con miedo se le achican las pupilas
    d.ovalo(25+mx,34+my,rp,rp,.02,{luz:0,borde:false}); d.ovalo(38+mx,32+my,rp,rp,.02,{luz:0,borde:false});
    d.parpado(24,33,5.6,5.6,.58,e.p); d.parpado(39,33,5.6,5.6,.5,e.p);
    const c = Math.round(e.miedo*3); d.linea([[18,28+c*.4],[24,27-c*.4],[29,29-c]],.05,2); d.linea([[34,27-c*.6],[40,25],[45,27+c*.6]],.05,2);
    d.en(e.cx+e.gx*2.4,e.cy); d.ovalo(31.5,39,2.8,2.6,.8,{luz:.4});
    d.en(e.cx+e.gx*1.4,e.cy);
    if(e.miedo > .5){                                                            // la sonrisa se le cae: aprieta los dientes
      d.forma([[22,47],[26,43.5],[37,43.5],[41,47],[38,50],[25,50]],.02);
      for(let i=0;i<6;i++) d.forma([[24.5+i*2.5,45+(i%2)],[26.4+i*2.5,45+(i%2)],[26.4+i*2.5,48.6],[24.5+i*2.5,48.6]],.88,{borde:false});
    } else {
      d.forma([[17,39],[23,43],[31.5,44.5],[40,43],[46,39],[42,48],[36,52],[27,52],[21,48]],.02);
      for(let i=0;i<8;i++){ const x = 20.5+i*2.9, c = 1-((i-3.5)/4.2)**2, y = 41.5+c*2.6; if(i!==4) d.forma([[x,y],[x+2.2,y],[x+2.2,y+1.6+c*4.2],[x,y+1.6+c*4.2]],i%2?.95:.8,{borde:false}); }
    }
    for(const [x,y] of [[20,42],[22,43],[21,40],[42,40],[41,42],[43,42]]) d.suma(x,y,-.25);
    d.en(e.cx,e.cy);
    // Gorro largo con cascabel
    const g = Math.round(e.bamboleo);
    d.forma([[14,24],[17,12],[27,4],[41,1],[53,7],[58+g,18],[52,14],[47,13],[49,24]],.34,{luz:.3});
    d.linea([[22,20],[27,10]],.14); d.linea([[34,20],[40,8]],.14); d.linea([[42,18],[47,10]],.14);
    d.ovalo(58+g,21,4,4,.8,{luz:.4,ac:1}); d.linea([[56+g,22],[60+g,22]],.05); d.punto(58+g,24,.05);
    d.linea([[13,24],[31.5,21],[50,24]],.05,7); for(let x=13;x<51;x++) d.linea([[x,21.5+Math.abs(x-31.5)*.12+d.azar()],[x,24+Math.abs(x-31.5)*.12+d.azar()]],.62+d.azar()*.3);
    for(const [x,y0,f] of [[45,28,0],[19,30,.55]]){ const k = (e.t/3400+f)%1, y = y0+k*k*15; if(e.sudor && k<.9){ d.punto(x,y,.95,1); d.punto(x,y+1,1,1); d.punto(x,y-1,.7,1); } }   // gotas de sudor
    d.en(0,e.b);
    for(let i=0;i<6;i++){ const x = 14+i*7; d.forma([[x-3,53],[x+4,53],[x+.5,61]],i%2?.62:.44,{luz:.2}); }
    if(e.mano > .02){                                                            // se seca la frente con el dorso de la mano
      const x = 44-e.barrido*22+(1-e.mano)*14, y = 27+(1-e.mano)*42; d.en(e.cx*e.mano,e.cy*e.mano);
      d.tubo([[68,y+17],[x+18,y+4],[x+6,y]],.34,7,5); d.linea([[x+6,y-2],[x+8,y+4]],.8,2.4);
      d.ovalo(x+1,y,5,3.9,.7,{luz:.3}); for(let i=0;i<3;i++) d.tubo([[x-1,y-2+i*2.2],[x-6+(i===1?-1:0),y-1.6+i*2.2]],.76,1.7,1.4);
      if(e.barrido>.1 && e.barrido<.95){ d.punto(x-9,y+1,1,1); d.punto(x-10,y+3,.8,1); }
    }
  }],
  'Señora Claus': [67,[176,42,46], (d,e) => {
    d.en(0,e.b);
    d.forma([[6,68],[13,54],[25,50],[38,50],[50,54],[57,68]],.26,{luz:.25});
    d.en(e.cx,e.cy);
    d.ovalo(31.5,9,10,8.5,.72,{luz:.4}); for(let i=0;i<4;i++) d.linea([[24+i*4,4+i%2],[27+i*3,9],[25+i*4,14]],.3);
    d.linea([[17,3],[46,13]],.05,3); d.linea([[17,3],[46,13]],.85); d.ovalo(17,3,2,2,.85,{ac:1});           // horquilla
    d.ovalo(31.5,27,18,18,.6,{luz:.35});
    for(let i=0;i<26;i++){ const a = Math.PI*(1.02+i/25*.96); d.linea([[31.5+Math.cos(a)*7,16+Math.sin(a)*2],[31.5+Math.cos(a)*17,27+Math.sin(a)*16]],i%3?.72:.3); }
    d.forma([[19,23],[25,18],[38,18],[44,23],[45,35],[41,45],[35,51],[28,51],[22,45],[18,35]],.7,{luz:.42});
    d.par(X => { d.linea([[X(18),22],[X(17),30],[X(19),38],[X(17),43]],.75,3,1); d.linea([[X(19),24],[X(24),19],[X(31),17]],.12); });
    d.en(e.cx+e.gx*1.2,e.cy);
    d.linea([[25,21],[31,22],[38,21]],.36); d.linea([[27,24],[31,25],[36,24]],.42);
    const l = Math.round(e.lentes*7), mx = Math.round(e.mx*2.2);
    // Ojos: solo se ven cuando baja los anteojos
    if(l > 1) for(const cx of [24,39]){
      d.forma([[cx-6,29],[cx-2,26],[cx+2,26],[cx+6,29],[cx+2,31.6],[cx-2,31.6]],.96,{borde:false}); d.linea([[cx-6,29],[cx-2,26],[cx+3,26],[cx+6,29]],.03,1.7);
      d.ovalo(cx+mx,28.8,1.9,2.2,.03,{luz:0,borde:false}); d.punto(cx+mx-1,28,.95); d.parpado(cx,28.6,5.4,2.6,.6,e.p); d.linea([[cx-3,32.6],[cx+3,32.6]],.36);
    }
    const ce = l > 1 ? -2 : 0; d.par((X,s) => d.linea([[X(17),26+ce],[X(23),24.5+ce+(s<0&&l>1?-1:0)],[X(28),27+ce]],.06,1.4));
    d.linea([[31,33],[29,39]],.4); d.ovalo(31.5,39.5,3,2,.76,{luz:.35,borde:false}); d.linea([[29,41],[34,41]],.2);
    d.par(X => { d.linea([[X(26),40],[X(23),44],[X(24),47]],.3); d.linea([[X(20),39],[X(22),42]],.4); });
    d.forma([[27,44.5],[30,43.5],[31.5,44.5],[33,43.5],[37,44.5],[34,47],[30,47]],.7,{borde:false,ac:1}); d.linea([[26,45],[31,45.4],[38,44.6-(l>1?1:0)]],.02,1,1,1);
    for(let i=0;i<4;i++) d.linea([[28+i*2.4,48],[28+i*2.4,49]],.4);
    // Anteojos que reflejan la luz: puestos, no se le ven los ojos
    d.par(X => { d.ovalo(X(24),32+l,6.6,6,.05,{luz:0}); d.ovalo(X(24),32+l,5.2,4.7,.3,{luz:0,borde:false}); d.linea([[X(17),31+l],[X(13),30]],.06,1.5); });
    const corte = 1+Math.round(e.gx*3);                                          // el reflejo se corre al girar la cabeza
    for(const cx of [24,39]){ for(let y=28;y<37;y++) for(let x=cx-5;x<=cx+5;x++){ const q = ((x-cx)/5.2)**2+((y-32)/4.7)**2; if(q<1 && x+y-cx-32<corte) d.punto(x,y+l,.98); }
      if(l < 2 && e.p < .5){ d.punto(cx+2+Math.max(0,Math.sign(mx)),34,.72); } }  // brillo del ojo tras el vidrio: también parpadea
    d.linea([[29,31+l],[31.5,30+l],[34,31+l]],.05,1.6);
    d.en(0,e.b);
    for(let i=0;i<9;i++){ d.ovalo(15.5+i*4,54+Math.sin(i/8*Math.PI)*2,3,3.4,.86,{luz:.4}); }
    d.ovalo(31.5,58,3.4,3.6,.55,{luz:.5,ac:1}); d.punto(30,56,1,1);
    d.par(X => { d.linea([[X(17),58],[X(15),68]],.8,4); });
    d.en(e.cx,e.cy); d.par(X => d.ovalo(X(15),43+Math.round(Math.abs(e.gx)*.6),1.6,2,.95));
    d.en(0,e.b); for(const [x,y,r] of [[47,60,2.2],[50,57,1.2],[44,63,1.4]]) d.ovalo(x,y,r,r,.5,{ac:1,borde:false,luz:.2});
    if(e.mano > .02){                                                            // mano que toma el marco de los anteojos
      const x = 46+e.gx*1.2*e.mano+(1-e.mano)*8, y = 33+l+(1-e.mano)*36; d.en(e.cx*e.mano,e.cy*e.mano);
      d.tubo([[62,y+34],[58,y+20],[x+6,y+8]],.3,8,6); d.linea([[x+3,y+10],[x+9,y+7]],.88,2.6);
      d.tubo([[x+6,y+2],[x+7,y-6]],.72,2.2,1.6); d.tubo([[x+8,y+3],[x+11,y-3]],.66,2.2,1.6); d.ovalo(x+5,y+4,4.4,4.4,.74,{luz:.35});
      d.tubo([[x+4,y+1],[x-.5,y-1.5]],.84,2.2,1.8); d.tubo([[x+3,y+5],[x-1,y+2.5]],.76,2.2,1.8);
      d.punto(x-1,y-2,.9,1); d.punto(x-1,y+2,.8,1); d.punto(x+7,y-7,.9,1); d.punto(x+11,y-4,.9,1);
    }
  }],
};

// ===== Comportamiento: cada sospechoso respira, mira, parpadea y actúa a su manera =====
const entre = (a,b) => a+Math.random()*(b-a), elegir = l => l[Math.random()*l.length|0];
const paso = (k,a,b) => { const q = Math.min(1,Math.max(0,(k-a)/(b-a))); return q*q*(3-2*q); };   // transición suave
const sube = (k,a,b,c,d) => paso(k,a,b)*(1-paso(k,c,d));                                        // aparece y se va
// resp: ms por respiración · hondo: píxeles · parp: ms entre parpadeos · mira: ms entre miradas · cada: ms entre acciones
const VIDA = {
  'Rodolfo': { resp:3400, hondo:1.2, parp:[2200,5600], cierre:190, mira:[1500,4200], miradas:[0,0,0,-.8,.8,-.5,.5], giro:.8, agil:6, cada:[5500,12000],
    acciones:{
      sonreir:[3000,(e,k) => { e.sonrisa = sube(k,0,.18,.8,1); e.mx *= 1-e.sonrisa; e.gx *= 1-e.sonrisa; }],
      reir:[3600,(e,k) => { const r = sube(k,.14,.24,.74,.86), h = Math.sin(e.t/62); e.sonrisa = sube(k,0,.14,.86,1); e.risa = r;
        e.boca = r*(.55+.45*h); e.cy += r*(h>0 ? -1 : 1); e.b += r*(h>0 ? 0 : 1); e.cx += r*Math.round(Math.sin(e.t/390)); e.mx *= 1-e.sonrisa; e.gx *= 1-e.sonrisa; }],
    } },
  'Krampus': { resp:5600, hondo:2, parp:[9000,17000], cierre:420, mira:[1e9,1e9], miradas:[0], giro:0, agil:2, cada:[10000,19000],
    acciones:{
      toser:[4300,(e,k) => { e.mano = sube(k,0,.16,.72,.9);
        for(const c of [.2,.33,.42,.56]){ const g = sube(k,c,c+.018,c+.03,c+.085); e.cy += g*2.4; e.b += g; e.boca = Math.max(e.boca,g); e.p = Math.max(e.p,g>.25 ? 1 : 0); } }],
    } },
  'Muñeco de Nieve': { resp:4300, hondo:1.2, parp:[3000,7500], cierre:240, mira:[2000,5200], miradas:[0,0,-1,1,-.6,.6], giro:.7, agil:3, cada:[8000,16000],
    acciones:{
      fumar:[9500,(e,k) => { e.mano = sube(k,0,.13,.38,.47)+.55*paso(k,.38,.47)*(1-paso(k,.8,.92)); e.brasa = sube(k,.17,.21,.31,.36);
        e.p = Math.max(e.p, sube(k,.2,.25,.32,.38)*.5); e.sopla = k>.43 && k<.62; if(k>.4 && k<.66){ e.mx = .4; e.my = -.7; e.gx = .3; }
        for(let i=0;i<13;i++){ const v = (k-.44-i*.0145)/.33; if(v<=0||v>=1) continue; const w = 1-(1-v)**2;      // bocanada: se abre, sube y se deshace
          e.humo.push({x:25-w*(11+i%4*3)+Math.sin(v*5+i*1.7)*2.6*v, y:47-w*2-v*v*40-(i%3)*2*v, r:1.6+w*(3.6+i%3), f:.95*(1-v)**1.1}); } }],
    } },
  'Duende Chispa': { resp:1250, hondo:1.3, parp:[700,2600], cierre:130, mira:[320,1500], miradas:[-1,1,-1,1,-.6,.6,0], giro:.8, agil:16, cada:[4500,9500], sudor:true,
    acciones:{
      secarse:[3000,(e,k) => { e.mano = sube(k,0,.2,.78,1); e.barrido = paso(k,.24,.68); e.miedo = 1; e.my = .5; e.p = Math.max(e.p, sube(k,.24,.3,.62,.7)*.55); }],
      asustarse:[2400,(e,k) => { const m = sube(k,0,.06,.86,1); e.miedo = m; e.cy += m; e.cx += m*(Math.sin(e.t/38)>.3 ? 1 : 0); const l = Math.sin(k*20)>0 ? 1 : -1; e.mx = l; e.gx = l*.7; }],
    } },
  'Señora Claus': { resp:4000, hondo:1.1, parp:[2600,6000], cierre:210, mira:[2600,6500], miradas:[0,0,0,-.6,.6], giro:.8, agil:2.6, cada:[8000,16000],
    acciones:{
      vigilar:[7400,(e,k) => { e.mano = sube(k,0,.11,.9,1); e.lentes = sube(k,.13,.22,.76,.87);
        const v = -paso(k,.26,.33)+2*paso(k,.45,.54)-paso(k,.67,.74); e.mx = v; e.gx = v*.7; e.cy += e.lentes*1; if(k>.38 && k<.4 || k>.6 && k<.62) e.p = 1; }],
    } },
};
const vidas = {}, quieta = () => ({t:0,b:0,cx:0,cy:0,gx:0,mx:0,my:0,p:0,oreja:0,sonrisa:0,risa:0,boca:0,nariz:0,mano:0,lentes:0,brasa:0,sopla:false,humo:[],miedo:0,barrido:0,bamboleo:0,sudor:false});
function vivir(nombre, t){
  const g = VIDA[nombre]; let s = vidas[nombre];
  if(!s || t-s.t > 1500) s = vidas[nombre] = {t, fase:Math.random()*9, mx:0, my:0, gx:0, ox:0, oy:0, sigMira:t+entre(300,1500), sigParp:t+entre(600,2600), ojos:0, sigAcc:t+entre(...g.cada), acc:null, ini:0, ultima:'', sigOreja:t+entre(2000,7000), oreja:0};
  const dt = Math.min(.25,(t-s.t)/1000); s.t = t;
  if(t > s.sigMira && !s.acc){ s.ox = elegir(g.miradas); s.oy = Math.random()<.25 ? entre(-.6,.6) : 0; s.sigMira = t+entre(...g.mira); }
  if(g.giro === 0) s.ox = s.oy = 0;
  const v = Math.min(1,dt*g.agil); s.mx += (s.ox-s.mx)*Math.min(1,v*1.8); s.my += (s.oy-s.my)*v; s.gx += (s.ox*g.giro-s.gx)*v;       // primero los ojos, después la cabeza
  if(t > s.sigParp){ s.ojos = t; s.sigParp = Math.random()<.14 && g.cierre<300 ? t+g.cierre*2 : t+entre(...g.parp); }
  if(t > s.sigOreja){ s.oreja = t; s.sigOreja = t+entre(3500,11000); }
  if(!s.acc && t > s.sigAcc){ const l = Object.keys(g.acciones), o = l.filter(a => a !== s.ultima); s.acc = s.ultima = elegir(o.length ? o : l); s.ini = t; }
  const e = quieta(), r = t/g.resp*Math.PI*2+s.fase, sopla = f => (Math.sin(f)+1)/2;
  e.t = t; e.sudor = !!g.sudor; e.b = -Math.round(sopla(r)*g.hondo); e.cy = -Math.round(sopla(r-.7)*g.hondo*.8); e.nariz = sopla(r+.6);
  e.mx = s.mx; e.my = s.my; e.gx = s.gx; e.bamboleo = Math.sin(t/900+s.fase)+s.gx; e.oreja = t-s.oreja<170 ? 1 : 0;
  const q = (t-s.ojos)/g.cierre; e.p = s.ojos && q<1 ? Math.sin(q*Math.PI)**.6 : 0;
  if(s.acc){ const [dura,f] = g.acciones[s.acc], k = (t-s.ini)/dura; if(k >= 1){ s.acc = null; s.sigAcc = t+entre(...g.cada); s.sigMira = t+entre(400,1400); } else f(e,k); }
  return e;
}

// Convierte los tonos en color, con tramado
const hechos = {}, sinMovimiento = matchMedia('(prefers-reduced-motion:reduce)');
function imagen(nombre, pose){
  const ahora = performance.now(), h = hechos[nombre] ||= {t:-1e9, c:Object.assign(document.createElement('canvas'),{width:L,height:L})};
  if(!pose && ahora-h.t < 45) return h.c;                    // la miniatura y el retrato grande comparten cuadro
  const [semilla,color,dibujar] = DIBUJOS[nombre], d = lienzo(semilla);
  dibujar(d, pose || (sinMovimiento.matches ? quieta() : vivir(nombre, ahora))); h.t = ahora;
  const g = h.c.getContext('2d'), img = h.img ||= g.createImageData(L,L), p = img.data;
  for(let i=0;i<L*L;i++){
    const x = i%L, y = i/L|0, t = Math.min(1,Math.max(0,d.v[i])), n = t*5+(BAYER[(y%4)*4+x%4]/16-.47)*.8, k = Math.min(5,Math.max(0,Math.round(n))), o = i*4;
    if(d.a[i]) for(let j=0;j<3;j++) p[o+j] = Math.min(255,color[j]*(.2+k*.2)); else { const c = VERDES[k]; p[o] = c[0]; p[o+1] = c[1]; p[o+2] = c[2]; }
    p[o+3] = 255;
  }
  g.putImageData(img,0,0); return h.c;
}
// Miniatura: el mismo cuadro, con grano liviano
function mini(canvas, nombre){
  if(canvas.width !== L) canvas.width = canvas.height = L;
  const g = canvas.getContext('2d',{willReadFrequently:true}); g.drawImage(imagen(nombre),0,0);
  const img = g.getImageData(0,0,L,L), p = img.data; for(let i=0;i<p.length;i+=4){ const n = (Math.random()-.5)*26; p[i] += n*.7; p[i+1] += n; p[i+2] += n*.6; }
  g.putImageData(img,0,0);
}

// Pinta el retrato con grano, líneas corridas y barrido; avance 0..1 = cuánto se ha "cargado"
const M = 192;
function pintar(canvas, nombre, t=0, avance=1){
  if(canvas.width !== M) canvas.width = canvas.height = M;
  const g = canvas.getContext('2d',{willReadFrequently:true}), foto = imagen(nombre), falla = Math.sin(t/410)*Math.sin(t/1370) > .86;
  g.imageSmoothingEnabled = false; g.fillStyle = '#050c07'; g.fillRect(0,0,M,M);
  const hasta = Math.ceil(avance*L);
  for(let y=0;y<hasta;y++){
    const corre = falla && (y*7+(t/90|0))%13 < 3 ? Math.round((Math.random()-.5)*10) : 0;
    g.drawImage(foto,0,y,L,1,corre,y*3,M,3);
  }
  const img = g.getImageData(0,0,M,M), p = img.data, barra = (t/14)%(M*1.6);
  for(let y=0;y<M;y++){
    const lin = (y%3===2 ? .74 : 1) * (Math.abs(y-barra)<9 ? 1.22 : 1);
    for(let x=0;x<M;x++){ const i = (y*M+x)*4, n = (Math.random()-.5)*34; p[i] = p[i]*lin+n*.7; p[i+1] = p[i+1]*lin+n; p[i+2] = p[i+2]*lin+n*.6; }
  }
  g.putImageData(img,0,0);
  if(avance<1){ g.fillStyle = '#d0f6a4'; g.fillRect(0,hasta*3,M,3); }
}
// Al abrir una ficha, el sospechoso hace lo suyo pronto
function atender(nombre){ vivir(nombre, performance.now()); const s = vidas[nombre]; if(!s.acc) s.sigAcc = Math.min(s.sigAcc, performance.now()+entre(1800,4200)); }
window.Retratos = {pintar, mini, atender, imagen, quieta, VIDA};
})();
