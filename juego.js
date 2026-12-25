// ===== ¿Quién mató a Santa? — juego =====
(async () => {
let THREE, OrbitControls;
try {
  THREE = await import('three');
  ({ OrbitControls } = await import('three/addons/controls/OrbitControls.js'));
} catch(e) {
  document.querySelector('#panel p').textContent = 'Sin señal. Revisen la conexión y recarguen.';
  return;
}

/* ===== MAPA: coordenadas en píxeles de tu dibujo original ===== */
const PAREDES = [ // [x1, y1, x2, y2]
  [90,19,299,19], [299,19,299,480], [90,480,299,480], [90,19,90,480],
  [136,19,136,67], [90,67,136,67],
  [90,117,207,117], [207,117,207,181], [90,181,299,181],
  [247,181,247,480], [90,251,247,251], [90,369,247,369],
];
const DIVISIONES = [ // paredes grises de las habitaciones
  [90,316,247,316], [173,316,173,369],
];
const PUERTAS = [
  [97,67,127,67], [96,117,127,117], [179,181,207,181], [260,181,290,181],
  [247,207,247,234], [162,251,193,251], [145,316,163,316], [180,316,198,316],
  [247,427,247,457],
];
const VENTANAS = [ [211,181,235,181] ];
const PISOS = [ // [x1, y1, x2, y2, color, tipo]
  [90,19,299,181,'#1f2e27','pasto'],           // patio
  [90,19,136,67,'#4a545c','baldosa'],          // baño
  [90,117,207,181,'#3b1c22','baldosa'],        // cocina
  [90,181,247,251,'#17261f','alfombra'],       // comedor
  [90,251,247,316,'#33231b','madera'],         // habitaciones (entrada)
  [90,316,173,369,'#2a1f30','alfombra'],
  [173,316,247,369,'#1b2a33','alfombra'],
  [90,369,247,480,'#1d2138','alfombra'],       // primera habitación
  [247,181,299,480,'#55515a','baldosa'],       // pasillo
];
const MISIONES = [ // [x, y] círculos del pasillo, de abajo hacia arriba
  [273,440], [273,335], [273,230],
];

const E = 1/30, CX = 194.5, CY = 249.5;
const ALTO = 1.0, GRUESO = 0.17;
const X = px => (px-CX)*E, Z = py => (py-CY)*E;

const renderer = new THREE.WebGLRenderer({antialias:true, alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('escena').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, .1, 200);
const mat = (color, extra={}) => new THREE.MeshStandardMaterial({color, roughness:.8, ...extra});

function caja(w,h,d,material,x,y,z){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), material);
  m.position.set(x,y,z); m.castShadow = m.receiveShadow = true;
  scene.add(m); return m;
}

function textura(color, tipo, w, h){
  const c = document.createElement('canvas'), P = 4;
  c.width = w*P; c.height = h*P;
  const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0,0,c.width,c.height);
  const tono = () => `rgba(${Math.random()<.5?'0,0,0':'255,255,255'},${Math.random()*.09})`;
  if(tipo==='piedra'){
    for(let y=0,f=0;y<c.height;y+=48,f++) for(let x=f%2?-48:0;x<c.width;x+=96){
      g.fillStyle=`rgba(0,0,0,${Math.random()*.35})`; g.fillRect(x,y,96,48);
      g.strokeStyle='rgba(0,0,0,.65)'; g.lineWidth=4; g.strokeRect(x,y,96,48);
    }
  } else if(tipo==='pasto'){
    for(let i=0;i<c.width*c.height/45;i++){
      const x=Math.random()*c.width, y=Math.random()*c.height;
      g.strokeStyle=`hsl(${130+Math.random()*40} 18% ${10+Math.random()*18}%)`; g.lineWidth=2;
      g.beginPath(); g.moveTo(x,y); g.lineTo(x+Math.random()*8-4, y-5-Math.random()*9); g.stroke();
    }
  } else if(tipo==='madera'){
    for(let y=0;y<c.height;y+=36){
      for(let x=-Math.random()*200;x<c.width;x+=210){
        g.fillStyle=tono(); g.fillRect(x,y,208,34);
        g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(x+208,y,2,36);
      }
      g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(0,y+34,c.width,2);
    }
  } else if(tipo==='baldosa'){
    for(let y=0;y<c.height;y+=52) for(let x=0;x<c.width;x+=52){
      g.fillStyle=((x+y)/52)%2?'rgba(0,0,0,.18)':tono(); g.fillRect(x,y,50,50);
    }
  } else {
    for(let i=0;i<c.width*c.height/30;i++){
      g.fillStyle=tono(); g.fillRect(Math.random()*c.width,Math.random()*c.height,3,3);
    }
    g.strokeStyle='rgba(235,200,120,.55)'; g.lineWidth=5;
    g.strokeRect(36,36,c.width-72,c.height-72);
  }
  if(tipo!=='piedra'){ // sombra suave junto a los muros
    const s = Math.min(64, c.width/3, c.height/3);
    for(const [x0,y0,x1,y1] of [[0,0,s,0],[c.width,0,c.width-s,0],[0,0,0,s],[0,c.height,0,c.height-s]]){
      const d = g.createLinearGradient(x0,y0,x1,y1); d.addColorStop(0,'rgba(0,0,0,.6)'); d.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle = d; g.fillRect(0,0,c.width,c.height);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// Base nevada
caja(210*E+1.1, .5, 461*E+1.1, mat('#4a4a50'), 0, -.27, 0);
caja(210*E+1.5, .25, 461*E+1.5, mat('#121016'), 0, -.62, 0);

// Pisos (las habitaciones van un poco sobre el salón para superponerse)
PISOS.forEach(([x1,y1,x2,y2,color,tipo],i)=>{
  const m = new THREE.Mesh(new THREE.PlaneGeometry((x2-x1)*E,(y2-y1)*E),
    mat('#ffffff',{map:textura(color,tipo,x2-x1,y2-y1)}));
  m.rotation.x = -Math.PI/2;
  m.position.set(X((x1+x2)/2), i ? .006 : .002, Z((y1+y2)/2));
  m.receiveShadow = true; scene.add(m);
});

// Paredes, dejando el hueco de cada puerta
const yeso = mat('#ffffff',{map:textura('#625f64','piedra',96,48), roughness:.95}), gris = mat('#3d3b45'), borde = mat('#17131a'), rojo = mat('#5e0f17',{emissive:'#7a0009',roughness:.45});
const oro = mat('#8f7434',{metalness:.7,roughness:.3});
yeso.map.wrapS = yeso.map.wrapT = THREE.RepeatWrapping;
// Ladrillos del mismo tamaño en todos los muros, sin estirarse
function ladrillos(m, w, h, d){
  const uv = m.geometry.attributes.uv, caras = [[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
  for(let i=0;i<24;i++){ const [a,b] = caras[i>>2]; uv.setXY(i, uv.getX(i)*a/2.4, uv.getY(i)*b/1.2); }
}
function tramo(horizontal, fijo, a, b, material){
  if(b-a < 1) return;
  const largo = (b-a)*E+GRUESO, c = (a+b)/2;
  const x = horizontal ? X(c) : X(fijo), z = horizontal ? Z(fijo) : Z(c);
  const w = horizontal ? largo : GRUESO, d = horizontal ? GRUESO : largo;
  const muro = caja(w, ALTO, d, material, x, ALTO/2, z);
  if(material === yeso) ladrillos(muro, w, ALTO, d);
  caja(w+.03, .09, d+.03, borde, x, ALTO+.045, z);
}
for(const [x1,y1,x2,y2,material] of [...PAREDES.map(p=>[...p,yeso]), ...DIVISIONES.map(p=>[...p,gris])]){
  const h = y1===y2, fijo = h?y1:x1;
  let ini = h?x1:y1; const fin = h?x2:y2;
  const huecos = [...PUERTAS, ...VENTANAS]
    .filter(p => h ? p[1]===y1 && p[3]===y1 && p[0]>=x1 && p[2]<=x2
                   : p[0]===x1 && p[2]===x1 && p[1]>=y1 && p[3]<=y2)
    .map(p => h?[p[0],p[2]]:[p[1],p[3]]).sort((a,b)=>a[0]-b[0]);
  for(const [a,b] of huecos){ tramo(h,fijo,ini,a-2,material); ini = b+2; }
  tramo(h,fijo,ini,fin,material);
}

// Puertas de madera
const madera = mat('#3a2418',{map:textura('#3a2418','madera',60,60), color:'#ffffff', roughness:.6});
const marco = mat('#1c110b');
for(const [x1,y1,x2,y2] of PUERTAS){
  const h = y1===y2, largo = (h?x2-x1:y2-y1)*E;
  const x = X((x1+x2)/2), z = Z((y1+y2)/2);
  caja(h?largo:.12, ALTO, h?.12:largo, madera, x, ALTO/2, z);
  caja(h?largo:.15, .07, h?.15:largo, marco, x, ALTO+.035, z);
  for(const s of [-1,1]){
    caja(h?.05:.15, ALTO, h?.15:.05, marco, x+(h?s*largo/2:0), ALTO/2, z+(h?0:s*largo/2));
    const p = new THREE.Mesh(new THREE.SphereGeometry(.06,16,12), oro);
    p.position.set(x + (h?largo*.28:s*.1), ALTO*.55, z + (h?s*.1:largo*.28));
    scene.add(p);
  }
}

// Puntos de misión: punto rojo con borde blanco y un brillo suave
const lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = 128;
const gl = lienzo.getContext('2d'), deg = gl.createRadialGradient(64,64,20,64,64,64);
deg.addColorStop(0,'rgba(255,40,50,1)'); deg.addColorStop(.45,'rgba(255,40,50,.55)'); deg.addColorStop(1,'rgba(255,40,50,0)');
gl.fillStyle = deg; gl.fillRect(0,0,128,128);
const halo = new THREE.CanvasTexture(lienzo); halo.colorSpace = THREE.SRGBColorSpace;
const puntos = MISIONES.map(([px,py])=>{
  const plano = (geo, material, y) => {
    const m = new THREE.Mesh(geo, material);
    m.rotation.x = -Math.PI/2; m.position.set(X(px), y, Z(py)); scene.add(m); return m;
  };
  const brillo = plano(new THREE.PlaneGeometry(1.45,1.45),
    new THREE.MeshBasicMaterial({map:halo, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}), .03);
  const centro = plano(new THREE.CircleGeometry(.34,48),
    new THREE.MeshStandardMaterial({color:'#7a0a14', emissive:'#e01e2b', emissiveIntensity:.5, roughness:.9, toneMapped:false}), .05);
  plano(new THREE.RingGeometry(.34,.44,48), new THREE.MeshBasicMaterial({color:'#d9d2c3'}), .06);
  return {brillo, centro};
});

// ===== OBJETOS (posiciones en píxeles del plano) =====
let semilla = 7; // azar fijo: todos los dispositivos ven el mismo desorden
const azar = () => (semilla = (semilla*16807) % 2147483647) / 2147483647;
function objeto(geometria, material, px, py, y, rx=0, ry=0, rz=0){
  const m = new THREE.Mesh(geometria, material);
  m.position.set(X(px), y, Z(py)); m.rotation.set(rx,ry,rz);
  m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}
const papel = mat('#8d8a84',{flatShading:true}), lata = mat('#5d636b',{metalness:.7,roughness:.35});
const etiqueta = mat('#4f1a18'), carton = mat('#4a3826'), bolsa = mat('#23262d',{roughness:.45,flatShading:true});
const vidrio = mat('#1f3d2c',{roughness:.2,transparent:true,opacity:.85});

function regalo(px,py,t,color,cinta){
  const giro = azar()*3, g = new THREE.Group();
  const pieza = (w,h,d,c,y)=>{ const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat(c,{roughness:.5}));
    m.position.y = y; m.castShadow = m.receiveShadow = true; g.add(m); };
  pieza(t,t*.8,t,color,t*.4);
  pieza(t*1.04,t*.82,t*.18,cinta,t*.41);
  pieza(t*.18,t*.83,t*1.04,cinta,t*.415);
  for(const lado of [-1,1]){
    const lazo = new THREE.Mesh(new THREE.TorusGeometry(t*.14,t*.045,8,20), mat(cinta));
    lazo.position.set(lado*t*.13, t*.91, 0); lazo.rotation.y = lado*.5; g.add(lazo);
  }
  g.position.set(X(px),0,Z(py)); g.rotation.y = giro; scene.add(g);
}

const bolaPapel = (px,py) => objeto(new THREE.IcosahedronGeometry(.09,0), papel, px,py,.08, azar()*3,azar()*3);
function latita(px,py){
  const giro = azar()*3;
  objeto(new THREE.CylinderGeometry(.07,.07,.22,14), lata, px,py,.075, Math.PI/2,0,giro);
  objeto(new THREE.CylinderGeometry(.072,.072,.12,14), etiqueta, px,py,.075, Math.PI/2,0,giro);
}
function botella(px,py){
  const giro = azar()*3, g = objeto(new THREE.CylinderGeometry(.075,.075,.28,12), vidrio, px,py,.08, Math.PI/2,0,giro);
  const cuello = new THREE.Mesh(new THREE.CylinderGeometry(.03,.05,.14,10), vidrio);
  cuello.position.y = .21; g.add(cuello);
}
const caja_carton = (px,py) => objeto(new THREE.BoxGeometry(.38,.07,.3), carton, px,py,.045, 0,azar()*3);
function bolsaBasura(px,py){
  objeto(new THREE.DodecahedronGeometry(.22,0), bolsa, px,py,.17, 0,azar()*3).scale.y = .85;
  objeto(new THREE.ConeGeometry(.07,.14,7), bolsa, px,py,.39);
}
function ropa(px,py,color){ // prenda tirada y arrugada
  const geo = new THREE.CircleGeometry(.3,9), v = geo.attributes.position;
  for(let i=1;i<v.count;i++){ const k=.55+azar()*.75; v.setXYZ(i, v.getX(i)*k, v.getY(i)*k, azar()*.08); }
  geo.computeVertexNormals();
  objeto(geo, mat(color,{side:THREE.DoubleSide,flatShading:true}), px,py,.02, -Math.PI/2,0,azar()*6);
}
const libro = (px,py,color) => objeto(new THREE.BoxGeometry(.3,.07,.22), mat(color), px,py,.045, 0,azar()*3);

// Pasillo: basura a los lados, sin tapar los puntos de misión
bolsaBasura(256,196); bolsaBasura(290,372);
[[288,206],[259,252],[264,258],[287,318],[258,372],[291,424],[257,420]].forEach(p=>bolaPapel(...p));
latita(285,254); latita(260,314); latita(286,465);
botella(289,306); botella(259,470); caja_carton(261,200); caja_carton(285,420);

// Primera habitación
regalo(108,385,.5,'#5e0f17','#8f7434'); regalo(126,392,.34,'#16372a','#b3a890');
regalo(208,388,.42,'#1c2547','#5e0f17'); regalo(232,405,.34,'#b3a890','#5e0f17');
ropa(140,414,'#4f1a18'); ropa(200,408,'#6e6a66'); ropa(104,430,'#243145');
libro(165,398,'#2e1c3a'); libro(171,405,'#5a4320'); libro(225,418,'#1b3529');
[[152,385],[120,412],[178,420],[232,402],[160,428],[216,428]].forEach(p=>bolaPapel(...p));
latita(196,388); botella(100,400); caja_carton(130,398);

// Habitaciones: entrada y los dos cuartos pequeños
regalo(140,262,.34,'#2c1a38','#8f7434'); regalo(186,292,.36,'#5e0f17','#b3a890');
ropa(145,288,'#5c4a22'); ropa(183,270,'#243145'); libro(165,282,'#4f1a18');
[[150,272],[132,296],[196,283],[170,296]].forEach(p=>bolaPapel(...p)); latita(236,300);
regalo(161,327,.32,'#16372a','#5e0f17'); ropa(140,343,'#6e6a66'); ropa(158,350,'#4f1a18');
bolaPapel(135,328); bolaPapel(165,341); latita(134,352);
regalo(184,327,.32,'#1c2547','#8f7434'); ropa(196,346,'#5c4a22'); libro(183,344,'#2e1c3a');
bolaPapel(200,326); bolaPapel(206,352); botella(191,336);

// Comedor y cocina: un par de cosas
regalo(102,192,.34,'#5e0f17','#8f7434'); bolaPapel(178,222); latita(215,205); caja_carton(150,143);

// ===== MUEBLES =====
function pieza(grupo,w,h,d,material,x,y,z){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), material);
  m.position.set(x,y,z); m.castShadow = m.receiveShadow = true; grupo.add(m); return m;
}
const maderaCama = mat('#20130c'), sabana = mat('#9d988e');
// (x, y, ancho, largo en píxeles; acostada = cabecera a la izquierda)
function cama(px,py,ancho,largo,color,acostada=false){
  const g = new THREE.Group(), a = ancho*E, l = largo*E;
  pieza(g, a, .2, l, maderaCama, 0,.12,0);
  pieza(g, a*.92, .16, l*.95, sabana, 0,.3,0);
  pieza(g, a*.96, .07, l*.62, mat(color), 0,.4,l*.18).rotation.y = (azar()-.5)*.12;
  pieza(g, a*.6, .1, l*.18, sabana, 0,.43,-l*.33).rotation.y = (azar()-.5)*.5;
  pieza(g, a, .62, .1, maderaCama, 0,.31,-l/2);
  g.position.set(X(px),0,Z(py)); if(acostada) g.rotation.y = Math.PI/2;
  scene.add(g);
}
cama(111,276,28,37,'#4a0d14');  cama(217,277,31,39,'#132e23');
cama(112,336,28,35,'#5a4320');  cama(224,334,27,34,'#331a33');

// Mesa del comedor
{
  const g = new THREE.Group(), tabla = mat('#37200f',{roughness:.55});
  const a = 46*E, l = 24*E;
  pieza(g, a, .09, l, tabla, 0,.55,0);
  for(const i of [-1,1]) for(const j of [-1,1])
    pieza(g, .1, .52, .1, maderaCama, i*(a/2-.1), .26, j*(l/2-.1));
  g.position.set(X(139),0,Z(215)); scene.add(g);
}

// Ventana del patio
for(const [x1,y1,x2] of VENTANAS){
  const g = new THREE.Group(), a = (x2-x1)*E+.12, blanco = mat('#3a3138');
  const vidrioV = mat('#9fd8ff',{transparent:true,opacity:.45,roughness:.1,emissive:'#24506e'});
  pieza(g, a, .34, GRUESO, yeso, 0,.17,0);
  pieza(g, a, .6, .04, vidrioV, 0,.66,0);
  for(const y of [.36,.66,.98]) pieza(g, a, .06, GRUESO+.04, blanco, 0,y,0);
  for(const x of [-a/2+.03,0,a/2-.03]) pieza(g, .06, .66, GRUESO+.04, blanco, x,.67,0);
  g.position.set(X((x1+x2)/2),0,Z(y1)); scene.add(g);
}

// Patio: regalos y un poco de nieve
regalo(276,40,.55,'#5e0f17','#b3a890'); regalo(263,52,.34,'#16372a','#8f7434');
regalo(232,140,.45,'#1c2547','#5e0f17'); regalo(150,75,.38,'#8f7434','#5e0f17');
const nieve = mat('#85827f',{roughness:.95});
const lienzoNieve = document.createElement('canvas'); lienzoNieve.width = lienzoNieve.height = 64;
{ // nieve de bordes suaves, algo granulada
  const g = lienzoNieve.getContext('2d'), d = g.createRadialGradient(32,32,4,32,32,32);
  d.addColorStop(0,'rgba(255,255,255,.95)'); d.addColorStop(.55,'rgba(255,255,255,.6)'); d.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle = d; g.fillRect(0,0,64,64); g.globalCompositeOperation = 'destination-out';
  for(let i=0;i<420;i++){ g.fillStyle = `rgba(0,0,0,${Math.random()*.45})`; g.fillRect(Math.random()*64|0,Math.random()*64|0,1,1); }
}
const nieveSuave = mat('#85827f',{map:new THREE.CanvasTexture(lienzoNieve), transparent:true, depthWrite:false, roughness:.95});
let capa = 0;
function mancha(px,py,r){
  for(let i=0;i<6;i++){
    const q = r*(.35+azar()*.35);
    const m = objeto(new THREE.PlaneGeometry(q*2.9,q*2.5), nieveSuave, px+(azar()-.5)*r*45, py+(azar()-.5)*r*28, .012+capa++*.0003, -Math.PI/2);
    m.castShadow = false; azar();
  }
}
[[160,35,.5],[215,30,.38],[286,78,.45],[250,105,.55],[283,150,.42],[222,160,.3],
 [190,92,.4],[108,88,.3],[258,162,.3]].forEach(p=>mancha(...p));

// ===== DETALLES GÓTICOS =====
const piedraOscura = mat('#2a2630'), pizarra = mat('#15121c',{roughness:.6});
const hoja = mat('#10261c',{roughness:.9}), lazoRojo = mat('#5e0f17');
function corona(px,py){ // en la cara del muro que mira hacia la cámara
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TorusGeometry(.23,.075,7,18), hoja));
  const lazo = new THREE.Mesh(new THREE.OctahedronGeometry(.1), lazoRojo);
  lazo.position.set(0,-.23,.06); lazo.scale.x = 1.7; g.add(lazo);
  g.position.set(X(px), .58, Z(py)+GRUESO/2+.06); scene.add(g);
}
[[273,19],[190,19],[150,117],[110,181],[215,251],[120,251],[130,369],[210,369]].forEach(p=>corona(...p));

