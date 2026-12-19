(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};

  function createTimerMux() {
    const cbs = new Map(), meta = new Map(), nativeInt = new Set(), nativeTo = new Set();
    let nextId = 1, worker = null, blobUrl = null, destroyed = false;

    const fallbackToNative = () => {
      if (worker) { try { worker.terminate(); } catch {} worker = null; }
      if (blobUrl && typeof URL !== 'undefined') { try { URL.revokeObjectURL(blobUrl); } catch {} blobUrl = null; }
      if (destroyed) return;
      meta.forEach((m, id) => {
        if (m.kind === 'i') {
          const h = setInterval(() => { const fn = cbs.get(id); if (fn) { try { fn(); } catch {} } }, m.ms);
          nativeInt.add(h); m.nativeHandle = h;
        } else if (m.kind === 't') {
          const left = Math.max(0, (m.dueAt || Date.now()) - Date.now());
          const h = setTimeout(() => { nativeTo.delete(h); const fn = cbs.get(id); cbs.delete(id); meta.delete(id); if (fn) { try { fn(); } catch {} } }, left);
          nativeTo.add(h); m.nativeHandle = h;
        }
      });
    };

    if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
      try {
        const wCode = 'const m=new Map();self.onmessage=e=>{const d=e.data;if(d.op==="si"){m.set(d.id,setInterval(()=>postMessage(d.id),d.ms));}else if(d.op==="ci"){clearInterval(m.get(d.id));m.delete(d.id);}else if(d.op==="st"){m.set(d.id,setTimeout(()=>{m.delete(d.id);postMessage(d.id);},d.ms));}else if(d.op==="ct"){clearTimeout(m.get(d.id));m.delete(d.id);}};';
        blobUrl = URL.createObjectURL(new Blob([wCode], { type: 'application/javascript' }));
        worker = new Worker(blobUrl);
        worker.onmessage = e => { const fn = cbs.get(e.data); if (fn) { try { fn(); } catch {} } };
        worker.onerror = () => fallbackToNative();
      } catch {
        worker = null;
      }
    }

    return {
      setInterval(fn, ms) {
        if (destroyed) return 0;
        const id = nextId++, delay = Math.max(4, Number(ms) || 16);
        cbs.set(id, fn);
        if (worker) { meta.set(id, { kind: 'i', ms: delay }); worker.postMessage({ op: 'si', id, ms: delay }); return id; }
        const h = setInterval(fn, delay); nativeInt.add(h); meta.set(id, { kind: 'i', ms: delay, nativeHandle: h });
        return id;
      },
      clearInterval(id) {
        const m = meta.get(id);
        cbs.delete(id); meta.delete(id);
        if (worker) worker.postMessage({ op: 'ci', id });
        if (m && m.nativeHandle !== undefined) { clearInterval(m.nativeHandle); nativeInt.delete(m.nativeHandle); }
      },
      setTimeout(fn, ms) {
        if (destroyed) return 0;
        const id = nextId++, delay = Math.max(0, Number(ms) || 0);
        if (worker) {
          meta.set(id, { kind: 't', dueAt: Date.now() + delay });
          cbs.set(id, () => { cbs.delete(id); meta.delete(id); fn(); });
          worker.postMessage({ op: 'st', id, ms: delay });
          return id;
        }
        const h = setTimeout(() => { nativeTo.delete(h); meta.delete(id); fn(); }, delay);
        nativeTo.add(h); meta.set(id, { kind: 't', nativeHandle: h });
        return id;
      },
      clearTimeout(id) {
        const m = meta.get(id);
        cbs.delete(id); meta.delete(id);
        if (worker) worker.postMessage({ op: 'ct', id });
        if (m && m.nativeHandle !== undefined) { clearTimeout(m.nativeHandle); nativeTo.delete(m.nativeHandle); }
      },
      destroy() {
        destroyed = true;
        cbs.clear(); meta.clear();
        nativeInt.forEach(h => clearInterval(h)); nativeInt.clear();
        nativeTo.forEach(h => clearTimeout(h)); nativeTo.clear();
        if (worker) { try { worker.terminate(); } catch {} worker = null; }
        if (blobUrl && typeof URL !== 'undefined') { try { URL.revokeObjectURL(blobUrl); } catch {} blobUrl = null; }
      }
    };
  }

  function createEmitterSocket() {
    const handlers = { message: [], close: [] };
    return {
      readyState: 1,
      on(ev, fn) { if (handlers[ev]) handlers[ev].push(fn); },
      _emit(ev, arg) { (handlers[ev] || []).forEach(fn => fn(arg)); }
    };
  }

  function createLoopbackPair() {
    const queue = typeof queueMicrotask === 'function' ? queueMicrotask : fn => Promise.resolve().then(fn);
    const srv = createEmitterSocket();
    const cli = { readyState: 1, onopen: null, onmessage: null, onclose: null, onerror: null };
    srv.send = raw => {
      if (cli.readyState !== 1) return;
      queue(() => { if (cli.readyState === 1 && cli.onmessage) cli.onmessage({ data: raw }); });
    };
    srv.close = () => {
      if (srv.readyState === 3) return;
      srv.readyState = 3; cli.readyState = 3;
      queue(() => { srv._emit('close'); if (cli.onclose) cli.onclose(); });
    };
    cli.send = raw => {
      if (cli.readyState !== 1 || srv.readyState !== 1) return;
      queue(() => { if (srv.readyState === 1) srv._emit('message', raw); });
    };
    cli.close = () => srv.close();
    return { serverWs: srv, clientWs: cli };
  }

  function createRemoteServerWs(sendFn, closeFn) {
    const ws = createEmitterSocket();
    ws.send = raw => { if (ws.readyState === 1) sendFn(raw); };
    ws.close = () => {
      if (ws.readyState === 3) return;
      ws.readyState = 3;
      if (closeFn) closeFn();
      ws._emit('close');
    };
    ws._emitMessage = raw => { if (ws.readyState === 1) ws._emit('message', raw); };
    ws._emitClose = () => {
      if (ws.readyState === 3) return;
      ws.readyState = 3;
      ws._emit('close');
    };
    return ws;
  }

  function createRuntime(bundle, sharedObj) {
    if (!bundle || !bundle.modules) throw new Error('Invalid server bundle');
    const shared = sharedObj || App.Shared || (typeof window !== 'undefined' && window.PencilShared);
    const timers = createTimerMux();
    const cache = new Map();

    function normKey(id) {
      let k = String(id || '').replace(/\.js$/, '');
      if (!k.startsWith('./') && !k.startsWith('..')) k = './' + k;
      return k;
    }

    function req(id) {
      if (id === '../shared/constants' || id === '../shared/constants.js') return shared;
      const key = normKey(id);
      if (cache.has(key)) return cache.get(key).exports;
      const src = bundle.modules[key];
      if (typeof src !== 'string') throw new Error(`Missing P2P server module: ${key}`);
      const mod = { exports: {} };
      cache.set(key, mod);
      const fn = new Function(
        'exports', 'require', 'module', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout',
        `${src}\n//# sourceURL=${key}.js`
      );
      fn(mod.exports, req, mod, timers.setInterval, timers.clearInterval, timers.setTimeout, timers.clearTimeout);
      return mod.exports;
    }

    return { req, destroy: () => timers.destroy() };
  }

  App.p2pRequire = { createRuntime, createLoopbackPair, createRemoteServerWs };
})();
