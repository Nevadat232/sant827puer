// ===== Conexión en línea entre el admin y los jugadores =====
// Usa dos servidores de mensajes públicos y gratuitos a la vez: si uno falla, sigue el otro.
const SERVIDORES = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const SALA = 'quien-mato-a-santa/sant827puer/k7x2m9q4';

window.crearRed = async recibir => {
  const { default: mqtt } = await import('mqtt');
  const clientes = SERVIDORES.map(url => {
    const c = mqtt.connect(url, { clientId:'santa_'+Math.random().toString(16).slice(2), keepalive:20, reconnectPeriod:2500, connectTimeout:8000, clean:true });
    c.on('connect', () => c.subscribe(SALA));
    c.on('error', () => {});                       // se reconecta solo
    c.on('message', (_, datos) => {
      let m; try { m = JSON.parse(datos.toString()); } catch(e) { return; }
      if(m && typeof m === 'object') recibir(m);
    });
    return c;
  });
  return {
    enviar(m){ const s = JSON.stringify(m); clientes.forEach(c => c.connected && c.publish(SALA, s)); },
    get conectado(){ return clientes.some(c => c.connected); },
  };
};