// Muebles de la cocina y del baño
{
  const loza = mat('#8b8d92',{roughness:.35}), metal = mat('#4a4f57',{metalness:.7,roughness:.35}), negro = mat('#0b0a0d',{roughness:.5});
  const mueble = (px,py) => { const g = new THREE.Group(); g.position.set(X(px),0,Z(py)); scene.add(g); return g; };
  const cilindro = (g,r1,r2,h,m,x,y,z) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,12), m);
    q.position.set(x,y,z); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  // Mesón con lavaplatos
  const meson = mueble(173,128);
  pieza(meson,.8,.42,.42,maderaCama,0,.21,0); pieza(meson,.84,.05,.46,loza,0,.445,0);
  pieza(meson,.34,.012,.26,negro,.12,.476,.02); pieza(meson,.03,.14,.03,metal,.12,.54,-.17);
  for(const x of [-.2,.2]) pieza(meson,.34,.3,.02,madera,x,.22,.22);
  // Cocina a leña con una olla
  const horno = mueble(194,128);
  pieza(horno,.46,.47,.44,metal,0,.235,0); pieza(horno,.3,.2,.02,negro,0,.24,.23); pieza(horno,.3,.025,.03,oro,0,.38,.235);
  cilindro(horno,.12,.1,.14,negro,-.08,.54,.02); cilindro(horno,.13,.13,.02,metal,-.08,.62,.02);
  // Lavamanos y espejo
  const lavamanos = mueble(106,27);
  cilindro(lavamanos,.05,.08,.36,loza,0,.18,0); pieza(lavamanos,.36,.09,.26,loza,0,.405,0); pieza(lavamanos,.24,.012,.15,negro,0,.456,.02);
  pieza(lavamanos,.38,.44,.03,oro,0,.74,-.165); pieza(lavamanos,.3,.36,.012,mat('#7f97a8',{metalness:.5,roughness:.12,emissive:'#1c2f3c'}),0,.74,-.144);
  // Tina
  const tina = mueble(126,42);
  pieza(tina,.44,.09,1.1,loza,0,.045,0);
  for(const x of [-.195,.195]) pieza(tina,.05,.25,1.1,loza,x,.215,0);
  for(const z of [-.525,.525]) pieza(tina,.34,.25,.05,loza,0,.215,z);
  pieza(tina,.34,.015,1,mat('#26343a',{roughness:.15}),0,.2,0);
}

