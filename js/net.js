/* Live link between the projector and the players' phones, over the internet, with no account:
   PeerJS (the free public broker only introduces the devices; the messages then go device to device).
   Built to heal itself: the projector re-sends each phone its screen every 2 s, phones re-send an answer
   until the projector confirms it, and a phone that hears nothing for a while reconnects from scratch. */
(function (root) {
  const PREFIX = 'hbs-tri-v3-';
  const ICE = { config: { iceServers: [
    { urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' },
    // free relay, used only when two networks can't reach each other directly (some cellular networks)
    { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' },
  ] }, debug: 0 };

  // projector side
  function Host(onMsg, onReady, onChange) {
    this.conns = new Map(); this.onMsg = onMsg; this.onChange = onChange;
    const tryCode = (n) => {
      const code = String(Math.floor(1000 + Math.random() * 9000));
      const peer = new Peer(PREFIX + code, ICE);
      peer.on('open', () => { if (this.peer) return; this.peer = peer; this.code = code; onReady(code); });
      peer.on('error', (e) => {
        if (e.type === 'unavailable-id' && n < 8 && !this.peer) { peer.destroy(); tryCode(n + 1); }
        else if (!this.peer) onReady(null, e);
      });
      peer.on('connection', (c) => {
        c.on('open', () => { const old = this.conns.get(c.peer); if (old && old !== c) try { old.close(); } catch (e) {} this.conns.set(c.peer, c); onChange && onChange(); });
        c.on('data', (d) => this.onMsg(c.peer, d, c));
        const gone = () => { if (this.conns.get(c.peer) === c) { this.conns.delete(c.peer); onChange && onChange(); } };
        c.on('close', gone); c.on('error', gone);
      });
      peer.on('disconnected', () => { setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) {} }, 1000); });
    };
    tryCode(0);
  }
  Host.prototype.send = function (cid, msg) { const c = this.conns.get(cid); if (c && c.open) try { c.send(msg); } catch (e) {} };

  // phone side: keeps trying until it is in, and starts over if the line goes quiet
  function Guest(code, onMsg, onState) {
    this.code = code; this.onMsg = onMsg; this.onState = onState; this.queue = []; this.heard = Date.now();
    this.fresh();
    setInterval(() => this.watch(), 2000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.watch(true); });
  }
  Guest.prototype.fresh = function () {
    try { this.peer && this.peer.destroy(); } catch (e) {}
    const peer = this.peer = new Peer(ICE);
    peer.on('open', () => { if (peer === this.peer) this.connect(); });
    peer.on('error', (e) => { if (peer === this.peer) this.onState('error', e.type); });
    peer.on('disconnected', () => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) {} });
    this.heard = Date.now(); this.cAt = Date.now();
  };
  Guest.prototype.connect = function () {
    if (!this.peer || this.peer.destroyed || !this.peer.open) return;
    this.onState('connecting');
    try { this.c && this.c.close(); } catch (e) {}
    this.cAt = Date.now();
    const c = this.c = this.peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' });
    c.on('open', () => { if (c !== this.c) return; this.heard = Date.now(); this.onState('open'); this.queue.splice(0).forEach((m) => c.send(m)); });
    c.on('data', (d) => { if (c !== this.c) return; this.heard = Date.now(); this.onMsg(d); });
    c.on('close', () => { if (c === this.c) this.onState('closed'); });
  };
  // the projector talks every 2 s. Quiet for 7 s → reconnect; 20 s → start over with a new peer
  Guest.prototype.watch = function (wake) {
    const quiet = Date.now() - this.heard, since = Date.now() - this.cAt;
    if (quiet > 20000 || (wake && quiet > 6000)) { this.onState('connecting'); this.fresh(); return; }
    if ((quiet > 7000 || !(this.c && this.c.open)) && since > 6000) {
      if (this.peer && this.peer.open) this.connect();
      else if (this.peer && this.peer.disconnected && !this.peer.destroyed) try { this.peer.reconnect(); } catch (e) {}
    }
  };
  Guest.prototype.send = function (m) { if (this.c && this.c.open) try { this.c.send(m); return true; } catch (e) {} this.queue.push(m); return false; };

  root.NET = { Host, Guest };
})(window);
