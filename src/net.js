// Online co-op over WebRTC (PeerJS public broker). Host is authoritative for
// game logic; each peer simulates its own ship.
import Peer from 'peerjs';

const PREFIX = 'sporecab-v1-';
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const code = () => Array.from({ length: 5 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');

export class NetHost {
  constructor(handlers) {
    this.h = handlers;
    this.conns = new Map(); // slot -> conn
    this.code = code();
    this.peer = new Peer(PREFIX + this.code);
    this.peer.on('open', () => this.h.onOpen && this.h.onOpen(this.code));
    this.peer.on('error', (e) => {
      if (e.type === 'unavailable-id') { this.peer.destroy(); this.code = code(); this.peer = new Peer(PREFIX + this.code); this.rebind(); }
      else this.h.onError && this.h.onError(e);
    });
    this.rebind();
  }
  rebind() {
    this.peer.on('open', () => this.h.onOpen && this.h.onOpen(this.code));
    this.peer.on('connection', (conn) => {
      conn.on('open', () => {
        let slot = -1;
        for (let s = 1; s < 4; s++) if (!this.conns.has(s)) { slot = s; break; }
        if (slot < 0) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 300); return; }
        this.conns.set(slot, conn);
        conn.slot = slot;
        conn.on('data', (m) => this.h.onMessage(slot, m));
        conn.on('close', () => { if (this.conns.get(slot) === conn) { this.conns.delete(slot); this.h.onLeave(slot); } });
        conn.send({ t: 'welcome', slot });
      });
    });
  }
  send(slot, msg) { const c = this.conns.get(slot); if (c && c.open) c.send(msg); }
  broadcast(msg) { for (const c of this.conns.values()) if (c.open) c.send(msg); }
  close() { for (const c of this.conns.values()) c.close(); this.peer.destroy(); }
}

export class NetGuest {
  constructor(roomCode, handlers) {
    this.h = handlers;
    this.peer = new Peer();
    this.peer.on('open', () => {
      const conn = this.conn = this.peer.connect(PREFIX + roomCode.toUpperCase().trim(), { reliable: true });
      const to = setTimeout(() => this.h.onError && this.h.onError({ type: 'timeout' }), 9000);
      conn.on('open', () => { clearTimeout(to); this.h.onOpen && this.h.onOpen(); });
      conn.on('data', (m) => this.h.onMessage(m));
      conn.on('close', () => this.h.onClose && this.h.onClose());
    });
    this.peer.on('error', (e) => this.h.onError && this.h.onError(e));
  }
  send(msg) { if (this.conn && this.conn.open) this.conn.send(msg); }
  close() { try { this.conn && this.conn.close(); } catch {} this.peer.destroy(); }
}