// Nieve acumulada sobre los muros de afuera
{
  const y = ALTO+.115, ancho = 209*E+.27, largo = 461*E-.27;
  for(const py of [19,480]) caja(ancho,.05,.27,nieve,0,y,Z(py));
  for(const px of [90,299]) caja(.27,.05,largo,nieve,X(px),y,0);
}

// Terreno nevado alrededor de la casa: se pierde en la oscuridad
{
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = '#8b98b5'; g.fillRect(0,0,512,512);
  for(let i=0;i<260;i++){ // montículos
    const x = azar()*512, y = azar()*512, r = 8+azar()*34, d = g.createRadialGradient(x,y,0,x,y,r), k = azar()<.5?'20,26,48':'190,205,235';
    d.addColorStop(0,`rgba(${k},.16)`); d.addColorStop(1,`rgba(${k},0)`); g.fillStyle = d; g.fillRect(x-r,y-r,2*r,2*r);
  }
  const d = g.createRadialGradient(256,256,70,256,256,250);
  d.addColorStop(0,'#000'); d.addColorStop(.5,'rgba(0,0,0,.5)'); d.addColorStop(1,'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = d; g.fillRect(0,0,512,512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(38,38), new THREE.MeshStandardMaterial({map:t, color:'#56524f', transparent:true, depthWrite:false, roughness:1}));
  suelo.rotation.x = -Math.PI/2; suelo.position.y = -.4; suelo.receiveShadow = true; suelo.renderOrder = -1; scene.add(suelo);
}

// ===== ZONAS A OSCURAS =====
// Para desbloquear una zona durante el juego: desbloquear('cocina')
const ZONAS = { // [x1, y1, x2, y2]
  bano: [[90,19,136,67]],
  patio: [[136,19,299,67],[90,67,299,117],[207,117,299,181]],
  cocina: [[90,117,207,181]],
  habitaciones: [[90,251,247,369]],
  primera: [[90,369,247,480]],
};
const sombras = {};
for(const [nombre,rects] of Object.entries(ZONAS)){
  const negro = new THREE.MeshBasicMaterial({color:'#03050c', transparent:true, opacity:.9, depthWrite:false});
  sombras[nombre] = rects.map(([x1,y1,x2,y2])=>{
    const m = new THREE.Mesh(new THREE.PlaneGeometry((x2-x1)*E,(y2-y1)*E), negro);
    m.rotation.x = -Math.PI/2; m.position.set(X((x1+x2)/2), ALTO+.02, Z((y1+y2)/2));
    m.renderOrder = 2; scene.add(m); return m;
  });
}
const abiertas = new Set();               // zonas ya desbloqueadas
const encendido = {};                     // 0 = a oscuras, 1 = encendida (cambia de a poco)
for(const nombre of Object.keys(ZONAS)) encendido[nombre] = 0;
window.desbloquear = nombre => { if(sombras[nombre]) abiertas.add(nombre); };
function encenderZonas(dt){
  for(const nombre of Object.keys(ZONAS)){
    const meta = abiertas.has(nombre) ? 1 : 0;
    encendido[nombre] = meta ? Math.min(1, encendido[nombre]+dt/1.4) : 0;
    const negro = sombras[nombre][0].material;
    negro.opacity = .9*(1-encendido[nombre]);
    sombras[nombre].forEach(m => m.visible = negro.opacity > 0);
  }
}

// Luces: luna fría + lámparas cálidas
scene.add(new THREE.HemisphereLight('#7f93c9','#1c1418',1.35));
const luna = new THREE.DirectionalLight('#8fa8e8',1.6);
luna.position.set(-7,13,6); luna.castShadow = true;
luna.shadow.mapSize.set(2048,2048);
Object.assign(luna.shadow.camera,{left:-11,right:11,top:11,bottom:-11});
luna.shadow.bias = -.0005;
scene.add(luna);

// Nieve cayendo
const N = 600, pos = new Float32Array(N*3), caida = new Float32Array(N);
for(let i=0;i<N;i++){ pos.set([(Math.random()-.5)*26, Math.random()*8, (Math.random()-.5)*24], i*3); caida[i] = .4+Math.random()*.6; }
const lienzoCopo = document.createElement('canvas'); lienzoCopo.width = lienzoCopo.height = 16;
{ const g = lienzoCopo.getContext('2d'), d = g.createRadialGradient(8,8,1,8,8,8);
  d.addColorStop(0,'#fff'); d.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0,0,16,16); }
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos,3));
scene.add(new THREE.Points(geo, new THREE.PointsMaterial({color:'#c5d2f0',size:.1,map:new THREE.CanvasTexture(lienzoCopo),transparent:true,opacity:.7,depthWrite:false})));

// Cámara inclinada: arrastra para girar un poco, pellizca para acercar
const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false; controls.enableDamping = true;
controls.minAzimuthAngle = -.45; controls.maxAzimuthAngle = .45;
controls.minPolarAngle = .25; controls.maxPolarAngle = 1.0;

// Grano de pantalla antigua: una sola textura que el CSS mueve
{
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), img = g.createImageData(128,128), d = img.data;
  for(let i=0;i<d.length;i+=4){ d[i]=d[i+1]=d[i+2]=Math.random()*255; d[i+3]=255; }
  g.putImageData(img,0,0); document.getElementById('grano').style.backgroundImage = `url(${c.toDataURL()})`;
}

const panel = document.getElementById('panel');
let vistaCerca = false, vuelo = null;      // vuelo: movimiento suave de la cámara
const LIMITES_MAPA = {minAzimuthAngle:-.45, maxAzimuthAngle:.45, minPolarAngle:.25, maxPolarAngle:1.0, autoRotate:false};
const DIR_MAPA = new THREE.Vector3(0, Math.sin(.93), Math.cos(.93)), posMapa = new THREE.Vector3(), centroMapa = new THREE.Vector3();
// La cámara encuadra solo la parte donde se está jugando: [x1, y1, x2, y2] en píxeles del plano
const TODA_LA_CASA = [90,19,299,480], PARTE_INICIAL = [90,181,299,480];
let foco = PARTE_INICIAL, distMapa = 0;
function distanciaPara([x1,y1,x2,y2], centro, w, h, libre, arriba){
  const prueba = new THREE.PerspectiveCamera(camera.fov, w/h, .1, 200), esquinas = [];
  for(const x of [X(x1)-.3,X(x2)+.3]) for(const y of [-.2,1.1]) for(const z of [Z(y1)-.3,Z(y2)+.3]) esquinas.push(new THREE.Vector3(x,y,z));
  const topeX = .99*libre/w, topeY = 1 - 2*arriba/h; let d = 6;
  for(; d<120; d+=.2){
    prueba.position.copy(DIR_MAPA).multiplyScalar(d).add(centro); prueba.lookAt(centro); prueba.updateMatrixWorld();
    if(esquinas.every(e=>{const p=e.clone().project(prueba); return Math.abs(p.x)<topeX && p.y<topeY && p.y>-.99;})) break;
  }
  return d;
}

