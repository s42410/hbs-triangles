/* Live link between the projector and the players' phones, over the internet, with no account:
   PeerJS (free public broker only introduces the devices; the votes then go device to device). */
(function (root) {
  const PREFIX = 'hbs-tri-v2-';
  const ICE = { config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } };

  // projector side
  function Host(onMsg, onReady, onChange) {
    this.conns = new Map(); this.onMsg = onMsg; this.onChange = onChange;
    const tryCode = (n) => {
      const code = String(Math.floor(1000 + Math.random() * 9000));
      const peer = new Peer(PREFIX + code, ICE);
      peer.on('open', () => { this.peer = peer; this.code = code; onReady(code); });
      peer.on('error', (e) => { if (e.type === 'unavailable-id' && n < 8) { peer.destroy(); tryCode(n + 1); } else onReady(null, e); });
      peer.on('connection', (c) => {
        c.on('open', () => { this.conns.set(c.peer, c); onChange && onChange(); });
        c.on('data', (d) => this.onMsg(c.peer, d, c));
        c.on('close', () => { this.conns.delete(c.peer); onChange && onChange(); });
      });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
    };
    tryCode(0);
  }
  Host.prototype.send = function (cid, msg) { const c = this.conns.get(cid); if (c && c.open) c.send(msg); };

  // phone side: keeps trying until it is in
  function Guest(code, onMsg, onState) {
    this.code = code; this.onMsg = onMsg; this.onState = onState; this.queue = [];
    this.peer = new Peer(ICE);
    this.peer.on('open', () => this.connect());
    this.peer.on('error', (e) => { onState('error', e.type); if (e.type === 'peer-unavailable') setTimeout(() => this.connect(), 2500); });
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) {} });
  }
  Guest.prototype.connect = function () {
    this.onState('connecting');
    const c = this.c = this.peer.connect(PREFIX + this.code, { reliable: true });
    c.on('open', () => { this.onState('open'); this.queue.splice(0).forEach((m) => c.send(m)); });
    c.on('data', (d) => this.onMsg(d));
    c.on('close', () => { this.onState('closed'); setTimeout(() => this.connect(), 2000); });
  };
  Guest.prototype.send = function (m) { if (this.c && this.c.open) this.c.send(m); else this.queue.push(m); };

  root.NET = { Host, Guest };
})(window);