// Calcula la distancia para que el mapa completo quepa en cualquier pantalla
function encuadrar(){
  const ancha = innerWidth >= innerHeight;                       // panel al lado (igual que en el CSS)
  const w = innerWidth, h = Math.max(120, innerHeight - (ancha ? 0 : panel.offsetHeight));
  const libre = ancha ? panel.getBoundingClientRect().left : w;  // ancho que deja libre el panel
  document.getElementById('escena').style.bottom = (innerHeight-h)+'px';
  renderer.setSize(w,h);
  camera.aspect = w/h;
  if(libre < w) camera.setViewOffset(w,h,(w-libre)/2,0,w,h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();

  const arriba = ancha && h > 500 ? 14 : 58;
  centroMapa.set(0, 0, Z((foco[1]+foco[3])/2));
  distMapa = distanciaPara(foco, centroMapa, w, h, libre, arriba);
  const lejos = distanciaPara(TODA_LA_CASA, new THREE.Vector3(), w, h, libre, arriba);
  posMapa.copy(DIR_MAPA).multiplyScalar(distMapa).add(centroMapa);
  if(!vistaCerca && !vuelo){                                    // de cerca no se mueve la cámara
    if(camera.position.lengthSq() < .01){ camera.position.copy(posMapa); controls.target.copy(centroMapa); }
    controls.minDistance = distMapa*.45; controls.maxDistance = Math.max(distMapa,lejos)*1.15;      // alejando con los dedos se ve la casa completa
    camera.position.sub(controls.target).setLength(distMapa).add(controls.target); controls.update();            // conserva el giro que eligió el jugador
  }
  renderer.render(scene,camera);                                // evita un parpadeo al cambiar de tamaño
}
Object.assign(controls, LIMITES_MAPA);
addEventListener('resize', encuadrar); encuadrar();

// Lleva la cámara a la zona de la misión, incluyendo a los jugadores
function enfocar(p, vistos){
  const zona = vistos.filter(x => x.senal).at(-1)?.senal;
  let nuevo = PARTE_INICIAL;
  if(p && p.punto < 0) nuevo = TODA_LA_CASA;
  else if(zona){ const ys = ZONAS[zona].flatMap(r => [r[1],r[3]]), py = MISIONES[p.punto][1]; nuevo = [90, Math.min(...ys,py-22), 299, Math.max(...ys,py+22)]; nuevo[1] = Math.max(19, Math.min(nuevo[1], nuevo[3]-170)); }
  if(nuevo.join() === foco.join()) return;
  foco = nuevo; encuadrar();
  if(!vistaCerca) volar(posMapa, centroMapa, () => { Object.assign(controls, LIMITES_MAPA); encuadrar(); });
}
function volar(pos, mira, alLlegar){
  controls.enabled = false;
  vuelo = {ini:performance.now(), p0:camera.position.clone(), m0:controls.target.clone(), pos, mira, alLlegar};
}
function moverCamara(){
  if(!vuelo) return void controls.update();
  const k = Math.min(1,(performance.now()-vuelo.ini)/1100), s = k*k*(3-2*k);
  camera.position.lerpVectors(vuelo.p0, vuelo.pos, s); controls.target.lerpVectors(vuelo.m0, vuelo.mira, s);
  camera.lookAt(controls.target);
  if(k === 1){ const fin = vuelo.alLlegar; vuelo = null; controls.enabled = true; fin(); controls.update(); }
}

// ===== LUCES CÁLIDAS QUE PARPADEAN =====
const calor = document.createElement('canvas'); calor.width = calor.height = 128;
const gc = calor.getContext('2d'), dc = gc.createRadialGradient(64,64,0,64,64,64);
dc.addColorStop(0,'rgba(255,190,90,1)'); dc.addColorStop(.4,'rgba(255,150,50,.5)'); dc.addColorStop(1,'rgba(255,130,30,0)');
gc.fillStyle = dc; gc.fillRect(0,0,128,128);
const texCalor = new THREE.CanvasTexture(calor); texCalor.colorSpace = THREE.SRGBColorSpace;
const LAMPARAS = [ // [zona, x1, y1, x2, y2]
  ['bano',90,19,136,67], ['cocina',90,117,207,181], ['comedor',90,181,247,251],
  ['habitaciones',90,251,247,316], ['habitaciones',90,316,173,369], ['habitaciones',173,316,247,369],
  ['primera',90,369,247,480],
  ['patio',136,19,299,117], ['patio',207,117,299,181],
  ['pasillo',247,181,299,281], ['pasillo',247,281,299,381], ['pasillo',247,381,299,480],
].map(([zona,x1,y1,x2,y2])=>{
  const x = X((x1+x2)/2), z = Z((y1+y2)/2);
  const luz = new THREE.PointLight('#ff8a35', 0, 6, 1.5); luz.position.set(x,1.3,z); scene.add(luz);
  const brillo = new THREE.Mesh(new THREE.PlaneGeometry((x2-x1)*E-GRUESO,(y2-y1)*E-GRUESO),
    new THREE.MeshBasicMaterial({map:texCalor, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
  brillo.rotation.x = -Math.PI/2; brillo.position.set(x, ALTO+.03, z); brillo.renderOrder = 3; scene.add(brillo);
  return {zona, luz, brillo, proximo:1000+Math.random()*6000, fin:0};
});
function parpadear(t){
  for(const l of LAMPARAS){
    if(t > l.proximo){ l.fin = t+300+Math.random()*600; l.proximo = t+3000+Math.random()*7000; }
    const e = encendido[l.zona] ?? 1;                 // bloqueada: apagada del todo
    const falla = t < l.fin || (e > 0 && e < 1);      // al encenderse también titubea
    const f = (falla ? (Math.sin(t/28)+Math.sin(t/11) > 0 ? 1 : .12) : 1) * (.96+.04*Math.sin(t/170+l.proximo)) * e;
    l.luz.intensity = 8.5*f;
    l.brillo.material.opacity = .13*f;
  }
}


// =====================================================================
//  JUEGO: cambia aquí los textos, códigos y pistas
//  punto: 0 = abajo, 1 = medio, 2 = arriba
//  admin: true = los jugadores esperan y solo el admin puede continuar
//  codigo: palabra que deben escribir (da igual mayúsculas, tildes y espacios)
//  panel: minijuego de misiones.js ('senal' o 'caja') · entrada: texto de su botón
//  avance: % del regalo que llevan al llegar a ese paso (100 = lo ganaron)
//  descubre: sospechoso que aparece en ese paso
//  pista: se guarda en el expediente · datos: suma información a un sospechoso ya descubierto
// =====================================================================
const PASOS = [
  { punto:0, boton:'Iniciar', titulo:'Una noche terrible',
    texto:'Santa apareció muerto en el patio y nadie sabe quién fue. Recorran la casa, junten las pistas y revisen el expediente. Al final tendrán que dar un nombre.' },
  { punto:0, admin:true, titulo:'Silencio...',
    texto:'Las luces de la casa parpadean. Algo se mueve en la oscuridad. Quédense quietos y esperen.' },

  { punto:0, senal:'primera', titulo:'Misión 1: la carta rota',
    texto:'Se encendió una luz. Busquen los 6 pedazos de la carta en la primera habitación. Está en otro idioma: ármenla y pásenla por el traductor.', codigo:'NOCHE', traductor:true },
  { punto:0, admin:true, titulo:'* Misión 1 completada', avance:20,
    texto:'Santa iba a regalar todo lo que hay en la casa, y alguien se enteró. En una esquina de la carta quedó marcada una pezuña. Rodolfo pasa a ser sospechoso.',
    pista:'Santa iba a regalar todo lo que hay en la casa. Alguien se enteró, y él tenía miedo.',
    descubre:'Rodolfo' },

  { punto:1, senal:'habitaciones', titulo:'Misión 2: la llave escondida',
    texto:'Hay una luz en las habitaciones. Busquen la llave, abran lo que está cerrado y lean la palabra que guardaba Santa.', codigo:'CARBON' },
  { punto:1, admin:true, titulo:'* Misión 2 completada', avance:40,
    texto:'Es la libreta de Santa. Lo último que se lee es: "Krampus viene esta noche a cobrar". Falta la página que sigue. La sacaron con mucho cuidado, sin dañar las demás.',
    pista:'A la libreta de Santa le falta una página. La sacaron con mucho cuidado, sin dañar las demás.',
    descubre:'Krampus' },

  { punto:1, senal:'cocina', titulo:'Misión 3: la señal',
    texto:'Se encendió la cocina. Alguien transmite desde aquí. Infíltrense en la señal: la protegen 2 paneles de seguridad.', panel:'senal', entrada:'Infiltrarse' },
  { punto:1, admin:true, titulo:'* Misión 3 completada', avance:60,
    texto:'Interceptaron un mensaje, con la voz distorsionada: "Ya comió lo que le puse. Llevo horas aquí, junto al horno encendido, esperando que se duerma". La Señora Claus había cocinado, pero dejó la mesa puesta y se fue a dormir. Cualquiera pudo entrar después.',
    pista:'Le pusieron algo para dormir a la cena de Santa. El culpable se quedó horas junto al horno encendido.',
    descubre:'Señora Claus' },

  { punto:2, senal:'bano', titulo:'Misión 4: la caja con trampa',
    texto:'En el baño hay una caja con trampa. Uno entra con ella y el otro se queda afuera, con el manual. Cierren la puerta y háblense: no pueden ver la pantalla del otro.', panel:'caja', entrada:'Abrir la caja' },
  { punto:2, admin:true, titulo:'* Misión 4 completada', avance:80,
    texto:'La caja salió del taller del Duende Chispa. Él jura que se la robaron para culparlo. Estaba puesta casi en el techo, y en el baño no había sillas ni escaleras.',
    pista:'La caja con trampa estaba puesta casi en el techo del baño. No había sillas ni escaleras.',
    descubre:'Duende Chispa',
    datos:{ 'Rodolfo':'Reparte las cartas de Santa. Por eso una tiene marcada su pezuña.', 'Krampus':'Sus garras rompen casi todo lo que toca.', 'Señora Claus':'Fue ella quien encontró a Santa y pidió ayuda.' } },

  { punto:2, senal:'patio', boton:'Ya tenemos un nombre', titulo:'Misión 5: la escena del crimen',
    texto:'Llegaron al patio. Un charco delata que el Muñeco de Nieve estuvo aquí. Hay huellas por todas partes: pezuñas, pies descalzos, marcas de arrastre. Pero junto al cuerpo solo hay pisadas de zapato. Revisen el expediente antes de seguir.',
    pista:'El patio está lleno de huellas, pero junto al cuerpo solo hay pisadas de zapato.',
    descubre:'Muñeco de Nieve',
    datos:{ 'Duende Chispa':'Para alcanzar algo alto siempre necesita una silla.' } },
  { punto:2, senal:'patio', titulo:'La acusación',
    texto:'Las pistas ya están todas. Pónganse de acuerdo y escriban un solo nombre. ¿Quién mató a Santa?',
    acusar:true, culpable:'Señora Claus' },
  { punto:-1, admin:true, titulo:'* ¡Caso resuelto!', retrato:'Señora Claus', avance:100,
    texto:'Fue la Señora Claus. Santa iba a regalarlo todo y ella no quiso perder su casa. Arrancó la página, lo durmió con la cena y usó una caja del taller para culpar al duende. Muchos pasaron por el patio, pero solo ella llegó con zapatos hasta el cuerpo. Llegaron al 100%: cada uno ganó su regalo.' },
];

// Ficha de cada sospechoso. claves: palabras que cuentan como acusarlo
const SOSPECHOSOS = {
  'Rodolfo': { rol:'Reno del trineo', claves:['RODOLFO','RENO'],
    ficha:'Discutió con Santa: no quería trabajar otra Navidad. Dice que pasó la noche en el establo.' },
  'Krampus': { rol:'Visitante de diciembre', claves:['KRAMPUS','CRAMPUS','KRANPUS','CRANPUS','KRAMPUZ'],
    ficha:'Viejo rival de Santa: uno premiaba y el otro castigaba. Dice que solo vino a cobrar una deuda. Nunca usa zapatos.' },
  'Señora Claus': { rol:'Dueña de casa', claves:['SENORA','SRA','CLAUS','KLAUS','ESPOSA'],
    ficha:'Cocinó, como todas las noches. Dice que dejó la mesa puesta y se acostó temprano.' },
  'Duende Chispa': { rol:'Jefe del taller', claves:['DUENDE','CHISPA'],
    ficha:'Sirvió la cena. Santa iba a cerrar su taller. Es el más bajo de todos los duendes y está muy nervioso.' },
  'Muñeco de Nieve': { rol:'Vigilante del patio', claves:['MUNECO','NIEVE'],
    ficha:'Fue el último en ver a Santa con vida. Lo hicieron sin piernas y no soporta el calor.' },
};

// Carta de la misión 1: [como está escrita en el papel, traducción]. En orden: cuadrados 1 a 6
const CARTA = [
  ['Rakas ystävä,', 'Querido amigo:'],
  ['tämä on viimeinen jouluni.', 'esta es mi última Navidad.'],
  ['Huomenna annan pois', 'Mañana voy a regalar'],
  ['kaiken, mitä talossa on.', 'todo lo que hay en la casa.'],
  ['Joku on saanut sen selville', 'Alguien se enteró'],
  ['ja minua pelottaa. Joulupukki', 'y tengo miedo. Santa'],
];
const simple = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
function acusados(t){ let palabras = simple(t).split(/[^A-Z]+/);
  if(palabras.includes('SANTA') && !palabras.some(p => ['SENORA','SRA','ESPOSA'].includes(p))) palabras = [];   // 'Santa Claus' no es la Señora Claus
  return Object.keys(SOSPECHOSOS).filter(n => SOSPECHOSOS[n].claves.some(c => palabras.includes(c))); }

let paso = -1, puntoActivo = 0;               // paso -1 = sala de espera

// Marco dorado que señala adónde ir
const senales = {};
for(const [nombre,rects] of Object.entries(ZONAS)){
  const oroLuz = new THREE.MeshBasicMaterial({color:'#d98a2b', transparent:true, depthTest:false});
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  // el patio tiene forma de L: se dibuja su contorno
  const lados = nombre==='patio'
    ? [[136,19,299,19],[299,19,299,181],[207,181,299,181],[207,117,207,181],[90,117,207,117],[90,67,90,117],[90,67,136,67],[136,19,136,67]]
    : rects.flatMap(([a,b,c,d])=>[[a,b,c,b],[c,b,c,d],[a,d,c,d],[a,b,a,d]]);
  for(const [x1,y1,x2,y2] of lados){
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x2-x1)*E+.09, .05, Math.abs(y2-y1)*E+.09), oroLuz);
    m.position.set(X((x1+x2)/2), ALTO+.14, Z((y1+y2)/2)); m.renderOrder = 4; g.add(m);
  }
  senales[nombre] = g;
}

function animarSenales(t){
  for(const g of Object.values(senales)) if(g.visible) g.children[0].material.opacity = .35 + .65*(Math.sin(t/350)+1)/2;
}

let ficha = 0, saltar = false;
const el = (etiqueta, clase, padre=panel) => { const e = document.createElement(etiqueta); if(clase) e.className = clase; padre.appendChild(e); return e; };
const quitarCursor = e => e.querySelector('.cur')?.remove();
// Escribe el texto letra por letra, como una computadora antigua (el espacio ya queda reservado)
function escribir(e, texto, token, vel=22){
  return new Promise(res => {
    e.innerHTML = '<span class="e"></span><span class="cur"></span><span class="r"></span>';
    const [t,,r] = e.children; r.textContent = texto; let i = 0;
    const sig = () => {
      if(token !== ficha) return res();
      i = saltar ? texto.length : i+1;
      t.textContent = texto.slice(0,i); r.textContent = texto.slice(i);
      if(i%2 && texto[i-1] !== ' ') Sonido.tocar('letra');
      if(i >= texto.length) return res();
      setTimeout(sig, /[.,:?]/.test(texto[i-1]) ? vel*7 : vel);
    };
    sig();
  });
}
const pausa = ms => new Promise(r => setTimeout(r, saltar ? 0 : ms));
panel.addEventListener('pointerdown', () => { saltar = true; });   // tocar la pantalla acelera el texto

// =====================================================================
//  PARTIDA EN LÍNEA: el admin crea la partida y manda; los jugadores se unen
// =====================================================================
const CLAVE_ADMIN = '2853abdf1d11bf8de56697ce11bd5f48e698683bcc5295d50bd1fc3c8681d345';   // huella SHA-256 de la contraseña
const NOMBRES = ['Yael','Benja'];
const LUGARES = {primera:'primera habitación', cocina:'cocina', bano:'baño', patio:'patio', habitaciones:'habitaciones'};
const nuevoId = () => Math.random().toString(36).slice(2,10);
let miId = nuevoId();
try { miId = sessionStorage.santaId ||= miId; } catch(e) {}   // al recargar, el jugador recupera su lugar

let rol = null, miNombre = null, pantalla = 'inicio', red = null;
let turno = 0, version = 0;                    // identifican la partida y su último cambio
let lugares = {Yael:null, Benja:null};         // quién ocupa a cada personaje
let visto = {Yael:0, Benja:0};                 // última señal de cada jugador (la lleva el admin)
let vivos = {Yael:false, Benja:false};
let vistoAdmin = 0, ultimoEnvio = 0, pedido = null, rescate = null, actividad = '';

const estado = () => ({t:'estado', de:miId, turno, version, paso, lugares, vivos});
function difundir(){ ultimoEnvio = Date.now(); red?.enviar(estado()); }
function saludar(){ ultimoEnvio = Date.now(); red?.enviar({t:'aqui', de:miId, nombre:miNombre, turno, paso}); }
const hayAdmin = () => Date.now() - vistoAdmin < 12000;
const unido = () => rol === 'admin' || (miNombre && lugares[miNombre] === miId);

// Solo el admin cambia el paso; el jugador se lo pide hasta que se confirme
function ir(n){
  if(rol === 'admin'){ paso = n; version++; actividad = ''; difundir(); mostrar(); }
  else { pedido = {t:'avanzar', de:miId, nombre:miNombre, turno, paso}; red.enviar(pedido); }
}
function avisarAdmin(t, valor){ if(rol === 'jugador') red.enviar({t, de:miId, nombre:miNombre, paso, valor}); }

function recibir(m){
  if(m.de === miId) return;
  const nombre = NOMBRES.includes(m.nombre) ? m.nombre : null;
  const pasoOk = Number.isInteger(m.paso) && m.paso >= -1 && m.paso < PASOS.length;
  if(m.t === 'estado' && pasoOk && m.lugares && m.vivos){
    if(rescate){ rescate.turno = Math.max(rescate.turno, m.turno); rescate.paso = m.paso; return; }
    if(rol === 'admin'){ if(m.turno > turno){ rol = null; pantalla = 'inicio'; paso = -1; mostrar(); } return; }   // entró otro admin
    if(rol !== 'jugador' || m.turno < turno || (m.turno === turno && m.version < version)) return;
    vistoAdmin = Date.now();
    const antes = [paso, unido()].join(), nuevo = m.version !== version || m.turno !== turno;
    turno = m.turno; version = m.version; lugares = m.lugares; vivos = m.vivos;
    if(miNombre && lugares[miNombre] && lugares[miNombre] !== miId) miNombre = null;   // el lugar es de otro
    paso = m.paso;
    if(pedido && pedido.paso !== paso) pedido = null;
    if(nuevo && antes !== [paso, unido()].join()) mostrar(); else refrescar();
    return;
  }
  if(m.t === 'aqui' && rescate){ if(pasoOk && nombre && m.turno >= rescate.turno){ rescate.turno = m.turno; rescate.paso = m.paso; } return; }
  if(rol !== 'admin' || rescate) return;
  if(m.t === 'aqui'){
    let cambio = false;
    if(nombre){
      if(lugares[nombre] !== m.de && !(lugares[nombre] && vivos[nombre])){
        for(const n of NOMBRES) if(lugares[n] === m.de) lugares[n] = null;
        lugares[nombre] = m.de; cambio = true;
      }
      if(lugares[nombre] === m.de){ visto[nombre] = Date.now(); if(!vivos[nombre]){ vivos[nombre] = true; cambio = true; } }
    }
    if(cambio){ version++; refrescar(); }
    if(cambio || !nombre || Date.now() - ultimoEnvio > 1500) difundir();
    return;
  }
  if(!nombre || lugares[nombre] !== m.de) return;
  if(m.t === 'chao'){ vivos[nombre] = false; version++; difundir(); refrescar(); return; }
  if(m.paso !== paso) return;
  const valor = String(m.valor ?? '').slice(0,40);
  if(m.t === 'avanzar' && !PASOS[paso]?.admin && paso >= 0 && paso+1 < PASOS.length) return ir(paso+1);
  if(m.t === 'escribe') actividad = valor ? `${nombre} escribe: ${valor}` : '';
  if(m.t === 'avance') actividad = `${nombre}: ${valor}`;
  if(m.t === 'traduce') actividad = `${nombre} traduce la carta: ${valor}`;
  if(m.t === 'fallo') actividad = `${nombre} falló: ${valor}`;
  refrescar();
}

// Latido: mantiene a todos al día y detecta a quien se desconecta
setInterval(() => {
  if(!red || !rol) return;
  if(rol === 'admin' && !rescate){
    for(const n of NOMBRES) if(vivos[n] && Date.now() - visto[n] > 12000){ vivos[n] = false; version++; }
    difundir();
  } else if(rol === 'jugador'){ saludar(); if(pedido) red.enviar(pedido); }
  refrescar();
}, 2000);
addEventListener('pagehide', () => { if(rol === 'jugador' && miNombre) avisarAdmin('chao'); });
let bloqueo = null;                            // evita que el celular apague la pantalla durante la partida
const mantenerPantalla = async () => { try { bloqueo = await navigator.wakeLock?.request('screen'); } catch(e) {} };
document.addEventListener('visibilitychange', () => { if(document.hidden || !rol) return;
  mantenerPantalla(); rol === 'admin' ? rescate || difundir() : saludar(); });

async function conectar(){
  mantenerPantalla();
  if(!red) try { red = await crearRed(recibir); } catch(e) { red = null; return false; }
  for(let i=0; i<60 && !red.conectado; i++) await new Promise(r => setTimeout(r,200));
  return red.conectado;
}
async function entrarAdmin(){
  rol = 'admin'; rescate = {turno:0, paso:-1}; pantalla = 'conectando'; mostrar();
  if(!await conectar()){ rol = null; rescate = null; pantalla = 'sinred'; return mostrar(); }
  await new Promise(r => setTimeout(r, 3500));   // si el admin recargó, retoma la partida que los jugadores siguen jugando
  paso = rescate.paso; turno = Math.max(Date.now(), rescate.turno+1); version = 1; rescate = null;
  lugares = {Yael:null, Benja:null}; vivos = {Yael:false, Benja:false}; actividad = '';
  pantalla = 'juego'; difundir(); mostrar();
}
async function entrarJugador(){
  rol = 'jugador'; miNombre = null; pantalla = 'conectando'; mostrar();
  if(!await conectar()){ rol = null; pantalla = 'sinred'; return mostrar(); }
  pantalla = 'juego'; saludar(); mostrar();
}
async function claveCorrecta(texto){
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto.trim()));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2,'0')).join('') === CLAVE_ADMIN;
}

// ----- Expediente: se arma solo con lo que ya se descubrió -----
const expediente = document.getElementById('expediente');
const vistosPasos = () => PASOS.slice(0,paso+1);
const descubiertos = () => vistosPasos().filter(x => x.descubre).map(x => x.descubre);
let dibujoVivo = 0, minisVivas = 0, alCerrar = null;
// Anima las miniaturas de a una por turno, para no cargar el celular
function animarMinis(lista){
  const yo = ++minisVivas; let i = 0; lista.forEach(([c,n]) => Retratos.mini(c,n));
  if(matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const turno = () => { if(yo !== minisVivas) return; const [c,n] = lista[i++ % lista.length]; Retratos.mini(c,n); setTimeout(turno, Math.max(40, 220/lista.length)); };
  turno();
}
// Mantiene vivo el retrato grande: se carga por líneas y después queda con grano y fallas
function animarRetrato(canvas, nombre, carga=0){
  const yo = ++dibujoVivo, ini = performance.now(), quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if(!quieto) Retratos.atender(nombre);
  const cuadro = () => { if(yo !== dibujoVivo) return;
    const t = performance.now()-ini, avance = carga && !quieto ? Math.min(1,t/carga) : 1;
    Retratos.pintar(canvas, nombre, quieto ? 0 : t, avance);
    if(!quieto) setTimeout(cuadro, avance < 1 ? 50 : 75); };
  cuadro();
}
function cerrarExpediente(callado){
  if(!expediente.hidden && callado !== true) Sonido.tocar('cerrar');
  dibujoVivo++; minisVivas++; expediente.hidden = true; expediente.replaceChildren();
  const f = alCerrar; alCerrar = null; f?.();
}
function ventana(titulo, clase){
  cerrarExpediente(true); expediente.hidden = false; if(clase !== 'hallazgo') Sonido.tocar('abrir');
  const v = el('div','ventana '+clase,expediente); v.setAttribute('role','dialog'); v.setAttribute('aria-label',titulo);
  const barra = el('div','barra',v); el('span','',barra).textContent = titulo;
  const x = el('button','cerrar',barra); x.type = 'button'; x.textContent = 'X'; x.setAttribute('aria-label','Cerrar'); x.onclick = cerrarExpediente;
  return v;
}
expediente.addEventListener('click', e => { if(e.target === expediente) cerrarExpediente(); });
addEventListener('keydown', e => { if(e.key === 'Escape' && !expediente.hidden) cerrarExpediente(); });

// Aparición de un sospechoso: el retrato se carga línea por línea
function presentar(nombre, rotulo, token){
  return new Promise(listo => {
    const v = ventana('ARCHIVO.DAT','hallazgo'); alCerrar = listo;
    el('p','rotulo',v).textContent = rotulo;
    const foto = el('canvas','foto',v); foto.setAttribute('role','img'); foto.setAttribute('aria-label','Retrato de '+nombre);
    const h = el('h3','',v); el('p','rol',v).textContent = SOSPECHOSOS[nombre].rol;
    const b = boton(v,'Continuar','principal',cerrarExpediente);
    Sonido.tocar(rotulo === 'Caso cerrado' ? 'victoria' : 'sospechoso'); animarRetrato(foto, nombre, 1800); escribir(h, nombre, token, 110); b.focus({preventScroll:true});
  });
}
function abrirExpediente(){
  const nombres = descubiertos(); if(!nombres.length) return;
  const v = ventana('EXPEDIENTE','archivo'), pestanas = el('div','pestanas',v), cuerpo = el('div','cuerpo',v);
  const verSospechosos = elegido => {
    cuerpo.replaceChildren(); dibujoVivo++;
    const lista = el('div','lista',cuerpo), hoja = el('div','hoja',cuerpo);
    const ver = n => {
      [...lista.children].forEach((b,i) => b.setAttribute('aria-pressed', nombres[i] === n));
      hoja.replaceChildren(); const foto = el('canvas','foto',hoja), datos = el('div','datos',hoja);
      foto.setAttribute('role','img'); foto.setAttribute('aria-label','Retrato de '+n);
      el('h3','',datos).textContent = n; el('p','rol',datos).textContent = SOSPECHOSOS[n].rol;
      el('p','',datos).textContent = SOSPECHOSOS[n].ficha;
      vistosPasos().forEach((x,i) => { if(x.datos?.[n]) el('p', i === paso ? 'reciente' : '', datos).textContent = '+ '+x.datos[n]; });
      animarRetrato(foto, n, 500); cuerpo.scrollTop = 0;
    };
    animarMinis(nombres.map(n => { const b = boton(lista,'','',() => ver(n)); b.setAttribute('aria-label', n); return [el('canvas','',b), n]; }));
    ver(elegido);
  };
  const verPistas = () => {
    cuerpo.replaceChildren(); dibujoVivo++; minisVivas++; const lista = el('ol','pistas',cuerpo);
    vistosPasos().filter(x => x.pista).forEach(x => el('li','',lista).textContent = x.pista);
  };
  const tabs = [['Sospechosos',() => verSospechosos(nombres.at(-1))],['Pistas',verPistas]].map(([t,f]) => boton(pestanas,t,'',e => {
    tabs.forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); f(); }));
  tabs[0].click();
}

// ----- Minijuegos: se conservan si cierran la ventana sin querer -----
let panelVivo = null;
function abrirPanel(){
  const p = PASOS[paso], aqui = paso, clave = turno+'/'+paso;
  if(panelVivo?.clave !== clave) panelVivo = {clave, nodo:Misiones[p.panel]({
    listo: () => { if(paso === aqui && unido()) ir(aqui+1); },
    avisa: t => { if(paso === aqui) avisarAdmin('avance', t); } })};
  ventana(p.panel === 'senal' ? 'SEÑAL' : 'CAJA', 'minijuego').append(panelVivo.nodo);
}

// ----- Traductor: ordenar los 6 pedazos, leer la carta y girarla para ver el código -----
let carta = null;                              // se conserva al cerrar la ventana; empieza de cero en cada partida
function abrirTraductor(){
  if(!carta || carta.turno !== turno){
    const mezcla = [3,0,5,1,4,2];
    carta = {turno, puestos:Array(6).fill(null), mezcla, elegido:null, girada:false};
  }
  const codigo = PASOS[paso].codigo, v = ventana('TRADUCTOR','traductor'), cuerpo = el('div','cuerpo',v);
  const hoja = el('div','hoja',cuerpo), giro = el('div','giro',hoja), frente = el('div','cara frente',giro), dorso = el('div','cara dorso',giro);
  el('span','',dorso).textContent = codigo;
  const bandeja = el('div','bandeja',cuerpo), mandos = el('div','mandos',cuerpo);
  const bien = i => carta.puestos[i] === i, completa = () => carta.puestos.every((_,i) => bien(i));
  function poner(i){
    const habia = carta.puestos[i];
    if(completa()) return;
    if(carta.elegido === null){ if(habia !== null && !bien(i)){ carta.puestos[i] = null; carta.elegido = habia; pintar(); } return; }
    if(bien(i)) return;
    carta.puestos[i] = carta.elegido; carta.elegido = null;
    avisarAdmin('traduce', carta.puestos.filter((_,n) => bien(n)).length+' de 6');
    pintar(i);
  }
  function pintar(nuevo){
    const lista = completa(); hoja.classList.toggle('completa', lista); giro.classList.toggle('girada', carta.girada);
    frente.replaceChildren(); CARTA.forEach(([original,traducido],i) => {
      const n = carta.puestos[i], ok = bien(i), b = boton(frente,'','pedazo'+(n === null ? ' vacio' : ok ? ' ok' : ' mal'),() => poner(i));
      if(n === null) b.textContent = i+1; else if(ok && i === nuevo) descifrar(b, original, traducido); else b.textContent = ok ? traducido : CARTA[n][0];
      if(i === nuevo && !ok){ b.classList.add('error'); Sonido.tocar('error'); }
      b.setAttribute('aria-label', 'Cuadrado '+(i+1)); });
    frente.inert = carta.girada; dorso.setAttribute('aria-hidden', !carta.girada);
    bandeja.replaceChildren(); bandeja.hidden = lista;
    carta.mezcla.filter(n => !carta.puestos.includes(n)).forEach(n => { const b = boton(bandeja, CARTA[n][0], 'pedazo suelto', () => { carta.elegido = carta.elegido === n ? null : n; pintar(); });
      b.setAttribute('aria-pressed', carta.elegido === n); });
    hoja.classList.toggle('esperando', carta.elegido !== null);
    mandos.replaceChildren(); if(lista) boton(mandos, 'Girar carta', 'principal', () => { carta.girada = !carta.girada; Sonido.tocar('papel'); pintar(); });
  }
  pintar();
}
// Las letras se revuelven y van quedando en español
function descifrar(e, de, a){
  Sonido.tocar('datos');
  let k = 0; const signos = '#%&/=?<>*+';
  const sig = () => { if(!e.isConnected) return; k += 2;
    e.textContent = a.slice(0,k)+[...de.slice(k, Math.max(a.length,k))].map(c => c === ' ' ? ' ' : signos[Math.random()*signos.length|0]).join('');
    if(k < a.length) setTimeout(sig,45); else e.textContent = a; };
  sig();
}

// ----- Pantallas antes de la partida -----
let refrescar = () => {};                      // actualiza lo que cambia en vivo sin rehacer el panel
function boton(padre, texto, clase, accion){
  const b = el('button', clase, padre); b.type = 'button'; b.textContent = texto; b.onclick = accion; return b;
}
function ponerBarra(){
  const barra = el('div','barra'); el('span','',barra).textContent = 'SANTA.EXE';
  const est = el('span','est',barra); [4,7,10,13].forEach(h => el('i','',est).style.height = h+'px');
  el('u','',el('b','bat',est)); return barra;
}
let conectados = 0;
function listaJugadores(padre){
  const caja = el('div','jugadores',padre);
  return () => { const n = NOMBRES.filter(x => lugares[x] && vivos[x]).length; if(n > conectados) Sonido.tocar('unir'); conectados = n;
    caja.replaceChildren(); NOMBRES.forEach(n => {
    const f = el('span', lugares[n] && vivos[n] ? 'si' : '', caja); el('i','',f); f.append(n); }); };
}
function mostrarSala(){
  ++ficha; cerrarExpediente(); puntoActivo = 0; avanceVisto = 0; enfocar(null, []); carta = null; panelVivo = null; abiertas.clear(); Object.values(senales).forEach(g => g.visible = false);
  panel.replaceChildren(); const barra = ponerBarra();
  const titulo = el('h2'), poner = t => titulo.textContent = '> '+t;
  const mandos = el('div','mandos'), pie = el('div','pie');
  const volver = () => boton(pie,'Volver','',() => { rol = null; miNombre = null; pantalla = 'inicio'; mostrar(); });
  refrescar = () => {};
  if(pantalla === 'inicio'){
    poner('Entrar'); const g = el('div','opciones',mandos);
    boton(g,'Admin','',() => { pantalla = 'clave'; mostrar(); }); boton(g,'Jugador','',entrarJugador);
  } else if(pantalla === 'clave'){
    poner('Contraseña');
    const f = el('div','fila',mandos), campo = el('input','clave',f), ok = boton(f,'Entrar','principal',() => probar());
    campo.type = 'password'; campo.autocomplete = 'off'; campo.setAttribute('aria-label','Contraseña');
    const aviso = el('p','aviso',mandos);
    const probar = async () => { ok.disabled = true;
      if(await claveCorrecta(campo.value)) return entrarAdmin();
      ok.disabled = false; aviso.textContent = 'Contraseña incorrecta.'; Sonido.tocar('error');
      mandos.classList.remove('error'); void mandos.offsetWidth; mandos.classList.add('error'); };
    campo.addEventListener('keydown', e => { if(e.key === 'Enter') probar(); });
    volver(); campo.focus();
  } else if(pantalla === 'conectando') poner('Conectando...');
  else if(pantalla === 'sinred'){ poner('Sin conexión'); volver(); }
  else if(rol === 'jugador' && !unido()){
    const g = el('div','opciones',mandos), bs = NOMBRES.map(n => boton(g,n,'',() => { miNombre = n; saludar(); refrescar(); }));
    volver();
    refrescar = () => { const hay = hayAdmin(); poner(hay ? '¿Quién eres?' : 'Esperando al admin...'); g.hidden = !hay;
      NOMBRES.forEach((n,i) => bs[i].disabled = !!miNombre || !!(lugares[n] && lugares[n] !== miId && vivos[n])); };
    refrescar();
  } else {                                      // sala de espera: ya hay partida
    poner(rol === 'admin' ? 'Partida creada' : 'Estás en la partida');
    const pintar = listaJugadores(mandos);
    const b = rol === 'admin' ? boton(mandos,'Iniciar partida','principal',() => ir(0)) : null;
    const nota = el('small','',mandos);
    refrescar = () => { pintar(); const listos = NOMBRES.every(n => lugares[n] && vivos[n]);
      if(b) b.disabled = !listos;
      nota.textContent = rol === 'jugador' && !hayAdmin() ? 'Sin señal del admin...' : listos ? (b ? '' : 'Esperando al admin...') : 'Esperando jugadores...';
      barra.classList.toggle('sinsenal', !red?.conectado || (rol === 'jugador' && !hayAdmin())); };
    refrescar();
  }
}

let avanceVisto = 0;
function mostrar(){
  if(pantalla !== 'juego' || paso < 0 || !unido()) return mostrarSala();
  const p = PASOS[paso], token = ++ficha, esAdmin = rol === 'admin'; saltar = false;
  cerrarExpediente();
  puntoActivo = p.punto; enfocar(p, PASOS.slice(0,paso+1));
  if(p.senal && !p.descubre) Sonido.tocar('luz'); else if(p.admin && paso > 1) Sonido.tocar('exito');
  // Reconstruir el mapa según lo avanzado
  abiertas.clear();
  PASOS.slice(0,paso+1).forEach(x => x.senal && desbloquear(x.senal));
  Object.entries(senales).forEach(([nombre,g]) => g.visible = nombre === p.senal);
  panel.replaceChildren();

  const barra = ponerBarra();
  const hallados = descubiertos(), abrir = el('button','sosp'); abrir.type = 'button';
  abrir.append('SOSPECHOSOS'); el('b','',abrir).textContent = hallados.length || '???'; abrir.disabled = !hallados.length;
  abrir.onclick = () => abrirExpediente();
  if(p.descubre || p.pista) abrir.classList.add('nuevo');
  // Barra del regalo: sube al completar cada misión
  const meta = PASOS.slice(0,paso+1).reduce((a,x) => x.avance ?? a, 0), previo = Math.min(avanceVisto, meta); avanceVisto = meta;
  const medidor = el('div','medidor'); el('span','',medidor).textContent = 'REGALO';
  const tira = el('i','',medidor), cifra = el('b','',medidor);
  const ponerAvance = n => { tira.style.setProperty('--n', n+'%'); cifra.textContent = n+'%'; };
  const subirAvance = () => { if(previo === meta || token !== ficha) return; medidor.classList.add('sube'); let n = previo;
    const sig = () => { if(token !== ficha) return; ponerAvance(++n); Sonido.tocar('letra'); if(n < meta) setTimeout(sig,55); else medidor.classList.remove('sube'); }; sig(); };
  ponerAvance(previo);
  const titulo = el('h2'), texto = el('p','texto'), mandos = el('div','mandos'), pie = el('div','pie');
  mandos.style.visibility = 'hidden';
  let aviso;
  const avisar = msg => { Sonido.tocar('error'); mandos.classList.remove('error'); void mandos.offsetWidth; mandos.classList.add('error'); escribir(aviso, msg, ficha, 14); };

  if(p.admin && !esAdmin && paso+1 < PASOS.length) el('small','',mandos).textContent = 'Esperando...';
  if((p.codigo || p.acusar) && !esAdmin){
    const fila = el('div',p.acusar ? 'fila larga' : 'fila',mandos), campo = el('input','',fila); campo.placeholder = '_____'; campo.setAttribute('aria-label',p.acusar ? 'Nombre del culpable' : 'Código'); campo.maxLength = 24;
    campo.autocomplete = 'off'; campo.spellcheck = false; campo.setAttribute('autocapitalize','characters'); campo.enterKeyHint = 'go';
    const ok = el('button','principal',fila); ok.textContent = p.acusar ? 'Acusar' : 'Comprobar';
    const probar = () => { const v = campo.value.trim().toUpperCase(); if(!v) return;
      if(p.acusar){
        const quienes = acusados(v);
        if(quienes.length === 1 && quienes[0] === p.culpable) return ir(paso+1);
        avisarAdmin('fallo', v);
        return avisar(quienes.length > 1 ? 'Escriban un solo nombre.' : quienes.length ? 'Algo no calza con las pistas.' : 'Ese nombre no está en el expediente.');
      }
      if(simple(v).replace(/\s/g,'') === simple(p.codigo).replace(/\s/g,'')) return ir(paso+1);
      avisarAdmin('fallo', v); avisar('Ese no es el código. Sigan buscando.'); };
    ok.onclick = probar; campo.addEventListener('keydown', e => { if(e.key === 'Enter') probar(); });
    campo.addEventListener('input', () => avisarAdmin('escribe', campo.value.toUpperCase()));
  }
  if(p.panel && !esAdmin) boton(mandos, p.entrada, 'principal', abrirPanel);
  if(p.traductor && !esAdmin) boton(mandos,'Traductor','traducir',abrirTraductor);
  if((p.codigo || p.acusar) && !esAdmin) aviso = el('p','aviso',mandos);
  if(p.boton && !esAdmin) boton(mandos, p.boton, 'principal', () => ir(paso+1));
  let pintar, vivo;
  if(esAdmin){
    const sigue = PASOS[paso+1];
    if(p.admin) boton(mandos, !sigue ? 'Jugar otra vez' : sigue.senal ? 'Encender '+LUGARES[sigue.senal] : 'Continuar', 'principal', () => ir(sigue ? paso+1 : -1));
    if(p.codigo || p.culpable) el('small','',mandos).textContent = 'Respuesta: '+(p.codigo || p.culpable);
    vivo = el('p','aviso',mandos); pintar = listaJugadores(mandos);
    if(!p.admin) boton(pie, 'Saltar', '', () => ir(paso+1));       // por si se quedan pegados
  }
  refrescar = () => {
    pintar?.(); if(vivo) vivo.textContent = actividad;
    barra.classList.toggle('sinsenal', !red.conectado || (!esAdmin && !hayAdmin()));
  };
  refrescar();
  if(esAdmin){ const b = el('button','suave',pie); b.textContent = 'Reiniciar partida';
    b.onclick = () => { if(b.dataset.seguro) return ir(-1);        // pide un segundo toque para no perder la partida sin querer
      b.dataset.seguro = 1; b.textContent = '¿Seguro? Toca otra vez';
      setTimeout(() => { delete b.dataset.seguro; b.textContent = 'Reiniciar partida'; }, 3000); }; }

  (async () => {
    if(p.descubre || p.retrato) await presentar(p.descubre || p.retrato, p.retrato ? 'Caso cerrado' : 'Nuevo sospechoso', token);
    if(token !== ficha) return;
    saltar = false; subirAvance();
    await escribir(titulo, '> '+p.titulo, token, 32); quitarCursor(titulo);
    await pausa(220);
    await escribir(texto, p.texto, token);
    if(token === ficha) mandos.style.visibility = 'visible';
  })();
}

mostrar();
new ResizeObserver(encuadrar).observe(panel);

// ===== JUGADORES (estilo PlayStation 1) =====
const CARAS = { yael:'data:image/png;base64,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', benja:'data:image/png;base64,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' };
const JUG = [
  { nombre:'Yael',  cara:CARAS.yael,  piel:'#e0ad96',  dx:-.5, dz:-.1, fase:0,
    chaqueta:'#2b3947', claro:'#8097ab', camisa:'#7a4a22',
    pelo:{ r:1.28, L:1.55, tilt:-.66, dy:.09, color:'#15100d' } },   // mucho pelo, redondo
  { nombre:'Benja', cara:CARAS.benja, piel:'#e7b39b', dx: .5, dz: .1, fase:2,
    chaqueta:'#3a3526', claro:'#a39668', camisa:'#4d2a22',
    pelo:{ r:1.1, L:1.44, tilt:-.55, dy:.01, color:'#2b2420' } },     // casi calvo, pelo corto
];
function texPS1(src){
  const t = new THREE.TextureLoader().load(src);
  t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false;
  t.magFilter = t.minFilter = THREE.NearestFilter; return t;
}
// Telas pixeladas de 32x32, como en los juegos de PS1
function texTela(base, claro, patron){
  let r = 11; const azar = () => (r = (r*16807) % 2147483647) / 2147483647;
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0,0,16,16);
  for(let i=0;i<26;i++){ g.fillStyle = azar()<.6 ? 'rgba(0,0,0,.28)' : 'rgba(255,255,255,.12)';
    g.fillRect(azar()*16|0, azar()*16|0, 1, 1); }
  g.fillStyle = claro;
  if(patron==='zigzag'){ for(const y0 of [4,11]) for(let x=0;x<16;x++){ const k = x%4; g.fillRect(x, y0 + (k<2?k:4-k), 1, 1); } }
  else if(patron==='cuadros'){ g.globalAlpha = .6; for(let i=0;i<16;i+=4){ g.fillRect(i,0,1,16); g.fillRect(0,i,16,1); } g.globalAlpha = 1; }
  else if(patron==='lana'){ g.globalAlpha = .12; for(let y=0;y<16;y+=2) g.fillRect(0,y,16,1); g.globalAlpha = 1; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function crearJugador(j){
  const g = new THREE.Group(), cuerpo = new THREE.Group(); g.add(cuerpo);
  const tela = (base,claro,patron,rx=1,ry=1) => {
    const t = texTela(base,claro,patron); t.repeat.set(rx,ry);
    return new THREE.MeshLambertMaterial({map:t, emissive:'#ffffff', emissiveMap:t, emissiveIntensity:.22, flatShading:true}); };
  const liso = (c,e=.15) => new THREE.MeshLambertMaterial({color:c, emissive:c, emissiveIntensity:e, flatShading:true});
  const parte = (geo,m,x,y,z,padre=cuerpo) => { const q = new THREE.Mesh(geo,m); q.position.set(x,y,z); q.castShadow = true; padre.add(q); return q; };
  const cil = (r1,r2,h,n=5) => new THREE.CylinderGeometry(r1,r2,h,n);

  const chaqueta = tela(j.chaqueta, j.claro, 'zigzag', 2, 1), manga = tela(j.chaqueta, j.claro, 'lana', 2, 2);
  const pantalon = tela('#1d2127','#000','lana',2,2), camisa = tela(j.camisa,'#d2a05a','cuadros',3,1);
  const piel = liso(j.piel), zapato = liso('#0c0b0e',.05);

  // Piernas (pivote en la cadera)
  j.piernas = [-1,1].map(s => { const p = new THREE.Group(); p.position.set(s*.065,.5,0);
    parte(cil(.058,.046,.45,5), pantalon, 0,-.225,0, p);
    parte(new THREE.BoxGeometry(.095,.05,.19), zapato, 0,-.475,.03, p);
    cuerpo.add(p); return p; });
  // Chaqueta gruesa, camisa a cuadros asomando y cuello grande
  const tronco = parte(cil(.15,.175,.42,6), chaqueta, 0,.67,0); tronco.scale.z = .68;
  const falda = parte(cil(.158,.158,.07,6), camisa, 0,.455,0);   falda.scale.z = .7;
  const cuello = parte(cil(.1,.15,.07,6), manga, 0,.885,.0);      cuello.scale.z = .8;
  parte(cil(.045,.05,.08,5), piel, 0,.945,0);
  // Brazos con mangas largas
  j.brazos = [-1,1].map(s => { const b = new THREE.Group(); b.position.set(s*.205,.84,0);
    parte(cil(.055,.05,.37,5), manga, 0,-.18,0, b);
    parte(new THREE.BoxGeometry(.06,.07,.07), piel, 0,-.4,0, b);
    b.rotation.z = s*.07; cuerpo.add(b); return b; });
  cuerpo.rotation.x = .07;                       // postura algo encorvada

  // Cabeza con forma de óvalo, mandíbula y nariz; la cara se proyecta de frente
  const R = .115, cabeza = new THREE.Group(); cabeza.position.y = 1.09; cuerpo.add(cabeza);
  const mapa = texPS1(j.cara);
  const mat = new THREE.MeshLambertMaterial({map:mapa, emissive:'#ffffff', emissiveMap:mapa, emissiveIntensity:.45, flatShading:true});
  const proyectar = geo => { const pos = geo.attributes.position, uv = geo.attributes.uv;
    for(let i=0;i<pos.count;i++){
      const x = pos.getX(i)/R, y = pos.getY(i)/(R*1.15), z = pos.getZ(i)/R;
      if(z < -.15) uv.setXY(i,.5,.05); else uv.setXY(i, .5+x*.36, .56+y*.36);
    } };
  const craneo = new THREE.SphereGeometry(R,8,6); craneo.scale(.96,1.15,1.04);
  { const pos = craneo.attributes.position;       // mandíbula más angosta
    for(let i=0;i<pos.count;i++){ const yn = pos.getY(i)/(R*1.15); if(yn < -.2) pos.setX(i, pos.getX(i)*(1-.32*(-yn-.2))); } }
  proyectar(craneo); parte(craneo, mat, 0,0,0, cabeza);
  const nariz = new THREE.ConeGeometry(.024,.05,4); nariz.rotateX(Math.PI/2); nariz.translate(0,-.008,R*1.0);
  proyectar(nariz); parte(nariz, mat, 0,0,0, cabeza);
  for(const s of [-1,1]){ const oreja = new THREE.BoxGeometry(.016,.05,.035); oreja.translate(s*R*.97,-.005,-.005);
    proyectar(oreja); parte(oreja, mat, 0,0,0, cabeza); }
  cabeza.rotation.order = 'YXZ'; cabeza.rotation.x = -.5;   // mentón arriba para que la cámara vea la cara
  // Párpados: cajas del color de la piel que se cierran al parpadear
  const parpadoMat = liso(j.piel,.35);
  j.parpados = [-.3,.325].map(ex => { const l = parte(new THREE.BoxGeometry(R*.36,R*.2,R*.05), parpadoMat, ex*R,R*1.15*.26,R*.99, cabeza);
    l.scale.y = .001; return l; });
  Object.assign(j, {cabeza, tronco, proxParp:1+Math.random()*3, finParp:0, miraY:0, miraX:0, proxMira:1+Math.random()*2});
  const h = j.pelo;
  const pelo = parte(new THREE.SphereGeometry(R*h.r,8,5,0,Math.PI*2,0,h.L), liso(h.color,.18), 0,R*h.dy,0, cabeza);
  pelo.scale.y = 1.15; pelo.rotation.x = h.tilt;

  // Gorro navideño de pocos polígonos
  const rojo = liso('#7d1119',.22), blanco = liso('#d4cdc0',.2);
  const ala = parte(cil(R*(h.r+.1),R*(h.r+.1),R*.36,7), blanco, 0,R*.7,-R*.12, cabeza); ala.rotation.x = -.2;
  const punta = new THREE.Group(); punta.position.set(0,R*.75,-R*.2); punta.rotation.x = -.75; cabeza.add(punta);
  parte(cil(R*.02,R*(h.r+.02),R*2.4,6), rojo, 0,R*1.2,0, punta);
  parte(new THREE.IcosahedronGeometry(R*.34,0), blanco, 0,R*2.45,0, punta);

  // Nombre flotante
  const c = document.createElement('canvas'); c.width = 128; c.height = 40;
  const x = c.getContext('2d'), tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const rotular = () => { x.clearRect(0,0,128,40); x.font = "32px VT323, monospace"; x.textAlign = 'center'; x.textBaseline = 'middle';
    const a = Math.ceil(x.measureText(j.nombre).width)+18;
    x.fillStyle = 'rgba(6,5,9,.8)'; x.fillRect(64-a/2,4,a,32); x.strokeStyle = '#8f7434'; x.lineWidth = 2; x.strokeRect(65-a/2,5,a-2,30);
    x.fillStyle = '#eadbb6'; x.fillText(j.nombre,64,21); tx.needsUpdate = true; };
  rotular(); document.fonts?.load('32px VT323').then(rotular);
  const et = new THREE.Sprite(new THREE.SpriteMaterial({map:tx, depthTest:false, transparent:true, toneMapped:false}));
  et.scale.set(.72,.225,1); et.position.y = 1.78; et.renderOrder = 6; g.add(et);

  g.scale.setScalar(.74); scene.add(g);
  const idx = Math.max(puntoActivo,0);
  Object.assign(j, {grupo:g, x:X(273)+j.dx, z:Z(MISIONES[idx][1])+j.dz, rot:0});
}
JUG.forEach(crearJugador);
let tAnt = 0, ultimoPunto = Math.max(puntoActivo,0);
function animarJugadores(t){
  const dt = Math.min((t-tAnt)/1000,.1); tAnt = t;
  if(puntoActivo >= 0) ultimoPunto = puntoActivo;
  for(const j of JUG){
    j.grupo.visible = !!lugares[j.nombre] && pantalla === 'juego';     // aparece al unirse
    const d = Z(MISIONES[ultimoPunto][1]) + j.dz - j.z, camina = Math.abs(d) > .02;
    if(camina) j.z += Math.sign(d)*Math.min(Math.abs(d), 1.5*dt);
    let dif = (camina && d<0 ? Math.PI : 0) - j.rot; dif = Math.atan2(Math.sin(dif),Math.cos(dif));
    j.rot += dif*Math.min(1,dt*10);                       // al llegar miran hacia la cámara
    const paso = camina ? Math.sin(t/110+j.fase)*.7 : 0;
    j.piernas[0].rotation.x = paso;  j.piernas[1].rotation.x = -paso;
    j.brazos[0].rotation.x = -paso*.8; j.brazos[1].rotation.x = paso*.8;
    j.grupo.position.set(j.x, camina ? Math.abs(Math.sin(t/110+j.fase))*.03 : .012*Math.sin(t/450+j.fase), j.z);
    j.grupo.rotation.y = j.rot;

    // --- Vida: respiración, mirar alrededor y parpadeo ---
    const resp = Math.sin(t/700 + j.fase);
    j.tronco.scale.set(1+.014*resp, 1+.02*resp, .68*(1+.02*resp));
    j.brazos[0].rotation.z = -.07 - .012*resp;  j.brazos[1].rotation.z = .07 + .012*resp;
    if(!camina){
      j.brazos[0].rotation.x = .04*Math.sin(t/900+j.fase); j.brazos[1].rotation.x = -.04*Math.sin(t/900+j.fase);
      j.grupo.children[0].rotation.z = .018*Math.sin(t/1700+j.fase);        // pasa el peso de un pie al otro
      if(t > j.proxMira){
        const otro = JUG[0] === j ? JUG[1] : JUG[0];
        const r = Math.random();
        j.miraY = r < .3 ? (otro.x - j.x) * .9 : (Math.random()-.5)*1.3;  // a veces mira al compañero
        j.miraX = (Math.random()-.5)*.25;
        j.proxMira = t + 1500 + Math.random()*3500;
      }
    } else { j.miraY = 0; j.miraX = 0; }
    j.cabeza.rotation.y += (j.miraY - j.cabeza.rotation.y) * Math.min(1, dt*3);
    j.cabeza.rotation.x += ((-.5 + j.miraX + .02*resp) - j.cabeza.rotation.x) * Math.min(1, dt*3);
    if(t > j.proxParp){ j.finParp = t+140; j.proxParp = t + 1800 + Math.random()*4200;
      if(Math.random()<.2) j.proxParp = t + 260; }                         // a veces parpadea doble
    const cerrado = t < j.finParp ? 1 : 0;
    j.parpados.forEach(l => l.scale.y = cerrado ? 1 : .001);
  }
}

// ===== VISTA CERCANA DE LOS PERSONAJES =====
const botonVista = document.getElementById('vista');
botonVista.onclick = () => {
  if(vuelo) return;
  vistaCerca = !vistaCerca;
  botonVista.textContent = vistaCerca ? '[ Volver al mapa ]' : '[ Ver personajes ]';
  if(vistaCerca){
    const cx = (JUG[0].x+JUG[1].x)/2, cz = (JUG[0].z+JUG[1].z)/2;
    volar(new THREE.Vector3(cx+.4,3.7,cz+3), new THREE.Vector3(cx,.55,cz), () =>
      Object.assign(controls,{minAzimuthAngle:-Infinity, maxAzimuthAngle:Infinity, minPolarAngle:.15, maxPolarAngle:1.55,
        minDistance:.7, maxDistance:9, autoRotate:true, autoRotateSpeed:1.2}));
  } else {
    volar(posMapa, centroMapa, () => { Object.assign(controls, LIMITES_MAPA); encuadrar(); });
  }
};
function seguirCamara(){
  if(!vistaCerca || vuelo) return;
  const cx = (JUG[0].x+JUG[1].x)/2, cz = (JUG[0].z+JUG[1].z)/2;
  const d = new THREE.Vector3(cx,.55,cz).sub(controls.target);
  controls.target.add(d); camera.position.add(d);      // la cámara sigue a los jugadores si caminan
}

let tPrev = 0, salto = 0;
renderer.setAnimationLoop(t=>{
  if(!expediente.hidden && ++salto%4) return;      // con el expediente abierto el mapa casi no se ve: se dibuja menos
  const dt = Math.min((t-tPrev)/1000,.1); tPrev = t;
  botonVista.hidden = !vistaCerca && !JUG.some(j => j.grupo.visible);
  encenderZonas(dt); parpadear(t); animarSenales(t); animarJugadores(t); seguirCamara();
  puntos.forEach(({brillo,centro},i)=>{ // solo cambia la luz, no el tamaño
    const luz = (Math.sin(t/600)+1)/2;
    const activo = i === puntoActivo;
    brillo.material.opacity = activo ? .25 + .65*luz : 0;
    centro.material.emissiveIntensity = activo ? .55 + .6*luz : .06;
  });
  for(let i=0;i<N;i++){ pos[i*3+1] -= caida[i]*dt; pos[i*3] += Math.sin(t/1400+i)*.12*dt; if(pos[i*3+1]<-.4) pos[i*3+1] = 8; }
  geo.attributes.position.needsUpdate = true;
  moverCamara(); renderer.render(scene,camera);
});
})();
