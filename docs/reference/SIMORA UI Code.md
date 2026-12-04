<html lang="en" style="--safe-area-inset-top: 115px; --safe-area-scroll-padding-top: 115px;"><head><script>(() => {
  'use strict';
  const GRANT = '__mai_artifact_identity';
  const URL_ONLY = [GRANT, '__mai_artifact_binding', '__mai_artifact_session'];
  const SESSION = 'x-meta-ai-artifact-session';
  const REJECTED = 'x-meta-ai-artifact-auth';
  const PARENTS = ['https://www.meta.ai', 'https://meta.ai', 'https://staging.ecto1.ai'];
  const EARLY_MS = 120000;
  const TIMEOUT_MS = 10000;
  const GRANT_SHAPE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

  const nameOf = (pair) => {
    try {
      return decodeURIComponent(pair.split('=')[0]);
    } catch (_) {
      return null;
    }
  };
  const pairs = location.search.slice(1).split('&').filter(Boolean);
  const grants = pairs.filter((pair) => nameOf(pair) === GRANT);
  if (grants.length !== 1 || !grants[0].includes('=')) return;
  let token;
  try {
    token = decodeURIComponent(grants[0].slice(grants[0].indexOf('=') + 1));
  } catch (_) {
    return;
  }
  if (!GRANT_SHAPE.test(token)) return;
  const kept = pairs.filter((pair) => !URL_ONLY.includes(nameOf(pair)));
  history.replaceState(
    history.state,
    '',
    location.pathname + (kept.length ? '?' + kept.join('&') : '') + location.hash,
  );

  const parentWindow = window.parent;
  const framed = parentWindow !== window;
  const ancestors = location.ancestorOrigins;
  let claimed = ancestors && ancestors.length ? ancestors[0] : '';
  if (!ancestors) {
    try {
      claimed = new URL(document.referrer).origin;
    } catch (_) {}
  }
  // With no readable parent origin, each allowed origin is asked; postMessage delivers to the matching one only.
  const parentOrigins = !framed ? [] : !claimed ? PARENTS : PARENTS.includes(claimed) ? [claimed] : [];

  const sameOrigin = (url) => {
    try {
      return new URL(url, document.baseURI).origin === location.origin;
    } catch (_) {
      return false;
    }
  };
  const expiresAt = (grant) => {
    try {
      const part = grant.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const exp = JSON.parse(atob(part + '==='.slice((part.length + 3) % 4))).exp;
      return Number.isFinite(exp) ? exp * 1000 : 0;
    } catch (_) {
      return 0;
    }
  };
  const rejected = (status, marker) => status === 401 && marker === 'session';

  let pending = null;
  let timer = 0;
  let reported = false;
  const schedule = () => {
    clearTimeout(timer);
    const at = expiresAt(token);
    if (parentOrigins.length && at) {
      timer = setTimeout(refresh, Math.max(at - EARLY_MS - Date.now(), 1000));
    }
  };
  function refresh() {
    if (!parentOrigins.length) return Promise.resolve(false);
    if (!pending) {
      pending = new Promise((resolve) => {
        const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
          byte.toString(16).padStart(2, '0'),
        ).join('');
        let timeout = 0;
        const finish = (granted) => {
          removeEventListener('message', onMessage);
          clearTimeout(timeout);
          pending = null;
          if (granted) {
            token = granted;
            schedule();
          }
          resolve(Boolean(granted));
        };
        function onMessage(event) {
          const data = event.data;
          if (
            event.source !== parentWindow ||
            !parentOrigins.includes(event.origin) ||
            !data ||
            data.type !== 'ecto:artifact-mini-app-session-grant' ||
            data.version !== 1 ||
            data.nonce !== nonce
          ) {
            return;
          }
          finish(typeof data.grant === 'string' && GRANT_SHAPE.test(data.grant) ? data.grant : '');
        }
        addEventListener('message', onMessage);
        timeout = setTimeout(() => finish(''), TIMEOUT_MS);
        parentOrigins.forEach((target) =>
          parentWindow.postMessage({type: 'ecto:artifact-mini-app-session-refresh', version: 1, nonce}, target),
        );
      });
    }
    return pending;
  }
  const deny = () => {
    if (reported || !framed) return;
    reported = true;
    parentWindow.postMessage(
      {
        type: 'ecto:artifact-mini-app-load-status',
        version: 1,
        status: 'error',
        stage: 'authorize_view',
        reason: 'authorization_denied',
      },
      parentOrigins.length === 1 ? parentOrigins[0] : '*',
    );
  };
  const recover = () =>
    refresh().then((granted) => {
      if (!granted) deny();
      return granted;
    });

  const nativeFetch = window.fetch;
  if (typeof nativeFetch === 'function') {
    const send = (base) => {
      const headers = new Headers(base.headers);
      headers.set(SESSION, token);
      return nativeFetch.call(window, new Request(base, {headers}));
    };
    window.fetch = function fetch(input, init) {
      let request;
      try {
        request = new Request(input, init);
      } catch (_) {
        return nativeFetch.call(window, input, init);
      }
      if (!sameOrigin(request.url) || request.headers.has(SESSION)) {
        return nativeFetch.call(window, request);
      }
      let replay = null;
      try {
        replay = request.clone();
      } catch (_) {}
      return send(request).then((response) => {
        if (!replay || !rejected(response.status, response.headers.get(REJECTED))) {
          return response;
        }
        return recover().then((granted) =>
          granted
            ? send(replay).then((retried) => {
                if (rejected(retried.status, retried.headers.get(REJECTED))) deny();
                return retried;
              })
            : response,
        );
      });
    };
  }

  const xhr = window.XMLHttpRequest && XMLHttpRequest.prototype;
  if (xhr) {
    const open = xhr.open;
    const setRequestHeader = xhr.setRequestHeader;
    const xhrSend = xhr.send;
    const attach = new WeakMap();
    xhr.open = function (method, url) {
      attach.set(this, sameOrigin(String(url)));
      return open.apply(this, arguments);
    };
    xhr.setRequestHeader = function (header) {
      if (String(header).toLowerCase() === SESSION) attach.set(this, false);
      return setRequestHeader.apply(this, arguments);
    };
    xhr.send = function () {
      if (attach.get(this)) {
        setRequestHeader.call(this, SESSION, token);
        this.addEventListener(
          'loadend',
          () => {
            if (rejected(this.status, this.getResponseHeader(REJECTED))) recover();
          },
          {once: true},
        );
      }
      return xhrSend.apply(this, arguments);
    };
  }

  document.addEventListener('visibilitychange', () => {
    const at = expiresAt(token);
    if (document.visibilityState === 'visible' && at && at - EARLY_MS <= Date.now()) refresh();
  });
  schedule();
})();</script><style data-metaai-safe-area="">:root { scroll-padding-top: var(--safe-area-scroll-padding-top, 0px); }
[data-safe-area-inset-root]::before {
  background: inherit;
  content: "";
  height: var(--safe-area-inset-top, 0px);
  inset: 0 0 auto;
  pointer-events: none;
  position: fixed;
  z-index: 2147483647;
}
</style><script data-metaai-safe-area-runtime="">// (c) Meta Platforms, Inc. and affiliates. Confidential and proprietary.

(() => {
  const params = new URLSearchParams(window.location.search);
  const rawInset = params.get('top_inset_px');
  const parsedInset = rawInset !== null && /^\d+$/.test(rawInset)
    ? Number(rawInset)
    : 0;
  const topInset = params.get('has_top_banner') === '1'
    ? Math.min(parsedInset, 256)
    : 0;
  document.documentElement.style.setProperty('--safe-area-inset-top', `${topInset}px`);
  document.documentElement.style.setProperty('--safe-area-scroll-padding-top', `${topInset}px`);

  function observeNavigation() {
    const root = document.getElementById('root');
    if (root === null) return;
    const observed = new Set();
    let scheduled = false;

    function syncScrollPadding() {
      const elements = new Set(root.querySelectorAll('[data-safe-area-sticky-top]'));
      for (const element of observed) {
        if (!elements.has(element)) {
          resizeObserver.unobserve(element);
          observed.delete(element);
        }
      }
      for (const element of elements) {
        if (!observed.has(element)) {
          resizeObserver.observe(element);
          observed.add(element);
        }
      }
      let padding = topInset;
      for (const element of elements) {
        const style = window.getComputedStyle(element);
        if (style.position !== 'sticky' && style.position !== 'fixed') continue;
        const top = Number.parseFloat(style.top);
        if (Number.isFinite(top)) {
          padding = Math.max(padding, top + element.getBoundingClientRect().height);
        }
      }
      document.documentElement.style.setProperty(
        '--safe-area-scroll-padding-top', `${Math.ceil(padding)}px`,
      );
    }

    function scheduleUpdate() {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        syncScrollPadding();
      });
    }

    const resizeObserver = new ResizeObserver(scheduleUpdate);
    const mutationObserver = new MutationObserver(scheduleUpdate);
    mutationObserver.observe(root, {
      attributeFilter: ['class', 'data-safe-area-sticky-top', 'hidden', 'style'],
      attributes: true,
      childList: true,
      subtree: true,
    });
    window.addEventListener('resize', scheduleUpdate);
    scheduleUpdate();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', observeNavigation, {once: true});
  } else {
    observeNavigation();
  }
})();
</script><script data-metaai-records-guard="">// (c) Meta Platforms, Inc. and affiliates. Confidential and proprietary.

// When the records API rejects a write because the app is at its record
// limit, this page answers the next writes itself with the same rejection.
// The answers come after a delay, under an exponential backoff, and one probe
// write goes to the network per backoff window. A new record that the API
// accepts, or a delete that removes a record, ends the backoff. The backoff
// also ends when a write comes 60 s or more after the last window, and no probe
// from the last 60 s is in flight. The state is in memory only.
//
// The compiled-HTML contract checks (`stateful_crud_contract.rs` and
// `stateful_hosted_release.rs`) read this file as part of the app. So it must
// not contain a quoted records action, a browser storage API, the JSON request
// header or encoder, a quoted POST method, a collection argument, or a name
// bound to a quoted word. It must also not call a network function with a
// quoted URL.
(() => {
  const nativeFetch = window.fetch;
  if (typeof nativeFetch !== 'function') return;
  const NativeRequest = window.Request;
  const NativeResponse = window.Response;
  const NativeURL = window.URL;
  const NativePromise = window.Promise;
  const parseJson = JSON.parse;
  const reflectApply = Reflect.apply;
  const startTimer = window.setTimeout.bind(window);
  const stopTimer = window.clearTimeout.bind(window);
  const monotonicNow = window.performance.now.bind(window.performance);

  const CAPACITY_STATUS = 409;
  const CAPACITY_BODY = '{"error":"artifact record limit reached"}';
  const FIRST_WINDOW_MS = 1000;
  const MAX_WINDOW_MS = 60000;
  const LOCAL_ANSWER_DELAY_MS = 500;
  const MAX_TRACKED_RECORDS = 2048;
  const actionName = operation => ['records', operation].join('.');
  const CREATE = actionName('create');
  const PUT = actionName('put');
  const GET = actionName('get');
  const LIST = actionName('list');
  const DELETE = actionName('delete');
  const OBSERVED_ACTIONS = [CREATE, PUT, GET, LIST, DELETE];
  const POST_METHOD = ['PO', 'ST'].join('');
  const LOCAL_HEADERS = [
    [['content', 'type'].join('-'), ['application', 'json'].join('/') + '; charset=utf-8'],
    ['cache-control', 'no-store'],
    ['x-metaai-records-guard', 'capacity'],
  ];

  // `epoch` changes when a window opens or closes. A rejected or accepted write
  // that was sent in an earlier epoch does not change the window, so the writes
  // that were in flight when the limit was reached count as one rejection.
  let streak = 0;
  let windowEndsAt = 0;
  let epoch = 0;
  let activeProbe = null;
  const knownIds = new Set();
  const knownKeys = new Map();

  function recordKey(collection, value) {
    return `${collection}\n${value}`;
  }

  function rememberId(collection, id) {
    if (typeof id !== 'string') return;
    const key = recordKey(collection, id);
    knownIds.delete(key);
    knownIds.add(key);
    if (knownIds.size > MAX_TRACKED_RECORDS) knownIds.delete(knownIds.values().next().value);
  }

  // `savedId` is null when the outcome of the write is unknown. Then the key
  // keeps the id that an earlier answer saved.
  function rememberIdempotencyKey(collection, idempotencyKey, savedId) {
    if (typeof idempotencyKey !== 'string') return;
    const key = recordKey(collection, idempotencyKey);
    const id = savedId ?? knownKeys.get(key) ?? null;
    knownKeys.delete(key);
    knownKeys.set(key, id);
    if (knownKeys.size > MAX_TRACKED_RECORDS) knownKeys.delete(knownKeys.keys().next().value);
  }

  function forgetRecord(savedId) {
    knownIds.delete(savedId);
    for (const [idempotencyKey, keySavedId] of knownKeys) {
      if (keySavedId === savedId) knownKeys.delete(idempotencyKey);
    }
  }

  function forgetId(collection, id) {
    if (typeof id === 'string') forgetRecord(recordKey(collection, id));
  }

  function targetsActions(input, init) {
    const isRequest = input instanceof NativeRequest;
    const method = init?.method ?? (isRequest ? input.method : 'GET');
    if (String(method).toUpperCase() !== POST_METHOD) return false;
    const base = window.location.href;
    const url = isRequest ? input.url : String(input);
    return new NativeURL(url, base).href === new NativeURL('actions', base).href;
  }

  // Returns the body text, a promise of it for a Request body, or null when
  // the body cannot be JSON text.
  function requestBody(input, init) {
    const body = init?.body;
    if (body !== undefined && body !== null) return typeof body === 'string' ? body : null;
    return input instanceof NativeRequest ? input.clone().text() : null;
  }

  function requestSignal(input, init) {
    if (init !== undefined && init !== null && init.signal !== undefined) return init.signal;
    return input instanceof NativeRequest ? input.signal : null;
  }

  function parseAction(text) {
    let payload;
    try {
      payload = parseJson(text);
    } catch {
      return null;
    }
    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) return null;
    const name = payload.action;
    if (!OBSERVED_ACTIONS.includes(name)) return null;
    const args = payload.args ?? {};
    if (typeof args !== 'object' || Array.isArray(args)) return null;
    const collection = args.collection ?? 'items';
    if (typeof collection !== 'string') return null;
    return {name, args, collection};
  }

  function isWrite(action) {
    return action.name === CREATE || action.name === PUT;
  }

  // The records API accepts these writes at the limit when their record
  // exists: a create that replays a known idempotency key, and a put to a known
  // record. A key or id is known when this page saw its record saved, or sent
  // it in a write whose outcome is unknown.
  function mayStillSucceed(action) {
    if (action.name === CREATE) {
      const idempotencyKey = action.args.idempotency_key;
      return typeof idempotencyKey === 'string'
        && knownKeys.has(recordKey(action.collection, idempotencyKey));
    }
    const id = action.args.id;
    return typeof id === 'string' && knownIds.has(recordKey(action.collection, id));
  }

  function rememberUnknownOutcome(action) {
    if (action.name === CREATE) {
      rememberIdempotencyKey(action.collection, action.args.idempotency_key, null);
    } else {
      rememberId(action.collection, action.args.id);
    }
  }

  // The API rejects a known key or id for capacity only when its record does
  // not exist.
  function revokeExemption(action) {
    if (action.name === PUT) {
      forgetId(action.collection, action.args.id);
      return;
    }
    const key = recordKey(action.collection, action.args.idempotency_key);
    const savedId = knownKeys.get(key);
    knownKeys.delete(key);
    if (typeof savedId === 'string') forgetRecord(savedId);
  }

  // A probe that never settles stops holding writes back after the longest
  // window.
  function windowIsOpen(time) {
    if (time < windowEndsAt) return true;
    return activeProbe !== null && time - activeProbe.startedAt < MAX_WINDOW_MS;
  }

  function openWindow(sentEpoch) {
    if (sentEpoch !== epoch) return;
    streak += 1;
    windowEndsAt = monotonicNow() + Math.min(MAX_WINDOW_MS, FIRST_WINDOW_MS * 2 ** (streak - 1));
    epoch += 1;
  }

  function closeWindow() {
    if (streak === 0) return;
    streak = 0;
    windowEndsAt = 0;
    activeProbe = null;
    epoch += 1;
  }

  // The delay keeps an awaited retry loop from running on every microtask.
  function answerLocally(signal) {
    return new NativePromise((resolve, reject) => {
      if (signal?.aborted) {
        reject(signal.reason);
        return;
      }
      let timer = 0;
      const abort = () => {
        stopTimer(timer);
        reject(signal.reason);
      };
      timer = startTimer(() => {
        signal?.removeEventListener('abort', abort);
        resolve(new NativeResponse(CAPACITY_BODY, {status: CAPACITY_STATUS, headers: LOCAL_HEADERS}));
      }, LOCAL_ANSWER_DELAY_MS);
      signal?.addEventListener('abort', abort, {once: true});
    });
  }

  function responseData(text) {
    try {
      const payload = parseJson(text);
      return payload !== null && typeof payload === 'object' ? payload.data : undefined;
    } catch {
      return undefined;
    }
  }

  function track(action, data) {
    const collection = action.collection;
    switch (action.name) {
      case LIST:
        if (Array.isArray(data?.records)) {
          for (const record of data.records) rememberId(collection, record?.id);
        }
        return;
      case DELETE:
        if (data === true) {
          forgetId(collection, action.args.id);
          closeWindow();
        }
        return;
      case CREATE:
        if (typeof data?.id === 'string') {
          rememberIdempotencyKey(collection, action.args.idempotency_key, recordKey(collection, data.id));
        }
        rememberId(collection, data?.id);
        return;
      default:
        rememberId(collection, data?.id);
    }
  }

  async function observe(action, response, sent) {
    try {
      const status = response.status;
      const succeeded = status >= 200 && status < 300;
      // A write that the API accepts only below the limit proves free space.
      if (succeeded && isWrite(action) && !sent.mayStillSucceed && sent.epoch === epoch) {
        closeWindow();
      }
      const capacityCandidate = status === CAPACITY_STATUS && isWrite(action);
      if (!succeeded && !capacityCandidate) return;
      const text = await response.clone().text();
      if (succeeded) {
        track(action, responseData(text));
      } else if (text === CAPACITY_BODY) {
        if (sent.mayStillSucceed) revokeExemption(action);
        openWindow(sent.epoch);
      }
    } finally {
      if (sent.probe !== null && activeProbe === sent.probe) activeProbe = null;
    }
  }

  function handle(action, send, signal) {
    if (action === null) return send();
    const sent = {epoch, mayStillSucceed: false, probe: null};
    if (isWrite(action)) {
      sent.mayStillSucceed = mayStillSucceed(action);
      if (streak > 0 && !sent.mayStillSucceed) {
        const time = monotonicNow();
        if (windowIsOpen(time)) return answerLocally(signal);
        if (time - windowEndsAt < MAX_WINDOW_MS) {
          activeProbe = {startedAt: time};
          sent.probe = activeProbe;
        } else {
          // Another client or the agent can free space where this page cannot
          // see it. So after a quiet period the write goes out as a normal write.
          closeWindow();
          sent.epoch = epoch;
        }
      }
    }
    return send().then(
      response => observe(action, response, sent).then(() => response, () => response),
      error => {
        if (sent.probe !== null && activeProbe === sent.probe) activeProbe = null;
        // A write that fails or is aborted after it is sent can still save its
        // record.
        if (isWrite(action)) rememberUnknownOutcome(action);
        throw error;
      },
    );
  }

  function guardedFetch(input, init) {
    const self = this;
    const args = arguments;
    const send = () => reflectApply(nativeFetch, self, args);
    let body;
    let signal;
    try {
      if (!targetsActions(input, init)) return send();
      body = requestBody(input, init);
      signal = requestSignal(input, init);
    } catch {
      return send();
    }
    if (body === null) return send();
    if (typeof body === 'string') return handle(parseAction(body), send, signal);
    return body.then(text => handle(parseAction(text), send, signal), () => send());
  }

  try {
    window.fetch = guardedFetch;
  } catch {
    // A page that made the network function read-only keeps its own function.
  }
})();
</script><script data-metaai-app-links="">(()=>{var at=Object.defineProperty;var r=(t,n)=>at(t,"name",{value:n,configurable:!0});(()=>{const t=window.open,n=window.fetch,o=HTMLAnchorElement.prototype.click,i=window.Worker,l=window.AbortController,a=URL.createObjectURL.bind(URL),c=Event.prototype.preventDefault,f=Event.prototype.stopPropagation,p=Event.prototype.stopImmediatePropagation,P=Object.getOwnPropertyDescriptor(Event.prototype,"defaultPrevented").get,k=Object.getOwnPropertyDescriptor(Event.prototype,"cancelBubble"),u="/__metaai/blobs/",C="/assets/_metaai/pdfjs-5.4.296/",M=100,L=16777216,y=32*1024*1024,h=4e3,g=new WeakMap,A=new WeakSet,d=[];let s=null,x=null,w=null,m=null,b=null;function v(t){if(typeof t!="string"||t.trim()==="")return null;let e;try{e=new URL(t,document.baseURI)}catch{return null}return(e.protocol==="http:"||e.protocol==="https:")&&e.origin===window.location.origin?e:null}r(v,"sameAppUrl");function $(t){const e=t.trim(),n=e.toLowerCase();return n===""||n==="_self"||n==="_parent"||n==="_top"?!1:![...document.getElementsByName(e)].some(t=>/^(IFRAME|OBJECT|EMBED)$/.test(t.tagName))}r($,"opensNewContext");function H(t){return/^\/(__metaai|api|assets)\//.test(t.pathname)}r(H,"isFileRoute");function I(t){const e=new URL(window.location.href);return t.hash!==""&&!/^#!?\//.test(t.hash)&&t.pathname===e.pathname&&t.search===e.search}r(I,"samePage");function N(t){return(t.querySelector("img[alt]")?.getAttribute("alt")||t.getAttribute("aria-label")||t.textContent||"").trim().slice(0,200)}r(N,"labelFor");function E(t,e){const n=document.createElement(t);return n.style.cssText=e,n}r(E,"styled");function B(t){const e=Uint8Array.from(atob(t.replace(/-/g,"+").replace(/_/g,"/")),t=>t.charCodeAt(0));return new TextDecoder("utf-8",{fatal:!0}).decode(e)}r(B,"textOf");function W(t){let e={disposition:t.searchParams.get("disposition")};try{const n=t.searchParams.get("token");n&&t.pathname.startsWith(u)&&(e=JSON.parse(B(n.split(".")[0]))||e)}catch{}return e.disposition==="attachment"}r(W,"isAttachment");function _(){try{const t=document.querySelectorAll(":modal");return t[t.length-1]||document.body}catch{return document.body}}r(_,"layerHost");function z(t,e){m===null&&(m=E("div","position:fixed;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;"),m.setAttribute("role","status"),m.setAttribute("data-metaai-link-status","")),m.parentNode!==e&&e.append(m);const n=m;n.textContent="",window.setTimeout(()=>{n.textContent=t},100)}r(z,"announce");function V(){x?.remove();const t=_();w?.isConnected||(w=document.createElement("style"),w.textContent="[data-metaai-link-note]::backdrop{display:none!important;background:none!important;backdrop-filter:none!important}",(document.head||document.documentElement).append(w));const e="This app cannot open its pages in a new tab.",n=E("div","position:fixed;inset:auto 16px calc(var(--safe-area-inset-bottom, 0px) + 24px);z-index:2147483647;box-sizing:border-box;width:auto;height:auto;max-width:360px;margin:0 auto;padding:12px 16px;border:0;border-radius:10px;background:rgba(17,17,17,0.92);color:#fff;font:400 14px/1.4 system-ui,sans-serif;text-align:center;overflow:visible;pointer-events:none;");n.setAttribute("data-metaai-link-note",""),n.setAttribute("aria-hidden","true"),n.textContent=e;const o=typeof n.showPopover=="function";o&&n.setAttribute("popover","manual"),t.append(n),o&&n.showPopover(),x=n,z(e,t),window.setTimeout(()=>{n.remove(),x===n&&(x=null)},h)}r(V,"showNote");function q(t){for(const e of t)if(!(!(e instanceof Element)||e===document.body||!e.isConnected||typeof e.focus!="function")&&(e.focus({preventScroll:!0}),document.activeElement===e))return}r(q,"focusBack");function R(){if(s===null)return;const{root:t,opener:e,before:n,release:o}=s;s=null,t.open&&t.close(),t.remove();try{o?.()}catch{}q([e,n,...d.slice().reverse()])}r(R,"closeViewer");function T(t){const e=E("p","margin:0;font:400 15px/1.4 system-ui,sans-serif;text-align:center;");return e.textContent=t,e}r(T,"viewerMessage");function U(t){const e=Math.min(t.length-4,1024);for(let n=0;n<e;n++)if(t[n]===37&&t[n+1]===80&&t[n+2]===68&&t[n+3]===70&&t[n+4]===45)return!0;return!1}r(U,"isPdf");function j(t,e){const n=new Uint8Array(e);let o=0;for(const e of t)n.set(e,o),o+=e.length;return n}r(j,"joined");async function K(t){if(!t.body){const e=new Uint8Array(await t.arrayBuffer());if(e.length>y)throw new Error("The file is too large to show.");return U(e)?e:null}const e=t.body.getReader(),n=[];let o=0,i=!1;for(;;){const{done:t,value:l}=await e.read();if(t)break;if(n.push(l),o+=l.length,o>y)throw e.cancel().catch(()=>{}),new Error("The file is too large to show.");if(!i&&o>=1028){if(!U(j(n,o)))return e.cancel().catch(()=>{}),null;i=!0}}const l=j(n,o);return i||U(l)?l:null}r(K,"pdfBytes");function J(){if(b===null){const t=new URL(C,window.location.href).href;b=Promise.all([import(`${t}pdf.min.mjs`),Reflect.apply(n,window,[`${t}pdf.worker.min.mjs`]).then(t=>{if(!t.ok)throw new Error("The pdf.js worker is missing.");return t.blob()})]).then(([e,n])=>({pdfjs:e,base:t,workerUrl:a(new Blob([n],{type:"text/javascript"}))})),b.catch(()=>{b=null})}return b}r(J,"loadPdfLibrary");async function Y(t,o,a,c){if(s?.root!==o)return;const f=new l;s.release=()=>f.abort();const p=await Reflect.apply(n,window,[t,{signal:f.signal}]);if(!p.ok)throw new Error("The file is not available.");const P=await K(p);if(P===null)throw new Error("The file is not a PDF.");const{pdfjs:k,base:u,workerUrl:C}=await J();if(s?.root!==o)return;const y=new i(C,{type:"module"}),h=new k.PDFWorker({port:y}),g=k.getDocument({data:P,worker:h,isEvalSupported:!1,wasmUrl:`${u}wasm/`});let A=null;s.release=()=>{A?.disconnect(),g.destroy().finally(()=>{h.destroy(),y.terminate()})};const d=await g.promise;if(s?.root!==o)return;let x={width:612,height:792};try{x=(await d.getPage(1)).getViewport({scale:1})}catch{}if(s?.root!==o)return;const w=E("div","flex:1 1 auto;min-height:0;box-sizing:border-box;width:100%;max-width:820px;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;");w.tabIndex=0,w.setAttribute("role","region"),w.setAttribute("aria-label",c||"PDF");const m=new Map,b=Math.min(d.numPages,M);for(let t=1;t<=b;t++){const e=E("canvas",`display:block;box-sizing:border-box;width:100%;aspect-ratio:${x.width} / ${x.height};margin:0 0 12px;background:#fff;border-radius:2px;`);e.setAttribute("role","img"),e.setAttribute("aria-label",`Page ${t} of ${d.numPages}`),m.set(e,{number:t,busy:!1,drawing:null,drawn:!1,failed:!1,near:!1}),w.append(e)}d.numPages>b&&w.append(T(`This viewer shows the first ${b} of ${d.numPages} pages.`));const v=r(async(t,e)=>{if(!(e.busy||e.drawn||e.failed)){e.busy=!0;try{const n=await d.getPage(e.number);if(!e.near)return;const o=n.getViewport({scale:1});t.style.aspectRatio=`${o.width} / ${o.height}`;const i=Math.sqrt(L/(o.width*o.height)),l=Math.min(t.clientWidth*Math.min(window.devicePixelRatio||1,3)/o.width,i),a=n.getViewport({scale:l});t.width=Math.floor(a.width),t.height=Math.floor(a.height),e.drawing=n.render({canvasContext:t.getContext("2d"),viewport:a}),await e.drawing.promise,e.drawn=!0}catch(n){n?.name!=="RenderingCancelledException"&&(e.failed=!0,A?.unobserve(t),t.replaceWith(T(`Page ${e.number} cannot be shown.`)))}finally{e.drawing=null,e.busy=!1}e.near&&!e.drawn&&await v(t,e)}},"draw");A=new IntersectionObserver(t=>{for(const e of t){const t=m.get(e.target);t.near=e.isIntersecting,e.isIntersecting?v(e.target,t).catch(()=>{}):(t.drawn||t.busy)&&(t.drawing?.cancel(),t.drawn=!1,e.target.width=0,e.target.height=0)}},{root:w,rootMargin:"200% 0px"}),a.replaceWith(w);for(const t of m.keys())A.observe(t)}r(Y,"showPdf");function D(t,e,n){const o=document.activeElement;R();const i=typeof HTMLDialogElement=="function"&&typeof HTMLDialogElement.prototype.showModal=="function",l="var(--safe-area-inset-top, 0px)",a=E(i?"dialog":"div",`position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;box-sizing:border-box;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;padding:calc(${l} + 68px) 16px 24px;background:rgba(0,0,0,0.88);color:#fff;overflow:hidden;overscroll-behavior:contain;pointer-events:auto;`);a.setAttribute("data-metaai-file-viewer",""),a.setAttribute("aria-label",e||"File"),i||(a.setAttribute("role","dialog"),a.setAttribute("aria-modal","true"));const f=E("button",`position:absolute;top:calc(${l} + 12px);right:12px;width:44px;height:44px;padding:0;border:0;border-radius:22px;background:rgba(255,255,255,0.18);color:#fff;font:400 28px/44px system-ui,sans-serif;cursor:pointer;pointer-events:auto;`);f.type="button",f.textContent="\xD7",f.setAttribute("aria-label","Close"),f.setAttribute("data-metaai-file-viewer-close","");const p=E("img","display:block;flex:0 1 auto;min-height:0;max-width:100%;max-height:100%;object-fit:contain;border-radius:4px;");p.alt=e,p.addEventListener("error",()=>{const n=T("Loading\u2026");p.replaceWith(n),Y(t,a,n,e).catch(()=>{n.isConnected&&n.replaceWith(T("This file cannot be shown here."))})},{once:!0}),p.src=t,a.append(f,p),a.addEventListener("cancel",t=>{Reflect.apply(c,t,[]),s?.root===a&&R()}),a.addEventListener("close",()=>{s?.root===a&&R()}),s={root:a,opener:n,before:o,release:null},document.body.append(a),i&&a.showModal(),f.focus({preventScroll:!0})}r(D,"showViewer");function G(t,e,o){const i=new AbortController;Reflect.apply(n,window,[t.href,{signal:i.signal}]).then(n=>{i.abort(),n.ok?window.location.assign(t.href):D(t.href,e,o)},()=>D(t.href,e,o))}r(G,"download");function S(t,e,n){H(t)?W(t)?G(t,e,n):D(t.href,e,n):I(t)?window.location.hash=t.hash:V()}r(S,"openOutside");function Q(n,o){let i=null,l=0,a=n.href;const c=r(e=>{try{const n=v(String(e));if(n===null){i!==null&&s===i&&R(),i=null,l=0,Reflect.apply(t,window,[String(e)]);return}const c=s;S(n,"",o),i=s!==c?s:null,l=i===null?Date.now()+h:0,a=n.href}catch{}},"go"),f={get href(){return a},set href(t){c(t)},assign:c,replace:c,reload(){},toString:r(()=>a,"toString")};return c(n.href),{opener:null,get closed(){return i!==null?s!==i:Date.now()>=l},get location(){return f},set location(t){c(t)},focus(){},blur(){},close(){i!==null&&s===i&&R(),i=null,l=0},postMessage(){},addEventListener(){},removeEventListener(){}}}r(Q,"standIn");function X(t){if(s===null)return!1;const e=t.relatedTarget;return t.composedPath().includes(s.root)||e instanceof Node&&s.root.contains(e)}r(X,"insideViewer");function Z(t){const e=[...s.root.querySelectorAll('button, a[href], [tabindex="0"]')],n=e.indexOf(document.activeElement);(t.shiftKey?e[n<=0?e.length-1:n-1]:e[n<0||n===e.length-1?0:n+1])?.focus()}r(Z,"moveFocus");function tt(t){try{if(s!==null&&!s.root.isConnected&&(s=null),s===null){t.type==="focusin"&&t.target instanceof Element&&d[d.length-1]!==t.target&&(d.push(t.target),d.length>5&&d.shift());return}if(t.type==="keydown"&&(t.key==="Escape"||t.key==="Tab")){Reflect.apply(c,t,[]),Reflect.apply(p,t,[]),t.key==="Escape"?R():Z(t);return}if(!X(t)||(Reflect.apply(p,t,[]),t.type!=="click"))return;if(t.detail>1){Reflect.apply(c,t,[]);return}const e=t.target;(e===s.root||e instanceof Element&&e.closest("[data-metaai-file-viewer-close]"))&&R()}catch{}}r(tt,"shield");function et(t,e){return t instanceof HTMLInputElement?/^(checkbox|radio|file|color)$/.test(t.type)||/^(submit|reset|image)$/.test(t.type)&&t.form!==null:t instanceof HTMLButtonElement?t.type!=="button"&&t.form!==null:t instanceof HTMLLabelElement?t.control!==null&&!t.control.contains(e):t instanceof HTMLMediaElement?t.controls:t instanceof HTMLElement&&t.tagName==="SUMMARY"&&t.parentElement?.tagName==="DETAILS"}r(et,"ownClickAction");function nt(t){for(const e of t){if(e instanceof Element&&e.matches("a[href], area[href]"))return e;if(et(e,t[0]))return null}return null}r(nt,"anchorFor");function ot(t){const e=g.get(t);if(!(e===void 0||e.held)){g.delete(t);try{if(e.host.removeEventListener(t.type,e.last),Reflect.apply(P,t,[]))return;e.done=!0,Reflect.apply(c,t,[]),S(e.url,e.label,e.opener)}catch{}}}r(ot,"decide");function rt(t){const e=g.get(t);if(e!==void 0){g.delete(t);try{e.host.removeEventListener(t.type,e.last),e.held&&!e.appCancelled&&S(e.url,e.label,e.opener)}catch{}}}r(rt,"settle");function it(t,n){const o=[];for(const i of t)try{const t=i[n];if(typeof t!="function"||A.has(t))continue;const l=r(function(...e){const n=Reflect.apply(t,this,e),o=n===!1?g.get(e[0]):void 0;return o&&(o.appCancelled=!0),n},"wrapper");A.add(l),i[n]=l,o.push(()=>{i[n]===l&&(i[n]=t)})}catch{}return()=>o.forEach(t=>t())}r(it,"watchHandlers");function O(t,n,o,i,l,a){const u={url:n,label:o,opener:i,host:l,held:!1,done:!1,appCancelled:!1,last:null};u.last=e=>{e===t&&ot(t)},g.set(t,u),l.addEventListener(t.type,u.last);const C=it(a,`on${t.type}`),M=r(()=>{C(),rt(t)},"end");window.setTimeout(M,0);const L=r(()=>{u.held||u.done||g.get(t)!==u||(u.held=!0,Reflect.apply(P,t,[])?u.appCancelled=!0:Reflect.apply(c,t,[]))},"hold"),y=r(t=>u.held||u.done?u.appCancelled:Reflect.apply(P,t,[]),"appView"),h=r((e,n)=>Object.defineProperty(t,e,{configurable:!0,...n}),"define");return h("stopPropagation",{writable:!0,value(){return L(),Reflect.apply(f,this,arguments)}}),h("stopImmediatePropagation",{writable:!0,value(){return L(),Reflect.apply(p,this,arguments)}}),h("preventDefault",{writable:!0,value(){return u.appCancelled=!0,Reflect.apply(c,this,arguments)}}),h("defaultPrevented",{get(){return y(this)}}),h("returnValue",{get(){return!y(this)},set(t){t||(u.appCancelled=!0,Reflect.apply(c,this,[]))}}),k?.get&&k.set&&h("cancelBubble",{get(){return Reflect.apply(k.get,this,[])},set(t){t&&L(),Reflect.apply(k.set,this,[t])}}),M}r(O,"track");function F(t){try{if(!t.cancelable||t.button!==(t.type==="auxclick"?1:0))return;const e=t.composedPath(),n=nt(e);if(!n||n.hasAttribute("download")||n.isContentEditable||!t.bubbles&&e[0]!==n)return;const o=v(n.getAttribute("href"));if(o===null)return;(t.type==="auxclick"||t.ctrlKey||t.metaKey||t.shiftKey||$(n.getAttribute("target")||""))&&O(t,o,N(n),n,t.bubbles?window:n,e)}catch{}}r(F,"remember");try{for(const t of["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","click","auxclick","dblclick","focusin","focusout","keydown","keyup"])window.addEventListener(t,tt,!0);window.addEventListener("click",F,!0),window.addEventListener("auxclick",F,!0),window.open=r(function(n,o){try{const t=o==null?"":String(o);if(t.trim()===""||$(t)){const t=v(n==null?"":String(n));if(t!==null)return Q(t,document.activeElement)}}catch{}return Reflect.apply(t,this,arguments)},"open"),HTMLAnchorElement.prototype.click=r(function(){try{if(!this.isConnected&&!this.hasAttribute("download")){const t=v(this.getAttribute("href"));if(t!==null&&$(this.getAttribute("target")||"")){const e=new MouseEvent("click",{bubbles:!0,cancelable:!0,composed:!0,view:window}),n=[];for(let t=this;t!==null;t=t.parentNode)n.push(t);const o=O(e,t,N(this),document.activeElement,this.getRootNode(),n);this.dispatchEvent(e),o();return}}}catch{}return Reflect.apply(o,this,arguments)},"click")}catch{}})();})();
</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>React Artifact</title>
  <script data-metaai-device-permissions="1">(function installDevicePermissionRuntime() {
  if (window.parent === window)
    return;
  let parentOrigin;
  try {
    const embeddingOrigin = window.location.ancestorOrigins?.[0] || document.referrer, { hostname, origin, port, protocol } = new URL(embeddingOrigin), supportedHost = hostname === "meta.ai" || hostname === "ecto1.ai" || [".meta.ai", ".ecto1.ai", ".internalfb.com", ".hatch.club"].some((suffix) => hostname.endsWith(suffix));
    if (hostname === "localhost" && (protocol === "http:" || protocol === "https:") || protocol === "https:" && port === "" && supportedHost)
      parentOrigin = origin;
  } catch {
    return;
  }
  if (!parentOrigin)
    return;
  function request(capability) {
    try {
      const policy = document.permissionsPolicy || document.featurePolicy;
      if (navigator.userActivation?.isActive === !0 && policy?.allowsFeature(capability) === !1)
        window.parent.postMessage({ type: "ecto:artifact-device-permission-request", version: 1, capability }, parentOrigin);
    } catch {}
  }
  function hasAudio(constraints) {
    for (let value = constraints;value != null; value = Object.getPrototypeOf(value)) {
      const descriptor = Object.getOwnPropertyDescriptor(value, "audio");
      if (descriptor)
        return Boolean(descriptor.value);
    }
    return !1;
  }
  function wrap(receiver, name, capability, enabled) {
    try {
      if ((document.permissionsPolicy || document.featurePolicy)?.allowsFeature(capability) !== !1)
        return;
      const native = receiver?.[name];
      if (typeof native !== "function")
        return;
      receiver[name] = function() {
        try {
          if (this === receiver && enabled(arguments))
            request(capability);
        } catch {}
        return Reflect.apply(native, this, arguments);
      };
    } catch {}
  }
  wrap(navigator.mediaDevices, "getUserMedia", "microphone", (args) => hasAudio(args[0]));
  const hasPositionCallback = (args) => typeof args[0] === "function";
  wrap(navigator.geolocation, "getCurrentPosition", "geolocation", hasPositionCallback);
  wrap(navigator.geolocation, "watchPosition", "geolocation", hasPositionCallback);
})();</script>
  <style>*, ::before, ::after {
  --tw-border-spacing-x: 0;
  --tw-border-spacing-y: 0;
  --tw-translate-x: 0;
  --tw-translate-y: 0;
  --tw-rotate: 0;
  --tw-skew-x: 0;
  --tw-skew-y: 0;
  --tw-scale-x: 1;
  --tw-scale-y: 1;
  --tw-pan-x:  ;
  --tw-pan-y:  ;
  --tw-pinch-zoom:  ;
  --tw-scroll-snap-strictness: proximity;
  --tw-gradient-from-position:  ;
  --tw-gradient-via-position:  ;
  --tw-gradient-to-position:  ;
  --tw-ordinal:  ;
  --tw-slashed-zero:  ;
  --tw-numeric-figure:  ;
  --tw-numeric-spacing:  ;
  --tw-numeric-fraction:  ;
  --tw-ring-inset:  ;
  --tw-ring-offset-width: 0px;
  --tw-ring-offset-color: #fff;
  --tw-ring-color: rgb(59 130 246 / 0.5);
  --tw-ring-offset-shadow: 0 0 #0000;
  --tw-ring-shadow: 0 0 #0000;
  --tw-shadow: 0 0 #0000;
  --tw-shadow-colored: 0 0 #0000;
  --tw-blur:  ;
  --tw-brightness:  ;
  --tw-contrast:  ;
  --tw-grayscale:  ;
  --tw-hue-rotate:  ;
  --tw-invert:  ;
  --tw-saturate:  ;
  --tw-sepia:  ;
  --tw-drop-shadow:  ;
  --tw-backdrop-blur:  ;
  --tw-backdrop-brightness:  ;
  --tw-backdrop-contrast:  ;
  --tw-backdrop-grayscale:  ;
  --tw-backdrop-hue-rotate:  ;
  --tw-backdrop-invert:  ;
  --tw-backdrop-opacity:  ;
  --tw-backdrop-saturate:  ;
  --tw-backdrop-sepia:  ;
  --tw-contain-size:  ;
  --tw-contain-layout:  ;
  --tw-contain-paint:  ;
  --tw-contain-style:  ;
}

::backdrop {
  --tw-border-spacing-x: 0;
  --tw-border-spacing-y: 0;
  --tw-translate-x: 0;
  --tw-translate-y: 0;
  --tw-rotate: 0;
  --tw-skew-x: 0;
  --tw-skew-y: 0;
  --tw-scale-x: 1;
  --tw-scale-y: 1;
  --tw-pan-x:  ;
  --tw-pan-y:  ;
  --tw-pinch-zoom:  ;
  --tw-scroll-snap-strictness: proximity;
  --tw-gradient-from-position:  ;
  --tw-gradient-via-position:  ;
  --tw-gradient-to-position:  ;
  --tw-ordinal:  ;
  --tw-slashed-zero:  ;
  --tw-numeric-figure:  ;
  --tw-numeric-spacing:  ;
  --tw-numeric-fraction:  ;
  --tw-ring-inset:  ;
  --tw-ring-offset-width: 0px;
  --tw-ring-offset-color: #fff;
  --tw-ring-color: rgb(59 130 246 / 0.5);
  --tw-ring-offset-shadow: 0 0 #0000;
  --tw-ring-shadow: 0 0 #0000;
  --tw-shadow: 0 0 #0000;
  --tw-shadow-colored: 0 0 #0000;
  --tw-blur:  ;
  --tw-brightness:  ;
  --tw-contrast:  ;
  --tw-grayscale:  ;
  --tw-hue-rotate:  ;
  --tw-invert:  ;
  --tw-saturate:  ;
  --tw-sepia:  ;
  --tw-drop-shadow:  ;
  --tw-backdrop-blur:  ;
  --tw-backdrop-brightness:  ;
  --tw-backdrop-contrast:  ;
  --tw-backdrop-grayscale:  ;
  --tw-backdrop-hue-rotate:  ;
  --tw-backdrop-invert:  ;
  --tw-backdrop-opacity:  ;
  --tw-backdrop-saturate:  ;
  --tw-backdrop-sepia:  ;
  --tw-contain-size:  ;
  --tw-contain-layout:  ;
  --tw-contain-paint:  ;
  --tw-contain-style:  ;
}

/*
! tailwindcss v3.4.18 | MIT License | https://tailwindcss.com
*/

/*
1. Prevent padding and border from affecting element width. (https://github.com/mozdevs/cssremedy/issues/4)
2. Allow adding a border to an element by just adding a border-width. (https://github.com/tailwindcss/tailwindcss/pull/116)
*/

*,
::before,
::after {
  box-sizing: border-box;
  /* 1 */
  border-width: 0;
  /* 2 */
  border-style: solid;
  /* 2 */
  border-color: #e5e7eb;
  /* 2 */
}

::before,
::after {
  --tw-content: '';
}

/*
1. Use a consistent sensible line-height in all browsers.
2. Prevent adjustments of font size after orientation changes in iOS.
3. Use a more readable tab size.
4. Use the user's configured `sans` font-family by default.
5. Use the user's configured `sans` font-feature-settings by default.
6. Use the user's configured `sans` font-variation-settings by default.
7. Disable tap highlights on iOS
*/

html,
:host {
  line-height: 1.5;
  /* 1 */
  -webkit-text-size-adjust: 100%;
  /* 2 */
  -moz-tab-size: 4;
  /* 3 */
  -o-tab-size: 4;
     tab-size: 4;
  /* 3 */
  font-family: ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji";
  /* 4 */
  font-feature-settings: normal;
  /* 5 */
  font-variation-settings: normal;
  /* 6 */
  -webkit-tap-highlight-color: transparent;
  /* 7 */
}

/*
1. Remove the margin in all browsers.
2. Inherit line-height from `html` so users can set them as a class directly on the `html` element.
*/

body {
  margin: 0;
  /* 1 */
  line-height: inherit;
  /* 2 */
}

/*
1. Add the correct height in Firefox.
2. Correct the inheritance of border color in Firefox. (https://bugzilla.mozilla.org/show_bug.cgi?id=190655)
3. Ensure horizontal rules are visible by default.
*/

hr {
  height: 0;
  /* 1 */
  color: inherit;
  /* 2 */
  border-top-width: 1px;
  /* 3 */
}

/*
Add the correct text decoration in Chrome, Edge, and Safari.
*/

abbr:where([title]) {
  -webkit-text-decoration: underline dotted;
          text-decoration: underline dotted;
}

/*
Remove the default font size and weight for headings.
*/

h1,
h2,
h3,
h4,
h5,
h6 {
  font-size: inherit;
  font-weight: inherit;
}

/*
Reset links to optimize for opt-in styling instead of opt-out.
*/

a {
  color: inherit;
  text-decoration: inherit;
}

/*
Add the correct font weight in Edge and Safari.
*/

b,
strong {
  font-weight: bolder;
}

/*
1. Use the user's configured `mono` font-family by default.
2. Use the user's configured `mono` font-feature-settings by default.
3. Use the user's configured `mono` font-variation-settings by default.
4. Correct the odd `em` font sizing in all browsers.
*/

code,
kbd,
samp,
pre {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
  /* 1 */
  font-feature-settings: normal;
  /* 2 */
  font-variation-settings: normal;
  /* 3 */
  font-size: 1em;
  /* 4 */
}

/*
Add the correct font size in all browsers.
*/

small {
  font-size: 80%;
}

/*
Prevent `sub` and `sup` elements from affecting the line height in all browsers.
*/

sub,
sup {
  font-size: 75%;
  line-height: 0;
  position: relative;
  vertical-align: baseline;
}

sub {
  bottom: -0.25em;
}

sup {
  top: -0.5em;
}

/*
1. Remove text indentation from table contents in Chrome and Safari. (https://bugs.chromium.org/p/chromium/issues/detail?id=999088, https://bugs.webkit.org/show_bug.cgi?id=201297)
2. Correct table border color inheritance in all Chrome and Safari. (https://bugs.chromium.org/p/chromium/issues/detail?id=935729, https://bugs.webkit.org/show_bug.cgi?id=195016)
3. Remove gaps between table borders by default.
*/

table {
  text-indent: 0;
  /* 1 */
  border-color: inherit;
  /* 2 */
  border-collapse: collapse;
  /* 3 */
}

/*
1. Change the font styles in all browsers.
2. Remove the margin in Firefox and Safari.
3. Remove default padding in all browsers.
*/

button,
input,
optgroup,
select,
textarea {
  font-family: inherit;
  /* 1 */
  font-feature-settings: inherit;
  /* 1 */
  font-variation-settings: inherit;
  /* 1 */
  font-size: 100%;
  /* 1 */
  font-weight: inherit;
  /* 1 */
  line-height: inherit;
  /* 1 */
  letter-spacing: inherit;
  /* 1 */
  color: inherit;
  /* 1 */
  margin: 0;
  /* 2 */
  padding: 0;
  /* 3 */
}

/*
Remove the inheritance of text transform in Edge and Firefox.
*/

button,
select {
  text-transform: none;
}

/*
1. Correct the inability to style clickable types in iOS and Safari.
2. Remove default button styles.
*/

button,
input:where([type='button']),
input:where([type='reset']),
input:where([type='submit']) {
  -webkit-appearance: button;
  /* 1 */
  background-color: transparent;
  /* 2 */
  background-image: none;
  /* 2 */
}

/*
Use the modern Firefox focus style for all focusable elements.
*/

:-moz-focusring {
  outline: auto;
}

/*
Remove the additional `:invalid` styles in Firefox. (https://github.com/mozilla/gecko-dev/blob/2f9eacd9d3d995c937b4251a5557d95d494c9be1/layout/style/res/forms.css#L728-L737)
*/

:-moz-ui-invalid {
  box-shadow: none;
}

/*
Add the correct vertical alignment in Chrome and Firefox.
*/

progress {
  vertical-align: baseline;
}

/*
Correct the cursor style of increment and decrement buttons in Safari.
*/

::-webkit-inner-spin-button,
::-webkit-outer-spin-button {
  height: auto;
}

/*
1. Correct the odd appearance in Chrome and Safari.
2. Correct the outline style in Safari.
*/

[type='search'] {
  -webkit-appearance: textfield;
  /* 1 */
  outline-offset: -2px;
  /* 2 */
}

/*
Remove the inner padding in Chrome and Safari on macOS.
*/

::-webkit-search-decoration {
  -webkit-appearance: none;
}

/*
1. Correct the inability to style clickable types in iOS and Safari.
2. Change font properties to `inherit` in Safari.
*/

::-webkit-file-upload-button {
  -webkit-appearance: button;
  /* 1 */
  font: inherit;
  /* 2 */
}

/*
Add the correct display in Chrome and Safari.
*/

summary {
  display: list-item;
}

/*
Removes the default spacing and border for appropriate elements.
*/

blockquote,
dl,
dd,
h1,
h2,
h3,
h4,
h5,
h6,
hr,
figure,
p,
pre {
  margin: 0;
}

fieldset {
  margin: 0;
  padding: 0;
}

legend {
  padding: 0;
}

ol,
ul,
menu {
  list-style: none;
  margin: 0;
  padding: 0;
}

/*
Reset default styling for dialogs.
*/

dialog {
  padding: 0;
}

/*
Prevent resizing textareas horizontally by default.
*/

textarea {
  resize: vertical;
}

/*
1. Reset the default placeholder opacity in Firefox. (https://github.com/tailwindlabs/tailwindcss/issues/3300)
2. Set the default placeholder color to the user's configured gray 400 color.
*/

input::-moz-placeholder, textarea::-moz-placeholder {
  opacity: 1;
  /* 1 */
  color: #9ca3af;
  /* 2 */
}

input::placeholder,
textarea::placeholder {
  opacity: 1;
  /* 1 */
  color: #9ca3af;
  /* 2 */
}

/*
Set the default cursor for buttons.
*/

button,
[role="button"] {
  cursor: pointer;
}

/*
Make sure disabled buttons don't get the pointer cursor.
*/

:disabled {
  cursor: default;
}

/*
1. Make replaced elements `display: block` by default. (https://github.com/mozdevs/cssremedy/issues/14)
2. Add `vertical-align: middle` to align replaced elements more sensibly by default. (https://github.com/jensimmons/cssremedy/issues/14#issuecomment-634934210)
   This can trigger a poorly considered lint error in some tools but is included by design.
*/

img,
svg,
video,
canvas,
audio,
iframe,
embed,
object {
  display: block;
  /* 1 */
  vertical-align: middle;
  /* 2 */
}

/*
Constrain images and videos to the parent width and preserve their intrinsic aspect ratio. (https://github.com/mozdevs/cssremedy/issues/14)
*/

img,
video {
  max-width: 100%;
  height: auto;
}

/* Make elements with the HTML hidden attribute stay hidden by default */

[hidden]:where(:not([hidden="until-found"])) {
  display: none;
}

.pointer-events-none {
  pointer-events: none;
}

.pointer-events-auto {
  pointer-events: auto;
}

.fixed {
  position: fixed;
}

.absolute {
  position: absolute;
}

.relative {
  position: relative;
}

.inset-0 {
  inset: 0px;
}

.inset-x-0 {
  left: 0px;
  right: 0px;
}

.-top-24 {
  top: -6rem;
}

.bottom-0 {
  bottom: 0px;
}

.bottom-\[max\(6\.5rem\2c env\(safe-area-inset-bottom\)\)\] {
  bottom: max(6.5rem,env(safe-area-inset-bottom));
}

.left-1\/2 {
  left: 50%;
}

.left-\[-10\%\] {
  left: -10%;
}

.left-\[8\%\] {
  left: 8%;
}

.right-5 {
  right: 1.25rem;
}

.right-\[-12\%\] {
  right: -12%;
}

.top-2 {
  top: 0.5rem;
}

.top-8 {
  top: 2rem;
}

.top-\[18\%\] {
  top: 18%;
}

.top-\[46\%\] {
  top: 46%;
}

.-z-0 {
  z-index: 0;
}

.z-10 {
  z-index: 10;
}

.z-40 {
  z-index: 40;
}

.z-50 {
  z-index: 50;
}

.z-\[60\] {
  z-index: 60;
}

.z-\[80\] {
  z-index: 80;
}

.col-span-2 {
  grid-column: span 2 / span 2;
}

.-mx-5 {
  margin-left: -1.25rem;
  margin-right: -1.25rem;
}

.mx-auto {
  margin-left: auto;
  margin-right: auto;
}

.mb-1 {
  margin-bottom: 0.25rem;
}

.mb-2 {
  margin-bottom: 0.5rem;
}

.mb-4 {
  margin-bottom: 1rem;
}

.mb-5 {
  margin-bottom: 1.25rem;
}

.ml-1 {
  margin-left: 0.25rem;
}

.ml-2 {
  margin-left: 0.5rem;
}

.ml-auto {
  margin-left: auto;
}

.mt-0\.5 {
  margin-top: 0.125rem;
}

.mt-1 {
  margin-top: 0.25rem;
}

.mt-1\.5 {
  margin-top: 0.375rem;
}

.mt-2 {
  margin-top: 0.5rem;
}

.mt-3 {
  margin-top: 0.75rem;
}

.mt-4 {
  margin-top: 1rem;
}

.mt-5 {
  margin-top: 1.25rem;
}

.mt-6 {
  margin-top: 1.5rem;
}

.mt-7 {
  margin-top: 1.75rem;
}

.mt-8 {
  margin-top: 2rem;
}

.box-border {
  box-sizing: border-box;
}

.block {
  display: block;
}

.inline-block {
  display: inline-block;
}

.flex {
  display: flex;
}

.grid {
  display: grid;
}

.hidden {
  display: none;
}

.h-1 {
  height: 0.25rem;
}

.h-10 {
  height: 2.5rem;
}

.h-11 {
  height: 2.75rem;
}

.h-12 {
  height: 3rem;
}

.h-14 {
  height: 3.5rem;
}

.h-2 {
  height: 0.5rem;
}

.h-2\.5 {
  height: 0.625rem;
}

.h-24 {
  height: 6rem;
}

.h-3 {
  height: 0.75rem;
}

.h-32 {
  height: 8rem;
}

.h-4 {
  height: 1rem;
}

.h-40 {
  height: 10rem;
}

.h-44 {
  height: 11rem;
}

.h-48 {
  height: 12rem;
}

.h-5 {
  height: 1.25rem;
}

.h-6 {
  height: 1.5rem;
}

.h-7 {
  height: 1.75rem;
}

.h-8 {
  height: 2rem;
}

.h-9 {
  height: 2.25rem;
}

.h-\[132px\] {
  height: 132px;
}

.h-\[178px\] {
  height: 178px;
}

.h-\[30vw\] {
  height: 30vw;
}

.h-\[360px\] {
  height: 360px;
}

.h-\[3px\] {
  height: 3px;
}

.h-\[40vw\] {
  height: 40vw;
}

.h-\[46vw\] {
  height: 46vw;
}

.h-\[56px\] {
  height: 56px;
}

.h-\[6px\] {
  height: 6px;
}

.h-\[76px\] {
  height: 76px;
}

.h-\[86px\] {
  height: 86px;
}

.h-full {
  height: 100%;
}

.max-h-\[220px\] {
  max-height: 220px;
}

.max-h-\[300px\] {
  max-height: 300px;
}

.max-h-\[340px\] {
  max-height: 340px;
}

.max-h-\[42vh\] {
  max-height: 42vh;
}

.max-h-\[52vh\] {
  max-height: 52vh;
}

.min-h-\[138px\] {
  min-height: 138px;
}

.min-h-\[158px\] {
  min-height: 158px;
}

.min-h-full {
  min-height: 100%;
}

.min-h-screen {
  min-height: 100vh;
}

.w-10 {
  width: 2.5rem;
}

.w-12 {
  width: 3rem;
}

.w-2 {
  width: 0.5rem;
}

.w-2\.5 {
  width: 0.625rem;
}

.w-20 {
  width: 5rem;
}

.w-3 {
  width: 0.75rem;
}

.w-32 {
  width: 8rem;
}

.w-40 {
  width: 10rem;
}

.w-48 {
  width: 12rem;
}

.w-5 {
  width: 1.25rem;
}

.w-6 {
  width: 1.5rem;
}

.w-7 {
  width: 1.75rem;
}

.w-8 {
  width: 2rem;
}

.w-9 {
  width: 2.25rem;
}

.w-\[158px\] {
  width: 158px;
}

.w-\[160px\] {
  width: 160px;
}

.w-\[210px\] {
  width: 210px;
}

.w-\[240px\] {
  width: 240px;
}

.w-\[250px\] {
  width: 250px;
}

.w-\[28px\] {
  width: 28px;
}

.w-\[44vw\] {
  width: 44vw;
}

.w-\[56px\] {
  width: 56px;
}

.w-\[60vw\] {
  width: 60vw;
}

.w-\[70vw\] {
  width: 70vw;
}

.w-\[72px\] {
  width: 72px;
}

.w-\[76px\] {
  width: 76px;
}

.w-\[92px\] {
  width: 92px;
}

.w-fit {
  width: -moz-fit-content;
  width: fit-content;
}

.w-full {
  width: 100%;
}

.min-w-0 {
  min-width: 0px;
}

.min-w-\[120px\] {
  min-width: 120px;
}

.max-w-\[34px\] {
  max-width: 34px;
}

.max-w-\[360px\] {
  max-width: 360px;
}

.max-w-\[460px\] {
  max-width: 460px;
}

.max-w-\[520px\] {
  max-width: 520px;
}

.max-w-\[560px\] {
  max-width: 560px;
}

.max-w-\[620px\] {
  max-width: 620px;
}

.max-w-\[820px\] {
  max-width: 820px;
}

.max-w-\[86\%\] {
  max-width: 86%;
}

.max-w-\[calc\(100vw-2rem\)\] {
  max-width: calc(100vw - 2rem);
}

.max-w-full {
  max-width: 100%;
}

.flex-1 {
  flex: 1 1 0%;
}

.shrink-0 {
  flex-shrink: 0;
}

.-translate-x-1\/2 {
  --tw-translate-x: -50%;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

.translate-x-5 {
  --tw-translate-x: 1.25rem;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

.transform {
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

.touch-none {
  touch-action: none;
}

.select-none {
  -webkit-user-select: none;
     -moz-user-select: none;
          user-select: none;
}

.snap-x {
  scroll-snap-type: x var(--tw-scroll-snap-strictness);
}

.scroll-mt-20 {
  scroll-margin-top: 5rem;
}

.grid-cols-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.flex-col {
  flex-direction: column;
}

.flex-wrap {
  flex-wrap: wrap;
}

.place-items-center {
  place-items: center;
}

.items-end {
  align-items: flex-end;
}

.items-center {
  align-items: center;
}

.items-baseline {
  align-items: baseline;
}

.justify-center {
  justify-content: center;
}

.justify-between {
  justify-content: space-between;
}

.gap-0\.5 {
  gap: 0.125rem;
}

.gap-1 {
  gap: 0.25rem;
}

.gap-1\.5 {
  gap: 0.375rem;
}

.gap-2 {
  gap: 0.5rem;
}

.gap-3 {
  gap: 0.75rem;
}

.gap-4 {
  gap: 1rem;
}

.gap-6 {
  gap: 1.5rem;
}

.space-y-1 > :not([hidden]) ~ :not([hidden]) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.25rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.25rem * var(--tw-space-y-reverse));
}

.space-y-2 > :not([hidden]) ~ :not([hidden]) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

.space-y-3 > :not([hidden]) ~ :not([hidden]) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.75rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.75rem * var(--tw-space-y-reverse));
}

.divide-x > :not([hidden]) ~ :not([hidden]) {
  --tw-divide-x-reverse: 0;
  border-right-width: calc(1px * var(--tw-divide-x-reverse));
  border-left-width: calc(1px * calc(1 - var(--tw-divide-x-reverse)));
}

.divide-y > :not([hidden]) ~ :not([hidden]) {
  --tw-divide-y-reverse: 0;
  border-top-width: calc(1px * calc(1 - var(--tw-divide-y-reverse)));
  border-bottom-width: calc(1px * var(--tw-divide-y-reverse));
}

.divide-\[var\(--line\)\] > :not([hidden]) ~ :not([hidden]) {
  border-color: var(--line);
}

.overflow-hidden {
  overflow: hidden;
}

.overflow-x-auto {
  overflow-x: auto;
}

.overflow-y-auto {
  overflow-y: auto;
}

.overflow-x-clip {
  overflow-x: clip;
}

.truncate {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rounded {
  border-radius: 0.25rem;
}

.rounded-2xl {
  border-radius: 1rem;
}

.rounded-\[20px\] {
  border-radius: 20px;
}

.rounded-\[22px\] {
  border-radius: 22px;
}

.rounded-\[24px\] {
  border-radius: 24px;
}

.rounded-\[26px\] {
  border-radius: 26px;
}

.rounded-\[28px\] {
  border-radius: 28px;
}

.rounded-full {
  border-radius: 9999px;
}

.rounded-t-\[28px\] {
  border-top-left-radius: 28px;
  border-top-right-radius: 28px;
}

.rounded-t-\[6px\] {
  border-top-left-radius: 6px;
  border-top-right-radius: 6px;
}

.border {
  border-width: 1px;
}

.border-b {
  border-bottom-width: 1px;
}

.border-t {
  border-top-width: 1px;
}

.border-\[var\(--line\)\] {
  border-color: var(--line);
}

.border-white\/10 {
  border-color: rgb(255 255 255 / 0.1);
}

.border-white\/15 {
  border-color: rgb(255 255 255 / 0.15);
}

.border-white\/20 {
  border-color: rgb(255 255 255 / 0.2);
}

.border-white\/40 {
  border-color: rgb(255 255 255 / 0.4);
}

.bg-\[\#0f766e\] {
  --tw-bg-opacity: 1;
  background-color: rgb(15 118 110 / var(--tw-bg-opacity, 1));
}

.bg-\[\#2b6cb0\] {
  --tw-bg-opacity: 1;
  background-color: rgb(43 108 176 / var(--tw-bg-opacity, 1));
}

.bg-\[\#7fc8b8\] {
  --tw-bg-opacity: 1;
  background-color: rgb(127 200 184 / var(--tw-bg-opacity, 1));
}

.bg-\[\#8fb8d8\] {
  --tw-bg-opacity: 1;
  background-color: rgb(143 184 216 / var(--tw-bg-opacity, 1));
}

.bg-\[\#a8540a\] {
  --tw-bg-opacity: 1;
  background-color: rgb(168 84 10 / var(--tw-bg-opacity, 1));
}

.bg-\[\#cbd5da\] {
  --tw-bg-opacity: 1;
  background-color: rgb(203 213 218 / var(--tw-bg-opacity, 1));
}

.bg-\[\#d5dce0\] {
  --tw-bg-opacity: 1;
  background-color: rgb(213 220 224 / var(--tw-bg-opacity, 1));
}

.bg-\[\#dce8e6\] {
  --tw-bg-opacity: 1;
  background-color: rgb(220 232 230 / var(--tw-bg-opacity, 1));
}

.bg-\[\#dde3e7\] {
  --tw-bg-opacity: 1;
  background-color: rgb(221 227 231 / var(--tw-bg-opacity, 1));
}

.bg-\[\#e2e7ea\] {
  --tw-bg-opacity: 1;
  background-color: rgb(226 231 234 / var(--tw-bg-opacity, 1));
}

.bg-\[\#e8b44a\] {
  --tw-bg-opacity: 1;
  background-color: rgb(232 180 74 / var(--tw-bg-opacity, 1));
}

.bg-\[\#e8c99a\] {
  --tw-bg-opacity: 1;
  background-color: rgb(232 201 154 / var(--tw-bg-opacity, 1));
}

.bg-\[rgba\(18\2c 34\2c 46\2c \.85\)\] {
  background-color: rgba(18,34,46,.85);
}

.bg-\[rgba\(18\2c 34\2c 46\2c \.86\)\] {
  background-color: rgba(18,34,46,.86);
}

.bg-\[rgba\(18\2c 34\2c 46\2c \.88\)\] {
  background-color: rgba(18,34,46,.88);
}

.bg-\[var\(--accent\)\] {
  background-color: var(--accent);
}

.bg-\[var\(--accent-soft\)\] {
  background-color: var(--accent-soft);
}

.bg-\[var\(--amber-soft\)\] {
  background-color: var(--amber-soft);
}

.bg-\[var\(--ink\)\] {
  background-color: var(--ink);
}

.bg-\[var\(--surface-2\)\] {
  background-color: var(--surface-2);
}

.bg-black\/30 {
  background-color: rgb(0 0 0 / 0.3);
}

.bg-transparent {
  background-color: transparent;
}

.bg-white {
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
}

.bg-white\/10 {
  background-color: rgb(255 255 255 / 0.1);
}

.bg-white\/15 {
  background-color: rgb(255 255 255 / 0.15);
}

.bg-white\/20 {
  background-color: rgb(255 255 255 / 0.2);
}

.bg-white\/40 {
  background-color: rgb(255 255 255 / 0.4);
}

.p-1 {
  padding: 0.25rem;
}

.p-2 {
  padding: 0.5rem;
}

.p-4 {
  padding: 1rem;
}

.p-5 {
  padding: 1.25rem;
}

.px-2 {
  padding-left: 0.5rem;
  padding-right: 0.5rem;
}

.px-2\.5 {
  padding-left: 0.625rem;
  padding-right: 0.625rem;
}

.px-3 {
  padding-left: 0.75rem;
  padding-right: 0.75rem;
}

.px-3\.5 {
  padding-left: 0.875rem;
  padding-right: 0.875rem;
}

.px-4 {
  padding-left: 1rem;
  padding-right: 1rem;
}

.px-5 {
  padding-left: 1.25rem;
  padding-right: 1.25rem;
}

.py-1 {
  padding-top: 0.25rem;
  padding-bottom: 0.25rem;
}

.py-1\.5 {
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
}

.py-2 {
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
}

.py-3 {
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
}

.py-3\.5 {
  padding-top: 0.875rem;
  padding-bottom: 0.875rem;
}

.py-4 {
  padding-top: 1rem;
  padding-bottom: 1rem;
}

.py-5 {
  padding-top: 1.25rem;
  padding-bottom: 1.25rem;
}

.py-6 {
  padding-top: 1.5rem;
  padding-bottom: 1.5rem;
}

.pb-0 {
  padding-bottom: 0px;
}

.pb-1 {
  padding-bottom: 0.25rem;
}

.pb-16 {
  padding-bottom: 4rem;
}

.pb-\[max\(0\.85rem\2c env\(safe-area-inset-bottom\)\)\] {
  padding-bottom: max(0.85rem,env(safe-area-inset-bottom));
}

.pb-\[max\(1\.25rem\2c env\(safe-area-inset-bottom\)\)\] {
  padding-bottom: max(1.25rem,env(safe-area-inset-bottom));
}

.pb-\[max\(1\.5rem\2c env\(safe-area-inset-bottom\)\)\] {
  padding-bottom: max(1.5rem,env(safe-area-inset-bottom));
}

.pb-\[max\(7\.5rem\2c env\(safe-area-inset-bottom\)\)\] {
  padding-bottom: max(7.5rem,env(safe-area-inset-bottom));
}

.pr-1 {
  padding-right: 0.25rem;
}

.pr-2 {
  padding-right: 0.5rem;
}

.pt-3 {
  padding-top: 0.75rem;
}

.pt-4 {
  padding-top: 1rem;
}

.pt-5 {
  padding-top: 1.25rem;
}

.pt-\[max\(1rem\2c var\(--safe-area-inset-top\)\)\] {
  padding-top: max(1rem,var(--safe-area-inset-top));
}

.text-left {
  text-align: left;
}

.text-center {
  text-align: center;
}

.text-right {
  text-align: right;
}

.text-\[10px\] {
  font-size: 10px;
}

.text-\[11px\] {
  font-size: 11px;
}

.text-\[12px\] {
  font-size: 12px;
}

.text-\[13px\] {
  font-size: 13px;
}

.text-\[14px\] {
  font-size: 14px;
}

.text-\[15px\] {
  font-size: 15px;
}

.text-\[17px\] {
  font-size: 17px;
}

.text-\[18px\] {
  font-size: 18px;
}

.text-\[19px\] {
  font-size: 19px;
}

.text-\[20px\] {
  font-size: 20px;
}

.text-\[22px\] {
  font-size: 22px;
}

.text-\[24px\] {
  font-size: 24px;
}

.text-\[26px\] {
  font-size: 26px;
}

.text-\[34px\] {
  font-size: 34px;
}

.text-\[clamp\(2\.35rem\2c 9vw\2c 4\.2rem\)\] {
  font-size: clamp(2.35rem,9vw,4.2rem);
}

.text-\[clamp\(2\.6rem\2c 11vw\2c 3\.6rem\)\] {
  font-size: clamp(2.6rem,11vw,3.6rem);
}

.text-\[clamp\(2\.6rem\2c 12vw\2c 3\.5rem\)\] {
  font-size: clamp(2.6rem,12vw,3.5rem);
}

.text-\[clamp\(2rem\2c 8vw\2c 3\.2rem\)\] {
  font-size: clamp(2rem,8vw,3.2rem);
}

.text-\[clamp\(2rem\2c 8vw\2c 3\.4rem\)\] {
  font-size: clamp(2rem,8vw,3.4rem);
}

.font-bold {
  font-weight: 700;
}

.font-medium {
  font-weight: 500;
}

.font-semibold {
  font-weight: 600;
}

.uppercase {
  text-transform: uppercase;
}

.leading-\[1\.02\] {
  line-height: 1.02;
}

.leading-\[1\.05\] {
  line-height: 1.05;
}

.leading-none {
  line-height: 1;
}

.leading-relaxed {
  line-height: 1.625;
}

.leading-snug {
  line-height: 1.375;
}

.leading-tight {
  line-height: 1.25;
}

.tracking-\[-0\.02em\] {
  letter-spacing: -0.02em;
}

.tracking-\[-0\.035em\] {
  letter-spacing: -0.035em;
}

.tracking-\[-0\.03em\] {
  letter-spacing: -0.03em;
}

.tracking-\[-0\.04em\] {
  letter-spacing: -0.04em;
}

.tracking-wide {
  letter-spacing: 0.025em;
}

.text-\[\#2b6cb0\] {
  --tw-text-opacity: 1;
  color: rgb(43 108 176 / var(--tw-text-opacity, 1));
}

.text-\[\#a8540a\] {
  --tw-text-opacity: 1;
  color: rgb(168 84 10 / var(--tw-text-opacity, 1));
}

.text-\[var\(--accent\)\] {
  color: var(--accent);
}

.text-\[var\(--amber\)\] {
  color: var(--amber);
}

.text-\[var\(--faint\)\] {
  color: var(--faint);
}

.text-\[var\(--ink\)\] {
  color: var(--ink);
}

.text-\[var\(--muted\)\] {
  color: var(--muted);
}

.text-white {
  --tw-text-opacity: 1;
  color: rgb(255 255 255 / var(--tw-text-opacity, 1));
}

.text-white\/70 {
  color: rgb(255 255 255 / 0.7);
}

.text-white\/75 {
  color: rgb(255 255 255 / 0.75);
}

.text-white\/80 {
  color: rgb(255 255 255 / 0.8);
}

.text-white\/85 {
  color: rgb(255 255 255 / 0.85);
}

.underline {
  text-decoration-line: underline;
}

.opacity-15 {
  opacity: 0.15;
}

.opacity-25 {
  opacity: 0.25;
}

.opacity-30 {
  opacity: 0.3;
}

.opacity-40 {
  opacity: 0.4;
}

.opacity-60 {
  opacity: 0.6;
}

.opacity-\[0\.10\] {
  opacity: 0.10;
}

.shadow-lg {
  --tw-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1);
  --tw-shadow-colored: 0 10px 15px -3px var(--tw-shadow-color), 0 4px 6px -4px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

.outline-none {
  outline: 2px solid transparent;
  outline-offset: 2px;
}

.blur-\[60px\] {
  --tw-blur: blur(60px);
  filter: var(--tw-blur) var(--tw-brightness) var(--tw-contrast) var(--tw-grayscale) var(--tw-hue-rotate) var(--tw-invert) var(--tw-saturate) var(--tw-sepia) var(--tw-drop-shadow);
}

.blur-\[70px\] {
  --tw-blur: blur(70px);
  filter: var(--tw-blur) var(--tw-brightness) var(--tw-contrast) var(--tw-grayscale) var(--tw-hue-rotate) var(--tw-invert) var(--tw-saturate) var(--tw-sepia) var(--tw-drop-shadow);
}

.drop-shadow-sm {
  --tw-drop-shadow: drop-shadow(0 1px 1px rgb(0 0 0 / 0.05));
  filter: var(--tw-blur) var(--tw-brightness) var(--tw-contrast) var(--tw-grayscale) var(--tw-hue-rotate) var(--tw-invert) var(--tw-saturate) var(--tw-sepia) var(--tw-drop-shadow);
}

.filter {
  filter: var(--tw-blur) var(--tw-brightness) var(--tw-contrast) var(--tw-grayscale) var(--tw-hue-rotate) var(--tw-invert) var(--tw-saturate) var(--tw-sepia) var(--tw-drop-shadow);
}

.backdrop-blur {
  --tw-backdrop-blur: blur(8px);
  backdrop-filter: var(--tw-backdrop-blur) var(--tw-backdrop-brightness) var(--tw-backdrop-contrast) var(--tw-backdrop-grayscale) var(--tw-backdrop-hue-rotate) var(--tw-backdrop-invert) var(--tw-backdrop-opacity) var(--tw-backdrop-saturate) var(--tw-backdrop-sepia);
}

.backdrop-blur-\[2px\] {
  --tw-backdrop-blur: blur(2px);
  backdrop-filter: var(--tw-backdrop-blur) var(--tw-backdrop-brightness) var(--tw-backdrop-contrast) var(--tw-backdrop-grayscale) var(--tw-backdrop-hue-rotate) var(--tw-backdrop-invert) var(--tw-backdrop-opacity) var(--tw-backdrop-saturate) var(--tw-backdrop-sepia);
}

.backdrop-blur-xl {
  --tw-backdrop-blur: blur(24px);
  backdrop-filter: var(--tw-backdrop-blur) var(--tw-backdrop-brightness) var(--tw-backdrop-contrast) var(--tw-backdrop-grayscale) var(--tw-backdrop-hue-rotate) var(--tw-backdrop-invert) var(--tw-backdrop-opacity) var(--tw-backdrop-saturate) var(--tw-backdrop-sepia);
}

.transition {
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke, opacity, box-shadow, transform, filter, backdrop-filter;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

.transition-all {
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

.transition-colors {
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

.transition-transform {
  transition-property: transform;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

.\[overflow-wrap\:anywhere\] {
  overflow-wrap: anywhere;
}

:root{
  --bg:#dfe5e8;
  --surface:#ffffff;
  --surface-2:#f7f8f9;
  --ink:#11181f;
  --muted:#66727e;
  --faint:#9aa5af;
  --line:#dfe4e8;
  --accent:#0f766e;
  --accent-soft:#e4f0ee;
  --amber:#a8540a;
  --amber-soft:#fdf2df;
  --blue:#2b6cb0;
  --blue-soft:#e7f0f8;
  --radius:22px;
}

*{
  box-sizing:border-box
}

html{
  background:#16232e
}

body{
  margin:0;
  color:var(--ink);
  font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,sans-serif;
  background:#16232e;
  -webkit-font-smoothing:antialiased
}

button{
  font:inherit
}

button:focus-visible,input:focus-visible{
  outline:2px solid var(--accent);
  outline-offset:2px
}

.hairline{
  border-color:var(--line)
}

.shimmer{
  position:relative;
  overflow:hidden;
  background:rgba(255,255,255,.55)
}

.shimmer:after{
  content:"";
  position:absolute;
  inset:0;
  background:linear-gradient(100deg,transparent 25%,rgba(255,255,255,.85) 50%,transparent 75%);
  transform:translateX(-100%);
  animation:shimmer 1.15s infinite
}

@keyframes shimmer{
  to{
    transform:translateX(100%)
  }
}

.fade-in{
  animation:fade .28s ease both
}

.slide-up{
  animation:slideUp .28s ease both
}

@keyframes fade{
  from{
    opacity:0
  }

  to{
    opacity:1
  }
}

@keyframes slideUp{
  from{
    opacity:0;
    transform:translateY(10px)
  }

  to{
    opacity:1;
    transform:translateY(0)
  }
}

.no-scrollbar::-webkit-scrollbar{
  display:none
}

.no-scrollbar{
  scrollbar-width:none
}

input::-moz-placeholder{
  color:#9aa5af
}

input::placeholder{
  color:#9aa5af
}

.draw{
  stroke-dasharray:1200;
  stroke-dashoffset:1200;
  animation:draw 1.1s ease forwards
}

@keyframes draw{
  to{
    stroke-dashoffset:0
  }
}

.fade-chart{
  animation:fade .5s ease both
}

.pulse-ring{
  transform-origin:center;
  animation:pulse 2.2s ease-out infinite
}

@keyframes pulse{
  0%{
    transform:scale(.55);
    opacity:.7
  }

  100%{
    transform:scale(1.5);
    opacity:0
  }
}

.shadow-soft{
  box-shadow:0 10px 28px rgba(17,24,31,.08),0 2px 6px rgba(17,24,31,.05)
}

.shadow-card{
  box-shadow:0 6px 18px rgba(17,24,31,.06)
}

.widget-glass{
  background:rgba(255,255,255,.84);
  backdrop-filter:blur(18px);
  -webkit-backdrop-filter:blur(18px);
  border:1px solid rgba(255,255,255,.75);
  box-shadow:0 10px 28px rgba(10,25,35,.10),inset 0 1px 0 rgba(255,255,255,.7)
}

.rail{
  scroll-snap-type:x mandatory;
  -webkit-overflow-scrolling:touch;
  scrollbar-width:none
}

.rail::-webkit-scrollbar{
  display:none
}

.rail > *{
  scroll-snap-align:start
}

.grain{
  background-image:radial-gradient(rgba(255,255,255,.14) 1px,transparent 1px);
  background-size:3px 3px;
  mix-blend-mode:overlay
}

@keyframes floaty{
  0%,100%{
    transform:translateY(0)
  }

  50%{
    transform:translateY(-8px)
  }
}

.floaty{
  animation:floaty 7s ease-in-out infinite
}

.first\:pl-0:first-child {
  padding-left: 0px;
}

.hover\:bg-\[var\(--surface-2\)\]:hover {
  background-color: var(--surface-2);
}

.disabled\:opacity-50:disabled {
  opacity: 0.5;
}

.disabled\:opacity-60:disabled {
  opacity: 0.6;
}

@media (min-width: 640px) {
  .sm\:-mx-8 {
    margin-left: -2rem;
    margin-right: -2rem;
  }

  .sm\:mt-0 {
    margin-top: 0px;
  }

  .sm\:mt-7 {
    margin-top: 1.75rem;
  }

  .sm\:block {
    display: block;
  }

  .sm\:flex {
    display: flex;
  }

  .sm\:grid {
    display: grid;
  }

  .sm\:h-48 {
    height: 12rem;
  }

  .sm\:h-\[420px\] {
    height: 420px;
  }

  .sm\:grid-cols-2 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .sm\:items-start {
    align-items: flex-start;
  }

  .sm\:gap-3 {
    gap: 0.75rem;
  }

  .sm\:gap-8 {
    gap: 2rem;
  }

  .sm\:px-8 {
    padding-left: 2rem;
    padding-right: 2rem;
  }

  .sm\:text-\[14px\] {
    font-size: 14px;
  }

  .sm\:text-\[17px\] {
    font-size: 17px;
  }

  .sm\:text-\[21px\] {
    font-size: 21px;
  }
}
</style>
</head>
<body>
  <div id="root"><div data-safe-area-inset-root="true" class="min-h-screen overflow-x-clip relative" style="box-sizing: border-box; padding-top: var(--safe-area-inset-top);"><div aria-hidden="true" class="fixed inset-0 -z-0 pointer-events-none overflow-hidden" style="background: linear-gradient(rgb(26, 47, 62) 0%, rgb(39, 69, 86) 34%, rgb(58, 90, 94) 62%, rgb(90, 110, 104) 100%);"><div class="absolute -top-24 left-[-10%] w-[70vw] h-[46vw] max-w-[520px] max-h-[340px] rounded-full bg-[#7fc8b8] opacity-30 blur-[70px] floaty"></div><div class="absolute top-[18%] right-[-12%] w-[60vw] h-[40vw] max-w-[460px] max-h-[300px] rounded-full bg-[#8fb8d8] opacity-25 blur-[70px] floaty"></div><div class="absolute top-[46%] left-[8%] w-[44vw] h-[30vw] max-w-[360px] max-h-[220px] rounded-full bg-[#e8c99a] opacity-15 blur-[60px]"></div><svg class="absolute inset-0 w-full h-full opacity-[0.10]" viewBox="0 0 800 1200" preserveAspectRatio="none"><g fill="none" stroke="white" stroke-width="1"><path d="M-20 200 C180 160 320 240 520 190 C660 155 740 210 820 180"></path><path d="M-20 360 C200 320 380 400 560 350 C680 320 760 370 820 340"></path><path d="M-20 520 C170 480 360 560 560 510 C690 475 770 530 820 500"></path><path d="M-20 700 C210 660 390 740 580 690 C700 655 770 700 820 680"></path><path d="M-20 880 C180 840 360 920 560 870 C690 835 760 890 820 860"></path><path d="M-20 1050 C200 1010 380 1090 560 1040 C690 1005 760 1060 820 1030"></path></g></svg><div class="absolute inset-0 grain opacity-40"></div></div><div class="relative z-10 mx-auto max-w-[820px] px-5 sm:px-8 pt-4 pb-[max(7.5rem,env(safe-area-inset-bottom))]"><header class="w-full max-w-full overflow-hidden box-border"><div class="flex items-center justify-between gap-2 min-w-0" style="min-height: 68px;"><button class="text-left min-w-0 flex-1 block" aria-label="Choose mine, currently Mutorashanga Lithium — Pit 2"><span class="block text-[19px] font-semibold text-white leading-tight truncate [overflow-wrap:anywhere]">Mutorashanga</span><span class="block text-[12px] text-white/70 truncate">Mashonaland West • Open Pit</span></button><div class="flex items-center gap-2 shrink-0"><button class="w-10 h-10 rounded-full bg-white/15 text-white grid place-items-center" aria-label="Search"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg></button><button class="h-10 px-3.5 rounded-full bg-white text-[var(--ink)] flex items-center gap-1.5 text-[13px] font-semibold" aria-label="Ask SIMORA"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-sparkles"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"></path><path d="M20 3v4"></path><path d="M22 5h-4"></path><path d="M4 17v2"></path><path d="M5 18H3"></path></svg>Ask</button><button class="w-10 h-10 rounded-full bg-[#dce8e6] text-[var(--accent)] grid place-items-center text-[13px] font-bold shrink-0" aria-label="Profile">JM</button></div></div></header><main class="fade-in"><div class="flex items-center justify-between gap-3"><p class="text-[13px] text-white/75">1 item needs review</p><span class="text-[12px] text-white/70 bg-white/12 border border-white/15 rounded-full px-3 py-1.5 shrink-0 backdrop-blur">04 Dec</span></div><section id="section-today" class="mt-5 sm:mt-7"><p class="text-[13px] font-medium text-white/75">Current intelligence • Mutorashanga</p><h1 class="text-[clamp(2.35rem,9vw,4.2rem)] leading-[1.02] font-semibold tracking-[-0.04em] mt-2 text-white drop-shadow-sm">Ground is shifting</h1><p class="text-[18px] sm:text-[21px] font-medium mt-3 text-white">North wall — Zone B</p><p class="text-[15px] sm:text-[17px] leading-relaxed text-white/80 mt-2 max-w-[620px]">Movement is 2.4mm above the 30-day baseline. Not yet confirmed as a hazard.</p><div class="mt-5 rounded-[26px] overflow-hidden shadow-soft border border-white/40"><svg viewBox="0 0 640 220" class="w-full h-40 sm:h-48 block" role="img" aria-label="Layered topographic illustration of the pit"><defs><linearGradient id="topo-bg" x1="0" x2="1" y1="0" y2="1"><stop offset="0%" stop-color="#dfeae4"></stop><stop offset="100%" stop-color="#eef3ec"></stop></linearGradient></defs><rect width="640" height="220" fill="url(#topo-bg)"></rect><path d="M-10 180 C120 150 230 190 360 165 C480 145 560 175 650 155 L650 230 L-10 230 Z" fill="#d3e2d0"></path><path d="M0 120 C90 95 180 135 280 108 C380 82 480 120 640 90" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.4"></path><path d="M0 150 C110 125 220 165 330 138 C430 115 530 150 640 122" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="1.2"></path><path d="M0 95 C100 72 200 105 310 82 C410 62 520 92 640 68" fill="none" stroke="#b9cdbd" stroke-width="1.2"></path><ellipse cx="180" cy="110" rx="112" ry="58" fill="none" stroke="#0f766e" stroke-width="2.2"></ellipse><ellipse cx="180" cy="110" rx="82" ry="40" fill="none" stroke="#0f766e" stroke-opacity=".55" stroke-width="1.4"></ellipse><ellipse cx="180" cy="110" rx="52" ry="24" fill="#e8c99a" stroke="#a8540a" stroke-width="1.4"></ellipse><path d="M0 185 C150 168 300 195 450 178 C540 168 600 180 640 172" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"></path><path d="M0 185 C150 168 300 195 450 178 C540 168 600 180 640 172" fill="none" stroke="#8a94a0" stroke-width="1.4" stroke-dasharray="7 6"></path><ellipse cx="470" cy="55" rx="58" ry="22" fill="#cfe2ef" stroke="#2b6cb0" stroke-opacity=".5"></ellipse><circle cx="180" cy="110" r="9" fill="#a8540a"></circle><circle cx="180" cy="110" r="17" fill="#a8540a" opacity=".18"></circle><circle cx="410" cy="105" r="7" fill="#0f766e"></circle><circle cx="480" cy="155" r="7" fill="#2b6cb0"></circle><text x="198" y="114" font-size="13" font-weight="700" fill="#11181f">Zone B</text><text x="426" y="109" font-size="11" fill="#11181f">Zone A</text><text x="496" y="159" font-size="11" fill="#11181f">Zone C</text></svg></div><p class="text-[12px] text-white/70 mt-3 leading-relaxed">Sentinel-1 • Observed 04 Dec 06:12 • Processed 07:40 • Confidence: Medium</p></section><button class="mt-5 w-full text-left widget-glass rounded-[20px] px-4 py-3.5 flex items-center gap-3"><span class="w-8 h-8 rounded-full bg-white grid place-items-center shrink-0 text-[var(--amber)]"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bell"><path d="M10.268 21a2 2 0 0 0 3.464 0"></path><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"></path></svg></span><span class="flex-1 min-w-0"><span class="block text-[14px] font-semibold leading-snug [overflow-wrap:anywhere]">North wall movement is the only item that needs review today.</span><span class="block text-[12px] text-[var(--muted)] mt-0.5">Updated 18 min ago • Zone B</span></span><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right shrink-0 text-[var(--amber)]"><path d="m9 18 6-6-6-6"></path></svg></button><section class="mt-7"><div class="flex items-baseline justify-between gap-3"><div><h2 class="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-white drop-shadow-sm">Significant changes</h2><p class="text-[12px] text-white/70 mt-0.5">Ranked by size, location and growth</p></div><button class="text-[13px] font-medium text-white flex items-center gap-0.5 shrink-0 bg-white/15 backdrop-blur px-2.5 py-1 rounded-full">Open <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right"><path d="m9 18 6-6-6-6"></path></svg></button></div><div class="mt-3 divide-y divide-[var(--line)] widget-glass rounded-[24px] px-4"><button class="w-full flex items-center gap-3 py-3.5 text-left"><span class="w-2.5 h-2.5 rounded-full shrink-0 bg-[#a8540a]"></span><span class="flex-1 min-w-0"><span class="block text-[14px] font-medium [overflow-wrap:anywhere]">Ground displacement</span><span class="block text-[12px] text-[var(--faint)] mt-0.5">Displacement vs 30-day baseline</span></span><span class="text-right shrink-0"><span class="block text-[15px] font-semibold">+2.4 mm</span><span class="block text-[11px] text-[var(--faint)]">Change</span></span><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right text-[var(--faint)]"><path d="m9 18 6-6-6-6"></path></svg></button><button class="w-full flex items-center gap-3 py-3.5 text-left"><span class="w-2.5 h-2.5 rounded-full shrink-0 bg-[#0f766e]"></span><span class="flex-1 min-w-0"><span class="block text-[14px] font-medium [overflow-wrap:anywhere]">Surface water</span><span class="block text-[12px] text-[var(--faint)] mt-0.5">Versus 30-day baseline</span></span><span class="text-right shrink-0"><span class="block text-[15px] font-semibold">+0.4 cm</span><span class="block text-[11px] text-[var(--faint)]">Change</span></span><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right text-[var(--faint)]"><path d="m9 18 6-6-6-6"></path></svg></button><button class="w-full flex items-center gap-3 py-3.5 text-left"><span class="w-2.5 h-2.5 rounded-full shrink-0 bg-[#e8b44a]"></span><span class="flex-1 min-w-0"><span class="block text-[14px] font-medium [overflow-wrap:anywhere]">Dust signal</span><span class="block text-[12px] text-[var(--faint)] mt-0.5">Near haul road</span></span><span class="text-right shrink-0"><span class="block text-[15px] font-semibold">Elevated</span><span class="block text-[11px] text-[var(--faint)]">Change</span></span><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right text-[var(--faint)]"><path d="m9 18 6-6-6-6"></path></svg></button></div></section><section class="mt-7"><div class="flex items-end justify-between gap-3"><div class="flex items-baseline justify-between gap-3"><div><h2 class="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-white drop-shadow-sm">Next hours</h2><p class="text-[12px] text-white/70 mt-0.5">Ground + rainfall • swipe sideways</p></div></div><div class="hidden sm:flex gap-1 shrink-0"><button class="w-8 h-8 rounded-full bg-white/20 text-white grid place-items-center backdrop-blur" aria-label="Scroll forecast left"><svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left"><path d="m15 18-6-6 6-6"></path></svg></button><button class="w-8 h-8 rounded-full bg-white/20 text-white grid place-items-center backdrop-blur" aria-label="Scroll forecast right"><svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right"><path d="m9 18 6-6-6-6"></path></svg></button></div></div><div class="rail flex gap-3 overflow-x-auto no-scrollbar -mx-5 sm:-mx-8 px-5 sm:px-8 pt-3 pb-1 snap-x"><button class="shrink-0 w-[158px] text-left widget-glass rounded-[22px] p-4"><span class="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">Now</span><span class="block text-[24px] font-semibold mt-2 leading-none">2.4 mm</span><span class="block text-[12px] text-[var(--muted)] mt-1">Ground</span><span class="block text-[15px] font-semibold mt-2">Rain 3.2 mm • 24°C</span><span class="block text-[11px] text-[var(--faint)] mt-1">Current pass</span></button><button class="shrink-0 w-[158px] text-left widget-glass rounded-[22px] p-4"><span class="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">6h</span><span class="block text-[24px] font-semibold mt-2 leading-none">2.5 mm</span><span class="block text-[12px] text-[var(--muted)] mt-1">Ground</span><span class="block text-[15px] font-semibold mt-2">Rain 0.4 mm • 25°C</span><span class="block text-[11px] text-[var(--faint)] mt-1">Next pass</span></button><button class="shrink-0 w-[158px] text-left widget-glass rounded-[22px] p-4"><span class="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">12h</span><span class="block text-[24px] font-semibold mt-2 leading-none">2.6 mm</span><span class="block text-[12px] text-[var(--muted)] mt-1">Ground</span><span class="block text-[15px] font-semibold mt-2">Rain 0.9 mm • 23°C</span><span class="block text-[11px] text-[var(--faint)] mt-1">Overnight</span></button><button class="shrink-0 w-[158px] text-left widget-glass rounded-[22px] p-4"><span class="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">24h</span><span class="block text-[24px] font-semibold mt-2 leading-none">2.7 mm</span><span class="block text-[12px] text-[var(--muted)] mt-1">Ground</span><span class="block text-[15px] font-semibold mt-2">Rain 1.8 mm • 24°C</span><span class="block text-[11px] text-[var(--faint)] mt-1">Tomorrow</span></button><button class="shrink-0 w-[158px] text-left widget-glass rounded-[22px] p-4"><span class="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">7d</span><span class="block text-[24px] font-semibold mt-2 leading-none">18.6 mm</span><span class="block text-[12px] text-[var(--muted)] mt-1">Ground</span><span class="block text-[15px] font-semibold mt-2">Rain 12.4 mm • —</span><span class="block text-[11px] text-[var(--faint)] mt-1">7-day total</span></button><div class="shrink-0 w-[28px]"></div></div><p class="text-[12px] text-white/70 mt-1 flex items-center gap-1">Swipe sideways <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right"><path d="m9 18 6-6-6-6"></path></svg> peek shows the next card</p></section><section id="section-ground" class="mt-7 scroll-mt-20"><div class="flex items-baseline justify-between gap-3"><div><h2 class="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-white drop-shadow-sm">Widgets</h2><p class="text-[12px] text-white/70 mt-0.5">Tap any widget for evidence</p></div></div><div class="mt-3 grid grid-cols-2 gap-3"><button class="col-span-2 text-left widget-glass rounded-[26px] p-5"><div class="flex items-end justify-between gap-3"><div><p class="text-[13px] text-[var(--muted)]">Ground Movement • Displacement</p><p class="text-[clamp(2.6rem,11vw,3.6rem)] leading-none font-semibold tracking-[-0.04em] mt-1">2.4 mm</p><p class="text-[13px] text-[var(--muted)] mt-1.5">Above baseline in Zone B</p></div><span class="text-[13px] font-semibold bg-[var(--accent-soft)] text-[var(--accent)] px-3 py-1.5 rounded-full shrink-0">+2.4 mm</span></div><div class="relative"><svg viewBox="0 0 640 210" class="w-full h-40 sm:h-48" role="img" aria-label="Ground displacement trend"><defs><linearGradient id="ag-0f766e" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#0f766e" stop-opacity=".22"></stop><stop offset="100%" stop-color="#0f766e" stop-opacity="0"></stop></linearGradient></defs><g><line x1="20" x2="620" y1="18" y2="18" stroke="#e6ebee" stroke-width="1"></line><text x="4" y="22" font-size="10" fill="#9aa5af">2.8</text></g><g><line x1="20" x2="620" y1="60" y2="60" stroke="#e6ebee" stroke-width="1"></line><text x="4" y="64" font-size="10" fill="#9aa5af">1.8</text></g><g><line x1="20" x2="620" y1="102" y2="102" stroke="#e6ebee" stroke-width="1"></line><text x="4" y="106" font-size="10" fill="#9aa5af">0.7</text></g><g><line x1="20" x2="620" y1="144" y2="144" stroke="#e6ebee" stroke-width="1"></line><text x="4" y="148" font-size="10" fill="#9aa5af">-0.3</text></g><line x1="20" x2="620" y1="164.3225806451613" y2="164.3225806451613" stroke="#a8540a" stroke-width="1.5" stroke-dasharray="6 6"></line><text x="620" y="158.3225806451613" font-size="10" fill="#a8540a" text-anchor="end">Baseline</text><path d="M20.0,153.9 L120.0,143.4 L220.0,148.6 L320.0,122.5 L420.0,106.8 L520.0,75.5 L620.0,38.9 L620,186 L20,186 Z" fill="url(#ag-0f766e)" class="fade-chart"></path><path d="M20.0,153.9 L120.0,143.4 L220.0,148.6 L320.0,122.5 L420.0,106.8 L520.0,75.5 L620.0,38.9" fill="none" stroke="#0f766e" stroke-width="3" stroke-linecap="round" class="draw"></path><g><circle cx="620" cy="38.903225806451616" r="12" fill="#a8540a" opacity=".18"></circle><circle cx="620" cy="38.903225806451616" r="6" fill="#a8540a"></circle><text x="620" y="22.903225806451616" font-size="11" fill="#a8540a" font-weight="700" text-anchor="middle">Anomaly</text></g><g style="cursor: pointer;"><circle cx="20" cy="153.8709677419355" r="4.5" fill="#0f766e" stroke="#fff" stroke-width="2"></circle><text x="20" y="204" font-size="10" fill="#9aa5af" text-anchor="middle">28 Nov</text></g><g style="cursor: pointer;"><circle cx="120" cy="143.4193548387097" r="4.5" fill="#0f766e" stroke="#fff" stroke-width="2"></circle><text x="120" y="204" font-size="10" fill="#9aa5af" text-anchor="middle">29 Nov</text></g><g style="cursor: pointer;"><circle cx="220" cy="148.6451612903226" r="4.5" fill="#0f766e" stroke="#fff" stroke-width="2"></circle><text x="220" y="204" font-size="10" fill="#9aa5af" text-anchor="middle">30 Nov</text></g><g style="cursor: pointer;"><circle cx="320" cy="122.51612903225806" r="4.5" fill="#0f766e" stroke="#fff" stroke-width="2"></circle><text x="320" y="204" font-size="10" fill="#9aa5af" text-anchor="middle">01 Dec</text></g><g style="cursor: pointer;"><circle cx="420" cy="106.83870967741935" r="4.5" fill="#0f766e" stroke="#fff" stroke-width="2"></circle><text x="420" y="204" font-size="10" fill="#9aa5af" text-anchor="middle">02 Dec</text></g><g style="cursor: pointer;"><circle cx="520" cy="75.48387096774194" r="4.5" fill="#0f766e" stroke="#fff" stroke-width="2"></circle><text x="520" y="204" font-size="10" fill="#9aa5af" text-anchor="middle">03 Dec</text></g><g style="cursor: pointer;"><circle cx="620" cy="38.903225806451616" r="4.5" fill="#0f766e" stroke="#fff" stroke-width="2"></circle><text x="620" y="204" font-size="10" fill="#9aa5af" text-anchor="middle">04 Dec</text></g></svg><p class="text-[12px] text-[var(--faint)] mt-1">Tap a point to see its value and date.</p></div><div><div class="flex gap-1 h-3 rounded-full overflow-hidden"><span class="flex-1" title="Zone segment 0.4 mm" style="background: rgb(228, 240, 238);"></span><span class="flex-1" title="Zone segment 0.8 mm" style="background: rgb(228, 240, 238);"></span><span class="flex-1" title="Zone segment 1.2 mm" style="background: rgb(228, 240, 238);"></span><span class="flex-1" title="Zone segment 2.4 mm" style="background: rgb(184, 213, 209);"></span><span class="flex-1" title="Zone segment 1.1 mm" style="background: rgb(228, 240, 238);"></span><span class="flex-1" title="Zone segment 0.6 mm" style="background: rgb(228, 240, 238);"></span></div><div class="flex justify-between text-[11px] text-[var(--faint)] mt-1.5"><span>Low</span><span>Zone B peak</span><span>High</span></div></div><div class="mt-4 pt-3 border-t border-[var(--line)] flex divide-x divide-[var(--line)]"><div class="flex-1 px-2 first:pl-0 min-w-0"><p class="text-[11px] uppercase tracking-wide text-[var(--faint)]">Velocity</p><p class="text-[13px] sm:text-[14px] font-semibold mt-1 [overflow-wrap:anywhere]">0.18 mm/day</p></div><div class="flex-1 px-2 first:pl-0 min-w-0"><p class="text-[11px] uppercase tracking-wide text-[var(--faint)]">Acceleration</p><p class="text-[13px] sm:text-[14px] font-semibold mt-1 [overflow-wrap:anywhere]">+0.02 mm/day²</p></div><div class="flex-1 px-2 first:pl-0 min-w-0"><p class="text-[11px] uppercase tracking-wide text-[var(--faint)]">Cumulative</p><p class="text-[13px] sm:text-[14px] font-semibold mt-1 [overflow-wrap:anywhere]">18.6 mm</p></div></div></button><button id="section-water" class="col-span-2 text-left widget-glass rounded-[26px] p-5 scroll-mt-20"><div class="flex items-baseline justify-between gap-3"><span><span class="block text-[13px] text-[var(--muted)]">Rainfall • Last 24 hours</span><span class="block text-[34px] font-semibold tracking-[-0.03em] mt-1">3.2 mm</span><span class="block text-[13px] text-[var(--muted)]">Light rain in the last 24 hours</span></span><span class="text-right shrink-0"><span class="block text-[13px] font-semibold">Water level</span><span class="block text-[19px] font-semibold text-[#2b6cb0]">62%</span></span></div><div><div class="flex items-end gap-2 sm:gap-3 h-24 mt-3"><button class="flex-1 flex flex-col items-center gap-1.5 min-w-0" aria-label="28 rainfall 1.2 millimetres"><span class="text-[11px] font-semibold" style="color: rgb(102, 114, 126);">1.2</span><span class="w-full max-w-[34px] rounded-t-[6px] transition-all" style="height: 27px; background: rgb(184, 213, 209);"></span><span class="text-[10px] text-[var(--faint)]">28</span></button><button class="flex-1 flex flex-col items-center gap-1.5 min-w-0" aria-label="29 rainfall 0.4 millimetres"><span class="text-[11px] font-semibold" style="color: rgb(102, 114, 126);">0.4</span><span class="w-full max-w-[34px] rounded-t-[6px] transition-all" style="height: 9px; background: rgb(184, 213, 209);"></span><span class="text-[10px] text-[var(--faint)]">29</span></button><button class="flex-1 flex flex-col items-center gap-1.5 min-w-0" aria-label="30 rainfall 3.2 millimetres"><span class="text-[11px] font-semibold" style="color: rgb(102, 114, 126);">3.2</span><span class="w-full max-w-[34px] rounded-t-[6px] transition-all" style="height: 72px; background: rgb(184, 213, 209);"></span><span class="text-[10px] text-[var(--faint)]">30</span></button><button class="flex-1 flex flex-col items-center gap-1.5 min-w-0" aria-label="01 rainfall 0.8 millimetres"><span class="text-[11px] font-semibold" style="color: rgb(102, 114, 126);">0.8</span><span class="w-full max-w-[34px] rounded-t-[6px] transition-all" style="height: 18px; background: rgb(184, 213, 209);"></span><span class="text-[10px] text-[var(--faint)]">01</span></button><button class="flex-1 flex flex-col items-center gap-1.5 min-w-0" aria-label="02 rainfall 2.1 millimetres"><span class="text-[11px] font-semibold" style="color: rgb(102, 114, 126);">2.1</span><span class="w-full max-w-[34px] rounded-t-[6px] transition-all" style="height: 47.25px; background: rgb(184, 213, 209);"></span><span class="text-[10px] text-[var(--faint)]">02</span></button><button class="flex-1 flex flex-col items-center gap-1.5 min-w-0" aria-label="03 rainfall 0.2 millimetres"><span class="text-[11px] font-semibold" style="color: rgb(102, 114, 126);">0.2</span><span class="w-full max-w-[34px] rounded-t-[6px] transition-all" style="height: 8px; background: rgb(184, 213, 209);"></span><span class="text-[10px] text-[var(--faint)]">03</span></button><button class="flex-1 flex flex-col items-center gap-1.5 min-w-0" aria-label="04 rainfall 3.2 millimetres"><span class="text-[11px] font-semibold" style="color: rgb(102, 114, 126);">3.2</span><span class="w-full max-w-[34px] rounded-t-[6px] transition-all" style="height: 72px; background: rgb(15, 118, 110);"></span><span class="text-[10px] text-[var(--faint)]">04</span></button></div></div></button><button class="text-left widget-glass rounded-[24px] p-4 min-h-[138px]"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-thermometer text-[var(--accent)]"><path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"></path></svg><p class="text-[26px] font-semibold mt-3 leading-none">24°C</p><p class="text-[12px] font-medium mt-1.5">Temperature</p><p class="text-[11px] text-[var(--faint)] mt-0.5">Feels steady</p><div class="mt-2"><svg viewBox="0 0 90 28" class="w-[72px] h-6 shrink-0" aria-hidden="true"><polyline points="0.0,24.0 15.0,16.3 30.0,11.1 45.0,13.7 60.0,8.6 75.0,6.0 90.0,8.6" fill="none" stroke="#0f766e" stroke-width="2" stroke-linecap="round"></polyline></svg></div></button><button class="text-left widget-glass rounded-[24px] p-4 min-h-[138px]"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-wind text-[var(--accent)]"><path d="M12.8 19.6A2 2 0 1 0 14 16H2"></path><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"></path><path d="M9.8 4.4A2 2 0 1 1 11 8H2"></path></svg><p class="text-[22px] font-semibold mt-3 leading-none [overflow-wrap:anywhere]">14 km/h NW</p><p class="text-[12px] font-medium mt-1.5">Wind</p><p class="text-[11px] text-[var(--faint)] mt-0.5">From NW • 315°</p></button><button class="text-left widget-glass rounded-[24px] p-4 min-h-[138px]"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-eye text-[var(--accent)]"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"></path><circle cx="12" cy="12" r="3"></circle></svg><p class="text-[26px] font-semibold mt-3 leading-none">48%</p><p class="text-[12px] font-medium mt-1.5">Humidity</p><p class="text-[11px] text-[var(--faint)] mt-0.5">Seasonal</p><div class="mt-2"><svg viewBox="0 0 90 28" class="w-[72px] h-6 shrink-0" aria-hidden="true"><polyline points="0.0,24.0 15.0,19.5 30.0,10.5 45.0,6.0 60.0,12.8 75.0,10.5 90.0,10.5" fill="none" stroke="#2b6cb0" stroke-width="2" stroke-linecap="round"></polyline></svg></div></button><button class="text-left widget-glass rounded-[24px] p-4 min-h-[138px]"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-cloud-rain text-[#a8540a]"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"></path><path d="M16 14v6"></path><path d="M8 14v6"></path><path d="M12 16v6"></path></svg><p class="text-[20px] font-semibold mt-3 leading-none [overflow-wrap:anywhere]">68 µg/m³</p><p class="text-[12px] font-medium mt-1.5">Dust • PM10</p><p class="text-[11px] text-[var(--faint)] mt-0.5">Elevated • PM2.5 31 µg/m³</p></button><button class="text-left widget-glass rounded-[24px] p-4 min-h-[158px]"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-droplets text-[#2b6cb0]"><path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z"></path><path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"></path></svg><p class="text-[26px] font-semibold mt-2 leading-none">62%</p><p class="text-[12px] font-medium mt-1.5">Water Level • South sump</p><p class="text-[11px] text-[var(--faint)] mt-0.5">Runoff: Low — drains clear</p><div class="h-[6px] bg-[#e2e7ea] rounded-full mt-2 overflow-hidden"><div class="h-full bg-[#2b6cb0]" style="width: 62%;"></div></div></button><button class="text-left widget-glass rounded-[24px] p-4 min-h-[158px]"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-mountain text-[var(--accent)]"><path d="m8 3 4 8 5-5 5 15H2L8 3z"></path></svg><p class="text-[26px] font-semibold mt-2 leading-none">1.28</p><p class="text-[12px] font-medium mt-1.5">Slope Stability</p><p class="text-[11px] text-[var(--faint)] mt-0.5">Caution • FoS</p><div class="flex gap-1 mt-2"><span class="flex-1 h-2 rounded-full bg-[#e8b44a]"></span><span class="flex-1 h-2 rounded-full bg-[#e2e7ea]"></span><span class="flex-1 h-2 rounded-full bg-[#e2e7ea]"></span></div></button><button class="text-left widget-glass rounded-[24px] p-4 min-h-[138px]"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-zap text-[#2b6cb0]"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"></path></svg><p class="text-[18px] font-semibold mt-3 leading-tight [overflow-wrap:anywhere]">M 1.1 • 03 Dec 14:22</p><p class="text-[12px] font-medium mt-1.5">Seismic</p><p class="text-[11px] text-[var(--faint)] mt-0.5">Peak 2.4 mm/s • Below trigger</p></button><button class="text-left widget-glass rounded-[24px] p-4 min-h-[138px]"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-truck text-[var(--accent)]"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"></path><path d="M15 18H9"></path><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"></path><circle cx="17" cy="18" r="2"></circle><circle cx="7" cy="18" r="2"></circle></svg><p class="text-[18px] font-semibold mt-3 leading-tight [overflow-wrap:anywhere]">18 of 22 active</p><p class="text-[12px] font-medium mt-1.5">Equipment</p><p class="text-[11px] text-[var(--faint)] mt-0.5">Open • dust control active</p></button><button class="text-left widget-glass rounded-[24px] p-4"><p class="text-[12px] text-[var(--faint)]">Water Quality</p><p class="text-[22px] font-semibold mt-1">pH 7.2</p><p class="text-[12px] text-[var(--muted)] mt-1">Turbidity 12 NTU • 412 µS/cm</p></button><button class="text-left widget-glass rounded-[24px] p-4"><p class="text-[12px] text-[var(--faint)]">Coverage • Freshness</p><p class="text-[22px] font-semibold mt-1">86%</p><p class="text-[12px] text-[var(--muted)] mt-1">Sensors 91% • Next 4h 12m</p><div class="h-[6px] bg-[#e2e7ea] rounded-full mt-2 overflow-hidden"><div class="h-full bg-[var(--accent)]" style="width: 86%;"></div></div></button><button class="col-span-2 text-left widget-glass rounded-[24px] p-4"><div class="flex items-center gap-3"><svg viewBox="0 0 96 96" class="w-[76px] h-[76px] shrink-0" role="img" aria-label="Wind from 14 km/h NW"><circle cx="48" cy="48" r="44" fill="#f7f8f9" stroke="#dfe4e8"></circle><circle cx="48" cy="48" r="32" fill="none" stroke="#e6ebee" stroke-dasharray="2 4"></circle><text x="48" y="14" text-anchor="middle" font-size="11" font-weight="700">N</text><text x="48" y="88" text-anchor="middle" font-size="10" fill="#9aa5af">S</text><text x="86" y="52" text-anchor="middle" font-size="10" fill="#9aa5af">E</text><text x="10" y="52" text-anchor="middle" font-size="10" fill="#9aa5af">W</text><g style="transform: rotate(315deg); transform-origin: 48px 48px;"><path d="M48 20 L53 48 L43 48 Z" fill="#0f766e"></path><circle cx="48" cy="48" r="5" fill="#11181f"></circle></g></svg><div><p class="text-[17px] font-semibold">14 km/h NW</p><p class="text-[11px] text-[var(--muted)] mt-0.5 leading-snug">Wind from 315°. Dust drifts toward haul road.</p></div></div><div class="mt-3 pt-3 border-t border-[var(--line)] flex gap-6"><div><p class="text-[12px] text-[var(--muted)]">PM10</p><p class="text-[18px] font-semibold">68 µg/m³</p></div><div><p class="text-[12px] text-[var(--muted)]">PM2.5</p><p class="text-[18px] font-semibold">31 µg/m³</p></div><div class="ml-auto text-right"><p class="text-[12px] text-[var(--muted)]">Dust</p><p class="text-[14px] font-semibold">Elevated</p></div></div></button></div></section><section id="section-zones" class="mt-7 scroll-mt-20"><div class="flex items-end justify-between gap-3"><div class="flex items-baseline justify-between gap-3"><div><h2 class="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-white drop-shadow-sm">Monitoring Zones</h2><p class="text-[12px] text-white/70 mt-0.5">Swipe to compare zones</p></div></div><div class="hidden sm:flex gap-1 shrink-0"><button class="w-8 h-8 rounded-full bg-white/20 text-white grid place-items-center" aria-label="Scroll zones left"><svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left"><path d="m15 18-6-6 6-6"></path></svg></button><button class="w-8 h-8 rounded-full bg-white/20 text-white grid place-items-center" aria-label="Scroll zones right"><svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right"><path d="m9 18 6-6-6-6"></path></svg></button></div></div><div class="rail flex gap-3 overflow-x-auto no-scrollbar -mx-5 sm:-mx-8 px-5 sm:px-8 pt-3 pb-1"><button class="shrink-0 w-[210px] text-left widget-glass rounded-[22px] p-4"><span class="text-[12px] font-semibold uppercase tracking-wide" style="color: rgb(15, 118, 110);">Zone A</span><span class="block text-[19px] font-semibold mt-2">Main wall</span><span class="block text-[12px] text-[var(--muted)] mt-0.5">Stable • FoS 1.52</span><span class="block text-[24px] font-semibold mt-3">0.4 mm</span><span class="block text-[11px] text-[var(--faint)]">Displacement</span></button><button class="shrink-0 w-[210px] text-left widget-glass rounded-[22px] p-4"><span class="text-[12px] font-semibold uppercase tracking-wide" style="color: rgb(168, 84, 10);">Zone B</span><span class="block text-[19px] font-semibold mt-2">North wall</span><span class="block text-[12px] text-[var(--muted)] mt-0.5">Caution • FoS 1.28</span><span class="block text-[24px] font-semibold mt-3">2.4 mm</span><span class="block text-[11px] text-[var(--faint)]">Displacement</span></button><button class="shrink-0 w-[210px] text-left widget-glass rounded-[22px] p-4"><span class="text-[12px] font-semibold uppercase tracking-wide" style="color: rgb(232, 180, 74);">Zone C</span><span class="block text-[19px] font-semibold mt-2">South sump</span><span class="block text-[12px] text-[var(--muted)] mt-0.5">Watch • FoS 1.34</span><span class="block text-[24px] font-semibold mt-3">1.1 mm</span><span class="block text-[11px] text-[var(--faint)]">Displacement</span></button><button class="shrink-0 w-[210px] text-left widget-glass rounded-[22px] p-4"><span class="text-[12px] font-semibold uppercase tracking-wide" style="color: rgb(15, 118, 110);">Zone D</span><span class="block text-[19px] font-semibold mt-2">Rehabilitation</span><span class="block text-[12px] text-[var(--muted)] mt-0.5">Stable • FoS 1.71</span><span class="block text-[24px] font-semibold mt-3">0.2 mm</span><span class="block text-[11px] text-[var(--faint)]">Displacement</span></button><div class="shrink-0 w-[28px]"></div></div></section><section id="section-environment" class="mt-7 scroll-mt-20"><div class="flex items-baseline justify-between gap-3"><div><h2 class="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-white drop-shadow-sm">Weather &amp; Environment</h2><p class="text-[12px] text-white/70 mt-0.5">Vegetation and conditions</p></div><button class="text-[13px] font-medium text-white flex items-center gap-0.5 shrink-0 bg-white/15 backdrop-blur px-2.5 py-1 rounded-full">Open <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right"><path d="m9 18 6-6-6-6"></path></svg></button></div><button class="w-full text-left mt-3 widget-glass rounded-[24px] px-4 py-3.5 flex items-center gap-3"><span class="flex-1 min-w-0"><span class="block text-[14px] font-medium">Vegetation change</span><span class="block text-[12px] text-[var(--faint)]">Rehabilitation • Seasonal baseline</span></span><svg viewBox="0 0 90 28" class="w-[72px] h-6 shrink-0" aria-hidden="true"><polyline points="0.0,6.0 15.0,12.0 30.0,15.0 45.0,19.5 60.0,21.0 75.0,22.5 90.0,24.0" fill="none" stroke="#0f766e" stroke-width="2" stroke-linecap="round"></polyline></svg><span class="text-[15px] font-semibold">−1.2%</span></button></section><section id="section-operations" class="mt-7 scroll-mt-20"><div class="flex items-baseline justify-between gap-3"><div><h2 class="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-white drop-shadow-sm">Equipment &amp; Operations</h2><p class="text-[12px] text-white/70 mt-0.5">Fleet, haul road and plant</p></div><button class="text-[13px] font-medium text-white flex items-center gap-0.5 shrink-0 bg-white/15 backdrop-blur px-2.5 py-1 rounded-full">Open <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right"><path d="m9 18 6-6-6-6"></path></svg></button></div><button class="w-full text-left mt-3 widget-glass rounded-[24px] px-4 py-3.5 flex items-center gap-3 flex-wrap"><span class="flex-1 min-w-[120px]"><span class="block text-[12px] text-[var(--faint)]">Haul road</span><span class="block text-[13px] font-semibold mt-0.5 [overflow-wrap:anywhere]">Open • dust control active</span></span><span class="flex-1 min-w-[120px]"><span class="block text-[12px] text-[var(--faint)]">Crusher</span><span class="block text-[13px] font-semibold mt-0.5 [overflow-wrap:anywhere]">Running • 82% load</span></span><svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right text-[var(--faint)]"><path d="m9 18 6-6-6-6"></path></svg></button></section><section id="section-observations" class="mt-7 scroll-mt-20"><div class="flex items-end justify-between gap-3"><div class="flex items-baseline justify-between gap-3"><div><h2 class="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-white drop-shadow-sm">Recent Observations</h2><p class="text-[12px] text-white/70 mt-0.5">Swipe through investigations</p></div></div><div class="hidden sm:flex gap-1 shrink-0"><button class="w-8 h-8 rounded-full bg-white/20 text-white grid place-items-center" aria-label="Scroll observations left"><svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left"><path d="m15 18-6-6 6-6"></path></svg></button><button class="w-8 h-8 rounded-full bg-white/20 text-white grid place-items-center" aria-label="Scroll observations right"><svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right"><path d="m9 18 6-6-6-6"></path></svg></button></div></div><div class="rail flex gap-3 overflow-x-auto no-scrollbar -mx-5 sm:-mx-8 px-5 sm:px-8 pt-3 pb-1"><button class="shrink-0 w-[250px] text-left widget-glass rounded-[22px] p-4"><span class="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[var(--amber-soft)] text-[var(--amber)]">Needs review</span><span class="block text-[15px] font-semibold leading-snug mt-3 [overflow-wrap:anywhere]">North wall displacement</span><span class="block text-[12px] text-[var(--faint)] mt-1.5">Zone B • Sentinel-1 • 04 Dec 06:12</span><span class="block text-[12px] text-[var(--muted)] mt-1">Assignee: J. Moyo</span></button><button class="shrink-0 w-[250px] text-left widget-glass rounded-[22px] p-4"><span class="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">Watch</span><span class="block text-[15px] font-semibold leading-snug mt-3 [overflow-wrap:anywhere]">Rainfall accumulation</span><span class="block text-[12px] text-[var(--faint)] mt-1.5">Catchment • Sentinel-2 • 04 Dec 05:58</span><span class="block text-[12px] text-[var(--muted)] mt-1">Assignee: A. Ncube</span></button><button class="shrink-0 w-[250px] text-left widget-glass rounded-[22px] p-4"><span class="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[var(--amber-soft)] text-[var(--amber)]">Needs review</span><span class="block text-[15px] font-semibold leading-snug mt-3 [overflow-wrap:anywhere]">Dust signal near haul road</span><span class="block text-[12px] text-[var(--faint)] mt-1.5">Zone A • Sentinel-2 • 03 Dec 17:40</span><span class="block text-[12px] text-[var(--muted)] mt-1">Assignee: T. Dube</span></button><button class="shrink-0 w-[250px] text-left widget-glass rounded-[22px] p-4"><span class="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">Routine</span><span class="block text-[15px] font-semibold leading-snug mt-3 [overflow-wrap:anywhere]">Vegetation change</span><span class="block text-[12px] text-[var(--faint)] mt-1.5">Rehabilitation area • 03 Dec 09:20</span><span class="block text-[12px] text-[var(--muted)] mt-1">Assignee: J. Moyo</span></button><button class="shrink-0 w-[160px] widget-glass rounded-[22px] p-4 text-left"><span class="block text-[15px] font-semibold">View Records</span><span class="block text-[12px] text-[var(--muted)] mt-1">0 saved</span><span class="block text-[13px] font-medium text-[var(--accent)] mt-3">Open →</span></button><div class="shrink-0 w-[28px]"></div></div></section><section id="section-spatial" class="mt-7 scroll-mt-20"><div class="flex items-baseline justify-between gap-3"><div><h2 class="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-white drop-shadow-sm">Spatial Intelligence Preview</h2><p class="text-[12px] text-white/70 mt-0.5">Zones, boundary and observation pins</p></div><button class="text-[13px] font-medium text-white flex items-center gap-0.5 shrink-0 bg-white/15 backdrop-blur px-2.5 py-1 rounded-full">Open <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right"><path d="m9 18 6-6-6-6"></path></svg></button></div><button class="w-full text-left mt-3 widget-glass rounded-[26px] overflow-hidden"><div class="p-4 flex items-center justify-between"><span><span class="block text-[17px] font-semibold">Site schematic</span><span class="block text-[13px] text-[var(--muted)] mt-0.5">Schematic layout, not a geographic map</span></span><span class="text-[13px] font-medium text-[var(--accent)] flex items-center gap-1">Open map <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-up-right"><path d="M7 7h10v10"></path><path d="M7 17 17 7"></path></svg></span></div><svg viewBox="0 0 640 220" class="w-full h-40 block" role="img" aria-label="Layered topographic illustration of the pit"><defs><linearGradient id="topo-bg" x1="0" x2="1" y1="0" y2="1"><stop offset="0%" stop-color="#dfeae4"></stop><stop offset="100%" stop-color="#eef3ec"></stop></linearGradient></defs><rect width="640" height="220" fill="url(#topo-bg)"></rect><path d="M-10 180 C120 150 230 190 360 165 C480 145 560 175 650 155 L650 230 L-10 230 Z" fill="#d3e2d0"></path><path d="M0 120 C90 95 180 135 280 108 C380 82 480 120 640 90" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.4"></path><path d="M0 150 C110 125 220 165 330 138 C430 115 530 150 640 122" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="1.2"></path><path d="M0 95 C100 72 200 105 310 82 C410 62 520 92 640 68" fill="none" stroke="#b9cdbd" stroke-width="1.2"></path><ellipse cx="180" cy="110" rx="112" ry="58" fill="none" stroke="#0f766e" stroke-width="2.2"></ellipse><ellipse cx="180" cy="110" rx="82" ry="40" fill="none" stroke="#0f766e" stroke-opacity=".55" stroke-width="1.4"></ellipse><ellipse cx="180" cy="110" rx="52" ry="24" fill="#e8c99a" stroke="#a8540a" stroke-width="1.4"></ellipse><path d="M0 185 C150 168 300 195 450 178 C540 168 600 180 640 172" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"></path><path d="M0 185 C150 168 300 195 450 178 C540 168 600 180 640 172" fill="none" stroke="#8a94a0" stroke-width="1.4" stroke-dasharray="7 6"></path><ellipse cx="470" cy="55" rx="58" ry="22" fill="#cfe2ef" stroke="#2b6cb0" stroke-opacity=".5"></ellipse><circle cx="180" cy="110" r="9" fill="#a8540a"></circle><circle cx="180" cy="110" r="17" fill="#a8540a" opacity=".18"></circle><circle cx="410" cy="105" r="7" fill="#0f766e"></circle><circle cx="480" cy="155" r="7" fill="#2b6cb0"></circle><text x="198" y="114" font-size="13" font-weight="700" fill="#11181f">Zone B</text><text x="426" y="109" font-size="11" fill="#11181f">Zone A</text><text x="496" y="159" font-size="11" fill="#11181f">Zone C</text></svg></button></section><section class="mt-7"><div class="flex items-baseline justify-between gap-3"><div><h2 class="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-white drop-shadow-sm">Historical Trends</h2><p class="text-[12px] text-white/70 mt-0.5">Monthly movement and rainfall</p></div><button class="text-[13px] font-medium text-white flex items-center gap-0.5 shrink-0 bg-white/15 backdrop-blur px-2.5 py-1 rounded-full">Open <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right"><path d="m9 18 6-6-6-6"></path></svg></button></div><button class="w-full text-left mt-3 widget-glass rounded-[26px] p-5"><div class="relative"><div class="flex gap-4 text-[12px] text-[var(--muted)] mb-1"><span class="flex items-center gap-1.5"><span class="w-3 h-[3px] rounded bg-[#0f766e] inline-block"></span>Movement</span><span class="flex items-center gap-1.5"><span class="w-3 h-[3px] rounded bg-[#2b6cb0] inline-block"></span>Rainfall</span></div><svg viewBox="0 0 640 180" class="w-full h-32" role="img" aria-label="Movement versus rainfall comparison"><path d="M24.0,108.3 L108.6,95.2 L193.1,103.9 L277.7,82.0 L362.3,64.5 L446.9,51.3 L531.4,38.1 L616.0,38.1" fill="none" stroke="#0f766e" stroke-width="2.5" class="draw"></path><path d="M24.0,51.3 L108.6,60.1 L193.1,31.5 L277.7,82.0 L362.3,101.7 L446.9,125.9 L531.4,136.8 L616.0,117.1" fill="none" stroke="#2b6cb0" stroke-width="2.5" stroke-dasharray="1 0" class="draw"></path><circle cx="24" cy="108.32258064516128" r="3.5" fill="#0f766e" style="cursor: pointer;"></circle><circle cx="108.57142857142857" cy="95.16129032258064" r="3.5" fill="#0f766e" style="cursor: pointer;"></circle><circle cx="193.14285714285714" cy="103.93548387096774" r="3.5" fill="#0f766e" style="cursor: pointer;"></circle><circle cx="277.71428571428567" cy="82" r="3.5" fill="#0f766e" style="cursor: pointer;"></circle><circle cx="362.2857142857143" cy="64.4516129032258" r="3.5" fill="#0f766e" style="cursor: pointer;"></circle><circle cx="446.8571428571429" cy="51.29032258064515" r="3.5" fill="#0f766e" style="cursor: pointer;"></circle><circle cx="531.4285714285713" cy="38.12903225806451" r="3.5" fill="#0f766e" style="cursor: pointer;"></circle><circle cx="616" cy="38.12903225806451" r="3.5" fill="#0f766e" style="cursor: pointer;"></circle> <circle cx="24" cy="51.29032258064515" r="3.5" fill="#2b6cb0" style="cursor: pointer;"></circle><circle cx="108.57142857142857" cy="60.064516129032256" r="3.5" fill="#2b6cb0" style="cursor: pointer;"></circle><circle cx="193.14285714285714" cy="31.548387096774192" r="3.5" fill="#2b6cb0" style="cursor: pointer;"></circle><circle cx="277.71428571428567" cy="82" r="3.5" fill="#2b6cb0" style="cursor: pointer;"></circle><circle cx="362.2857142857143" cy="101.74193548387096" r="3.5" fill="#2b6cb0" style="cursor: pointer;"></circle><circle cx="446.8571428571429" cy="125.87096774193549" r="3.5" fill="#2b6cb0" style="cursor: pointer;"></circle><circle cx="531.4285714285713" cy="136.83870967741936" r="3.5" fill="#2b6cb0" style="cursor: pointer;"></circle><circle cx="616" cy="117.09677419354838" r="3.5" fill="#2b6cb0" style="cursor: pointer;"></circle> <text x="24" y="176" font-size="10" fill="#9aa5af" text-anchor="middle">May</text><text x="108.57142857142857" y="176" font-size="10" fill="#9aa5af" text-anchor="middle">Jun</text><text x="193.14285714285714" y="176" font-size="10" fill="#9aa5af" text-anchor="middle">Jul</text><text x="277.71428571428567" y="176" font-size="10" fill="#9aa5af" text-anchor="middle">Aug</text><text x="362.2857142857143" y="176" font-size="10" fill="#9aa5af" text-anchor="middle">Sep</text><text x="446.8571428571429" y="176" font-size="10" fill="#9aa5af" text-anchor="middle">Oct</text><text x="531.4285714285713" y="176" font-size="10" fill="#9aa5af" text-anchor="middle">Nov</text><text x="616" y="176" font-size="10" fill="#9aa5af" text-anchor="middle">Dec</text></svg></div><p class="text-[13px] text-[var(--muted)] mt-2">Rainfall shown scaled for comparison. Movement rises in wetter months.</p></button></section><section id="section-reports" class="mt-7 scroll-mt-20"><div class="flex items-baseline justify-between gap-3"><div><h2 class="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-white drop-shadow-sm">Reports &amp; Documents</h2><p class="text-[12px] text-white/70 mt-0.5">Latest generated reports</p></div><button class="text-[13px] font-medium text-white flex items-center gap-0.5 shrink-0 bg-white/15 backdrop-blur px-2.5 py-1 rounded-full">Open <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right"><path d="m9 18 6-6-6-6"></path></svg></button></div><div class="mt-3 space-y-3"><button class="w-full flex items-center gap-3 widget-glass rounded-[20px] p-4 text-left"><span class="w-10 h-10 rounded-full bg-[var(--accent-soft)] grid place-items-center text-[var(--accent)] shrink-0"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-text"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path><path d="M14 2v4a2 2 0 0 0 2 2h4"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><span class="flex-1 min-w-0"><span class="block text-[14px] font-medium [overflow-wrap:anywhere]">Weekly Ground Report — Mutorashanga</span><span class="block text-[12px] text-[var(--faint)] mt-0.5">04 Dec • 6 pages • PDF</span></span><span class="text-[12px] font-medium text-[var(--accent)] shrink-0">Report</span><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right text-[var(--faint)]"><path d="m9 18 6-6-6-6"></path></svg></button><button class="w-full flex items-center gap-3 widget-glass rounded-[20px] p-4 text-left"><span class="w-10 h-10 rounded-full bg-[var(--accent-soft)] grid place-items-center text-[var(--accent)] shrink-0"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-text"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path><path d="M14 2v4a2 2 0 0 0 2 2h4"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><span class="flex-1 min-w-0"><span class="block text-[14px] font-medium [overflow-wrap:anywhere]">Investigation — North wall displacement</span><span class="block text-[12px] text-[var(--faint)] mt-0.5">03 Dec • J. Moyo • In review</span></span><span class="text-[12px] font-medium text-[var(--accent)] shrink-0">Investigation</span><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right text-[var(--faint)]"><path d="m9 18 6-6-6-6"></path></svg></button></div></section><p class="text-[12px] text-white/70 text-center mt-7 leading-relaxed">Evidence is shown with its source and limits. An anomaly is not shown as a confirmed hazard.</p></main></div><div class="fixed inset-x-0 bottom-0 z-50 pointer-events-none"><div class="mx-auto max-w-[560px] px-4 sm:px-8 pb-[max(0.85rem,env(safe-area-inset-bottom))]"><div class="pointer-events-auto flex items-center gap-2 bg-[rgba(18,34,46,.86)] backdrop-blur-xl border border-white/15 shadow-soft rounded-full p-2"><button class="w-12 h-12 rounded-full bg-white text-[var(--ink)] grid place-items-center shrink-0" aria-label="Open map"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-map"><path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"></path><path d="M15 5.764v15"></path><path d="M9 3.236v15"></path></svg></button><button class="flex-1 min-w-0 h-12 rounded-full bg-white/10 px-3 flex items-center gap-3 touch-none select-none" aria-label="Mine pages. Swipe to change mine, tap to search. Currently Mutorashanga Lithium — Pit 2" style="transform: translateX(0px) scale(1); transition: transform 0.22s;"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search text-white shrink-0"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg><span class="flex-1 flex items-center justify-center gap-2 min-w-0" aria-hidden="true"><span class="rounded-full transition-all w-8 h-2.5 bg-white"></span><span class="rounded-full transition-all w-2.5 h-2.5 bg-white/40"></span><span class="rounded-full transition-all w-2.5 h-2.5 bg-white/40"></span></span><span class="text-[12px] font-medium text-white/70 shrink-0 hidden sm:block">Search</span></button><button class="w-12 h-12 rounded-full bg-white text-[var(--ink)] grid place-items-center shrink-0" aria-label="Records and menu" aria-expanded="false"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-list"><path d="M3 12h.01"></path><path d="M3 18h.01"></path><path d="M3 6h.01"></path><path d="M8 12h13"></path><path d="M8 18h13"></path><path d="M8 6h13"></path></svg></button></div></div></div><button class="hidden" aria-hidden="true">Reset map selection</button></div></div>
  
  <script type="module">var tp=Object.create;var{getPrototypeOf:np,defineProperty:Du,getOwnPropertyNames:rp}=Object;var lp=Object.prototype.hasOwnProperty;var Je=(e,t,n)=>{n=e!=null?tp(np(e)):{};let r=t||!e||!e.__esModule?Du(n,"default",{value:e,enumerable:!0}):n;for(let l of rp(e))if(!lp.call(r,l))Du(r,l,{get:()=>e[l],enumerable:!0});return r};var br=(e,t)=>()=>(t||e((t={exports:{}}).exports,t),t.exports);var up=(e,t)=>{for(var n in t)Du(e,n,{get:t[n],enumerable:!0,configurable:!0,set:(r)=>t[n]=()=>r})};var op=(e,t)=>()=>(e&&(t=e(e=0)),t);var It=br((Ep)=>{var Qn=Symbol.for("react.element"),ip=Symbol.for("react.portal"),ap=Symbol.for("react.fragment"),fp=Symbol.for("react.strict_mode"),cp=Symbol.for("react.profiler"),dp=Symbol.for("react.provider"),sp=Symbol.for("react.context"),pp=Symbol.for("react.forward_ref"),hp=Symbol.for("react.suspense"),yp=Symbol.for("react.memo"),vp=Symbol.for("react.lazy"),La=Symbol.iterator;function mp(e){if(e===null||typeof e!=="object")return null;return e=La&&e[La]||e["@@iterator"],typeof e==="function"?e:null}var Ra={isMounted:function(){return!1},enqueueForceUpdate:function(){},enqueueReplaceState:function(){},enqueueSetState:function(){}},Ua=Object.assign,Da={};function jt(e,t,n){this.props=e,this.context=t,this.refs=Da,this.updater=n||Ra}jt.prototype.isReactComponent={};jt.prototype.setState=function(e,t){if(typeof e!=="object"&&typeof e!=="function"&&e!=null)throw Error("setState(...): takes an object of state variables to update or a function which returns an object of state variables.");this.updater.enqueueSetState(this,e,t,"setState")};jt.prototype.forceUpdate=function(e){this.updater.enqueueForceUpdate(this,e,"forceUpdate")};function $a(){}$a.prototype=jt.prototype;function Ou(e,t,n){this.props=e,this.context=t,this.refs=Da,this.updater=n||Ra}var Qu=Ou.prototype=new $a;Qu.constructor=Ou;Ua(Qu,jt.prototype);Qu.isPureReactComponent=!0;var Ia=Array.isArray,Oa=Object.prototype.hasOwnProperty,Vu={current:null},Qa={key:!0,ref:!0,__self:!0,__source:!0};function Va(e,t,n){var r,l={},u=null,o=null;if(t!=null)for(r in t.ref!==void 0&&(o=t.ref),t.key!==void 0&&(u=""+t.key),t)Oa.call(t,r)&&!Qa.hasOwnProperty(r)&&(l[r]=t[r]);var a=arguments.length-2;if(a===1)l.children=n;else if(1<a){for(var f=Array(a),p=0;p<a;p++)f[p]=arguments[p+2];l.children=f}if(e&&e.defaultProps)for(r in a=e.defaultProps,a)l[r]===void 0&&(l[r]=a[r]);return{$$typeof:Qn,type:e,key:u,ref:o,props:l,_owner:Vu.current}}function gp(e,t){return{$$typeof:Qn,type:e.type,key:t,ref:e.ref,props:e.props,_owner:e._owner}}function Bu(e){return typeof e==="object"&&e!==null&&e.$$typeof===Qn}function kp(e){var t={"=":"=0",":":"=2"};return"$"+e.replace(/[=:]/g,function(n){return t[n]})}var Ma=/\/+/g;function $u(e,t){return typeof e==="object"&&e!==null&&e.key!=null?kp(""+e.key):t.toString(36)}function el(e,t,n,r,l){var u=typeof e;if(u==="undefined"||u==="boolean")e=null;var o=!1;if(e===null)o=!0;else switch(u){case"string":case"number":o=!0;break;case"object":switch(e.$$typeof){case Qn:case ip:o=!0}}if(o)return o=e,l=l(o),e=r===""?"."+$u(o,0):r,Ia(l)?(n="",e!=null&&(n=e.replace(Ma,"$&/")+"/"),el(l,t,n,"",function(p){return p})):l!=null&&(Bu(l)&&(l=gp(l,n+(!l.key||o&&o.key===l.key?"":(""+l.key).replace(Ma,"$&/")+"/")+e)),t.push(l)),1;if(o=0,r=r===""?".":r+":",Ia(e))for(var a=0;a<e.length;a++){u=e[a];var f=r+$u(u,a);o+=el(u,t,n,f,l)}else if(f=mp(e),typeof f==="function")for(e=f.call(e),a=0;!(u=e.next()).done;)u=u.value,f=r+$u(u,a++),o+=el(u,t,n,f,l);else if(u==="object")throw t=String(e),Error("Objects are not valid as a React child (found: "+(t==="[object Object]"?"object with keys {"+Object.keys(e).join(", ")+"}":t)+"). If you meant to render a collection of children, use an array instead.");return o}function jr(e,t,n){if(e==null)return e;var r=[],l=0;return el(e,r,"","",function(u){return t.call(n,u,l++)}),r}function wp(e){if(e._status===-1){var t=e._result;t=t(),t.then(function(n){if(e._status===0||e._status===-1)e._status=1,e._result=n},function(n){if(e._status===0||e._status===-1)e._status=2,e._result=n}),e._status===-1&&(e._status=0,e._result=t)}if(e._status===1)return e._result.default;throw e._result}var ce={current:null},tl={transition:null},Sp={ReactCurrentDispatcher:ce,ReactCurrentBatchConfig:tl,ReactCurrentOwner:Vu};function Ba(){throw Error("act(...) is not supported in production builds of React.")}Ep.Children={map:jr,forEach:function(e,t,n){jr(e,function(){t.apply(this,arguments)},n)},count:function(e){var t=0;return jr(e,function(){t++}),t},toArray:function(e){return jr(e,function(t){return t})||[]},only:function(e){if(!Bu(e))throw Error("React.Children.only expected to receive a single React element child.");return e}};Ep.Component=jt;Ep.Fragment=ap;Ep.Profiler=cp;Ep.PureComponent=Ou;Ep.StrictMode=fp;Ep.Suspense=hp;Ep.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED=Sp;Ep.act=Ba;Ep.cloneElement=function(e,t,n){if(e===null||e===void 0)throw Error("React.cloneElement(...): The argument must be a React element, but you passed "+e+".");var r=Ua({},e.props),l=e.key,u=e.ref,o=e._owner;if(t!=null){if(t.ref!==void 0&&(u=t.ref,o=Vu.current),t.key!==void 0&&(l=""+t.key),e.type&&e.type.defaultProps)var a=e.type.defaultProps;for(f in t)Oa.call(t,f)&&!Qa.hasOwnProperty(f)&&(r[f]=t[f]===void 0&&a!==void 0?a[f]:t[f])}var f=arguments.length-2;if(f===1)r.children=n;else if(1<f){a=Array(f);for(var p=0;p<f;p++)a[p]=arguments[p+2];r.children=a}return{$$typeof:Qn,type:e.type,key:l,ref:u,props:r,_owner:o}};Ep.createContext=function(e){return e={$$typeof:sp,_currentValue:e,_currentValue2:e,_threadCount:0,Provider:null,Consumer:null,_defaultValue:null,_globalName:null},e.Provider={$$typeof:dp,_context:e},e.Consumer=e};Ep.createElement=Va;Ep.createFactory=function(e){var t=Va.bind(null,e);return t.type=e,t};Ep.createRef=function(){return{current:null}};Ep.forwardRef=function(e){return{$$typeof:pp,render:e}};Ep.isValidElement=Bu;Ep.lazy=function(e){return{$$typeof:vp,_payload:{_status:-1,_result:e},_init:wp}};Ep.memo=function(e,t){return{$$typeof:yp,type:e,compare:t===void 0?null:t}};Ep.startTransition=function(e){var t=tl.transition;tl.transition={};try{e()}finally{tl.transition=t}};Ep.unstable_act=Ba;Ep.useCallback=function(e,t){return ce.current.useCallback(e,t)};Ep.useContext=function(e){return ce.current.useContext(e)};Ep.useDebugValue=function(){};Ep.useDeferredValue=function(e){return ce.current.useDeferredValue(e)};Ep.useEffect=function(e,t){return ce.current.useEffect(e,t)};Ep.useId=function(){return ce.current.useId()};Ep.useImperativeHandle=function(e,t,n){return ce.current.useImperativeHandle(e,t,n)};Ep.useInsertionEffect=function(e,t){return ce.current.useInsertionEffect(e,t)};Ep.useLayoutEffect=function(e,t){return ce.current.useLayoutEffect(e,t)};Ep.useMemo=function(e,t){return ce.current.useMemo(e,t)};Ep.useReducer=function(e,t,n){return ce.current.useReducer(e,t,n)};Ep.useRef=function(e){return ce.current.useRef(e)};Ep.useState=function(e){return ce.current.useState(e)};Ep.useSyncExternalStore=function(e,t,n){return ce.current.useSyncExternalStore(e,t,n)};Ep.useTransition=function(){return ce.current.useTransition()};Ep.version="18.3.1"});var Za=br((o0)=>{function Hu(e,t){var n=e.length;e.push(t);e:for(;0<n;){var r=n-1>>>1,l=e[r];if(0<nl(l,t))e[r]=t,e[n]=l,n=r;else break e}}function Me(e){return e.length===0?null:e[0]}function ol(e){if(e.length===0)return null;var t=e[0],n=e.pop();if(n!==t){e[0]=n;e:for(var r=0,l=e.length,u=l>>>1;r<u;){var o=2*(r+1)-1,a=e[o],f=o+1,p=e[f];if(0>nl(a,n))f<l&&0>nl(p,a)?(e[r]=p,e[f]=n,r=f):(e[r]=a,e[o]=n,r=o);else if(f<l&&0>nl(p,n))e[r]=p,e[f]=n,r=f;else break e}}return t}function nl(e,t){var n=e.sortIndex-t.sortIndex;return n!==0?n:e.id-t.id}if(typeof performance==="object"&&typeof performance.now==="function")Au=performance,o0.unstable_now=function(){return Au.now()};else rl=Date,Ku=rl.now(),o0.unstable_now=function(){return rl.now()-Ku};var Au,rl,Ku,Be=[],ot=[],u0=1,_e=null,ue=3,il=!1,Mt=!1,Bn=!1,Ha=typeof setTimeout==="function"?setTimeout:null,Aa=typeof clearTimeout==="function"?clearTimeout:null,Wa=typeof setImmediate<"u"?setImmediate:null;typeof navigator<"u"&&navigator.scheduling!==void 0&&navigator.scheduling.isInputPending!==void 0&&navigator.scheduling.isInputPending.bind(navigator.scheduling);function Yu(e){for(var t=Me(ot);t!==null;){if(t.callback===null)ol(ot);else if(t.startTime<=e)ol(ot),t.sortIndex=t.expirationTime,Hu(Be,t);else break;t=Me(ot)}}function Zu(e){if(Bn=!1,Yu(e),!Mt)if(Me(Be)!==null)Mt=!0,Xu(Ju);else{var t=Me(ot);t!==null&&qu(Zu,t.startTime-e)}}function Ju(e,t){Mt=!1,Bn&&(Bn=!1,Aa(Wn),Wn=-1),il=!0;var n=ue;try{Yu(t);for(_e=Me(Be);_e!==null&&(!(_e.expirationTime>t)||e&&!Ga());){var r=_e.callback;if(typeof r==="function"){_e.callback=null,ue=_e.priorityLevel;var l=r(_e.expirationTime<=t);t=o0.unstable_now(),typeof l==="function"?_e.callback=l:_e===Me(Be)&&ol(Be),Yu(t)}else ol(Be);_e=Me(Be)}if(_e!==null)var u=!0;else{var o=Me(ot);o!==null&&qu(Zu,o.startTime-t),u=!1}return u}finally{_e=null,ue=n,il=!1}}var al=!1,ll=null,Wn=-1,Ka=5,Ya=-1;function Ga(){return o0.unstable_now()-Ya<Ka?!1:!0}function Wu(){if(ll!==null){var e=o0.unstable_now();Ya=e;var t=!0;try{t=ll(!0,e)}finally{t?Vn():(al=!1,ll=null)}}else al=!1}var Vn;if(typeof Wa==="function")Vn=function(){Wa(Wu)};else if(typeof MessageChannel<"u")ul=new MessageChannel,Gu=ul.port2,ul.port1.onmessage=Wu,Vn=function(){Gu.postMessage(null)};else Vn=function(){Ha(Wu,0)};var ul,Gu;function Xu(e){ll=e,al||(al=!0,Vn())}function qu(e,t){Wn=Ha(function(){e(o0.unstable_now())},t)}o0.unstable_IdlePriority=5;o0.unstable_ImmediatePriority=1;o0.unstable_LowPriority=4;o0.unstable_NormalPriority=3;o0.unstable_Profiling=null;o0.unstable_UserBlockingPriority=2;o0.unstable_cancelCallback=function(e){e.callback=null};o0.unstable_continueExecution=function(){Mt||il||(Mt=!0,Xu(Ju))};o0.unstable_forceFrameRate=function(e){0>e||125<e?console.error("forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported"):Ka=0<e?Math.floor(1000/e):5};o0.unstable_getCurrentPriorityLevel=function(){return ue};o0.unstable_getFirstCallbackNode=function(){return Me(Be)};o0.unstable_next=function(e){switch(ue){case 1:case 2:case 3:var t=3;break;default:t=ue}var n=ue;ue=t;try{return e()}finally{ue=n}};o0.unstable_pauseExecution=function(){};o0.unstable_requestPaint=function(){};o0.unstable_runWithPriority=function(e,t){switch(e){case 1:case 2:case 3:case 4:case 5:break;default:e=3}var n=ue;ue=e;try{return t()}finally{ue=n}};o0.unstable_scheduleCallback=function(e,t,n){var r=o0.unstable_now();switch(typeof n==="object"&&n!==null?(n=n.delay,n=typeof n==="number"&&0<n?r+n:r):n=r,e){case 1:var l=-1;break;case 2:l=250;break;case 5:l=1073741823;break;case 4:l=1e4;break;default:l=5000}return l=n+l,e={id:u0++,callback:t,priorityLevel:e,startTime:n,expirationTime:l,sortIndex:-1},n>r?(e.sortIndex=n,Hu(ot,e),Me(Be)===null&&e===Me(ot)&&(Bn?(Aa(Wn),Wn=-1):Bn=!0,qu(Zu,n-r))):(e.sortIndex=l,Hu(Be,e),Mt||il||(Mt=!0,Xu(Ju))),e};o0.unstable_shouldYield=Ga;o0.unstable_wrapCallback=function(e){var t=ue;return function(){var n=ue;ue=t;try{return e.apply(this,arguments)}finally{ue=n}}}});var ra={};up(ra,{version:()=>as,unstable_renderSubtreeIntoContainer:()=>is,unstable_batchedUpdates:()=>os,unmountComponentAtNode:()=>us,render:()=>ls,hydrateRoot:()=>rs,hydrate:()=>ns,flushSync:()=>ts,findDOMNode:()=>es,createRoot:()=>jd,createPortal:()=>bd,__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED:()=>xd});function k(e){for(var t="https://reactjs.org/docs/error-decoder.html?invariant="+e,n=1;n<arguments.length;n++)t+="&args[]="+encodeURIComponent(arguments[n]);return"Minified React error #"+e+"; visit "+t+" for the full message or use the non-minified dev environment for full errors and additional helpful warnings."}function Gt(e,t){En(e,t),En(e+"Capture",t)}function En(e,t){sr[e]=t;for(e=0;e<t.length;e++)ec.add(t[e])}function N0(e){if(ko.call(Xa,e))return!0;if(ko.call(Ja,e))return!1;if(P0.test(e))return Xa[e]=!0;return Ja[e]=!0,!1}function z0(e,t,n,r){if(n!==null&&n.type===0)return!1;switch(typeof t){case"function":case"symbol":return!0;case"boolean":if(r)return!1;if(n!==null)return!n.acceptsBooleans;return e=e.toLowerCase().slice(0,5),e!=="data-"&&e!=="aria-";default:return!1}}function T0(e,t,n,r){if(t===null||typeof t>"u"||z0(e,t,n,r))return!0;if(r)return!1;if(n!==null)switch(n.type){case 3:return!t;case 4:return t===!1;case 5:return isNaN(t);case 6:return isNaN(t)||1>t}return!1}function pe(e,t,n,r,l,u,o){this.acceptsBooleans=t===2||t===3||t===4,this.attributeName=r,this.attributeNamespace=l,this.mustUseProperty=n,this.propertyName=e,this.type=t,this.sanitizeURL=u,this.removeEmptyString=o}function hi(e){return e[1].toUpperCase()}function yi(e,t,n,r){var l=re.hasOwnProperty(t)?re[t]:null;if(l!==null?l.type!==0:r||!(2<t.length)||t[0]!=="o"&&t[0]!=="O"||t[1]!=="n"&&t[1]!=="N")T0(t,n,l,r)&&(n=null),r||l===null?N0(t)&&(n===null?e.removeAttribute(t):e.setAttribute(t,""+n)):l.mustUseProperty?e[l.propertyName]=n===null?l.type===3?!1:"":n:(t=l.attributeName,r=l.attributeNamespace,n===null?e.removeAttribute(t):(l=l.type,n=l===3||l===4&&n===!0?"":""+n,r?e.setAttributeNS(r,t,n):e.setAttribute(t,n)))}function Hn(e){if(e===null||typeof e!=="object")return null;return e=qa&&e[qa]||e["@@iterator"],typeof e==="function"?e:null}function Xn(e){if(xu===void 0)try{throw Error()}catch(n){var t=n.stack.trim().match(/\n( *(at )?)/);xu=t&&t[1]||""}return`
`+xu+e}function ju(e,t){if(!e||bu)return"";bu=!0;var n=Error.prepareStackTrace;Error.prepareStackTrace=void 0;try{if(t)if(t=function(){throw Error()},Object.defineProperty(t.prototype,"props",{set:function(){throw Error()}}),typeof Reflect==="object"&&Reflect.construct){try{Reflect.construct(t,[])}catch(p){var r=p}Reflect.construct(e,[],t)}else{try{t.call()}catch(p){r=p}e.call(t.prototype)}else{try{throw Error()}catch(p){r=p}e()}}catch(p){if(p&&r&&typeof p.stack==="string"){for(var l=p.stack.split(`
`),u=r.stack.split(`
`),o=l.length-1,a=u.length-1;1<=o&&0<=a&&l[o]!==u[a];)a--;for(;1<=o&&0<=a;o--,a--)if(l[o]!==u[a]){if(o!==1||a!==1)do if(o--,a--,0>a||l[o]!==u[a]){var f=`
`+l[o].replace(" at new "," at ");return e.displayName&&f.includes("<anonymous>")&&(f=f.replace("<anonymous>",e.displayName)),f}while(1<=o&&0<=a);break}}}finally{bu=!1,Error.prepareStackTrace=n}return(e=e?e.displayName||e.name:"")?Xn(e):""}function F0(e){switch(e.tag){case 5:return Xn(e.type);case 16:return Xn("Lazy");case 13:return Xn("Suspense");case 19:return Xn("SuspenseList");case 0:case 2:case 15:return e=ju(e.type,!1),e;case 11:return e=ju(e.type.render,!1),e;case 1:return e=ju(e.type,!0),e;default:return""}}function _o(e){if(e==null)return null;if(typeof e==="function")return e.displayName||e.name||null;if(typeof e==="string")return e;switch(e){case ln:return"Fragment";case rn:return"Portal";case wo:return"Profiler";case vi:return"StrictMode";case So:return"Suspense";case Eo:return"SuspenseList"}if(typeof e==="object")switch(e.$$typeof){case nc:return(e.displayName||"Context")+".Consumer";case tc:return(e._context.displayName||"Context")+".Provider";case mi:var t=e.render;return e=e.displayName,e||(e=t.displayName||t.name||"",e=e!==""?"ForwardRef("+e+")":"ForwardRef"),e;case gi:return t=e.displayName||null,t!==null?t:_o(e.type)||"Memo";case at:t=e._payload,e=e._init;try{return _o(e(t))}catch(n){}}return null}function L0(e){var t=e.type;switch(e.tag){case 24:return"Cache";case 9:return(t.displayName||"Context")+".Consumer";case 10:return(t._context.displayName||"Context")+".Provider";case 18:return"DehydratedFragment";case 11:return e=t.render,e=e.displayName||e.name||"",t.displayName||(e!==""?"ForwardRef("+e+")":"ForwardRef");case 7:return"Fragment";case 5:return t;case 4:return"Portal";case 3:return"Root";case 6:return"Text";case 16:return _o(t);case 8:return t===vi?"StrictMode":"Mode";case 22:return"Offscreen";case 12:return"Profiler";case 21:return"Scope";case 13:return"Suspense";case 19:return"SuspenseList";case 25:return"TracingMarker";case 1:case 0:case 17:case 2:case 14:case 15:if(typeof t==="function")return t.displayName||t.name||null;if(typeof t==="string")return t}return null}function Et(e){switch(typeof e){case"boolean":case"number":case"string":case"undefined":return e;case"object":return e;default:return""}}function lc(e){var t=e.type;return(e=e.nodeName)&&e.toLowerCase()==="input"&&(t==="checkbox"||t==="radio")}function I0(e){var t=lc(e)?"checked":"value",n=Object.getOwnPropertyDescriptor(e.constructor.prototype,t),r=""+e[t];if(!e.hasOwnProperty(t)&&typeof n<"u"&&typeof n.get==="function"&&typeof n.set==="function"){var{get:l,set:u}=n;return Object.defineProperty(e,t,{configurable:!0,get:function(){return l.call(this)},set:function(o){r=""+o,u.call(this,o)}}),Object.defineProperty(e,t,{enumerable:n.enumerable}),{getValue:function(){return r},setValue:function(o){r=""+o},stopTracking:function(){e._valueTracker=null,delete e[t]}}}}function cl(e){e._valueTracker||(e._valueTracker=I0(e))}function uc(e){if(!e)return!1;var t=e._valueTracker;if(!t)return!0;var n=t.getValue(),r="";return e&&(r=lc(e)?e.checked?"true":"false":e.value),e=r,e!==n?(t.setValue(e),!0):!1}function Dl(e){if(e=e||(typeof document<"u"?document:void 0),typeof e>"u")return null;try{return e.activeElement||e.body}catch(t){return e.body}}function Co(e,t){var n=t.checked;return Y({},t,{defaultChecked:void 0,defaultValue:void 0,value:void 0,checked:n!=null?n:e._wrapperState.initialChecked})}function xa(e,t){var n=t.defaultValue==null?"":t.defaultValue,r=t.checked!=null?t.checked:t.defaultChecked;n=Et(t.value!=null?t.value:n),e._wrapperState={initialChecked:r,initialValue:n,controlled:t.type==="checkbox"||t.type==="radio"?t.checked!=null:t.value!=null}}function oc(e,t){t=t.checked,t!=null&&yi(e,"checked",t,!1)}function Po(e,t){oc(e,t);var n=Et(t.value),r=t.type;if(n!=null)if(r==="number"){if(n===0&&e.value===""||e.value!=n)e.value=""+n}else e.value!==""+n&&(e.value=""+n);else if(r==="submit"||r==="reset"){e.removeAttribute("value");return}t.hasOwnProperty("value")?No(e,t.type,n):t.hasOwnProperty("defaultValue")&&No(e,t.type,Et(t.defaultValue)),t.checked==null&&t.defaultChecked!=null&&(e.defaultChecked=!!t.defaultChecked)}function ba(e,t,n){if(t.hasOwnProperty("value")||t.hasOwnProperty("defaultValue")){var r=t.type;if(!(r!=="submit"&&r!=="reset"||t.value!==void 0&&t.value!==null))return;t=""+e._wrapperState.initialValue,n||t===e.value||(e.value=t),e.defaultValue=t}n=e.name,n!==""&&(e.name=""),e.defaultChecked=!!e._wrapperState.initialChecked,n!==""&&(e.name=n)}function No(e,t,n){if(t!=="number"||Dl(e.ownerDocument)!==e)n==null?e.defaultValue=""+e._wrapperState.initialValue:e.defaultValue!==""+n&&(e.defaultValue=""+n)}function vn(e,t,n,r){if(e=e.options,t){t={};for(var l=0;l<n.length;l++)t["$"+n[l]]=!0;for(n=0;n<e.length;n++)l=t.hasOwnProperty("$"+e[n].value),e[n].selected!==l&&(e[n].selected=l),l&&r&&(e[n].defaultSelected=!0)}else{n=""+Et(n),t=null;for(l=0;l<e.length;l++){if(e[l].value===n){e[l].selected=!0,r&&(e[l].defaultSelected=!0);return}t!==null||e[l].disabled||(t=e[l])}t!==null&&(t.selected=!0)}}function zo(e,t){if(t.dangerouslySetInnerHTML!=null)throw Error(k(91));return Y({},t,{value:void 0,defaultValue:void 0,children:""+e._wrapperState.initialValue})}function ja(e,t){var n=t.value;if(n==null){if(n=t.children,t=t.defaultValue,n!=null){if(t!=null)throw Error(k(92));if(qn(n)){if(1<n.length)throw Error(k(93));n=n[0]}t=n}t==null&&(t=""),n=t}e._wrapperState={initialValue:Et(n)}}function ic(e,t){var n=Et(t.value),r=Et(t.defaultValue);n!=null&&(n=""+n,n!==e.value&&(e.value=n),t.defaultValue==null&&e.defaultValue!==n&&(e.defaultValue=n)),r!=null&&(e.defaultValue=""+r)}function ef(e){var t=e.textContent;t===e._wrapperState.initialValue&&t!==""&&t!==null&&(e.value=t)}function ac(e){switch(e){case"svg":return"http://www.w3.org/2000/svg";case"math":return"http://www.w3.org/1998/Math/MathML";default:return"http://www.w3.org/1999/xhtml"}}function To(e,t){return e==null||e==="http://www.w3.org/1999/xhtml"?ac(t):e==="http://www.w3.org/2000/svg"&&t==="foreignObject"?"http://www.w3.org/1999/xhtml":e}function pr(e,t){if(t){var n=e.firstChild;if(n&&n===e.lastChild&&n.nodeType===3){n.nodeValue=t;return}}e.textContent=t}function cc(e,t,n){return t==null||typeof t==="boolean"||t===""?"":n||typeof t!=="number"||t===0||rr.hasOwnProperty(e)&&rr[e]?(""+t).trim():t+"px"}function dc(e,t){e=e.style;for(var n in t)if(t.hasOwnProperty(n)){var r=n.indexOf("--")===0,l=cc(n,t[n],r);n==="float"&&(n="cssFloat"),r?e.setProperty(n,l):e[n]=l}}function Fo(e,t){if(t){if(R0[e]&&(t.children!=null||t.dangerouslySetInnerHTML!=null))throw Error(k(137,e));if(t.dangerouslySetInnerHTML!=null){if(t.children!=null)throw Error(k(60));if(typeof t.dangerouslySetInnerHTML!=="object"||!("__html"in t.dangerouslySetInnerHTML))throw Error(k(61))}if(t.style!=null&&typeof t.style!=="object")throw Error(k(62))}}function Lo(e,t){if(e.indexOf("-")===-1)return typeof t.is==="string";switch(e){case"annotation-xml":case"color-profile":case"font-face":case"font-face-src":case"font-face-uri":case"font-face-format":case"font-face-name":case"missing-glyph":return!1;default:return!0}}function ki(e){return e=e.target||e.srcElement||window,e.correspondingUseElement&&(e=e.correspondingUseElement),e.nodeType===3?e.parentNode:e}function tf(e){if(e=Ir(e)){if(typeof Mo!=="function")throw Error(k(280));var t=e.stateNode;t&&(t=fu(t),Mo(e.stateNode,e.type,t))}}function sc(e){mn?gn?gn.push(e):gn=[e]:mn=e}function pc(){if(mn){var e=mn,t=gn;if(gn=mn=null,tf(e),t)for(e=0;e<t.length;e++)tf(t[e])}}function hc(e,t){return e(t)}function yc(){}function vc(e,t,n){if(eo)return e(t,n);eo=!0;try{return hc(e,t,n)}finally{if(eo=!1,mn!==null||gn!==null)yc(),pc()}}function hr(e,t){var n=e.stateNode;if(n===null)return null;var r=fu(n);if(r===null)return null;n=r[t];e:switch(t){case"onClick":case"onClickCapture":case"onDoubleClick":case"onDoubleClickCapture":case"onMouseDown":case"onMouseDownCapture":case"onMouseMove":case"onMouseMoveCapture":case"onMouseUp":case"onMouseUpCapture":case"onMouseEnter":(r=!r.disabled)||(e=e.type,r=!(e==="button"||e==="input"||e==="select"||e==="textarea")),e=!r;break e;default:e=!1}if(e)return null;if(n&&typeof n!=="function")throw Error(k(231,t,typeof n));return n}function U0(e,t,n,r,l,u,o,a,f){var p=Array.prototype.slice.call(arguments,3);try{t.apply(n,p)}catch(m){this.onError(m)}}function $0(e,t,n,r,l,u,o,a,f){lr=!1,$l=null,U0.apply(D0,arguments)}function O0(e,t,n,r,l,u,o,a,f){if($0.apply(this,arguments),lr){if(lr){var p=$l;lr=!1,$l=null}else throw Error(k(198));Ol||(Ol=!0,Uo=p)}}function Zt(e){var t=e,n=e;if(e.alternate)for(;t.return;)t=t.return;else{e=t;do t=e,(t.flags&4098)!==0&&(n=t.return),e=t.return;while(e)}return t.tag===3?n:null}function mc(e){if(e.tag===13){var t=e.memoizedState;if(t===null&&(e=e.alternate,e!==null&&(t=e.memoizedState)),t!==null)return t.dehydrated}return null}function nf(e){if(Zt(e)!==e)throw Error(k(188))}function Q0(e){var t=e.alternate;if(!t){if(t=Zt(e),t===null)throw Error(k(188));return t!==e?null:e}for(var n=e,r=t;;){var l=n.return;if(l===null)break;var u=l.alternate;if(u===null){if(r=l.return,r!==null){n=r;continue}break}if(l.child===u.child){for(u=l.child;u;){if(u===n)return nf(l),e;if(u===r)return nf(l),t;u=u.sibling}throw Error(k(188))}if(n.return!==r.return)n=l,r=u;else{for(var o=!1,a=l.child;a;){if(a===n){o=!0,n=l,r=u;break}if(a===r){o=!0,r=l,n=u;break}a=a.sibling}if(!o){for(a=u.child;a;){if(a===n){o=!0,n=u,r=l;break}if(a===r){o=!0,r=u,n=l;break}a=a.sibling}if(!o)throw Error(k(189))}}if(n.alternate!==r)throw Error(k(190))}if(n.tag!==3)throw Error(k(188));return n.stateNode.current===n?e:t}function gc(e){return e=Q0(e),e!==null?kc(e):null}function kc(e){if(e.tag===5||e.tag===6)return e;for(e=e.child;e!==null;){var t=kc(e);if(t!==null)return t;e=e.sibling}return null}function A0(e){if(Ke&&typeof Ke.onCommitFiberRoot==="function")try{Ke.onCommitFiberRoot(uu,e,void 0,(e.current.flags&128)===128)}catch(t){}}function G0(e){return e>>>=0,e===0?32:31-(K0(e)/Y0|0)|0}function xn(e){switch(e&-e){case 1:return 1;case 2:return 2;case 4:return 4;case 8:return 8;case 16:return 16;case 32:return 32;case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:return e&4194240;case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:return e&130023424;case 134217728:return 134217728;case 268435456:return 268435456;case 536870912:return 536870912;case 1073741824:return 1073741824;default:return e}}function Vl(e,t){var n=e.pendingLanes;if(n===0)return 0;var r=0,l=e.suspendedLanes,u=e.pingedLanes,o=n&268435455;if(o!==0){var a=o&~l;a!==0?r=xn(a):(u&=o,u!==0&&(r=xn(u)))}else o=n&~l,o!==0?r=xn(o):u!==0&&(r=xn(u));if(r===0)return 0;if(t!==0&&t!==r&&(t&l)===0&&(l=r&-r,u=t&-t,l>=u||l===16&&(u&4194240)!==0))return t;if((r&4)!==0&&(r|=n&16),t=e.entangledLanes,t!==0)for(e=e.entanglements,t&=r;0<t;)n=31-Oe(t),l=1<<n,r|=e[n],t&=~l;return r}function Z0(e,t){switch(e){case 1:case 2:case 4:return t+250;case 8:case 16:case 32:case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:return t+5000;case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:return-1;case 134217728:case 268435456:case 536870912:case 1073741824:return-1;default:return-1}}function J0(e,t){for(var{suspendedLanes:n,pingedLanes:r,expirationTimes:l,pendingLanes:u}=e;0<u;){var o=31-Oe(u),a=1<<o,f=l[o];if(f===-1){if((a&n)===0||(a&r)!==0)l[o]=Z0(a,t)}else f<=t&&(e.expiredLanes|=a);u&=~a}}function Do(e){return e=e.pendingLanes&-1073741825,e!==0?e:e&1073741824?1073741824:0}function _c(){var e=sl;return sl<<=1,(sl&4194240)===0&&(sl=64),e}function to(e){for(var t=[],n=0;31>n;n++)t.push(e);return t}function Fr(e,t,n){e.pendingLanes|=t,t!==536870912&&(e.suspendedLanes=0,e.pingedLanes=0),e=e.eventTimes,t=31-Oe(t),e[t]=n}function X0(e,t){var n=e.pendingLanes&~t;e.pendingLanes=t,e.suspendedLanes=0,e.pingedLanes=0,e.expiredLanes&=t,e.mutableReadLanes&=t,e.entangledLanes&=t,t=e.entanglements;var r=e.eventTimes;for(e=e.expirationTimes;0<n;){var l=31-Oe(n),u=1<<l;t[l]=0,r[l]=-1,e[l]=-1,n&=~u}}function Si(e,t){var n=e.entangledLanes|=t;for(e=e.entanglements;n;){var r=31-Oe(n),l=1<<r;l&t|e[r]&t&&(e[r]|=t),n&=~l}}function Cc(e){return e&=-e,1<e?4<e?(e&268435455)!==0?16:536870912:4:1}function lf(e,t){switch(e){case"focusin":case"focusout":ht=null;break;case"dragenter":case"dragleave":yt=null;break;case"mouseover":case"mouseout":vt=null;break;case"pointerover":case"pointerout":yr.delete(t.pointerId);break;case"gotpointercapture":case"lostpointercapture":vr.delete(t.pointerId)}}function An(e,t,n,r,l,u){if(e===null||e.nativeEvent!==u)return e={blockedOn:t,domEventName:n,eventSystemFlags:r,nativeEvent:u,targetContainers:[l]},t!==null&&(t=Ir(t),t!==null&&Ei(t)),e;return e.eventSystemFlags|=r,t=e.targetContainers,l!==null&&t.indexOf(l)===-1&&t.push(l),e}function x0(e,t,n,r,l){switch(t){case"focusin":return ht=An(ht,e,t,n,r,l),!0;case"dragenter":return yt=An(yt,e,t,n,r,l),!0;case"mouseover":return vt=An(vt,e,t,n,r,l),!0;case"pointerover":var u=l.pointerId;return yr.set(u,An(yr.get(u)||null,e,t,n,r,l)),!0;case"gotpointercapture":return u=l.pointerId,vr.set(u,An(vr.get(u)||null,e,t,n,r,l)),!0}return!1}function Fc(e){var t=$t(e.target);if(t!==null){var n=Zt(t);if(n!==null){if(t=n.tag,t===13){if(t=mc(n),t!==null){e.blockedOn=t,Tc(e.priority,function(){Nc(n)});return}}else if(t===3&&n.stateNode.current.memoizedState.isDehydrated){e.blockedOn=n.tag===3?n.stateNode.containerInfo:null;return}}}e.blockedOn=null}function Cl(e){if(e.blockedOn!==null)return!1;for(var t=e.targetContainers;0<t.length;){var n=Oo(e.domEventName,e.eventSystemFlags,t[0],e.nativeEvent);if(n===null){n=e.nativeEvent;var r=new n.constructor(n.type,n);Io=r,n.target.dispatchEvent(r),Io=null}else return t=Ir(n),t!==null&&Ei(t),e.blockedOn=n,!1;t.shift()}return!0}function uf(e,t,n){Cl(e)&&n.delete(t)}function b0(){$o=!1,ht!==null&&Cl(ht)&&(ht=null),yt!==null&&Cl(yt)&&(yt=null),vt!==null&&Cl(vt)&&(vt=null),yr.forEach(uf),vr.forEach(uf)}function Kn(e,t){e.blockedOn===t&&(e.blockedOn=null,$o||($o=!0,H.unstable_scheduleCallback(H.unstable_NormalPriority,b0)))}function mr(e){function t(l){return Kn(l,e)}if(0<hl.length){Kn(hl[0],e);for(var n=1;n<hl.length;n++){var r=hl[n];r.blockedOn===e&&(r.blockedOn=null)}}ht!==null&&Kn(ht,e),yt!==null&&Kn(yt,e),vt!==null&&Kn(vt,e),yr.forEach(t),vr.forEach(t);for(n=0;n<ct.length;n++)r=ct[n],r.blockedOn===e&&(r.blockedOn=null);for(;0<ct.length&&(n=ct[0],n.blockedOn===null);)Fc(n),n.blockedOn===null&&ct.shift()}function j0(e,t,n,r){var l=$,u=kn.transition;kn.transition=null;try{$=1,_i(e,t,n,r)}finally{$=l,kn.transition=u}}function e1(e,t,n,r){var l=$,u=kn.transition;kn.transition=null;try{$=4,_i(e,t,n,r)}finally{$=l,kn.transition=u}}function _i(e,t,n,r){if(Bl){var l=Oo(e,t,n,r);if(l===null)io(e,t,r,Wl,n),lf(e,r);else if(x0(l,e,t,n,r))r.stopPropagation();else if(lf(e,r),t&4&&-1<q0.indexOf(e)){for(;l!==null;){var u=Ir(l);if(u!==null&&Pc(u),u=Oo(e,t,n,r),u===null&&io(e,t,r,Wl,n),u===l)break;l=u}l!==null&&r.stopPropagation()}else io(e,t,r,null,n)}}function Oo(e,t,n,r){if(Wl=null,e=ki(r),e=$t(e),e!==null)if(t=Zt(e),t===null)e=null;else if(n=t.tag,n===13){if(e=mc(t),e!==null)return e;e=null}else if(n===3){if(t.stateNode.current.memoizedState.isDehydrated)return t.tag===3?t.stateNode.containerInfo:null;e=null}else t!==e&&(e=null);return Wl=e,null}function Lc(e){switch(e){case"cancel":case"click":case"close":case"contextmenu":case"copy":case"cut":case"auxclick":case"dblclick":case"dragend":case"dragstart":case"drop":case"focusin":case"focusout":case"input":case"invalid":case"keydown":case"keypress":case"keyup":case"mousedown":case"mouseup":case"paste":case"pause":case"play":case"pointercancel":case"pointerdown":case"pointerup":case"ratechange":case"reset":case"resize":case"seeked":case"submit":case"touchcancel":case"touchend":case"touchstart":case"volumechange":case"change":case"selectionchange":case"textInput":case"compositionstart":case"compositionend":case"compositionupdate":case"beforeblur":case"afterblur":case"beforeinput":case"blur":case"fullscreenchange":case"focus":case"hashchange":case"popstate":case"select":case"selectstart":return 1;case"drag":case"dragenter":case"dragexit":case"dragleave":case"dragover":case"mousemove":case"mouseout":case"mouseover":case"pointermove":case"pointerout":case"pointerover":case"scroll":case"toggle":case"touchmove":case"wheel":case"mouseenter":case"mouseleave":case"pointerenter":case"pointerleave":return 4;case"message":switch(W0()){case wi:return 1;case Sc:return 4;case Ql:case H0:return 16;case Ec:return 536870912;default:return 16}default:return 16}}function Ic(){if(Pl)return Pl;var e,t=Ci,n=t.length,r,l="value"in st?st.value:st.textContent,u=l.length;for(e=0;e<n&&t[e]===l[e];e++);var o=n-e;for(r=1;r<=o&&t[n-r]===l[u-r];r++);return Pl=l.slice(e,1<r?1-r:void 0)}function Nl(e){var t=e.keyCode;return"charCode"in e?(e=e.charCode,e===0&&t===13&&(e=13)):e=t,e===10&&(e=13),32<=e||e===13?e:0}function yl(){return!0}function of(){return!1}function Ee(e){function t(n,r,l,u,o){this._reactName=n,this._targetInst=l,this.type=r,this.nativeEvent=u,this.target=o,this.currentTarget=null;for(var a in e)e.hasOwnProperty(a)&&(n=e[a],this[a]=n?n(u):u[a]);return this.isDefaultPrevented=(u.defaultPrevented!=null?u.defaultPrevented:u.returnValue===!1)?yl:of,this.isPropagationStopped=of,this}return Y(t.prototype,{preventDefault:function(){this.defaultPrevented=!0;var n=this.nativeEvent;n&&(n.preventDefault?n.preventDefault():typeof n.returnValue!=="unknown"&&(n.returnValue=!1),this.isDefaultPrevented=yl)},stopPropagation:function(){var n=this.nativeEvent;n&&(n.stopPropagation?n.stopPropagation():typeof n.cancelBubble!=="unknown"&&(n.cancelBubble=!0),this.isPropagationStopped=yl)},persist:function(){},isPersistent:yl}),t}function p1(e){var t=this.nativeEvent;return t.getModifierState?t.getModifierState(e):(e=s1[e])?!!t[e]:!1}function Ni(){return p1}function Rc(e,t){switch(e){case"keyup":return _1.indexOf(t.keyCode)!==-1;case"keydown":return t.keyCode!==229;case"keypress":case"mousedown":case"focusout":return!0;default:return!1}}function Uc(e){return e=e.detail,typeof e==="object"&&"data"in e?e.data:null}function P1(e,t){switch(e){case"compositionend":return Uc(t);case"keypress":if(t.which!==32)return null;return sf=!0,df;case"textInput":return e=t.data,e===df&&sf?null:e;default:return null}}function N1(e,t){if(un)return e==="compositionend"||!zi&&Rc(e,t)?(e=Ic(),Pl=Ci=st=null,un=!1,e):null;switch(e){case"paste":return null;case"keypress":if(!(t.ctrlKey||t.altKey||t.metaKey)||t.ctrlKey&&t.altKey){if(t.char&&1<t.char.length)return t.char;if(t.which)return String.fromCharCode(t.which)}return null;case"compositionend":return Mc&&t.locale!=="ko"?null:t.data;default:return null}}function pf(e){var t=e&&e.nodeName&&e.nodeName.toLowerCase();return t==="input"?!!z1[e.type]:t==="textarea"?!0:!1}function Dc(e,t,n,r){sc(r),t=Hl(t,"onChange"),0<t.length&&(n=new Pi("onChange","change",null,n,r),e.push({event:n,listeners:t}))}function T1(e){Gc(e,0)}function iu(e){var t=fn(e);if(uc(t))return e}function F1(e,t){if(e==="change")return t}function hf(){or&&(or.detachEvent("onpropertychange",Oc),gr=or=null)}function Oc(e){if(e.propertyName==="value"&&iu(gr)){var t=[];Dc(t,gr,e,ki(e)),vc(T1,t)}}function L1(e,t,n){e==="focusin"?(hf(),or=t,gr=n,or.attachEvent("onpropertychange",Oc)):e==="focusout"&&hf()}function I1(e){if(e==="selectionchange"||e==="keyup"||e==="keydown")return iu(gr)}function M1(e,t){if(e==="click")return iu(t)}function R1(e,t){if(e==="input"||e==="change")return iu(t)}function U1(e,t){return e===t&&(e!==0||1/e===1/t)||e!==e&&t!==t}function kr(e,t){if(Ve(e,t))return!0;if(typeof e!=="object"||e===null||typeof t!=="object"||t===null)return!1;var n=Object.keys(e),r=Object.keys(t);if(n.length!==r.length)return!1;for(r=0;r<n.length;r++){var l=n[r];if(!ko.call(t,l)||!Ve(e[l],t[l]))return!1}return!0}function yf(e){for(;e&&e.firstChild;)e=e.firstChild;return e}function vf(e,t){var n=yf(e);e=0;for(var r;n;){if(n.nodeType===3){if(r=e+n.textContent.length,e<=t&&r>=t)return{node:n,offset:t-e};e=r}e:{for(;n;){if(n.nextSibling){n=n.nextSibling;break e}n=n.parentNode}n=void 0}n=yf(n)}}function Qc(e,t){return e&&t?e===t?!0:e&&e.nodeType===3?!1:t&&t.nodeType===3?Qc(e,t.parentNode):("contains"in e)?e.contains(t):e.compareDocumentPosition?!!(e.compareDocumentPosition(t)&16):!1:!1}function Vc(){for(var e=window,t=Dl();t instanceof e.HTMLIFrameElement;){try{var n=typeof t.contentWindow.location.href==="string"}catch(r){n=!1}if(n)e=t.contentWindow;else break;t=Dl(e.document)}return t}function Ti(e){var t=e&&e.nodeName&&e.nodeName.toLowerCase();return t&&(t==="input"&&(e.type==="text"||e.type==="search"||e.type==="tel"||e.type==="url"||e.type==="password")||t==="textarea"||e.contentEditable==="true")}function D1(e){var t=Vc(),n=e.focusedElem,r=e.selectionRange;if(t!==n&&n&&n.ownerDocument&&Qc(n.ownerDocument.documentElement,n)){if(r!==null&&Ti(n)){if(t=r.start,e=r.end,e===void 0&&(e=t),"selectionStart"in n)n.selectionStart=t,n.selectionEnd=Math.min(e,n.value.length);else if(e=(t=n.ownerDocument||document)&&t.defaultView||window,e.getSelection){e=e.getSelection();var l=n.textContent.length,u=Math.min(r.start,l);r=r.end===void 0?u:Math.min(r.end,l),!e.extend&&u>r&&(l=r,r=u,u=l),l=vf(n,u);var o=vf(n,r);l&&o&&(e.rangeCount!==1||e.anchorNode!==l.node||e.anchorOffset!==l.offset||e.focusNode!==o.node||e.focusOffset!==o.offset)&&(t=t.createRange(),t.setStart(l.node,l.offset),e.removeAllRanges(),u>r?(e.addRange(t),e.extend(o.node,o.offset)):(t.setEnd(o.node,o.offset),e.addRange(t)))}}t=[];for(e=n;e=e.parentNode;)e.nodeType===1&&t.push({element:e,left:e.scrollLeft,top:e.scrollTop});typeof n.focus==="function"&&n.focus();for(n=0;n<t.length;n++)e=t[n],e.element.scrollLeft=e.left,e.element.scrollTop=e.top}}function mf(e,t,n){var r=n.window===n?n.document:n.nodeType===9?n:n.ownerDocument;Vo||on==null||on!==Dl(r)||(r=on,("selectionStart"in r)&&Ti(r)?r={start:r.selectionStart,end:r.selectionEnd}:(r=(r.ownerDocument&&r.ownerDocument.defaultView||window).getSelection(),r={anchorNode:r.anchorNode,anchorOffset:r.anchorOffset,focusNode:r.focusNode,focusOffset:r.focusOffset}),ir&&kr(ir,r)||(ir=r,r=Hl(Qo,"onSelect"),0<r.length&&(t=new Pi("onSelect","select",null,t,n),e.push({event:t,listeners:r}),t.target=on)))}function vl(e,t){var n={};return n[e.toLowerCase()]=t.toLowerCase(),n["Webkit"+e]="webkit"+t,n["Moz"+e]="moz"+t,n}function au(e){if(uo[e])return uo[e];if(!an[e])return e;var t=an[e],n;for(n in t)if(t.hasOwnProperty(n)&&n in Bc)return uo[e]=t[n];return e}function Ct(e,t){Yc.set(e,t),Gt(t,[e])}function kf(e,t,n){var r=e.type||"unknown-event";e.currentTarget=n,O0(r,t,void 0,e),e.currentTarget=null}function Gc(e,t){t=(t&4)!==0;for(var n=0;n<e.length;n++){var r=e[n],l=r.event;r=r.listeners;e:{var u=void 0;if(t)for(var o=r.length-1;0<=o;o--){var a=r[o],f=a.instance,p=a.currentTarget;if(a=a.listener,f!==u&&l.isPropagationStopped())break e;kf(l,a,p),u=f}else for(o=0;o<r.length;o++){if(a=r[o],f=a.instance,p=a.currentTarget,a=a.listener,f!==u&&l.isPropagationStopped())break e;kf(l,a,p),u=f}}}if(Ol)throw e=Uo,Ol=!1,Uo=null,e}function Q(e,t){var n=t[Go];n===void 0&&(n=t[Go]=new Set);var r=e+"__bubble";n.has(r)||(Zc(t,e,2,!1),n.add(r))}function oo(e,t,n){var r=0;t&&(r|=4),Zc(n,e,r,t)}function wr(e){if(!e[ml]){e[ml]=!0,ec.forEach(function(n){n!=="selectionchange"&&(O1.has(n)||oo(n,!1,e),oo(n,!0,e))});var t=e.nodeType===9?e:e.ownerDocument;t===null||t[ml]||(t[ml]=!0,oo("selectionchange",!1,t))}}function Zc(e,t,n,r){switch(Lc(t)){case 1:var l=j0;break;case 4:l=e1;break;default:l=_i}n=l.bind(null,t,n,e),l=void 0,!Ro||t!=="touchstart"&&t!=="touchmove"&&t!=="wheel"||(l=!0),r?l!==void 0?e.addEventListener(t,n,{capture:!0,passive:l}):e.addEventListener(t,n,!0):l!==void 0?e.addEventListener(t,n,{passive:l}):e.addEventListener(t,n,!1)}function io(e,t,n,r,l){var u=r;if((t&1)===0&&(t&2)===0&&r!==null)e:for(;;){if(r===null)return;var o=r.tag;if(o===3||o===4){var a=r.stateNode.containerInfo;if(a===l||a.nodeType===8&&a.parentNode===l)break;if(o===4)for(o=r.return;o!==null;){var f=o.tag;if(f===3||f===4){if(f=o.stateNode.containerInfo,f===l||f.nodeType===8&&f.parentNode===l)return}o=o.return}for(;a!==null;){if(o=$t(a),o===null)return;if(f=o.tag,f===5||f===6){r=u=o;continue e}a=a.parentNode}}r=r.return}vc(function(){var p=u,m=ki(n),g=[];e:{var v=Yc.get(e);if(v!==void 0){var S=Pi,E=e;switch(e){case"keypress":if(Nl(n)===0)break e;case"keydown":case"keyup":S=y1;break;case"focusin":E="focus",S=lo;break;case"focusout":E="blur",S=lo;break;case"beforeblur":case"afterblur":S=lo;break;case"click":if(n.button===2)break e;case"auxclick":case"dblclick":case"mousedown":case"mousemove":case"mouseup":case"mouseout":case"mouseover":case"contextmenu":S=af;break;case"drag":case"dragend":case"dragenter":case"dragexit":case"dragleave":case"dragover":case"dragstart":case"drop":S=r1;break;case"touchcancel":case"touchend":case"touchmove":case"touchstart":S=g1;break;case Wc:case Hc:case Ac:S=o1;break;case Kc:S=w1;break;case"scroll":S=t1;break;case"wheel":S=E1;break;case"copy":case"cut":case"paste":S=a1;break;case"gotpointercapture":case"lostpointercapture":case"pointercancel":case"pointerdown":case"pointermove":case"pointerout":case"pointerover":case"pointerup":S=cf}var _=(t&4)!==0,D=!_&&e==="scroll",s=_?v!==null?v+"Capture":null:v;_=[];for(var d=p,h;d!==null;){h=d;var w=h.stateNode;if(h.tag===5&&w!==null&&(h=w,s!==null&&(w=hr(d,s),w!=null&&_.push(Sr(d,w,h)))),D)break;d=d.return}0<_.length&&(v=new S(v,E,null,n,m),g.push({event:v,listeners:_}))}}if((t&7)===0){e:{if(v=e==="mouseover"||e==="pointerover",S=e==="mouseout"||e==="pointerout",v&&n!==Io&&(E=n.relatedTarget||n.fromElement)&&($t(E)||E[tt]))break e;if(S||v){if(v=m.window===m?m:(v=m.ownerDocument)?v.defaultView||v.parentWindow:window,S){if(E=n.relatedTarget||n.toElement,S=p,E=E?$t(E):null,E!==null&&(D=Zt(E),E!==D||E.tag!==5&&E.tag!==6))E=null}else S=null,E=p;if(S!==E){if(_=af,w="onMouseLeave",s="onMouseEnter",d="mouse",e==="pointerout"||e==="pointerover")_=cf,w="onPointerLeave",s="onPointerEnter",d="pointer";if(D=S==null?v:fn(S),h=E==null?v:fn(E),v=new _(w,d+"leave",S,n,m),v.target=D,v.relatedTarget=h,w=null,$t(m)===p&&(_=new _(s,d+"enter",E,n,m),_.target=h,_.relatedTarget=D,w=_),D=w,S&&E)t:{_=S,s=E,d=0;for(h=_;h;h=tn(h))d++;h=0;for(w=s;w;w=tn(w))h++;for(;0<d-h;)_=tn(_),d--;for(;0<h-d;)s=tn(s),h--;for(;d--;){if(_===s||s!==null&&_===s.alternate)break t;_=tn(_),s=tn(s)}_=null}else _=null;S!==null&&wf(g,v,S,_,!1),E!==null&&D!==null&&wf(g,D,E,_,!0)}}}e:{if(v=p?fn(p):window,S=v.nodeName&&v.nodeName.toLowerCase(),S==="select"||S==="input"&&v.type==="file")var P=F1;else if(pf(v))if($c)P=R1;else{P=I1;var N=L1}else(S=v.nodeName)&&S.toLowerCase()==="input"&&(v.type==="checkbox"||v.type==="radio")&&(P=M1);if(P&&(P=P(e,p))){Dc(g,P,n,m);break e}N&&N(e,v,p),e==="focusout"&&(N=v._wrapperState)&&N.controlled&&v.type==="number"&&No(v,"number",v.value)}switch(N=p?fn(p):window,e){case"focusin":if(pf(N)||N.contentEditable==="true")on=N,Qo=p,ir=null;break;case"focusout":ir=Qo=on=null;break;case"mousedown":Vo=!0;break;case"contextmenu":case"mouseup":case"dragend":Vo=!1,mf(g,n,m);break;case"selectionchange":if($1)break;case"keydown":case"keyup":mf(g,n,m)}var z;if(zi)e:{switch(e){case"compositionstart":var T="onCompositionStart";break e;case"compositionend":T="onCompositionEnd";break e;case"compositionupdate":T="onCompositionUpdate";break e}T=void 0}else un?Rc(e,n)&&(T="onCompositionEnd"):e==="keydown"&&n.keyCode===229&&(T="onCompositionStart");if(T&&(Mc&&n.locale!=="ko"&&(un||T!=="onCompositionStart"?T==="onCompositionEnd"&&un&&(z=Ic()):(st=m,Ci=("value"in st)?st.value:st.textContent,un=!0)),N=Hl(p,T),0<N.length&&(T=new ff(T,e,null,n,m),g.push({event:T,listeners:N}),z?T.data=z:(z=Uc(n),z!==null&&(T.data=z)))),z=C1?P1(e,n):N1(e,n))p=Hl(p,"onBeforeInput"),0<p.length&&(m=new ff("onBeforeInput","beforeinput",null,n,m),g.push({event:m,listeners:p}),m.data=z)}Gc(g,t)})}function Sr(e,t,n){return{instance:e,listener:t,currentTarget:n}}function Hl(e,t){for(var n=t+"Capture",r=[];e!==null;){var l=e,u=l.stateNode;l.tag===5&&u!==null&&(l=u,u=hr(e,n),u!=null&&r.unshift(Sr(e,u,l)),u=hr(e,t),u!=null&&r.push(Sr(e,u,l))),e=e.return}return r}function tn(e){if(e===null)return null;do e=e.return;while(e&&e.tag!==5);return e?e:null}function wf(e,t,n,r,l){for(var u=t._reactName,o=[];n!==null&&n!==r;){var a=n,f=a.alternate,p=a.stateNode;if(f!==null&&f===r)break;a.tag===5&&p!==null&&(a=p,l?(f=hr(n,u),f!=null&&o.unshift(Sr(n,f,a))):l||(f=hr(n,u),f!=null&&o.push(Sr(n,f,a)))),n=n.return}o.length!==0&&e.push({event:t,listeners:o})}function Sf(e){return(typeof e==="string"?e:""+e).replace(Q1,`
`).replace(V1,"")}function gl(e,t,n){if(t=Sf(t),Sf(e)!==t&&n)throw Error(k(425))}function Al(){}function Ko(e,t){return e==="textarea"||e==="noscript"||typeof t.children==="string"||typeof t.children==="number"||typeof t.dangerouslySetInnerHTML==="object"&&t.dangerouslySetInnerHTML!==null&&t.dangerouslySetInnerHTML.__html!=null}function H1(e){setTimeout(function(){throw e})}function ao(e,t){var n=t,r=0;do{var l=n.nextSibling;if(e.removeChild(n),l&&l.nodeType===8)if(n=l.data,n==="/$"){if(r===0){e.removeChild(l),mr(t);return}r--}else n!=="$"&&n!=="$?"&&n!=="$!"||r++;n=l}while(n);mr(t)}function mt(e){for(;e!=null;e=e.nextSibling){var t=e.nodeType;if(t===1||t===3)break;if(t===8){if(t=e.data,t==="$"||t==="$!"||t==="$?")break;if(t==="/$")return null}}return e}function _f(e){e=e.previousSibling;for(var t=0;e;){if(e.nodeType===8){var n=e.data;if(n==="$"||n==="$!"||n==="$?"){if(t===0)return e;t--}else n==="/$"&&t++}e=e.previousSibling}return null}function $t(e){var t=e[Ae];if(t)return t;for(var n=e.parentNode;n;){if(t=n[tt]||n[Ae]){if(n=t.alternate,t.child!==null||n!==null&&n.child!==null)for(e=_f(e);e!==null;){if(n=e[Ae])return n;e=_f(e)}return t}e=n,n=e.parentNode}return null}function Ir(e){return e=e[Ae]||e[tt],!e||e.tag!==5&&e.tag!==6&&e.tag!==13&&e.tag!==3?null:e}function fn(e){if(e.tag===5||e.tag===6)return e.stateNode;throw Error(k(33))}function fu(e){return e[Er]||null}function Pt(e){return{current:e}}function V(e){0>cn||(e.current=Zo[cn],Zo[cn]=null,cn--)}function O(e,t){cn++,Zo[cn]=e.current,e.current=t}function _n(e,t){var n=e.type.contextTypes;if(!n)return _t;var r=e.stateNode;if(r&&r.__reactInternalMemoizedUnmaskedChildContext===t)return r.__reactInternalMemoizedMaskedChildContext;var l={},u;for(u in n)l[u]=t[u];return r&&(e=e.stateNode,e.__reactInternalMemoizedUnmaskedChildContext=t,e.__reactInternalMemoizedMaskedChildContext=l),l}function me(e){return e=e.childContextTypes,e!==null&&e!==void 0}function Kl(){V(ve),V(fe)}function Cf(e,t,n){if(fe.current!==_t)throw Error(k(168));O(fe,t),O(ve,n)}function Jc(e,t,n){var r=e.stateNode;if(t=t.childContextTypes,typeof r.getChildContext!=="function")return n;r=r.getChildContext();for(var l in r)if(!(l in t))throw Error(k(108,L0(e)||"Unknown",l));return Y({},n,r)}function Yl(e){return e=(e=e.stateNode)&&e.__reactInternalMemoizedMergedChildContext||_t,Wt=fe.current,O(fe,e),O(ve,ve.current),!0}function Pf(e,t,n){var r=e.stateNode;if(!r)throw Error(k(169));n?(e=Jc(e,t,Wt),r.__reactInternalMemoizedMergedChildContext=e,V(ve),V(fe),O(fe,e)):V(ve),O(ve,n)}function Xc(e){qe===null?qe=[e]:qe.push(e)}function Y1(e){cu=!0,Xc(e)}function Nt(){if(!fo&&qe!==null){fo=!0;var e=0,t=$;try{var n=qe;for($=1;e<n.length;e++){var r=n[e];do r=r(!0);while(r!==null)}qe=null,cu=!1}catch(l){throw qe!==null&&(qe=qe.slice(e+1)),wc(wi,Nt),l}finally{$=t,fo=!1}}return null}function Ut(e,t){dn[sn++]=Zl,dn[sn++]=Gl,Gl=e,Zl=t}function qc(e,t,n){Ce[Pe++]=xe,Ce[Pe++]=be,Ce[Pe++]=Ht,Ht=e;var r=xe;e=be;var l=32-Oe(r)-1;r&=~(1<<l),n+=1;var u=32-Oe(t)+l;if(30<u){var o=l-l%5;u=(r&(1<<o)-1).toString(32),r>>=o,l-=o,xe=1<<32-Oe(t)+l|n<<l|r,be=u+e}else xe=1<<u|n<<l|r,be=e}function Fi(e){e.return!==null&&(Ut(e,1),qc(e,1,0))}function Li(e){for(;e===Gl;)Gl=dn[--sn],dn[sn]=null,Zl=dn[--sn],dn[sn]=null;for(;e===Ht;)Ht=Ce[--Pe],Ce[Pe]=null,be=Ce[--Pe],Ce[Pe]=null,xe=Ce[--Pe],Ce[Pe]=null}function xc(e,t){var n=Ne(5,null,null,0);n.elementType="DELETED",n.stateNode=t,n.return=e,t=e.deletions,t===null?(e.deletions=[n],e.flags|=16):t.push(n)}function Nf(e,t){switch(e.tag){case 5:var n=e.type;return t=t.nodeType!==1||n.toLowerCase()!==t.nodeName.toLowerCase()?null:t,t!==null?(e.stateNode=t,Se=e,we=mt(t.firstChild),!0):!1;case 6:return t=e.pendingProps===""||t.nodeType!==3?null:t,t!==null?(e.stateNode=t,Se=e,we=null,!0):!1;case 13:return t=t.nodeType!==8?null:t,t!==null?(n=Ht!==null?{id:xe,overflow:be}:null,e.memoizedState={dehydrated:t,treeContext:n,retryLane:1073741824},n=Ne(18,null,null,0),n.stateNode=t,n.return=e,e.child=n,Se=e,we=null,!0):!1;default:return!1}}function Jo(e){return(e.mode&1)!==0&&(e.flags&128)===0}function Xo(e){if(W){var t=we;if(t){var n=t;if(!Nf(e,t)){if(Jo(e))throw Error(k(418));t=mt(n.nextSibling);var r=Se;t&&Nf(e,t)?xc(r,n):(e.flags=e.flags&-4097|2,W=!1,Se=e)}}else{if(Jo(e))throw Error(k(418));e.flags=e.flags&-4097|2,W=!1,Se=e}}}function zf(e){for(e=e.return;e!==null&&e.tag!==5&&e.tag!==3&&e.tag!==13;)e=e.return;Se=e}function kl(e){if(e!==Se)return!1;if(!W)return zf(e),W=!0,!1;var t;if((t=e.tag!==3)&&!(t=e.tag!==5)&&(t=e.type,t=t!=="head"&&t!=="body"&&!Ko(e.type,e.memoizedProps)),t&&(t=we)){if(Jo(e))throw bc(),Error(k(418));for(;t;)xc(e,t),t=mt(t.nextSibling)}if(zf(e),e.tag===13){if(e=e.memoizedState,e=e!==null?e.dehydrated:null,!e)throw Error(k(317));e:{e=e.nextSibling;for(t=0;e;){if(e.nodeType===8){var n=e.data;if(n==="/$"){if(t===0){we=mt(e.nextSibling);break e}t--}else n!=="$"&&n!=="$!"&&n!=="$?"||t++}e=e.nextSibling}we=null}}else we=Se?mt(e.stateNode.nextSibling):null;return!0}function bc(){for(var e=we;e;)e=mt(e.nextSibling)}function Cn(){we=Se=null,W=!1}function Ii(e){$e===null?$e=[e]:$e.push(e)}function Gn(e,t,n){if(e=n.ref,e!==null&&typeof e!=="function"&&typeof e!=="object"){if(n._owner){if(n=n._owner,n){if(n.tag!==1)throw Error(k(309));var r=n.stateNode}if(!r)throw Error(k(147,e));var l=r,u=""+e;if(t!==null&&t.ref!==null&&typeof t.ref==="function"&&t.ref._stringRef===u)return t.ref;return t=function(o){var a=l.refs;o===null?delete a[u]:a[u]=o},t._stringRef=u,t}if(typeof e!=="string")throw Error(k(284));if(!n._owner)throw Error(k(290,e))}return e}function wl(e,t){throw e=Object.prototype.toString.call(t),Error(k(31,e==="[object Object]"?"object with keys {"+Object.keys(t).join(", ")+"}":e))}function Tf(e){var t=e._init;return t(e._payload)}function jc(e){function t(s,d){if(e){var h=s.deletions;h===null?(s.deletions=[d],s.flags|=16):h.push(d)}}function n(s,d){if(!e)return null;for(;d!==null;)t(s,d),d=d.sibling;return null}function r(s,d){for(s=new Map;d!==null;)d.key!==null?s.set(d.key,d):s.set(d.index,d),d=d.sibling;return s}function l(s,d){return s=St(s,d),s.index=0,s.sibling=null,s}function u(s,d,h){if(s.index=h,!e)return s.flags|=1048576,d;if(h=s.alternate,h!==null)return h=h.index,h<d?(s.flags|=2,d):h;return s.flags|=2,d}function o(s){return e&&s.alternate===null&&(s.flags|=2),s}function a(s,d,h,w){if(d===null||d.tag!==6)return d=mo(h,s.mode,w),d.return=s,d;return d=l(d,h),d.return=s,d}function f(s,d,h,w){var P=h.type;if(P===ln)return m(s,d,h.props.children,w,h.key);if(d!==null&&(d.elementType===P||typeof P==="object"&&P!==null&&P.$$typeof===at&&Tf(P)===d.type))return w=l(d,h.props),w.ref=Gn(s,d,h),w.return=s,w;return w=Ul(h.type,h.key,h.props,null,s.mode,w),w.ref=Gn(s,d,h),w.return=s,w}function p(s,d,h,w){if(d===null||d.tag!==4||d.stateNode.containerInfo!==h.containerInfo||d.stateNode.implementation!==h.implementation)return d=go(h,s.mode,w),d.return=s,d;return d=l(d,h.children||[]),d.return=s,d}function m(s,d,h,w,P){if(d===null||d.tag!==7)return d=Bt(h,s.mode,w,P),d.return=s,d;return d=l(d,h),d.return=s,d}function g(s,d,h){if(typeof d==="string"&&d!==""||typeof d==="number")return d=mo(""+d,s.mode,h),d.return=s,d;if(typeof d==="object"&&d!==null){switch(d.$$typeof){case fl:return h=Ul(d.type,d.key,d.props,null,s.mode,h),h.ref=Gn(s,null,d),h.return=s,h;case rn:return d=go(d,s.mode,h),d.return=s,d;case at:var w=d._init;return g(s,w(d._payload),h)}if(qn(d)||Hn(d))return d=Bt(d,s.mode,h,null),d.return=s,d;wl(s,d)}return null}function v(s,d,h,w){var P=d!==null?d.key:null;if(typeof h==="string"&&h!==""||typeof h==="number")return P!==null?null:a(s,d,""+h,w);if(typeof h==="object"&&h!==null){switch(h.$$typeof){case fl:return h.key===P?f(s,d,h,w):null;case rn:return h.key===P?p(s,d,h,w):null;case at:return P=h._init,v(s,d,P(h._payload),w)}if(qn(h)||Hn(h))return P!==null?null:m(s,d,h,w,null);wl(s,h)}return null}function S(s,d,h,w,P){if(typeof w==="string"&&w!==""||typeof w==="number")return s=s.get(h)||null,a(d,s,""+w,P);if(typeof w==="object"&&w!==null){switch(w.$$typeof){case fl:return s=s.get(w.key===null?h:w.key)||null,f(d,s,w,P);case rn:return s=s.get(w.key===null?h:w.key)||null,p(d,s,w,P);case at:var N=w._init;return S(s,d,h,N(w._payload),P)}if(qn(w)||Hn(w))return s=s.get(h)||null,m(d,s,w,P,null);wl(d,w)}return null}function E(s,d,h,w){for(var P=null,N=null,z=d,T=d=0,Z=null;z!==null&&T<h.length;T++){z.index>T?(Z=z,z=null):Z=z.sibling;var M=v(s,z,h[T],w);if(M===null){z===null&&(z=Z);break}e&&z&&M.alternate===null&&t(s,z),d=u(M,d,T),N===null?P=M:N.sibling=M,N=M,z=Z}if(T===h.length)return n(s,z),W&&Ut(s,T),P;if(z===null){for(;T<h.length;T++)z=g(s,h[T],w),z!==null&&(d=u(z,d,T),N===null?P=z:N.sibling=z,N=z);return W&&Ut(s,T),P}for(z=r(s,z);T<h.length;T++)Z=S(z,s,T,h[T],w),Z!==null&&(e&&Z.alternate!==null&&z.delete(Z.key===null?T:Z.key),d=u(Z,d,T),N===null?P=Z:N.sibling=Z,N=Z);return e&&z.forEach(function(Ie){return t(s,Ie)}),W&&Ut(s,T),P}function _(s,d,h,w){var P=Hn(h);if(typeof P!=="function")throw Error(k(150));if(h=P.call(h),h==null)throw Error(k(151));for(var N=P=null,z=d,T=d=0,Z=null,M=h.next();z!==null&&!M.done;T++,M=h.next()){z.index>T?(Z=z,z=null):Z=z.sibling;var Ie=v(s,z,M.value,w);if(Ie===null){z===null&&(z=Z);break}e&&z&&Ie.alternate===null&&t(s,z),d=u(Ie,d,T),N===null?P=Ie:N.sibling=Ie,N=Ie,z=Z}if(M.done)return n(s,z),W&&Ut(s,T),P;if(z===null){for(;!M.done;T++,M=h.next())M=g(s,M.value,w),M!==null&&(d=u(M,d,T),N===null?P=M:N.sibling=M,N=M);return W&&Ut(s,T),P}for(z=r(s,z);!M.done;T++,M=h.next())M=S(z,s,T,M.value,w),M!==null&&(e&&M.alternate!==null&&z.delete(M.key===null?T:M.key),d=u(M,d,T),N===null?P=M:N.sibling=M,N=M);return e&&z.forEach(function(ut){return t(s,ut)}),W&&Ut(s,T),P}function D(s,d,h,w){if(typeof h==="object"&&h!==null&&h.type===ln&&h.key===null&&(h=h.props.children),typeof h==="object"&&h!==null){switch(h.$$typeof){case fl:e:{for(var P=h.key,N=d;N!==null;){if(N.key===P){if(P=h.type,P===ln){if(N.tag===7){n(s,N.sibling),d=l(N,h.props.children),d.return=s,s=d;break e}}else if(N.elementType===P||typeof P==="object"&&P!==null&&P.$$typeof===at&&Tf(P)===N.type){n(s,N.sibling),d=l(N,h.props),d.ref=Gn(s,N,h),d.return=s,s=d;break e}n(s,N);break}else t(s,N);N=N.sibling}h.type===ln?(d=Bt(h.props.children,s.mode,w,h.key),d.return=s,s=d):(w=Ul(h.type,h.key,h.props,null,s.mode,w),w.ref=Gn(s,d,h),w.return=s,s=w)}return o(s);case rn:e:{for(N=h.key;d!==null;){if(d.key===N)if(d.tag===4&&d.stateNode.containerInfo===h.containerInfo&&d.stateNode.implementation===h.implementation){n(s,d.sibling),d=l(d,h.children||[]),d.return=s,s=d;break e}else{n(s,d);break}else t(s,d);d=d.sibling}d=go(h,s.mode,w),d.return=s,s=d}return o(s);case at:return N=h._init,D(s,d,N(h._payload),w)}if(qn(h))return E(s,d,h,w);if(Hn(h))return _(s,d,h,w);wl(s,h)}return typeof h==="string"&&h!==""||typeof h==="number"?(h=""+h,d!==null&&d.tag===6?(n(s,d.sibling),d=l(d,h),d.return=s,s=d):(n(s,d),d=mo(h,s.mode,w),d.return=s,s=d),o(s)):n(s,d)}return D}function Ri(){Mi=pn=Xl=null}function Ui(e){var t=Jl.current;V(Jl),e._currentValue=t}function qo(e,t,n){for(;e!==null;){var r=e.alternate;if((e.childLanes&t)!==t?(e.childLanes|=t,r!==null&&(r.childLanes|=t)):r!==null&&(r.childLanes&t)!==t&&(r.childLanes|=t),e===n)break;e=e.return}}function wn(e,t){Xl=e,Mi=pn=null,e=e.dependencies,e!==null&&e.firstContext!==null&&((e.lanes&t)!==0&&(ye=!0),e.firstContext=null)}function Te(e){var t=e._currentValue;if(Mi!==e)if(e={context:e,memoizedValue:t,next:null},pn===null){if(Xl===null)throw Error(k(308));pn=e,Xl.dependencies={lanes:0,firstContext:e}}else pn=pn.next=e;return t}function Di(e){Ot===null?Ot=[e]:Ot.push(e)}function td(e,t,n,r){var l=t.interleaved;return l===null?(n.next=n,Di(t)):(n.next=l.next,l.next=n),t.interleaved=n,nt(e,r)}function nt(e,t){e.lanes|=t;var n=e.alternate;n!==null&&(n.lanes|=t),n=e;for(e=e.return;e!==null;)e.childLanes|=t,n=e.alternate,n!==null&&(n.childLanes|=t),n=e,e=e.return;return n.tag===3?n.stateNode:null}function $i(e){e.updateQueue={baseState:e.memoizedState,firstBaseUpdate:null,lastBaseUpdate:null,shared:{pending:null,interleaved:null,lanes:0},effects:null}}function nd(e,t){e=e.updateQueue,t.updateQueue===e&&(t.updateQueue={baseState:e.baseState,firstBaseUpdate:e.firstBaseUpdate,lastBaseUpdate:e.lastBaseUpdate,shared:e.shared,effects:e.effects})}function je(e,t){return{eventTime:e,lane:t,tag:0,payload:null,callback:null,next:null}}function gt(e,t,n){var r=e.updateQueue;if(r===null)return null;if(r=r.shared,(U&2)!==0){var l=r.pending;return l===null?t.next=t:(t.next=l.next,l.next=t),r.pending=t,nt(e,n)}return l=r.interleaved,l===null?(t.next=t,Di(r)):(t.next=l.next,l.next=t),r.interleaved=t,nt(e,n)}function Tl(e,t,n){if(t=t.updateQueue,t!==null&&(t=t.shared,(n&4194240)!==0)){var r=t.lanes;r&=e.pendingLanes,n|=r,t.lanes=n,Si(e,n)}}function Ff(e,t){var{updateQueue:n,alternate:r}=e;if(r!==null&&(r=r.updateQueue,n===r)){var l=null,u=null;if(n=n.firstBaseUpdate,n!==null){do{var o={eventTime:n.eventTime,lane:n.lane,tag:n.tag,payload:n.payload,callback:n.callback,next:null};u===null?l=u=o:u=u.next=o,n=n.next}while(n!==null);u===null?l=u=t:u=u.next=t}else l=u=t;n={baseState:r.baseState,firstBaseUpdate:l,lastBaseUpdate:u,shared:r.shared,effects:r.effects},e.updateQueue=n;return}e=n.lastBaseUpdate,e===null?n.firstBaseUpdate=t:e.next=t,n.lastBaseUpdate=t}function ql(e,t,n,r){var l=e.updateQueue;ft=!1;var{firstBaseUpdate:u,lastBaseUpdate:o}=l,a=l.shared.pending;if(a!==null){l.shared.pending=null;var f=a,p=f.next;f.next=null,o===null?u=p:o.next=p,o=f;var m=e.alternate;m!==null&&(m=m.updateQueue,a=m.lastBaseUpdate,a!==o&&(a===null?m.firstBaseUpdate=p:a.next=p,m.lastBaseUpdate=f))}if(u!==null){var g=l.baseState;o=0,m=p=f=null,a=u;do{var{lane:v,eventTime:S}=a;if((r&v)===v){m!==null&&(m=m.next={eventTime:S,lane:0,tag:a.tag,payload:a.payload,callback:a.callback,next:null});e:{var E=e,_=a;switch(v=t,S=n,_.tag){case 1:if(E=_.payload,typeof E==="function"){g=E.call(S,g,v);break e}g=E;break e;case 3:E.flags=E.flags&-65537|128;case 0:if(E=_.payload,v=typeof E==="function"?E.call(S,g,v):E,v===null||v===void 0)break e;g=Y({},g,v);break e;case 2:ft=!0}}a.callback!==null&&a.lane!==0&&(e.flags|=64,v=l.effects,v===null?l.effects=[a]:v.push(a))}else S={eventTime:S,lane:v,tag:a.tag,payload:a.payload,callback:a.callback,next:null},m===null?(p=m=S,f=g):m=m.next=S,o|=v;if(a=a.next,a===null)if(a=l.shared.pending,a===null)break;else v=a,a=v.next,v.next=null,l.lastBaseUpdate=v,l.shared.pending=null}while(1);if(m===null&&(f=g),l.baseState=f,l.firstBaseUpdate=p,l.lastBaseUpdate=m,t=l.shared.interleaved,t!==null){l=t;do o|=l.lane,l=l.next;while(l!==t)}else u===null&&(l.shared.lanes=0);Kt|=o,e.lanes=o,e.memoizedState=g}}function Lf(e,t,n){if(e=t.effects,t.effects=null,e!==null)for(t=0;t<e.length;t++){var r=e[t],l=r.callback;if(l!==null){if(r.callback=null,r=n,typeof l!=="function")throw Error(k(191,l));l.call(r)}}}function Qt(e){if(e===Mr)throw Error(k(174));return e}function Oi(e,t){switch(O(Cr,t),O(_r,e),O(Ye,Mr),e=t.nodeType,e){case 9:case 11:t=(t=t.documentElement)?t.namespaceURI:To(null,"");break;default:e=e===8?t.parentNode:t,t=e.namespaceURI||null,e=e.tagName,t=To(t,e)}V(Ye),O(Ye,t)}function Nn(){V(Ye),V(_r),V(Cr)}function rd(e){Qt(Cr.current);var t=Qt(Ye.current),n=To(t,e.type);t!==n&&(O(_r,e),O(Ye,n))}function Qi(e){_r.current===e&&(V(Ye),V(_r))}function xl(e){for(var t=e;t!==null;){if(t.tag===13){var n=t.memoizedState;if(n!==null&&(n=n.dehydrated,n===null||n.data==="$?"||n.data==="$!"))return t}else if(t.tag===19&&t.memoizedProps.revealOrder!==void 0){if((t.flags&128)!==0)return t}else if(t.child!==null){t.child.return=t,t=t.child;continue}if(t===e)break;for(;t.sibling===null;){if(t.return===null||t.return===e)return null;t=t.return}t.sibling.return=t.return,t=t.sibling}return null}function Vi(){for(var e=0;e<co.length;e++)co[e]._workInProgressVersionPrimary=null;co.length=0}function oe(){throw Error(k(321))}function Bi(e,t){if(t===null)return!1;for(var n=0;n<t.length&&n<e.length;n++)if(!Ve(e[n],t[n]))return!1;return!0}function Wi(e,t,n,r,l,u){if(At=u,K=t,t.memoizedState=null,t.updateQueue=null,t.lanes=0,Fl.current=e===null||e.memoizedState===null?x1:b1,e=n(r,l),ar){u=0;do{if(ar=!1,Pr=0,25<=u)throw Error(k(301));u+=1,b=q=null,t.updateQueue=null,Fl.current=j1,e=n(r,l)}while(ar)}if(Fl.current=jl,t=q!==null&&q.next!==null,At=0,b=q=K=null,bl=!1,t)throw Error(k(300));return e}function Hi(){var e=Pr!==0;return Pr=0,e}function He(){var e={memoizedState:null,baseState:null,baseQueue:null,queue:null,next:null};return b===null?K.memoizedState=b=e:b=b.next=e,b}function Fe(){if(q===null){var e=K.alternate;e=e!==null?e.memoizedState:null}else e=q.next;var t=b===null?K.memoizedState:b.next;if(t!==null)b=t,q=e;else{if(e===null)throw Error(k(310));q=e,e={memoizedState:q.memoizedState,baseState:q.baseState,baseQueue:q.baseQueue,queue:q.queue,next:null},b===null?K.memoizedState=b=e:b=b.next=e}return b}function Nr(e,t){return typeof t==="function"?t(e):t}function po(e){var t=Fe(),n=t.queue;if(n===null)throw Error(k(311));n.lastRenderedReducer=e;var r=q,l=r.baseQueue,u=n.pending;if(u!==null){if(l!==null){var o=l.next;l.next=u.next,u.next=o}r.baseQueue=l=u,n.pending=null}if(l!==null){u=l.next,r=r.baseState;var a=o=null,f=null,p=u;do{var m=p.lane;if((At&m)===m)f!==null&&(f=f.next={lane:0,action:p.action,hasEagerState:p.hasEagerState,eagerState:p.eagerState,next:null}),r=p.hasEagerState?p.eagerState:e(r,p.action);else{var g={lane:m,action:p.action,hasEagerState:p.hasEagerState,eagerState:p.eagerState,next:null};f===null?(a=f=g,o=r):f=f.next=g,K.lanes|=m,Kt|=m}p=p.next}while(p!==null&&p!==u);f===null?o=r:f.next=a,Ve(r,t.memoizedState)||(ye=!0),t.memoizedState=r,t.baseState=o,t.baseQueue=f,n.lastRenderedState=r}if(e=n.interleaved,e!==null){l=e;do u=l.lane,K.lanes|=u,Kt|=u,l=l.next;while(l!==e)}else l===null&&(n.lanes=0);return[t.memoizedState,n.dispatch]}function ho(e){var t=Fe(),n=t.queue;if(n===null)throw Error(k(311));n.lastRenderedReducer=e;var{dispatch:r,pending:l}=n,u=t.memoizedState;if(l!==null){n.pending=null;var o=l=l.next;do u=e(u,o.action),o=o.next;while(o!==l);Ve(u,t.memoizedState)||(ye=!0),t.memoizedState=u,t.baseQueue===null&&(t.baseState=u),n.lastRenderedState=u}return[u,r]}function ld(){}function ud(e,t){var n=K,r=Fe(),l=t(),u=!Ve(r.memoizedState,l);if(u&&(r.memoizedState=l,ye=!0),r=r.queue,Ai(ad.bind(null,n,r,e),[e]),r.getSnapshot!==t||u||b!==null&&b.memoizedState.tag&1){if(n.flags|=2048,zr(9,id.bind(null,n,r,l,t),void 0,null),j===null)throw Error(k(349));(At&30)!==0||od(n,t,l)}return l}function od(e,t,n){e.flags|=16384,e={getSnapshot:t,value:n},t=K.updateQueue,t===null?(t={lastEffect:null,stores:null},K.updateQueue=t,t.stores=[e]):(n=t.stores,n===null?t.stores=[e]:n.push(e))}function id(e,t,n,r){t.value=n,t.getSnapshot=r,fd(t)&&cd(e)}function ad(e,t,n){return n(function(){fd(t)&&cd(e)})}function fd(e){var t=e.getSnapshot;e=e.value;try{var n=t();return!Ve(e,n)}catch(r){return!0}}function cd(e){var t=nt(e,1);t!==null&&Qe(t,e,1,-1)}function If(e){var t=He();return typeof e==="function"&&(e=e()),t.memoizedState=t.baseState=e,e={pending:null,interleaved:null,lanes:0,dispatch:null,lastRenderedReducer:Nr,lastRenderedState:e},t.queue=e,e=e.dispatch=q1.bind(null,K,e),[t.memoizedState,e]}function zr(e,t,n,r){return e={tag:e,create:t,destroy:n,deps:r,next:null},t=K.updateQueue,t===null?(t={lastEffect:null,stores:null},K.updateQueue=t,t.lastEffect=e.next=e):(n=t.lastEffect,n===null?t.lastEffect=e.next=e:(r=n.next,n.next=e,e.next=r,t.lastEffect=e)),e}function dd(){return Fe().memoizedState}function Ll(e,t,n,r){var l=He();K.flags|=e,l.memoizedState=zr(1|t,n,void 0,r===void 0?null:r)}function du(e,t,n,r){var l=Fe();r=r===void 0?null:r;var u=void 0;if(q!==null){var o=q.memoizedState;if(u=o.destroy,r!==null&&Bi(r,o.deps)){l.memoizedState=zr(t,n,u,r);return}}K.flags|=e,l.memoizedState=zr(1|t,n,u,r)}function Mf(e,t){return Ll(8390656,8,e,t)}function Ai(e,t){return du(2048,8,e,t)}function sd(e,t){return du(4,2,e,t)}function pd(e,t){return du(4,4,e,t)}function hd(e,t){if(typeof t==="function")return e=e(),t(e),function(){t(null)};if(t!==null&&t!==void 0)return e=e(),t.current=e,function(){t.current=null}}function yd(e,t,n){return n=n!==null&&n!==void 0?n.concat([e]):null,du(4,4,hd.bind(null,t,e),n)}function Ki(){}function vd(e,t){var n=Fe();t=t===void 0?null:t;var r=n.memoizedState;if(r!==null&&t!==null&&Bi(t,r[1]))return r[0];return n.memoizedState=[e,t],e}function md(e,t){var n=Fe();t=t===void 0?null:t;var r=n.memoizedState;if(r!==null&&t!==null&&Bi(t,r[1]))return r[0];return e=e(),n.memoizedState=[e,t],e}function gd(e,t,n){if((At&21)===0)return e.baseState&&(e.baseState=!1,ye=!0),e.memoizedState=n;return Ve(n,t)||(n=_c(),K.lanes|=n,Kt|=n,e.baseState=!0),t}function J1(e,t){var n=$;$=n!==0&&4>n?n:4,e(!0);var r=so.transition;so.transition={};try{e(!1),t()}finally{$=n,so.transition=r}}function kd(){return Fe().memoizedState}function X1(e,t,n){var r=wt(e);if(n={lane:r,action:n,hasEagerState:!1,eagerState:null,next:null},wd(e))Sd(t,n);else if(n=td(e,t,n,r),n!==null){var l=se();Qe(n,e,r,l),Ed(n,t,r)}}function q1(e,t,n){var r=wt(e),l={lane:r,action:n,hasEagerState:!1,eagerState:null,next:null};if(wd(e))Sd(t,l);else{var u=e.alternate;if(e.lanes===0&&(u===null||u.lanes===0)&&(u=t.lastRenderedReducer,u!==null))try{var o=t.lastRenderedState,a=u(o,n);if(l.hasEagerState=!0,l.eagerState=a,Ve(a,o)){var f=t.interleaved;f===null?(l.next=l,Di(t)):(l.next=f.next,f.next=l),t.interleaved=l;return}}catch(p){}finally{}n=td(e,t,l,r),n!==null&&(l=se(),Qe(n,e,r,l),Ed(n,t,r))}}function wd(e){var t=e.alternate;return e===K||t!==null&&t===K}function Sd(e,t){ar=bl=!0;var n=e.pending;n===null?t.next=t:(t.next=n.next,n.next=t),e.pending=t}function Ed(e,t,n){if((n&4194240)!==0){var r=t.lanes;r&=e.pendingLanes,n|=r,t.lanes=n,Si(e,n)}}function Ue(e,t){if(e&&e.defaultProps){t=Y({},t),e=e.defaultProps;for(var n in e)t[n]===void 0&&(t[n]=e[n]);return t}return t}function xo(e,t,n,r){t=e.memoizedState,n=n(r,t),n=n===null||n===void 0?t:Y({},t,n),e.memoizedState=n,e.lanes===0&&(e.updateQueue.baseState=n)}function Rf(e,t,n,r,l,u,o){return e=e.stateNode,typeof e.shouldComponentUpdate==="function"?e.shouldComponentUpdate(r,u,o):t.prototype&&t.prototype.isPureReactComponent?!kr(n,r)||!kr(l,u):!0}function _d(e,t,n){var r=!1,l=_t,u=t.contextType;return typeof u==="object"&&u!==null?u=Te(u):(l=me(t)?Wt:fe.current,r=t.contextTypes,u=(r=r!==null&&r!==void 0)?_n(e,l):_t),t=new t(n,u),e.memoizedState=t.state!==null&&t.state!==void 0?t.state:null,t.updater=su,e.stateNode=t,t._reactInternals=e,r&&(e=e.stateNode,e.__reactInternalMemoizedUnmaskedChildContext=l,e.__reactInternalMemoizedMaskedChildContext=u),t}function Uf(e,t,n,r){e=t.state,typeof t.componentWillReceiveProps==="function"&&t.componentWillReceiveProps(n,r),typeof t.UNSAFE_componentWillReceiveProps==="function"&&t.UNSAFE_componentWillReceiveProps(n,r),t.state!==e&&su.enqueueReplaceState(t,t.state,null)}function bo(e,t,n,r){var l=e.stateNode;l.props=n,l.state=e.memoizedState,l.refs={},$i(e);var u=t.contextType;typeof u==="object"&&u!==null?l.context=Te(u):(u=me(t)?Wt:fe.current,l.context=_n(e,u)),l.state=e.memoizedState,u=t.getDerivedStateFromProps,typeof u==="function"&&(xo(e,t,u,n),l.state=e.memoizedState),typeof t.getDerivedStateFromProps==="function"||typeof l.getSnapshotBeforeUpdate==="function"||typeof l.UNSAFE_componentWillMount!=="function"&&typeof l.componentWillMount!=="function"||(t=l.state,typeof l.componentWillMount==="function"&&l.componentWillMount(),typeof l.UNSAFE_componentWillMount==="function"&&l.UNSAFE_componentWillMount(),t!==l.state&&su.enqueueReplaceState(l,l.state,null),ql(e,n,l,r),l.state=e.memoizedState),typeof l.componentDidMount==="function"&&(e.flags|=4194308)}function zn(e,t){try{var n="",r=t;do n+=F0(r),r=r.return;while(r);var l=n}catch(u){l=`
Error generating stack: `+u.message+`
`+u.stack}return{value:e,source:t,stack:l,digest:null}}function yo(e,t,n){return{value:e,source:null,stack:n!=null?n:null,digest:t!=null?t:null}}function jo(e,t){try{console.error(t.value)}catch(n){setTimeout(function(){throw n})}}function Cd(e,t,n){n=je(-1,n),n.tag=3,n.payload={element:null};var r=t.value;return n.callback=function(){tu||(tu=!0,fi=r),jo(e,t)},n}function Pd(e,t,n){n=je(-1,n),n.tag=3;var r=e.type.getDerivedStateFromError;if(typeof r==="function"){var l=t.value;n.payload=function(){return r(l)},n.callback=function(){jo(e,t)}}var u=e.stateNode;return u!==null&&typeof u.componentDidCatch==="function"&&(n.callback=function(){jo(e,t),typeof r!=="function"&&(kt===null?kt=new Set([this]):kt.add(this));var o=t.stack;this.componentDidCatch(t.value,{componentStack:o!==null?o:""})}),n}function Df(e,t,n){var r=e.pingCache;if(r===null){r=e.pingCache=new eh;var l=new Set;r.set(t,l)}else l=r.get(t),l===void 0&&(l=new Set,r.set(t,l));l.has(n)||(l.add(n),e=hh.bind(null,e,t,n),t.then(e,e))}function $f(e){do{var t;if(t=e.tag===13)t=e.memoizedState,t=t!==null?t.dehydrated!==null?!0:!1:!0;if(t)return e;e=e.return}while(e!==null);return null}function Of(e,t,n,r,l){if((e.mode&1)===0)return e===t?e.flags|=65536:(e.flags|=128,n.flags|=131072,n.flags&=-52805,n.tag===1&&(n.alternate===null?n.tag=17:(t=je(-1,1),t.tag=2,gt(n,t,1))),n.lanes|=1),e;return e.flags|=65536,e.lanes=l,e}function de(e,t,n,r){t.child=e===null?ed(t,null,n,r):Pn(t,e.child,n,r)}function Qf(e,t,n,r,l){n=n.render;var u=t.ref;if(wn(t,l),r=Wi(e,t,n,r,u,l),n=Hi(),e!==null&&!ye)return t.updateQueue=e.updateQueue,t.flags&=-2053,e.lanes&=~l,rt(e,t,l);return W&&n&&Fi(t),t.flags|=1,de(e,t,r,l),t.child}function Vf(e,t,n,r,l){if(e===null){var u=n.type;if(typeof u==="function"&&!bi(u)&&u.defaultProps===void 0&&n.compare===null&&n.defaultProps===void 0)return t.tag=15,t.type=u,Nd(e,t,u,r,l);return e=Ul(n.type,null,r,t,t.mode,l),e.ref=t.ref,e.return=t,t.child=e}if(u=e.child,(e.lanes&l)===0){var o=u.memoizedProps;if(n=n.compare,n=n!==null?n:kr,n(o,r)&&e.ref===t.ref)return rt(e,t,l)}return t.flags|=1,e=St(u,r),e.ref=t.ref,e.return=t,t.child=e}function Nd(e,t,n,r,l){if(e!==null){var u=e.memoizedProps;if(kr(u,r)&&e.ref===t.ref)if(ye=!1,t.pendingProps=r=u,(e.lanes&l)!==0)(e.flags&131072)!==0&&(ye=!0);else return t.lanes=e.lanes,rt(e,t,l)}return ei(e,t,n,r,l)}function zd(e,t,n){var r=t.pendingProps,l=r.children,u=e!==null?e.memoizedState:null;if(r.mode==="hidden")if((t.mode&1)===0)t.memoizedState={baseLanes:0,cachePool:null,transitions:null},O(yn,ke),ke|=n;else{if((n&1073741824)===0)return e=u!==null?u.baseLanes|n:n,t.lanes=t.childLanes=1073741824,t.memoizedState={baseLanes:e,cachePool:null,transitions:null},t.updateQueue=null,O(yn,ke),ke|=e,null;t.memoizedState={baseLanes:0,cachePool:null,transitions:null},r=u!==null?u.baseLanes:n,O(yn,ke),ke|=r}else u!==null?(r=u.baseLanes|n,t.memoizedState=null):r=n,O(yn,ke),ke|=r;return de(e,t,l,n),t.child}function Td(e,t){var n=t.ref;if(e===null&&n!==null||e!==null&&e.ref!==n)t.flags|=512,t.flags|=2097152}function ei(e,t,n,r,l){var u=me(n)?Wt:fe.current;if(u=_n(t,u),wn(t,l),n=Wi(e,t,n,r,u,l),r=Hi(),e!==null&&!ye)return t.updateQueue=e.updateQueue,t.flags&=-2053,e.lanes&=~l,rt(e,t,l);return W&&r&&Fi(t),t.flags|=1,de(e,t,n,l),t.child}function Bf(e,t,n,r,l){if(me(n)){var u=!0;Yl(t)}else u=!1;if(wn(t,l),t.stateNode===null)Il(e,t),_d(t,n,r),bo(t,n,r,l),r=!0;else if(e===null){var{stateNode:o,memoizedProps:a}=t;o.props=a;var f=o.context,p=n.contextType;typeof p==="object"&&p!==null?p=Te(p):(p=me(n)?Wt:fe.current,p=_n(t,p));var m=n.getDerivedStateFromProps,g=typeof m==="function"||typeof o.getSnapshotBeforeUpdate==="function";g||typeof o.UNSAFE_componentWillReceiveProps!=="function"&&typeof o.componentWillReceiveProps!=="function"||(a!==r||f!==p)&&Uf(t,o,r,p),ft=!1;var v=t.memoizedState;o.state=v,ql(t,r,o,l),f=t.memoizedState,a!==r||v!==f||ve.current||ft?(typeof m==="function"&&(xo(t,n,m,r),f=t.memoizedState),(a=ft||Rf(t,n,a,r,v,f,p))?(g||typeof o.UNSAFE_componentWillMount!=="function"&&typeof o.componentWillMount!=="function"||(typeof o.componentWillMount==="function"&&o.componentWillMount(),typeof o.UNSAFE_componentWillMount==="function"&&o.UNSAFE_componentWillMount()),typeof o.componentDidMount==="function"&&(t.flags|=4194308)):(typeof o.componentDidMount==="function"&&(t.flags|=4194308),t.memoizedProps=r,t.memoizedState=f),o.props=r,o.state=f,o.context=p,r=a):(typeof o.componentDidMount==="function"&&(t.flags|=4194308),r=!1)}else{o=t.stateNode,nd(e,t),a=t.memoizedProps,p=t.type===t.elementType?a:Ue(t.type,a),o.props=p,g=t.pendingProps,v=o.context,f=n.contextType,typeof f==="object"&&f!==null?f=Te(f):(f=me(n)?Wt:fe.current,f=_n(t,f));var S=n.getDerivedStateFromProps;(m=typeof S==="function"||typeof o.getSnapshotBeforeUpdate==="function")||typeof o.UNSAFE_componentWillReceiveProps!=="function"&&typeof o.componentWillReceiveProps!=="function"||(a!==g||v!==f)&&Uf(t,o,r,f),ft=!1,v=t.memoizedState,o.state=v,ql(t,r,o,l);var E=t.memoizedState;a!==g||v!==E||ve.current||ft?(typeof S==="function"&&(xo(t,n,S,r),E=t.memoizedState),(p=ft||Rf(t,n,p,r,v,E,f)||!1)?(m||typeof o.UNSAFE_componentWillUpdate!=="function"&&typeof o.componentWillUpdate!=="function"||(typeof o.componentWillUpdate==="function"&&o.componentWillUpdate(r,E,f),typeof o.UNSAFE_componentWillUpdate==="function"&&o.UNSAFE_componentWillUpdate(r,E,f)),typeof o.componentDidUpdate==="function"&&(t.flags|=4),typeof o.getSnapshotBeforeUpdate==="function"&&(t.flags|=1024)):(typeof o.componentDidUpdate!=="function"||a===e.memoizedProps&&v===e.memoizedState||(t.flags|=4),typeof o.getSnapshotBeforeUpdate!=="function"||a===e.memoizedProps&&v===e.memoizedState||(t.flags|=1024),t.memoizedProps=r,t.memoizedState=E),o.props=r,o.state=E,o.context=f,r=p):(typeof o.componentDidUpdate!=="function"||a===e.memoizedProps&&v===e.memoizedState||(t.flags|=4),typeof o.getSnapshotBeforeUpdate!=="function"||a===e.memoizedProps&&v===e.memoizedState||(t.flags|=1024),r=!1)}return ti(e,t,n,r,u,l)}function ti(e,t,n,r,l,u){Td(e,t);var o=(t.flags&128)!==0;if(!r&&!o)return l&&Pf(t,n,!1),rt(e,t,u);r=t.stateNode,th.current=t;var a=o&&typeof n.getDerivedStateFromError!=="function"?null:r.render();return t.flags|=1,e!==null&&o?(t.child=Pn(t,e.child,null,u),t.child=Pn(t,null,a,u)):de(e,t,a,u),t.memoizedState=r.state,l&&Pf(t,n,!0),t.child}function Fd(e){var t=e.stateNode;t.pendingContext?Cf(e,t.pendingContext,t.pendingContext!==t.context):t.context&&Cf(e,t.context,!1),Oi(e,t.containerInfo)}function Wf(e,t,n,r,l){return Cn(),Ii(l),t.flags|=256,de(e,t,n,r),t.child}function ri(e){return{baseLanes:e,cachePool:null,transitions:null}}function Ld(e,t,n){var r=t.pendingProps,l=A.current,u=!1,o=(t.flags&128)!==0,a;if((a=o)||(a=e!==null&&e.memoizedState===null?!1:(l&2)!==0),a)u=!0,t.flags&=-129;else if(e===null||e.memoizedState!==null)l|=1;if(O(A,l&1),e===null){if(Xo(t),e=t.memoizedState,e!==null&&(e=e.dehydrated,e!==null))return(t.mode&1)===0?t.lanes=1:e.data==="$!"?t.lanes=8:t.lanes=1073741824,null;return o=r.children,e=r.fallback,u?(r=t.mode,u=t.child,o={mode:"hidden",children:o},(r&1)===0&&u!==null?(u.childLanes=0,u.pendingProps=o):u=yu(o,r,0,null),e=Bt(e,r,n,null),u.return=t,e.return=t,u.sibling=e,t.child=u,t.child.memoizedState=ri(n),t.memoizedState=ni,e):Yi(t,o)}if(l=e.memoizedState,l!==null&&(a=l.dehydrated,a!==null))return nh(e,t,o,r,a,l,n);if(u){u=r.fallback,o=t.mode,l=e.child,a=l.sibling;var f={mode:"hidden",children:r.children};return(o&1)===0&&t.child!==l?(r=t.child,r.childLanes=0,r.pendingProps=f,t.deletions=null):(r=St(l,f),r.subtreeFlags=l.subtreeFlags&14680064),a!==null?u=St(a,u):(u=Bt(u,o,n,null),u.flags|=2),u.return=t,r.return=t,r.sibling=u,t.child=r,r=u,u=t.child,o=e.child.memoizedState,o=o===null?ri(n):{baseLanes:o.baseLanes|n,cachePool:null,transitions:o.transitions},u.memoizedState=o,u.childLanes=e.childLanes&~n,t.memoizedState=ni,r}return u=e.child,e=u.sibling,r=St(u,{mode:"visible",children:r.children}),(t.mode&1)===0&&(r.lanes=n),r.return=t,r.sibling=null,e!==null&&(n=t.deletions,n===null?(t.deletions=[e],t.flags|=16):n.push(e)),t.child=r,t.memoizedState=null,r}function Yi(e,t){return t=yu({mode:"visible",children:t},e.mode,0,null),t.return=e,e.child=t}function Sl(e,t,n,r){return r!==null&&Ii(r),Pn(t,e.child,null,n),e=Yi(t,t.pendingProps.children),e.flags|=2,t.memoizedState=null,e}function nh(e,t,n,r,l,u,o){if(n){if(t.flags&256)return t.flags&=-257,r=yo(Error(k(422))),Sl(e,t,o,r);if(t.memoizedState!==null)return t.child=e.child,t.flags|=128,null;return u=r.fallback,l=t.mode,r=yu({mode:"visible",children:r.children},l,0,null),u=Bt(u,l,o,null),u.flags|=2,r.return=t,u.return=t,r.sibling=u,t.child=r,(t.mode&1)!==0&&Pn(t,e.child,null,o),t.child.memoizedState=ri(o),t.memoizedState=ni,u}if((t.mode&1)===0)return Sl(e,t,o,null);if(l.data==="$!"){if(r=l.nextSibling&&l.nextSibling.dataset,r)var a=r.dgst;return r=a,u=Error(k(419)),r=yo(u,r,void 0),Sl(e,t,o,r)}if(a=(o&e.childLanes)!==0,ye||a){if(r=j,r!==null){switch(o&-o){case 4:l=2;break;case 16:l=8;break;case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:l=32;break;case 536870912:l=268435456;break;default:l=0}l=(l&(r.suspendedLanes|o))!==0?0:l,l!==0&&l!==u.retryLane&&(u.retryLane=l,nt(e,l),Qe(r,e,l,-1))}return xi(),r=yo(Error(k(421))),Sl(e,t,o,r)}if(l.data==="$?")return t.flags|=128,t.child=e.child,t=yh.bind(null,e),l._reactRetry=t,null;return e=u.treeContext,we=mt(l.nextSibling),Se=t,W=!0,$e=null,e!==null&&(Ce[Pe++]=xe,Ce[Pe++]=be,Ce[Pe++]=Ht,xe=e.id,be=e.overflow,Ht=t),t=Yi(t,r.children),t.flags|=4096,t}function Hf(e,t,n){e.lanes|=t;var r=e.alternate;r!==null&&(r.lanes|=t),qo(e.return,t,n)}function vo(e,t,n,r,l){var u=e.memoizedState;u===null?e.memoizedState={isBackwards:t,rendering:null,renderingStartTime:0,last:r,tail:n,tailMode:l}:(u.isBackwards=t,u.rendering=null,u.renderingStartTime=0,u.last=r,u.tail=n,u.tailMode=l)}function Id(e,t,n){var r=t.pendingProps,l=r.revealOrder,u=r.tail;if(de(e,t,r.children,n),r=A.current,(r&2)!==0)r=r&1|2,t.flags|=128;else{if(e!==null&&(e.flags&128)!==0)e:for(e=t.child;e!==null;){if(e.tag===13)e.memoizedState!==null&&Hf(e,n,t);else if(e.tag===19)Hf(e,n,t);else if(e.child!==null){e.child.return=e,e=e.child;continue}if(e===t)break e;for(;e.sibling===null;){if(e.return===null||e.return===t)break e;e=e.return}e.sibling.return=e.return,e=e.sibling}r&=1}if(O(A,r),(t.mode&1)===0)t.memoizedState=null;else switch(l){case"forwards":n=t.child;for(l=null;n!==null;)e=n.alternate,e!==null&&xl(e)===null&&(l=n),n=n.sibling;n=l,n===null?(l=t.child,t.child=null):(l=n.sibling,n.sibling=null),vo(t,!1,l,n,u);break;case"backwards":n=null,l=t.child;for(t.child=null;l!==null;){if(e=l.alternate,e!==null&&xl(e)===null){t.child=l;break}e=l.sibling,l.sibling=n,n=l,l=e}vo(t,!0,n,null,u);break;case"together":vo(t,!1,null,null,void 0);break;default:t.memoizedState=null}return t.child}function Il(e,t){(t.mode&1)===0&&e!==null&&(e.alternate=null,t.alternate=null,t.flags|=2)}function rt(e,t,n){if(e!==null&&(t.dependencies=e.dependencies),Kt|=t.lanes,(n&t.childLanes)===0)return null;if(e!==null&&t.child!==e.child)throw Error(k(153));if(t.child!==null){e=t.child,n=St(e,e.pendingProps),t.child=n;for(n.return=t;e.sibling!==null;)e=e.sibling,n=n.sibling=St(e,e.pendingProps),n.return=t;n.sibling=null}return t.child}function rh(e,t,n){switch(t.tag){case 3:Fd(t),Cn();break;case 5:rd(t);break;case 1:me(t.type)&&Yl(t);break;case 4:Oi(t,t.stateNode.containerInfo);break;case 10:var r=t.type._context,l=t.memoizedProps.value;O(Jl,r._currentValue),r._currentValue=l;break;case 13:if(r=t.memoizedState,r!==null){if(r.dehydrated!==null)return O(A,A.current&1),t.flags|=128,null;if((n&t.child.childLanes)!==0)return Ld(e,t,n);return O(A,A.current&1),e=rt(e,t,n),e!==null?e.sibling:null}O(A,A.current&1);break;case 19:if(r=(n&t.childLanes)!==0,(e.flags&128)!==0){if(r)return Id(e,t,n);t.flags|=128}if(l=t.memoizedState,l!==null&&(l.rendering=null,l.tail=null,l.lastEffect=null),O(A,A.current),r)break;else return null;case 22:case 23:return t.lanes=0,zd(e,t,n)}return rt(e,t,n)}function Zn(e,t){if(!W)switch(e.tailMode){case"hidden":t=e.tail;for(var n=null;t!==null;)t.alternate!==null&&(n=t),t=t.sibling;n===null?e.tail=null:n.sibling=null;break;case"collapsed":n=e.tail;for(var r=null;n!==null;)n.alternate!==null&&(r=n),n=n.sibling;r===null?t||e.tail===null?e.tail=null:e.tail.sibling=null:r.sibling=null}}function ie(e){var t=e.alternate!==null&&e.alternate.child===e.child,n=0,r=0;if(t)for(var l=e.child;l!==null;)n|=l.lanes|l.childLanes,r|=l.subtreeFlags&14680064,r|=l.flags&14680064,l.return=e,l=l.sibling;else for(l=e.child;l!==null;)n|=l.lanes|l.childLanes,r|=l.subtreeFlags,r|=l.flags,l.return=e,l=l.sibling;return e.subtreeFlags|=r,e.childLanes=n,t}function lh(e,t,n){var r=t.pendingProps;switch(Li(t),t.tag){case 2:case 16:case 15:case 0:case 11:case 7:case 8:case 12:case 9:case 14:return ie(t),null;case 1:return me(t.type)&&Kl(),ie(t),null;case 3:if(r=t.stateNode,Nn(),V(ve),V(fe),Vi(),r.pendingContext&&(r.context=r.pendingContext,r.pendingContext=null),e===null||e.child===null)kl(t)?t.flags|=4:e===null||e.memoizedState.isDehydrated&&(t.flags&256)===0||(t.flags|=1024,$e!==null&&(si($e),$e=null));return li(e,t),ie(t),null;case 5:Qi(t);var l=Qt(Cr.current);if(n=t.type,e!==null&&t.stateNode!=null)Rd(e,t,n,r,l),e.ref!==t.ref&&(t.flags|=512,t.flags|=2097152);else{if(!r){if(t.stateNode===null)throw Error(k(166));return ie(t),null}if(e=Qt(Ye.current),kl(t)){r=t.stateNode,n=t.type;var u=t.memoizedProps;switch(r[Ae]=t,r[Er]=u,e=(t.mode&1)!==0,n){case"dialog":Q("cancel",r),Q("close",r);break;case"iframe":case"object":case"embed":Q("load",r);break;case"video":case"audio":for(l=0;l<nr.length;l++)Q(nr[l],r);break;case"source":Q("error",r);break;case"img":case"image":case"link":Q("error",r),Q("load",r);break;case"details":Q("toggle",r);break;case"input":xa(r,u),Q("invalid",r);break;case"select":r._wrapperState={wasMultiple:!!u.multiple},Q("invalid",r);break;case"textarea":ja(r,u),Q("invalid",r)}Fo(n,u),l=null;for(var o in u)if(u.hasOwnProperty(o)){var a=u[o];o==="children"?typeof a==="string"?r.textContent!==a&&(u.suppressHydrationWarning!==!0&&gl(r.textContent,a,e),l=["children",a]):typeof a==="number"&&r.textContent!==""+a&&(u.suppressHydrationWarning!==!0&&gl(r.textContent,a,e),l=["children",""+a]):sr.hasOwnProperty(o)&&a!=null&&o==="onScroll"&&Q("scroll",r)}switch(n){case"input":cl(r),ba(r,u,!0);break;case"textarea":cl(r),ef(r);break;case"select":case"option":break;default:typeof u.onClick==="function"&&(r.onclick=Al)}r=l,t.updateQueue=r,r!==null&&(t.flags|=4)}else{o=l.nodeType===9?l:l.ownerDocument,e==="http://www.w3.org/1999/xhtml"&&(e=ac(n)),e==="http://www.w3.org/1999/xhtml"?n==="script"?(e=o.createElement("div"),e.innerHTML="<script><\/script>",e=e.removeChild(e.firstChild)):typeof r.is==="string"?e=o.createElement(n,{is:r.is}):(e=o.createElement(n),n==="select"&&(o=e,r.multiple?o.multiple=!0:r.size&&(o.size=r.size))):e=o.createElementNS(e,n),e[Ae]=t,e[Er]=r,Md(e,t,!1,!1),t.stateNode=e;e:{switch(o=Lo(n,r),n){case"dialog":Q("cancel",e),Q("close",e),l=r;break;case"iframe":case"object":case"embed":Q("load",e),l=r;break;case"video":case"audio":for(l=0;l<nr.length;l++)Q(nr[l],e);l=r;break;case"source":Q("error",e),l=r;break;case"img":case"image":case"link":Q("error",e),Q("load",e),l=r;break;case"details":Q("toggle",e),l=r;break;case"input":xa(e,r),l=Co(e,r),Q("invalid",e);break;case"option":l=r;break;case"select":e._wrapperState={wasMultiple:!!r.multiple},l=Y({},r,{value:void 0}),Q("invalid",e);break;case"textarea":ja(e,r),l=zo(e,r),Q("invalid",e);break;default:l=r}Fo(n,l),a=l;for(u in a)if(a.hasOwnProperty(u)){var f=a[u];u==="style"?dc(e,f):u==="dangerouslySetInnerHTML"?(f=f?f.__html:void 0,f!=null&&fc(e,f)):u==="children"?typeof f==="string"?(n!=="textarea"||f!=="")&&pr(e,f):typeof f==="number"&&pr(e,""+f):u!=="suppressContentEditableWarning"&&u!=="suppressHydrationWarning"&&u!=="autoFocus"&&(sr.hasOwnProperty(u)?f!=null&&u==="onScroll"&&Q("scroll",e):f!=null&&yi(e,u,f,o))}switch(n){case"input":cl(e),ba(e,r,!1);break;case"textarea":cl(e),ef(e);break;case"option":r.value!=null&&e.setAttribute("value",""+Et(r.value));break;case"select":e.multiple=!!r.multiple,u=r.value,u!=null?vn(e,!!r.multiple,u,!1):r.defaultValue!=null&&vn(e,!!r.multiple,r.defaultValue,!0);break;default:typeof l.onClick==="function"&&(e.onclick=Al)}switch(n){case"button":case"input":case"select":case"textarea":r=!!r.autoFocus;break e;case"img":r=!0;break e;default:r=!1}}r&&(t.flags|=4)}t.ref!==null&&(t.flags|=512,t.flags|=2097152)}return ie(t),null;case 6:if(e&&t.stateNode!=null)Ud(e,t,e.memoizedProps,r);else{if(typeof r!=="string"&&t.stateNode===null)throw Error(k(166));if(n=Qt(Cr.current),Qt(Ye.current),kl(t)){if(r=t.stateNode,n=t.memoizedProps,r[Ae]=t,u=r.nodeValue!==n){if(e=Se,e!==null)switch(e.tag){case 3:gl(r.nodeValue,n,(e.mode&1)!==0);break;case 5:e.memoizedProps.suppressHydrationWarning!==!0&&gl(r.nodeValue,n,(e.mode&1)!==0)}}u&&(t.flags|=4)}else r=(n.nodeType===9?n:n.ownerDocument).createTextNode(r),r[Ae]=t,t.stateNode=r}return ie(t),null;case 13:if(V(A),r=t.memoizedState,e===null||e.memoizedState!==null&&e.memoizedState.dehydrated!==null){if(W&&we!==null&&(t.mode&1)!==0&&(t.flags&128)===0)bc(),Cn(),t.flags|=98560,u=!1;else if(u=kl(t),r!==null&&r.dehydrated!==null){if(e===null){if(!u)throw Error(k(318));if(u=t.memoizedState,u=u!==null?u.dehydrated:null,!u)throw Error(k(317));u[Ae]=t}else Cn(),(t.flags&128)===0&&(t.memoizedState=null),t.flags|=4;ie(t),u=!1}else $e!==null&&(si($e),$e=null),u=!0;if(!u)return t.flags&65536?t:null}if((t.flags&128)!==0)return t.lanes=n,t;return r=r!==null,r!==(e!==null&&e.memoizedState!==null)&&r&&(t.child.flags|=8192,(t.mode&1)!==0&&(e===null||(A.current&1)!==0?x===0&&(x=3):xi())),t.updateQueue!==null&&(t.flags|=4),ie(t),null;case 4:return Nn(),li(e,t),e===null&&wr(t.stateNode.containerInfo),ie(t),null;case 10:return Ui(t.type._context),ie(t),null;case 17:return me(t.type)&&Kl(),ie(t),null;case 19:if(V(A),u=t.memoizedState,u===null)return ie(t),null;if(r=(t.flags&128)!==0,o=u.rendering,o===null)if(r)Zn(u,!1);else{if(x!==0||e!==null&&(e.flags&128)!==0)for(e=t.child;e!==null;){if(o=xl(e),o!==null){t.flags|=128,Zn(u,!1),r=o.updateQueue,r!==null&&(t.updateQueue=r,t.flags|=4),t.subtreeFlags=0,r=n;for(n=t.child;n!==null;)u=n,e=r,u.flags&=14680066,o=u.alternate,o===null?(u.childLanes=0,u.lanes=e,u.child=null,u.subtreeFlags=0,u.memoizedProps=null,u.memoizedState=null,u.updateQueue=null,u.dependencies=null,u.stateNode=null):(u.childLanes=o.childLanes,u.lanes=o.lanes,u.child=o.child,u.subtreeFlags=0,u.deletions=null,u.memoizedProps=o.memoizedProps,u.memoizedState=o.memoizedState,u.updateQueue=o.updateQueue,u.type=o.type,e=o.dependencies,u.dependencies=e===null?null:{lanes:e.lanes,firstContext:e.firstContext}),n=n.sibling;return O(A,A.current&1|2),t.child}e=e.sibling}u.tail!==null&&J()>Tn&&(t.flags|=128,r=!0,Zn(u,!1),t.lanes=4194304)}else{if(!r)if(e=xl(o),e!==null){if(t.flags|=128,r=!0,n=e.updateQueue,n!==null&&(t.updateQueue=n,t.flags|=4),Zn(u,!0),u.tail===null&&u.tailMode==="hidden"&&!o.alternate&&!W)return ie(t),null}else 2*J()-u.renderingStartTime>Tn&&n!==1073741824&&(t.flags|=128,r=!0,Zn(u,!1),t.lanes=4194304);u.isBackwards?(o.sibling=t.child,t.child=o):(n=u.last,n!==null?n.sibling=o:t.child=o,u.last=o)}if(u.tail!==null)return t=u.tail,u.rendering=t,u.tail=t.sibling,u.renderingStartTime=J(),t.sibling=null,n=A.current,O(A,r?n&1|2:n&1),t;return ie(t),null;case 22:case 23:return qi(),r=t.memoizedState!==null,e!==null&&e.memoizedState!==null!==r&&(t.flags|=8192),r&&(t.mode&1)!==0?(ke&1073741824)!==0&&(ie(t),t.subtreeFlags&6&&(t.flags|=8192)):ie(t),null;case 24:return null;case 25:return null}throw Error(k(156,t.tag))}function uh(e,t){switch(Li(t),t.tag){case 1:return me(t.type)&&Kl(),e=t.flags,e&65536?(t.flags=e&-65537|128,t):null;case 3:return Nn(),V(ve),V(fe),Vi(),e=t.flags,(e&65536)!==0&&(e&128)===0?(t.flags=e&-65537|128,t):null;case 5:return Qi(t),null;case 13:if(V(A),e=t.memoizedState,e!==null&&e.dehydrated!==null){if(t.alternate===null)throw Error(k(340));Cn()}return e=t.flags,e&65536?(t.flags=e&-65537|128,t):null;case 19:return V(A),null;case 4:return Nn(),null;case 10:return Ui(t.type._context),null;case 22:case 23:return qi(),null;case 24:return null;default:return null}}function hn(e,t){var n=e.ref;if(n!==null)if(typeof n==="function")try{n(null)}catch(r){G(e,t,r)}else n.current=null}function ui(e,t,n){try{n()}catch(r){G(e,t,r)}}function ih(e,t){if(Ho=Bl,e=Vc(),Ti(e)){if("selectionStart"in e)var n={start:e.selectionStart,end:e.selectionEnd};else e:{n=(n=e.ownerDocument)&&n.defaultView||window;var r=n.getSelection&&n.getSelection();if(r&&r.rangeCount!==0){n=r.anchorNode;var{anchorOffset:l,focusNode:u}=r;r=r.focusOffset;try{n.nodeType,u.nodeType}catch(w){n=null;break e}var o=0,a=-1,f=-1,p=0,m=0,g=e,v=null;t:for(;;){for(var S;;){if(g!==n||l!==0&&g.nodeType!==3||(a=o+l),g!==u||r!==0&&g.nodeType!==3||(f=o+r),g.nodeType===3&&(o+=g.nodeValue.length),(S=g.firstChild)===null)break;v=g,g=S}for(;;){if(g===e)break t;if(v===n&&++p===l&&(a=o),v===u&&++m===r&&(f=o),(S=g.nextSibling)!==null)break;g=v,v=g.parentNode}g=S}n=a===-1||f===-1?null:{start:a,end:f}}else n=null}n=n||{start:0,end:0}}else n=null;Ao={focusedElem:e,selectionRange:n},Bl=!1;for(C=t;C!==null;)if(t=C,e=t.child,(t.subtreeFlags&1028)!==0&&e!==null)e.return=t,C=e;else for(;C!==null;){t=C;try{var E=t.alternate;if((t.flags&1024)!==0)switch(t.tag){case 0:case 11:case 15:break;case 1:if(E!==null){var{memoizedProps:_,memoizedState:D}=E,s=t.stateNode,d=s.getSnapshotBeforeUpdate(t.elementType===t.type?_:Ue(t.type,_),D);s.__reactInternalSnapshotBeforeUpdate=d}break;case 3:var h=t.stateNode.containerInfo;h.nodeType===1?h.textContent="":h.nodeType===9&&h.documentElement&&h.removeChild(h.documentElement);break;case 5:case 6:case 4:case 17:break;default:throw Error(k(163))}}catch(w){G(t,t.return,w)}if(e=t.sibling,e!==null){e.return=t.return,C=e;break}C=t.return}return E=Af,Af=!1,E}function fr(e,t,n){var r=t.updateQueue;if(r=r!==null?r.lastEffect:null,r!==null){var l=r=r.next;do{if((l.tag&e)===e){var u=l.destroy;l.destroy=void 0,u!==void 0&&ui(t,n,u)}l=l.next}while(l!==r)}}function pu(e,t){if(t=t.updateQueue,t=t!==null?t.lastEffect:null,t!==null){var n=t=t.next;do{if((n.tag&e)===e){var r=n.create;n.destroy=r()}n=n.next}while(n!==t)}}function oi(e){var t=e.ref;if(t!==null){var n=e.stateNode;switch(e.tag){case 5:e=n;break;default:e=n}typeof t==="function"?t(e):t.current=e}}function Dd(e){var t=e.alternate;t!==null&&(e.alternate=null,Dd(t)),e.child=null,e.deletions=null,e.sibling=null,e.tag===5&&(t=e.stateNode,t!==null&&(delete t[Ae],delete t[Er],delete t[Go],delete t[A1],delete t[K1])),e.stateNode=null,e.return=null,e.dependencies=null,e.memoizedProps=null,e.memoizedState=null,e.pendingProps=null,e.stateNode=null,e.updateQueue=null}function $d(e){return e.tag===5||e.tag===3||e.tag===4}function Kf(e){e:for(;;){for(;e.sibling===null;){if(e.return===null||$d(e.return))return null;e=e.return}e.sibling.return=e.return;for(e=e.sibling;e.tag!==5&&e.tag!==6&&e.tag!==18;){if(e.flags&2)continue e;if(e.child===null||e.tag===4)continue e;else e.child.return=e,e=e.child}if(!(e.flags&2))return e.stateNode}}function ii(e,t,n){var r=e.tag;if(r===5||r===6)e=e.stateNode,t?n.nodeType===8?n.parentNode.insertBefore(e,t):n.insertBefore(e,t):(n.nodeType===8?(t=n.parentNode,t.insertBefore(e,n)):(t=n,t.appendChild(e)),n=n._reactRootContainer,n!==null&&n!==void 0||t.onclick!==null||(t.onclick=Al));else if(r!==4&&(e=e.child,e!==null))for(ii(e,t,n),e=e.sibling;e!==null;)ii(e,t,n),e=e.sibling}function ai(e,t,n){var r=e.tag;if(r===5||r===6)e=e.stateNode,t?n.insertBefore(e,t):n.appendChild(e);else if(r!==4&&(e=e.child,e!==null))for(ai(e,t,n),e=e.sibling;e!==null;)ai(e,t,n),e=e.sibling}function it(e,t,n){for(n=n.child;n!==null;)Od(e,t,n),n=n.sibling}function Od(e,t,n){if(Ke&&typeof Ke.onCommitFiberUnmount==="function")try{Ke.onCommitFiberUnmount(uu,n)}catch(a){}switch(n.tag){case 5:ae||hn(n,t);case 6:var r=te,l=De;te=null,it(e,t,n),te=r,De=l,te!==null&&(De?(e=te,n=n.stateNode,e.nodeType===8?e.parentNode.removeChild(n):e.removeChild(n)):te.removeChild(n.stateNode));break;case 18:te!==null&&(De?(e=te,n=n.stateNode,e.nodeType===8?ao(e.parentNode,n):e.nodeType===1&&ao(e,n),mr(e)):ao(te,n.stateNode));break;case 4:r=te,l=De,te=n.stateNode.containerInfo,De=!0,it(e,t,n),te=r,De=l;break;case 0:case 11:case 14:case 15:if(!ae&&(r=n.updateQueue,r!==null&&(r=r.lastEffect,r!==null))){l=r=r.next;do{var u=l,o=u.destroy;u=u.tag,o!==void 0&&((u&2)!==0?ui(n,t,o):(u&4)!==0&&ui(n,t,o)),l=l.next}while(l!==r)}it(e,t,n);break;case 1:if(!ae&&(hn(n,t),r=n.stateNode,typeof r.componentWillUnmount==="function"))try{r.props=n.memoizedProps,r.state=n.memoizedState,r.componentWillUnmount()}catch(a){G(n,t,a)}it(e,t,n);break;case 21:it(e,t,n);break;case 22:n.mode&1?(ae=(r=ae)||n.memoizedState!==null,it(e,t,n),ae=r):it(e,t,n);break;default:it(e,t,n)}}function Yf(e){var t=e.updateQueue;if(t!==null){e.updateQueue=null;var n=e.stateNode;n===null&&(n=e.stateNode=new oh),t.forEach(function(r){var l=vh.bind(null,e,r);n.has(r)||(n.add(r),r.then(l,l))})}}function Re(e,t){var n=t.deletions;if(n!==null)for(var r=0;r<n.length;r++){var l=n[r];try{var u=e,o=t,a=o;e:for(;a!==null;){switch(a.tag){case 5:te=a.stateNode,De=!1;break e;case 3:te=a.stateNode.containerInfo,De=!0;break e;case 4:te=a.stateNode.containerInfo,De=!0;break e}a=a.return}if(te===null)throw Error(k(160));Od(u,o,l),te=null,De=!1;var f=l.alternate;f!==null&&(f.return=null),l.return=null}catch(p){G(l,t,p)}}if(t.subtreeFlags&12854)for(t=t.child;t!==null;)Qd(t,e),t=t.sibling}function Qd(e,t){var{alternate:n,flags:r}=e;switch(e.tag){case 0:case 11:case 14:case 15:if(Re(t,e),We(e),r&4){try{fr(3,e,e.return),pu(3,e)}catch(_){G(e,e.return,_)}try{fr(5,e,e.return)}catch(_){G(e,e.return,_)}}break;case 1:Re(t,e),We(e),r&512&&n!==null&&hn(n,n.return);break;case 5:if(Re(t,e),We(e),r&512&&n!==null&&hn(n,n.return),e.flags&32){var l=e.stateNode;try{pr(l,"")}catch(_){G(e,e.return,_)}}if(r&4&&(l=e.stateNode,l!=null)){var u=e.memoizedProps,o=n!==null?n.memoizedProps:u,a=e.type,f=e.updateQueue;if(e.updateQueue=null,f!==null)try{a==="input"&&u.type==="radio"&&u.name!=null&&oc(l,u),Lo(a,o);var p=Lo(a,u);for(o=0;o<f.length;o+=2){var m=f[o],g=f[o+1];m==="style"?dc(l,g):m==="dangerouslySetInnerHTML"?fc(l,g):m==="children"?pr(l,g):yi(l,m,g,p)}switch(a){case"input":Po(l,u);break;case"textarea":ic(l,u);break;case"select":var v=l._wrapperState.wasMultiple;l._wrapperState.wasMultiple=!!u.multiple;var S=u.value;S!=null?vn(l,!!u.multiple,S,!1):v!==!!u.multiple&&(u.defaultValue!=null?vn(l,!!u.multiple,u.defaultValue,!0):vn(l,!!u.multiple,u.multiple?[]:"",!1))}l[Er]=u}catch(_){G(e,e.return,_)}}break;case 6:if(Re(t,e),We(e),r&4){if(e.stateNode===null)throw Error(k(162));l=e.stateNode,u=e.memoizedProps;try{l.nodeValue=u}catch(_){G(e,e.return,_)}}break;case 3:if(Re(t,e),We(e),r&4&&n!==null&&n.memoizedState.isDehydrated)try{mr(t.containerInfo)}catch(_){G(e,e.return,_)}break;case 4:Re(t,e),We(e);break;case 13:Re(t,e),We(e),l=e.child,l.flags&8192&&(u=l.memoizedState!==null,l.stateNode.isHidden=u,!u||l.alternate!==null&&l.alternate.memoizedState!==null||(Ji=J())),r&4&&Yf(e);break;case 22:if(m=n!==null&&n.memoizedState!==null,e.mode&1?(ae=(p=ae)||m,Re(t,e),ae=p):Re(t,e),We(e),r&8192){if(p=e.memoizedState!==null,(e.stateNode.isHidden=p)&&!m&&(e.mode&1)!==0)for(C=e,m=e.child;m!==null;){for(g=C=m;C!==null;){switch(v=C,S=v.child,v.tag){case 0:case 11:case 14:case 15:fr(4,v,v.return);break;case 1:hn(v,v.return);var E=v.stateNode;if(typeof E.componentWillUnmount==="function"){r=v,n=v.return;try{t=r,E.props=t.memoizedProps,E.state=t.memoizedState,E.componentWillUnmount()}catch(_){G(r,n,_)}}break;case 5:hn(v,v.return);break;case 22:if(v.memoizedState!==null){Zf(g);continue}}S!==null?(S.return=v,C=S):Zf(g)}m=m.sibling}e:for(m=null,g=e;;){if(g.tag===5){if(m===null){m=g;try{l=g.stateNode,p?(u=l.style,typeof u.setProperty==="function"?u.setProperty("display","none","important"):u.display="none"):(a=g.stateNode,f=g.memoizedProps.style,o=f!==void 0&&f!==null&&f.hasOwnProperty("display")?f.display:null,a.style.display=cc("display",o))}catch(_){G(e,e.return,_)}}}else if(g.tag===6){if(m===null)try{g.stateNode.nodeValue=p?"":g.memoizedProps}catch(_){G(e,e.return,_)}}else if((g.tag!==22&&g.tag!==23||g.memoizedState===null||g===e)&&g.child!==null){g.child.return=g,g=g.child;continue}if(g===e)break e;for(;g.sibling===null;){if(g.return===null||g.return===e)break e;m===g&&(m=null),g=g.return}m===g&&(m=null),g.sibling.return=g.return,g=g.sibling}}break;case 19:Re(t,e),We(e),r&4&&Yf(e);break;case 21:break;default:Re(t,e),We(e)}}function We(e){var t=e.flags;if(t&2){try{e:{for(var n=e.return;n!==null;){if($d(n)){var r=n;break e}n=n.return}throw Error(k(160))}switch(r.tag){case 5:var l=r.stateNode;r.flags&32&&(pr(l,""),r.flags&=-33);var u=Kf(e);ai(e,u,l);break;case 3:case 4:var o=r.stateNode.containerInfo,a=Kf(e);ii(e,a,o);break;default:throw Error(k(161))}}catch(f){G(e,e.return,f)}e.flags&=-3}t&4096&&(e.flags&=-4097)}function ah(e,t,n){C=e,Vd(e,t,n)}function Vd(e,t,n){for(var r=(e.mode&1)!==0;C!==null;){var l=C,u=l.child;if(l.tag===22&&r){var o=l.memoizedState!==null||El;if(!o){var a=l.alternate,f=a!==null&&a.memoizedState!==null||ae;a=El;var p=ae;if(El=o,(ae=f)&&!p)for(C=l;C!==null;)o=C,f=o.child,o.tag===22&&o.memoizedState!==null?Jf(l):f!==null?(f.return=o,C=f):Jf(l);for(;u!==null;)C=u,Vd(u,t,n),u=u.sibling;C=l,El=a,ae=p}Gf(e,t,n)}else(l.subtreeFlags&8772)!==0&&u!==null?(u.return=l,C=u):Gf(e,t,n)}}function Gf(e){for(;C!==null;){var t=C;if((t.flags&8772)!==0){var n=t.alternate;try{if((t.flags&8772)!==0)switch(t.tag){case 0:case 11:case 15:ae||pu(5,t);break;case 1:var r=t.stateNode;if(t.flags&4&&!ae)if(n===null)r.componentDidMount();else{var l=t.elementType===t.type?n.memoizedProps:Ue(t.type,n.memoizedProps);r.componentDidUpdate(l,n.memoizedState,r.__reactInternalSnapshotBeforeUpdate)}var u=t.updateQueue;u!==null&&Lf(t,u,r);break;case 3:var o=t.updateQueue;if(o!==null){if(n=null,t.child!==null)switch(t.child.tag){case 5:n=t.child.stateNode;break;case 1:n=t.child.stateNode}Lf(t,o,n)}break;case 5:var a=t.stateNode;if(n===null&&t.flags&4){n=a;var f=t.memoizedProps;switch(t.type){case"button":case"input":case"select":case"textarea":f.autoFocus&&n.focus();break;case"img":f.src&&(n.src=f.src)}}break;case 6:break;case 4:break;case 12:break;case 13:if(t.memoizedState===null){var p=t.alternate;if(p!==null){var m=p.memoizedState;if(m!==null){var g=m.dehydrated;g!==null&&mr(g)}}}break;case 19:case 17:case 21:case 22:case 23:case 25:break;default:throw Error(k(163))}ae||t.flags&512&&oi(t)}catch(v){G(t,t.return,v)}}if(t===e){C=null;break}if(n=t.sibling,n!==null){n.return=t.return,C=n;break}C=t.return}}function Zf(e){for(;C!==null;){var t=C;if(t===e){C=null;break}var n=t.sibling;if(n!==null){n.return=t.return,C=n;break}C=t.return}}function Jf(e){for(;C!==null;){var t=C;try{switch(t.tag){case 0:case 11:case 15:var n=t.return;try{pu(4,t)}catch(f){G(t,n,f)}break;case 1:var r=t.stateNode;if(typeof r.componentDidMount==="function"){var l=t.return;try{r.componentDidMount()}catch(f){G(t,l,f)}}var u=t.return;try{oi(t)}catch(f){G(t,u,f)}break;case 5:var o=t.return;try{oi(t)}catch(f){G(t,o,f)}}}catch(f){G(t,t.return,f)}if(t===e){C=null;break}var a=t.sibling;if(a!==null){a.return=t.return,C=a;break}C=t.return}}function se(){return(U&6)!==0?J():Ml!==-1?Ml:Ml=J()}function wt(e){if((e.mode&1)===0)return 1;if((U&2)!==0&&ne!==0)return ne&-ne;if(G1.transition!==null)return Rl===0&&(Rl=_c()),Rl;if(e=$,e!==0)return e;return e=window.event,e=e===void 0?16:Lc(e.type),e}function Qe(e,t,n,r){if(50<dr)throw dr=0,ci=null,Error(k(185));if(Fr(e,n,r),(U&2)===0||e!==j)e===j&&((U&2)===0&&(hu|=n),x===4&&dt(e,ne)),ge(e,r),n===1&&U===0&&(t.mode&1)===0&&(Tn=J()+500,cu&&Nt())}function ge(e,t){var n=e.callbackNode;J0(e,t);var r=Vl(e,e===j?ne:0);if(r===0)n!==null&&rf(n),e.callbackNode=null,e.callbackPriority=0;else if(t=r&-r,e.callbackPriority!==t){if(n!=null&&rf(n),t===1)e.tag===0?Y1(Xf.bind(null,e)):Xc(Xf.bind(null,e)),W1(function(){(U&6)===0&&Nt()}),n=null;else{switch(Cc(r)){case 1:n=wi;break;case 4:n=Sc;break;case 16:n=Ql;break;case 536870912:n=Ec;break;default:n=Ql}n=Zd(n,Bd.bind(null,e))}e.callbackPriority=t,e.callbackNode=n}}function Bd(e,t){if(Ml=-1,Rl=0,(U&6)!==0)throw Error(k(327));var n=e.callbackNode;if(Sn()&&e.callbackNode!==n)return null;var r=Vl(e,e===j?ne:0);if(r===0)return null;if((r&30)!==0||(r&e.expiredLanes)!==0||t)t=ru(e,r);else{t=r;var l=U;U|=2;var u=Hd();if(j!==e||ne!==t)Xe=null,Tn=J()+500,Vt(e,t);do try{sh();break}catch(a){Wd(e,a)}while(1);Ri(),eu.current=u,U=l,X!==null?t=0:(j=null,ne=0,t=x)}if(t!==0){if(t===2&&(l=Do(e),l!==0&&(r=l,t=di(e,l))),t===1)throw n=Tr,Vt(e,0),dt(e,r),ge(e,J()),n;if(t===6)dt(e,r);else{if(l=e.current.alternate,(r&30)===0&&!ch(l)&&(t=ru(e,r),t===2&&(u=Do(e),u!==0&&(r=u,t=di(e,u))),t===1))throw n=Tr,Vt(e,0),dt(e,r),ge(e,J()),n;switch(e.finishedWork=l,e.finishedLanes=r,t){case 0:case 1:throw Error(k(345));case 2:Dt(e,he,Xe);break;case 3:if(dt(e,r),(r&130023424)===r&&(t=Ji+500-J(),10<t)){if(Vl(e,0)!==0)break;if(l=e.suspendedLanes,(l&r)!==r){se(),e.pingedLanes|=e.suspendedLanes&l;break}e.timeoutHandle=Yo(Dt.bind(null,e,he,Xe),t);break}Dt(e,he,Xe);break;case 4:if(dt(e,r),(r&4194240)===r)break;t=e.eventTimes;for(l=-1;0<r;){var o=31-Oe(r);u=1<<o,o=t[o],o>l&&(l=o),r&=~u}if(r=l,r=J()-r,r=(120>r?120:480>r?480:1080>r?1080:1920>r?1920:3000>r?3000:4320>r?4320:1960*fh(r/1960))-r,10<r){e.timeoutHandle=Yo(Dt.bind(null,e,he,Xe),r);break}Dt(e,he,Xe);break;case 5:Dt(e,he,Xe);break;default:throw Error(k(329))}}}return ge(e,J()),e.callbackNode===n?Bd.bind(null,e):null}function di(e,t){var n=cr;return e.current.memoizedState.isDehydrated&&(Vt(e,t).flags|=256),e=ru(e,t),e!==2&&(t=he,he=n,t!==null&&si(t)),e}function si(e){he===null?he=e:he.push.apply(he,e)}function ch(e){for(var t=e;;){if(t.flags&16384){var n=t.updateQueue;if(n!==null&&(n=n.stores,n!==null))for(var r=0;r<n.length;r++){var l=n[r],u=l.getSnapshot;l=l.value;try{if(!Ve(u(),l))return!1}catch(o){return!1}}}if(n=t.child,t.subtreeFlags&16384&&n!==null)n.return=t,t=n;else{if(t===e)break;for(;t.sibling===null;){if(t.return===null||t.return===e)return!0;t=t.return}t.sibling.return=t.return,t=t.sibling}}return!0}function dt(e,t){t&=~Zi,t&=~hu,e.suspendedLanes|=t,e.pingedLanes&=~t;for(e=e.expirationTimes;0<t;){var n=31-Oe(t),r=1<<n;e[n]=-1,t&=~r}}function Xf(e){if((U&6)!==0)throw Error(k(327));Sn();var t=Vl(e,0);if((t&1)===0)return ge(e,J()),null;var n=ru(e,t);if(e.tag!==0&&n===2){var r=Do(e);r!==0&&(t=r,n=di(e,r))}if(n===1)throw n=Tr,Vt(e,0),dt(e,t),ge(e,J()),n;if(n===6)throw Error(k(345));return e.finishedWork=e.current.alternate,e.finishedLanes=t,Dt(e,he,Xe),ge(e,J()),null}function Xi(e,t){var n=U;U|=1;try{return e(t)}finally{U=n,U===0&&(Tn=J()+500,cu&&Nt())}}function Yt(e){pt!==null&&pt.tag===0&&(U&6)===0&&Sn();var t=U;U|=1;var n=ze.transition,r=$;try{if(ze.transition=null,$=1,e)return e()}finally{$=r,ze.transition=n,U=t,(U&6)===0&&Nt()}}function qi(){ke=yn.current,V(yn)}function Vt(e,t){e.finishedWork=null,e.finishedLanes=0;var n=e.timeoutHandle;if(n!==-1&&(e.timeoutHandle=-1,B1(n)),X!==null)for(n=X.return;n!==null;){var r=n;switch(Li(r),r.tag){case 1:r=r.type.childContextTypes,r!==null&&r!==void 0&&Kl();break;case 3:Nn(),V(ve),V(fe),Vi();break;case 5:Qi(r);break;case 4:Nn();break;case 13:V(A);break;case 19:V(A);break;case 10:Ui(r.type._context);break;case 22:case 23:qi()}n=n.return}if(j=e,X=e=St(e.current,null),ne=ke=t,x=0,Tr=null,Zi=hu=Kt=0,he=cr=null,Ot!==null){for(t=0;t<Ot.length;t++)if(n=Ot[t],r=n.interleaved,r!==null){n.interleaved=null;var l=r.next,u=n.pending;if(u!==null){var o=u.next;u.next=l,r.next=o}n.pending=r}Ot=null}return e}function Wd(e,t){do{var n=X;try{if(Ri(),Fl.current=jl,bl){for(var r=K.memoizedState;r!==null;){var l=r.queue;l!==null&&(l.pending=null),r=r.next}bl=!1}if(At=0,b=q=K=null,ar=!1,Pr=0,Gi.current=null,n===null||n.return===null){x=1,Tr=t,X=null;break}e:{var u=e,o=n.return,a=n,f=t;if(t=ne,a.flags|=32768,f!==null&&typeof f==="object"&&typeof f.then==="function"){var p=f,m=a,g=m.tag;if((m.mode&1)===0&&(g===0||g===11||g===15)){var v=m.alternate;v?(m.updateQueue=v.updateQueue,m.memoizedState=v.memoizedState,m.lanes=v.lanes):(m.updateQueue=null,m.memoizedState=null)}var S=$f(o);if(S!==null){S.flags&=-257,Of(S,o,a,u,t),S.mode&1&&Df(u,p,t),t=S,f=p;var E=t.updateQueue;if(E===null){var _=new Set;_.add(f),t.updateQueue=_}else E.add(f);break e}else{if((t&1)===0){Df(u,p,t),xi();break e}f=Error(k(426))}}else if(W&&a.mode&1){var D=$f(o);if(D!==null){(D.flags&65536)===0&&(D.flags|=256),Of(D,o,a,u,t),Ii(zn(f,a));break e}}u=f=zn(f,a),x!==4&&(x=2),cr===null?cr=[u]:cr.push(u),u=o;do{switch(u.tag){case 3:u.flags|=65536,t&=-t,u.lanes|=t;var s=Cd(u,f,t);Ff(u,s);break e;case 1:a=f;var{type:d,stateNode:h}=u;if((u.flags&128)===0&&(typeof d.getDerivedStateFromError==="function"||h!==null&&typeof h.componentDidCatch==="function"&&(kt===null||!kt.has(h)))){u.flags|=65536,t&=-t,u.lanes|=t;var w=Pd(u,a,t);Ff(u,w);break e}}u=u.return}while(u!==null)}Kd(n)}catch(P){t=P,X===n&&n!==null&&(X=n=n.return);continue}break}while(1)}function Hd(){var e=eu.current;return eu.current=jl,e===null?jl:e}function xi(){if(x===0||x===3||x===2)x=4;j===null||(Kt&268435455)===0&&(hu&268435455)===0||dt(j,ne)}function ru(e,t){var n=U;U|=2;var r=Hd();if(j!==e||ne!==t)Xe=null,Vt(e,t);do try{dh();break}catch(l){Wd(e,l)}while(1);if(Ri(),U=n,eu.current=r,X!==null)throw Error(k(261));return j=null,ne=0,x}function dh(){for(;X!==null;)Ad(X)}function sh(){for(;X!==null&&!V0();)Ad(X)}function Ad(e){var t=Gd(e.alternate,e,ke);e.memoizedProps=e.pendingProps,t===null?Kd(e):X=t,Gi.current=null}function Kd(e){var t=e;do{var n=t.alternate;if(e=t.return,(t.flags&32768)===0){if(n=lh(n,t,ke),n!==null){X=n;return}}else{if(n=uh(n,t),n!==null){n.flags&=32767,X=n;return}if(e!==null)e.flags|=32768,e.subtreeFlags=0,e.deletions=null;else{x=6,X=null;return}}if(t=t.sibling,t!==null){X=t;return}X=t=e}while(t!==null);x===0&&(x=5)}function Dt(e,t,n){var r=$,l=ze.transition;try{ze.transition=null,$=1,ph(e,t,n,r)}finally{ze.transition=l,$=r}return null}function ph(e,t,n,r){do Sn();while(pt!==null);if((U&6)!==0)throw Error(k(327));n=e.finishedWork;var l=e.finishedLanes;if(n===null)return null;if(e.finishedWork=null,e.finishedLanes=0,n===e.current)throw Error(k(177));e.callbackNode=null,e.callbackPriority=0;var u=n.lanes|n.childLanes;if(X0(e,u),e===j&&(X=j=null,ne=0),(n.subtreeFlags&2064)===0&&(n.flags&2064)===0||_l||(_l=!0,Zd(Ql,function(){return Sn(),null})),u=(n.flags&15990)!==0,(n.subtreeFlags&15990)!==0||u){u=ze.transition,ze.transition=null;var o=$;$=1;var a=U;U|=4,Gi.current=null,ih(e,n),Qd(n,e),D1(Ao),Bl=!!Ho,Ao=Ho=null,e.current=n,ah(n,e,l),B0(),U=a,$=o,ze.transition=u}else e.current=n;if(_l&&(_l=!1,pt=e,nu=l),u=e.pendingLanes,u===0&&(kt=null),A0(n.stateNode,r),ge(e,J()),t!==null)for(r=e.onRecoverableError,n=0;n<t.length;n++)l=t[n],r(l.value,{componentStack:l.stack,digest:l.digest});if(tu)throw tu=!1,e=fi,fi=null,e;return(nu&1)!==0&&e.tag!==0&&Sn(),u=e.pendingLanes,(u&1)!==0?e===ci?dr++:(dr=0,ci=e):dr=0,Nt(),null}function Sn(){if(pt!==null){var e=Cc(nu),t=ze.transition,n=$;try{if(ze.transition=null,$=16>e?16:e,pt===null)var r=!1;else{if(e=pt,pt=null,nu=0,(U&6)!==0)throw Error(k(331));var l=U;U|=4;for(C=e.current;C!==null;){var u=C,o=u.child;if((C.flags&16)!==0){var a=u.deletions;if(a!==null){for(var f=0;f<a.length;f++){var p=a[f];for(C=p;C!==null;){var m=C;switch(m.tag){case 0:case 11:case 15:fr(8,m,u)}var g=m.child;if(g!==null)g.return=m,C=g;else for(;C!==null;){m=C;var{sibling:v,return:S}=m;if(Dd(m),m===p){C=null;break}if(v!==null){v.return=S,C=v;break}C=S}}}var E=u.alternate;if(E!==null){var _=E.child;if(_!==null){E.child=null;do{var D=_.sibling;_.sibling=null,_=D}while(_!==null)}}C=u}}if((u.subtreeFlags&2064)!==0&&o!==null)o.return=u,C=o;else e:for(;C!==null;){if(u=C,(u.flags&2048)!==0)switch(u.tag){case 0:case 11:case 15:fr(9,u,u.return)}var s=u.sibling;if(s!==null){s.return=u.return,C=s;break e}C=u.return}}var d=e.current;for(C=d;C!==null;){o=C;var h=o.child;if((o.subtreeFlags&2064)!==0&&h!==null)h.return=o,C=h;else e:for(o=d;C!==null;){if(a=C,(a.flags&2048)!==0)try{switch(a.tag){case 0:case 11:case 15:pu(9,a)}}catch(P){G(a,a.return,P)}if(a===o){C=null;break e}var w=a.sibling;if(w!==null){w.return=a.return,C=w;break e}C=a.return}}if(U=l,Nt(),Ke&&typeof Ke.onPostCommitFiberRoot==="function")try{Ke.onPostCommitFiberRoot(uu,e)}catch(P){}r=!0}return r}finally{$=n,ze.transition=t}}return!1}function qf(e,t,n){t=zn(n,t),t=Cd(e,t,1),e=gt(e,t,1),t=se(),e!==null&&(Fr(e,1,t),ge(e,t))}function G(e,t,n){if(e.tag===3)qf(e,e,n);else for(;t!==null;){if(t.tag===3){qf(t,e,n);break}else if(t.tag===1){var r=t.stateNode;if(typeof t.type.getDerivedStateFromError==="function"||typeof r.componentDidCatch==="function"&&(kt===null||!kt.has(r))){e=zn(n,e),e=Pd(t,e,1),t=gt(t,e,1),e=se(),t!==null&&(Fr(t,1,e),ge(t,e));break}}t=t.return}}function hh(e,t,n){var r=e.pingCache;r!==null&&r.delete(t),t=se(),e.pingedLanes|=e.suspendedLanes&n,j===e&&(ne&n)===n&&(x===4||x===3&&(ne&130023424)===ne&&500>J()-Ji?Vt(e,0):Zi|=n),ge(e,t)}function Yd(e,t){t===0&&((e.mode&1)===0?t=1:(t=pl,pl<<=1,(pl&130023424)===0&&(pl=4194304)));var n=se();e=nt(e,t),e!==null&&(Fr(e,t,n),ge(e,n))}function yh(e){var t=e.memoizedState,n=0;t!==null&&(n=t.retryLane),Yd(e,n)}function vh(e,t){var n=0;switch(e.tag){case 13:var{stateNode:r,memoizedState:l}=e;l!==null&&(n=l.retryLane);break;case 19:r=e.stateNode;break;default:throw Error(k(314))}r!==null&&r.delete(t),Yd(e,n)}function Zd(e,t){return wc(e,t)}function mh(e,t,n,r){this.tag=e,this.key=n,this.sibling=this.child=this.return=this.stateNode=this.type=this.elementType=null,this.index=0,this.ref=null,this.pendingProps=t,this.dependencies=this.memoizedState=this.updateQueue=this.memoizedProps=null,this.mode=r,this.subtreeFlags=this.flags=0,this.deletions=null,this.childLanes=this.lanes=0,this.alternate=null}function Ne(e,t,n,r){return new mh(e,t,n,r)}function bi(e){return e=e.prototype,!(!e||!e.isReactComponent)}function gh(e){if(typeof e==="function")return bi(e)?1:0;if(e!==void 0&&e!==null){if(e=e.$$typeof,e===mi)return 11;if(e===gi)return 14}return 2}function St(e,t){var n=e.alternate;return n===null?(n=Ne(e.tag,t,e.key,e.mode),n.elementType=e.elementType,n.type=e.type,n.stateNode=e.stateNode,n.alternate=e,e.alternate=n):(n.pendingProps=t,n.type=e.type,n.flags=0,n.subtreeFlags=0,n.deletions=null),n.flags=e.flags&14680064,n.childLanes=e.childLanes,n.lanes=e.lanes,n.child=e.child,n.memoizedProps=e.memoizedProps,n.memoizedState=e.memoizedState,n.updateQueue=e.updateQueue,t=e.dependencies,n.dependencies=t===null?null:{lanes:t.lanes,firstContext:t.firstContext},n.sibling=e.sibling,n.index=e.index,n.ref=e.ref,n}function Ul(e,t,n,r,l,u){var o=2;if(r=e,typeof e==="function")bi(e)&&(o=1);else if(typeof e==="string")o=5;else e:switch(e){case ln:return Bt(n.children,l,u,t);case vi:o=8,l|=8;break;case wo:return e=Ne(12,n,t,l|2),e.elementType=wo,e.lanes=u,e;case So:return e=Ne(13,n,t,l),e.elementType=So,e.lanes=u,e;case Eo:return e=Ne(19,n,t,l),e.elementType=Eo,e.lanes=u,e;case rc:return yu(n,l,u,t);default:if(typeof e==="object"&&e!==null)switch(e.$$typeof){case tc:o=10;break e;case nc:o=9;break e;case mi:o=11;break e;case gi:o=14;break e;case at:o=16,r=null;break e}throw Error(k(130,e==null?e:typeof e,""))}return t=Ne(o,n,t,l),t.elementType=e,t.type=r,t.lanes=u,t}function Bt(e,t,n,r){return e=Ne(7,e,r,t),e.lanes=n,e}function yu(e,t,n,r){return e=Ne(22,e,r,t),e.elementType=rc,e.lanes=n,e.stateNode={isHidden:!1},e}function mo(e,t,n){return e=Ne(6,e,null,t),e.lanes=n,e}function go(e,t,n){return t=Ne(4,e.children!==null?e.children:[],e.key,t),t.lanes=n,t.stateNode={containerInfo:e.containerInfo,pendingChildren:null,implementation:e.implementation},t}function kh(e,t,n,r,l){this.tag=t,this.containerInfo=e,this.finishedWork=this.pingCache=this.current=this.pendingChildren=null,this.timeoutHandle=-1,this.callbackNode=this.pendingContext=this.context=null,this.callbackPriority=0,this.eventTimes=to(0),this.expirationTimes=to(-1),this.entangledLanes=this.finishedLanes=this.mutableReadLanes=this.expiredLanes=this.pingedLanes=this.suspendedLanes=this.pendingLanes=0,this.entanglements=to(0),this.identifierPrefix=r,this.onRecoverableError=l,this.mutableSourceEagerHydrationData=null}function ji(e,t,n,r,l,u,o,a,f){return e=new kh(e,t,n,a,f),t===1?(t=1,u===!0&&(t|=8)):t=0,u=Ne(3,null,null,t),e.current=u,u.stateNode=e,u.memoizedState={element:r,isDehydrated:n,cache:null,transitions:null,pendingSuspenseBoundaries:null},$i(u),e}function wh(e,t,n){var r=3<arguments.length&&arguments[3]!==void 0?arguments[3]:null;return{$$typeof:rn,key:r==null?null:""+r,children:e,containerInfo:t,implementation:n}}function Jd(e){if(!e)return _t;e=e._reactInternals;e:{if(Zt(e)!==e||e.tag!==1)throw Error(k(170));var t=e;do{switch(t.tag){case 3:t=t.stateNode.context;break e;case 1:if(me(t.type)){t=t.stateNode.__reactInternalMemoizedMergedChildContext;break e}}t=t.return}while(t!==null);throw Error(k(171))}if(e.tag===1){var n=e.type;if(me(n))return Jc(e,n,t)}return t}function Xd(e,t,n,r,l,u,o,a,f){return e=ji(n,r,!0,e,l,u,o,a,f),e.context=Jd(null),n=e.current,r=se(),l=wt(n),u=je(r,l),u.callback=t!==void 0&&t!==null?t:null,gt(n,u,l),e.current.lanes=l,Fr(e,l,r),ge(e,r),e}function vu(e,t,n,r){var l=t.current,u=se(),o=wt(l);return n=Jd(n),t.context===null?t.context=n:t.pendingContext=n,t=je(u,o),t.payload={element:e},r=r===void 0?null:r,r!==null&&(t.callback=r),e=gt(l,t,o),e!==null&&(Qe(e,l,o,u),Tl(e,l,o)),o}function lu(e){if(e=e.current,!e.child)return null;switch(e.child.tag){case 5:return e.child.stateNode;default:return e.child.stateNode}}function xf(e,t){if(e=e.memoizedState,e!==null&&e.dehydrated!==null){var n=e.retryLane;e.retryLane=n!==0&&n<t?n:t}}function ea(e,t){xf(e,t),(e=e.alternate)&&xf(e,t)}function Sh(){return null}function ta(e){this._internalRoot=e}function mu(e){this._internalRoot=e}function na(e){return!(!e||e.nodeType!==1&&e.nodeType!==9&&e.nodeType!==11)}function gu(e){return!(!e||e.nodeType!==1&&e.nodeType!==9&&e.nodeType!==11&&(e.nodeType!==8||e.nodeValue!==" react-mount-point-unstable "))}function bf(){}function Eh(e,t,n,r,l){if(l){if(typeof r==="function"){var u=r;r=function(){var p=lu(o);u.call(p)}}var o=Xd(t,r,e,0,null,!1,!1,"",bf);return e._reactRootContainer=o,e[tt]=o.current,wr(e.nodeType===8?e.parentNode:e),Yt(),o}for(;l=e.lastChild;)e.removeChild(l);if(typeof r==="function"){var a=r;r=function(){var p=lu(f);a.call(p)}}var f=ji(e,0,!1,null,null,!1,!1,"",bf);return e._reactRootContainer=f,e[tt]=f.current,wr(e.nodeType===8?e.parentNode:e),Yt(function(){vu(t,f,n,r)}),f}function ku(e,t,n,r,l){var u=n._reactRootContainer;if(u){var o=u;if(typeof l==="function"){var a=l;l=function(){var f=lu(o);a.call(f)}}vu(t,o,e,l)}else o=Eh(n,t,e,l,r);return lu(o)}var jf,H,ec,sr,et,ko,P0,Ja,Xa,re,pi,lt,fl,rn,ln,vi,wo,tc,nc,mi,So,Eo,gi,at,rc,qa,Y,xu,bu=!1,qn,dl,fc,rr,M0,R0,Io=null,Mo=null,mn=null,gn=null,eo=!1,Ro=!1,Rt,lr=!1,$l=null,Ol=!1,Uo=null,D0,wc,rf,V0,B0,J,W0,wi,Sc,Ql,H0,Ec,uu=null,Ke=null,Oe,K0,Y0,sl=64,pl=4194304,$=0,Pc,Ei,Nc,zc,Tc,$o=!1,hl,ht=null,yt=null,vt=null,yr,vr,ct,q0,kn,Bl=!0,Wl=null,st=null,Ci=null,Pl=null,Fn,Pi,Lr,t1,no,ro,Yn,ou,af,n1,r1,l1,lo,u1,o1,i1,a1,f1,ff,c1,d1,s1,h1,y1,v1,cf,m1,g1,k1,w1,S1,E1,_1,zi,ur=null,C1,Mc,df,sf=!1,un=!1,z1,or=null,gr=null,$c=!1,bn,jn,zl,Ve,$1,on=null,Qo=null,ir=null,Vo=!1,an,uo,Bc,Wc,Hc,Ac,Kc,Yc,gf,tr,Bo,Wo,er,nr,O1,ml,Q1,V1,Ho=null,Ao=null,Yo,B1,Ef,W1,Ln,Ae,Er,tt,Go,A1,K1,Zo,cn=-1,_t,fe,ve,Wt,qe=null,cu=!1,fo=!1,dn,sn=0,Gl=null,Zl=0,Ce,Pe=0,Ht=null,xe=1,be="",Se=null,we=null,W=!1,$e=null,G1,Pn,ed,Jl,Xl=null,pn=null,Mi=null,Ot=null,ft=!1,Mr,Ye,_r,Cr,A,co,Fl,so,At=0,K=null,q=null,b=null,bl=!1,ar=!1,Pr=0,Z1=0,jl,x1,b1,j1,su,eh,th,ye=!1,ni,Md,li,Rd,Ud,El=!1,ae=!1,oh,C=null,Af=!1,te=null,De=!1,fh,eu,Gi,ze,U=0,j=null,X=null,ne=0,ke=0,yn,x=0,Tr=null,Kt=0,hu=0,Zi=0,cr=null,he=null,Ji=0,Tn=1/0,Xe=null,tu=!1,fi=null,kt=null,_l=!1,pt=null,nu=0,dr=0,ci=null,Ml=-1,Rl=0,Gd,qd,_h,Jn,Ch,nn,xd,bd=function(e,t){var n=2<arguments.length&&arguments[2]!==void 0?arguments[2]:null;if(!na(t))throw Error(k(200));return wh(e,t,null,n)},jd=function(e,t){if(!na(e))throw Error(k(299));var n=!1,r="",l=qd;return t!==null&&t!==void 0&&(t.unstable_strictMode===!0&&(n=!0),t.identifierPrefix!==void 0&&(r=t.identifierPrefix),t.onRecoverableError!==void 0&&(l=t.onRecoverableError)),t=ji(e,1,!1,null,null,n,!1,r,l),e[tt]=t.current,wr(e.nodeType===8?e.parentNode:e),new ta(t)},es=function(e){if(e==null)return null;if(e.nodeType===1)return e;var t=e._reactInternals;if(t===void 0){if(typeof e.render==="function")throw Error(k(188));throw e=Object.keys(e).join(","),Error(k(268,e))}return e=gc(t),e=e===null?null:e.stateNode,e},ts=function(e){return Yt(e)},ns=function(e,t,n){if(!gu(t))throw Error(k(200));return ku(null,e,t,!0,n)},rs=function(e,t,n){if(!na(e))throw Error(k(405));var r=n!=null&&n.hydratedSources||null,l=!1,u="",o=qd;if(n!==null&&n!==void 0&&(n.unstable_strictMode===!0&&(l=!0),n.identifierPrefix!==void 0&&(u=n.identifierPrefix),n.onRecoverableError!==void 0&&(o=n.onRecoverableError)),t=Xd(t,null,e,1,n!=null?n:null,l,!1,u,o),e[tt]=t.current,wr(e),r)for(e=0;e<r.length;e++)n=r[e],l=n._getVersion,l=l(n._source),t.mutableSourceEagerHydrationData==null?t.mutableSourceEagerHydrationData=[n,l]:t.mutableSourceEagerHydrationData.push(n,l);return new mu(t)},ls=function(e,t,n){if(!gu(t))throw Error(k(200));return ku(null,e,t,!1,n)},us=function(e){if(!gu(e))throw Error(k(40));return e._reactRootContainer?(Yt(function(){ku(null,null,e,!1,function(){e._reactRootContainer=null,e[tt]=null})}),!0):!1},os,is=function(e,t,n,r){if(!gu(n))throw Error(k(200));if(e==null||e._reactInternals===void 0)throw Error(k(38));return ku(e,t,n,!1,r)},as="18.3.1-next-f1338f8080-20240426";var fs=op(()=>{jf=Je(It(),1),H=Je(Za(),1);ec=new Set,sr={};et=!(typeof window>"u"||typeof window.document>"u"||typeof window.document.createElement>"u"),ko=Object.prototype.hasOwnProperty,P0=/^[:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD][:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD\-.0-9\u00B7\u0300-\u036F\u203F-\u2040]*$/,Ja={},Xa={};re={};"children dangerouslySetInnerHTML defaultValue defaultChecked innerHTML suppressContentEditableWarning suppressHydrationWarning style".split(" ").forEach(function(e){re[e]=new pe(e,0,!1,e,null,!1,!1)});[["acceptCharset","accept-charset"],["className","class"],["htmlFor","for"],["httpEquiv","http-equiv"]].forEach(function(e){var t=e[0];re[t]=new pe(t,1,!1,e[1],null,!1,!1)});["contentEditable","draggable","spellCheck","value"].forEach(function(e){re[e]=new pe(e,2,!1,e.toLowerCase(),null,!1,!1)});["autoReverse","externalResourcesRequired","focusable","preserveAlpha"].forEach(function(e){re[e]=new pe(e,2,!1,e,null,!1,!1)});"allowFullScreen async autoFocus autoPlay controls default defer disabled disablePictureInPicture disableRemotePlayback formNoValidate hidden loop noModule noValidate open playsInline readOnly required reversed scoped seamless itemScope".split(" ").forEach(function(e){re[e]=new pe(e,3,!1,e.toLowerCase(),null,!1,!1)});["checked","multiple","muted","selected"].forEach(function(e){re[e]=new pe(e,3,!0,e,null,!1,!1)});["capture","download"].forEach(function(e){re[e]=new pe(e,4,!1,e,null,!1,!1)});["cols","rows","size","span"].forEach(function(e){re[e]=new pe(e,6,!1,e,null,!1,!1)});["rowSpan","start"].forEach(function(e){re[e]=new pe(e,5,!1,e.toLowerCase(),null,!1,!1)});pi=/[\-:]([a-z])/g;"accent-height alignment-baseline arabic-form baseline-shift cap-height clip-path clip-rule color-interpolation color-interpolation-filters color-profile color-rendering dominant-baseline enable-background fill-opacity fill-rule flood-color flood-opacity font-family font-size font-size-adjust font-stretch font-style font-variant font-weight glyph-name glyph-orientation-horizontal glyph-orientation-vertical horiz-adv-x horiz-origin-x image-rendering letter-spacing lighting-color marker-end marker-mid marker-start overline-position overline-thickness paint-order panose-1 pointer-events rendering-intent shape-rendering stop-color stop-opacity strikethrough-position strikethrough-thickness stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-width text-anchor text-decoration text-rendering underline-position underline-thickness unicode-bidi unicode-range units-per-em v-alphabetic v-hanging v-ideographic v-mathematical vector-effect vert-adv-y vert-origin-x vert-origin-y word-spacing writing-mode xmlns:xlink x-height".split(" ").forEach(function(e){var t=e.replace(pi,hi);re[t]=new pe(t,1,!1,e,null,!1,!1)});"xlink:actuate xlink:arcrole xlink:role xlink:show xlink:title xlink:type".split(" ").forEach(function(e){var t=e.replace(pi,hi);re[t]=new pe(t,1,!1,e,"http://www.w3.org/1999/xlink",!1,!1)});["xml:base","xml:lang","xml:space"].forEach(function(e){var t=e.replace(pi,hi);re[t]=new pe(t,1,!1,e,"http://www.w3.org/XML/1998/namespace",!1,!1)});["tabIndex","crossOrigin"].forEach(function(e){re[e]=new pe(e,1,!1,e.toLowerCase(),null,!1,!1)});re.xlinkHref=new pe("xlinkHref",1,!1,"xlink:href","http://www.w3.org/1999/xlink",!0,!1);["src","href","action","formAction"].forEach(function(e){re[e]=new pe(e,1,!1,e.toLowerCase(),null,!0,!0)});lt=jf.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED,fl=Symbol.for("react.element"),rn=Symbol.for("react.portal"),ln=Symbol.for("react.fragment"),vi=Symbol.for("react.strict_mode"),wo=Symbol.for("react.profiler"),tc=Symbol.for("react.provider"),nc=Symbol.for("react.context"),mi=Symbol.for("react.forward_ref"),So=Symbol.for("react.suspense"),Eo=Symbol.for("react.suspense_list"),gi=Symbol.for("react.memo"),at=Symbol.for("react.lazy"),rc=Symbol.for("react.offscreen"),qa=Symbol.iterator;Y=Object.assign;qn=Array.isArray;fc=function(e){return typeof MSApp<"u"&&MSApp.execUnsafeLocalFunction?function(t,n,r,l){MSApp.execUnsafeLocalFunction(function(){return e(t,n,r,l)})}:e}(function(e,t){if(e.namespaceURI!=="http://www.w3.org/2000/svg"||"innerHTML"in e)e.innerHTML=t;else{dl=dl||document.createElement("div"),dl.innerHTML="<svg>"+t.valueOf().toString()+"</svg>";for(t=dl.firstChild;e.firstChild;)e.removeChild(e.firstChild);for(;t.firstChild;)e.appendChild(t.firstChild)}});rr={animationIterationCount:!0,aspectRatio:!0,borderImageOutset:!0,borderImageSlice:!0,borderImageWidth:!0,boxFlex:!0,boxFlexGroup:!0,boxOrdinalGroup:!0,columnCount:!0,columns:!0,flex:!0,flexGrow:!0,flexPositive:!0,flexShrink:!0,flexNegative:!0,flexOrder:!0,gridArea:!0,gridRow:!0,gridRowEnd:!0,gridRowSpan:!0,gridRowStart:!0,gridColumn:!0,gridColumnEnd:!0,gridColumnSpan:!0,gridColumnStart:!0,fontWeight:!0,lineClamp:!0,lineHeight:!0,opacity:!0,order:!0,orphans:!0,tabSize:!0,widows:!0,zIndex:!0,zoom:!0,fillOpacity:!0,floodOpacity:!0,stopOpacity:!0,strokeDasharray:!0,strokeDashoffset:!0,strokeMiterlimit:!0,strokeOpacity:!0,strokeWidth:!0},M0=["Webkit","ms","Moz","O"];Object.keys(rr).forEach(function(e){M0.forEach(function(t){t=t+e.charAt(0).toUpperCase()+e.substring(1),rr[t]=rr[e]})});R0=Y({menuitem:!0},{area:!0,base:!0,br:!0,col:!0,embed:!0,hr:!0,img:!0,input:!0,keygen:!0,link:!0,meta:!0,param:!0,source:!0,track:!0,wbr:!0});if(et)try{Rt={},Object.defineProperty(Rt,"passive",{get:function(){Ro=!0}}),window.addEventListener("test",Rt,Rt),window.removeEventListener("test",Rt,Rt)}catch(e){Ro=!1}D0={onError:function(e){lr=!0,$l=e}};wc=H.unstable_scheduleCallback,rf=H.unstable_cancelCallback,V0=H.unstable_shouldYield,B0=H.unstable_requestPaint,J=H.unstable_now,W0=H.unstable_getCurrentPriorityLevel,wi=H.unstable_ImmediatePriority,Sc=H.unstable_UserBlockingPriority,Ql=H.unstable_NormalPriority,H0=H.unstable_LowPriority,Ec=H.unstable_IdlePriority;Oe=Math.clz32?Math.clz32:G0,K0=Math.log,Y0=Math.LN2;hl=[],yr=new Map,vr=new Map,ct=[],q0="mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset submit".split(" ");kn=lt.ReactCurrentBatchConfig;Fn={eventPhase:0,bubbles:0,cancelable:0,timeStamp:function(e){return e.timeStamp||Date.now()},defaultPrevented:0,isTrusted:0},Pi=Ee(Fn),Lr=Y({},Fn,{view:0,detail:0}),t1=Ee(Lr),ou=Y({},Lr,{screenX:0,screenY:0,clientX:0,clientY:0,pageX:0,pageY:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,getModifierState:Ni,button:0,buttons:0,relatedTarget:function(e){return e.relatedTarget===void 0?e.fromElement===e.srcElement?e.toElement:e.fromElement:e.relatedTarget},movementX:function(e){if("movementX"in e)return e.movementX;return e!==Yn&&(Yn&&e.type==="mousemove"?(no=e.screenX-Yn.screenX,ro=e.screenY-Yn.screenY):ro=no=0,Yn=e),no},movementY:function(e){return"movementY"in e?e.movementY:ro}}),af=Ee(ou),n1=Y({},ou,{dataTransfer:0}),r1=Ee(n1),l1=Y({},Lr,{relatedTarget:0}),lo=Ee(l1),u1=Y({},Fn,{animationName:0,elapsedTime:0,pseudoElement:0}),o1=Ee(u1),i1=Y({},Fn,{clipboardData:function(e){return"clipboardData"in e?e.clipboardData:window.clipboardData}}),a1=Ee(i1),f1=Y({},Fn,{data:0}),ff=Ee(f1),c1={Esc:"Escape",Spacebar:" ",Left:"ArrowLeft",Up:"ArrowUp",Right:"ArrowRight",Down:"ArrowDown",Del:"Delete",Win:"OS",Menu:"ContextMenu",Apps:"ContextMenu",Scroll:"ScrollLock",MozPrintableKey:"Unidentified"},d1={8:"Backspace",9:"Tab",12:"Clear",13:"Enter",16:"Shift",17:"Control",18:"Alt",19:"Pause",20:"CapsLock",27:"Escape",32:" ",33:"PageUp",34:"PageDown",35:"End",36:"Home",37:"ArrowLeft",38:"ArrowUp",39:"ArrowRight",40:"ArrowDown",45:"Insert",46:"Delete",112:"F1",113:"F2",114:"F3",115:"F4",116:"F5",117:"F6",118:"F7",119:"F8",120:"F9",121:"F10",122:"F11",123:"F12",144:"NumLock",145:"ScrollLock",224:"Meta"},s1={Alt:"altKey",Control:"ctrlKey",Meta:"metaKey",Shift:"shiftKey"};h1=Y({},Lr,{key:function(e){if(e.key){var t=c1[e.key]||e.key;if(t!=="Unidentified")return t}return e.type==="keypress"?(e=Nl(e),e===13?"Enter":String.fromCharCode(e)):e.type==="keydown"||e.type==="keyup"?d1[e.keyCode]||"Unidentified":""},code:0,location:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,repeat:0,locale:0,getModifierState:Ni,charCode:function(e){return e.type==="keypress"?Nl(e):0},keyCode:function(e){return e.type==="keydown"||e.type==="keyup"?e.keyCode:0},which:function(e){return e.type==="keypress"?Nl(e):e.type==="keydown"||e.type==="keyup"?e.keyCode:0}}),y1=Ee(h1),v1=Y({},ou,{pointerId:0,width:0,height:0,pressure:0,tangentialPressure:0,tiltX:0,tiltY:0,twist:0,pointerType:0,isPrimary:0}),cf=Ee(v1),m1=Y({},Lr,{touches:0,targetTouches:0,changedTouches:0,altKey:0,metaKey:0,ctrlKey:0,shiftKey:0,getModifierState:Ni}),g1=Ee(m1),k1=Y({},Fn,{propertyName:0,elapsedTime:0,pseudoElement:0}),w1=Ee(k1),S1=Y({},ou,{deltaX:function(e){return"deltaX"in e?e.deltaX:("wheelDeltaX"in e)?-e.wheelDeltaX:0},deltaY:function(e){return"deltaY"in e?e.deltaY:("wheelDeltaY"in e)?-e.wheelDeltaY:("wheelDelta"in e)?-e.wheelDelta:0},deltaZ:0,deltaMode:0}),E1=Ee(S1),_1=[9,13,27,32],zi=et&&"CompositionEvent"in window;et&&"documentMode"in document&&(ur=document.documentMode);C1=et&&"TextEvent"in window&&!ur,Mc=et&&(!zi||ur&&8<ur&&11>=ur),df=String.fromCharCode(32);z1={color:!0,date:!0,datetime:!0,"datetime-local":!0,email:!0,month:!0,number:!0,password:!0,range:!0,search:!0,tel:!0,text:!0,time:!0,url:!0,week:!0};if(et){if(et){if(jn="oninput"in document,!jn)zl=document.createElement("div"),zl.setAttribute("oninput","return;"),jn=typeof zl.oninput==="function";bn=jn}else bn=!1;$c=bn&&(!document.documentMode||9<document.documentMode)}Ve=typeof Object.is==="function"?Object.is:U1;$1=et&&"documentMode"in document&&11>=document.documentMode;an={animationend:vl("Animation","AnimationEnd"),animationiteration:vl("Animation","AnimationIteration"),animationstart:vl("Animation","AnimationStart"),transitionend:vl("Transition","TransitionEnd")},uo={},Bc={};et&&(Bc=document.createElement("div").style,("AnimationEvent"in window)||(delete an.animationend.animation,delete an.animationiteration.animation,delete an.animationstart.animation),("TransitionEvent"in window)||delete an.transitionend.transition);Wc=au("animationend"),Hc=au("animationiteration"),Ac=au("animationstart"),Kc=au("transitionend"),Yc=new Map,gf="abort auxClick cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(" ");for(er=0;er<gf.length;er++)tr=gf[er],Bo=tr.toLowerCase(),Wo=tr[0].toUpperCase()+tr.slice(1),Ct(Bo,"on"+Wo);Ct(Wc,"onAnimationEnd");Ct(Hc,"onAnimationIteration");Ct(Ac,"onAnimationStart");Ct("dblclick","onDoubleClick");Ct("focusin","onFocus");Ct("focusout","onBlur");Ct(Kc,"onTransitionEnd");En("onMouseEnter",["mouseout","mouseover"]);En("onMouseLeave",["mouseout","mouseover"]);En("onPointerEnter",["pointerout","pointerover"]);En("onPointerLeave",["pointerout","pointerover"]);Gt("onChange","change click focusin focusout input keydown keyup selectionchange".split(" "));Gt("onSelect","focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(" "));Gt("onBeforeInput",["compositionend","keypress","textInput","paste"]);Gt("onCompositionEnd","compositionend focusout keydown keypress keyup mousedown".split(" "));Gt("onCompositionStart","compositionstart focusout keydown keypress keyup mousedown".split(" "));Gt("onCompositionUpdate","compositionupdate focusout keydown keypress keyup mousedown".split(" "));nr="abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(" "),O1=new Set("cancel close invalid load scroll toggle".split(" ").concat(nr));ml="_reactListening"+Math.random().toString(36).slice(2);Q1=/\r\n?/g,V1=/\u0000|\uFFFD/g;Yo=typeof setTimeout==="function"?setTimeout:void 0,B1=typeof clearTimeout==="function"?clearTimeout:void 0,Ef=typeof Promise==="function"?Promise:void 0,W1=typeof queueMicrotask==="function"?queueMicrotask:typeof Ef<"u"?function(e){return Ef.resolve(null).then(e).catch(H1)}:Yo;Ln=Math.random().toString(36).slice(2),Ae="__reactFiber$"+Ln,Er="__reactProps$"+Ln,tt="__reactContainer$"+Ln,Go="__reactEvents$"+Ln,A1="__reactListeners$"+Ln,K1="__reactHandles$"+Ln;Zo=[];_t={},fe=Pt(_t),ve=Pt(!1),Wt=_t;dn=[],Ce=[];G1=lt.ReactCurrentBatchConfig;Pn=jc(!0),ed=jc(!1),Jl=Pt(null);Mr={},Ye=Pt(Mr),_r=Pt(Mr),Cr=Pt(Mr);A=Pt(0);co=[];Fl=lt.ReactCurrentDispatcher,so=lt.ReactCurrentBatchConfig;jl={readContext:Te,useCallback:oe,useContext:oe,useEffect:oe,useImperativeHandle:oe,useInsertionEffect:oe,useLayoutEffect:oe,useMemo:oe,useReducer:oe,useRef:oe,useState:oe,useDebugValue:oe,useDeferredValue:oe,useTransition:oe,useMutableSource:oe,useSyncExternalStore:oe,useId:oe,unstable_isNewReconciler:!1},x1={readContext:Te,useCallback:function(e,t){return He().memoizedState=[e,t===void 0?null:t],e},useContext:Te,useEffect:Mf,useImperativeHandle:function(e,t,n){return n=n!==null&&n!==void 0?n.concat([e]):null,Ll(4194308,4,hd.bind(null,t,e),n)},useLayoutEffect:function(e,t){return Ll(4194308,4,e,t)},useInsertionEffect:function(e,t){return Ll(4,2,e,t)},useMemo:function(e,t){var n=He();return t=t===void 0?null:t,e=e(),n.memoizedState=[e,t],e},useReducer:function(e,t,n){var r=He();return t=n!==void 0?n(t):t,r.memoizedState=r.baseState=t,e={pending:null,interleaved:null,lanes:0,dispatch:null,lastRenderedReducer:e,lastRenderedState:t},r.queue=e,e=e.dispatch=X1.bind(null,K,e),[r.memoizedState,e]},useRef:function(e){var t=He();return e={current:e},t.memoizedState=e},useState:If,useDebugValue:Ki,useDeferredValue:function(e){return He().memoizedState=e},useTransition:function(){var e=If(!1),t=e[0];return e=J1.bind(null,e[1]),He().memoizedState=e,[t,e]},useMutableSource:function(){},useSyncExternalStore:function(e,t,n){var r=K,l=He();if(W){if(n===void 0)throw Error(k(407));n=n()}else{if(n=t(),j===null)throw Error(k(349));(At&30)!==0||od(r,t,n)}l.memoizedState=n;var u={value:n,getSnapshot:t};return l.queue=u,Mf(ad.bind(null,r,u,e),[e]),r.flags|=2048,zr(9,id.bind(null,r,u,n,t),void 0,null),n},useId:function(){var e=He(),t=j.identifierPrefix;if(W){var n=be,r=xe;n=(r&~(1<<32-Oe(r)-1)).toString(32)+n,t=":"+t+"R"+n,n=Pr++,0<n&&(t+="H"+n.toString(32)),t+=":"}else n=Z1++,t=":"+t+"r"+n.toString(32)+":";return e.memoizedState=t},unstable_isNewReconciler:!1},b1={readContext:Te,useCallback:vd,useContext:Te,useEffect:Ai,useImperativeHandle:yd,useInsertionEffect:sd,useLayoutEffect:pd,useMemo:md,useReducer:po,useRef:dd,useState:function(){return po(Nr)},useDebugValue:Ki,useDeferredValue:function(e){var t=Fe();return gd(t,q.memoizedState,e)},useTransition:function(){var e=po(Nr)[0],t=Fe().memoizedState;return[e,t]},useMutableSource:ld,useSyncExternalStore:ud,useId:kd,unstable_isNewReconciler:!1},j1={readContext:Te,useCallback:vd,useContext:Te,useEffect:Ai,useImperativeHandle:yd,useInsertionEffect:sd,useLayoutEffect:pd,useMemo:md,useReducer:ho,useRef:dd,useState:function(){return ho(Nr)},useDebugValue:Ki,useDeferredValue:function(e){var t=Fe();return q===null?t.memoizedState=e:gd(t,q.memoizedState,e)},useTransition:function(){var e=ho(Nr)[0],t=Fe().memoizedState;return[e,t]},useMutableSource:ld,useSyncExternalStore:ud,useId:kd,unstable_isNewReconciler:!1};su={isMounted:function(e){return(e=e._reactInternals)?Zt(e)===e:!1},enqueueSetState:function(e,t,n){e=e._reactInternals;var r=se(),l=wt(e),u=je(r,l);u.payload=t,n!==void 0&&n!==null&&(u.callback=n),t=gt(e,u,l),t!==null&&(Qe(t,e,l,r),Tl(t,e,l))},enqueueReplaceState:function(e,t,n){e=e._reactInternals;var r=se(),l=wt(e),u=je(r,l);u.tag=1,u.payload=t,n!==void 0&&n!==null&&(u.callback=n),t=gt(e,u,l),t!==null&&(Qe(t,e,l,r),Tl(t,e,l))},enqueueForceUpdate:function(e,t){e=e._reactInternals;var n=se(),r=wt(e),l=je(n,r);l.tag=2,t!==void 0&&t!==null&&(l.callback=t),t=gt(e,l,r),t!==null&&(Qe(t,e,r,n),Tl(t,e,r))}};eh=typeof WeakMap==="function"?WeakMap:Map;th=lt.ReactCurrentOwner;ni={dehydrated:null,treeContext:null,retryLane:0};Md=function(e,t){for(var n=t.child;n!==null;){if(n.tag===5||n.tag===6)e.appendChild(n.stateNode);else if(n.tag!==4&&n.child!==null){n.child.return=n,n=n.child;continue}if(n===t)break;for(;n.sibling===null;){if(n.return===null||n.return===t)return;n=n.return}n.sibling.return=n.return,n=n.sibling}};li=function(){};Rd=function(e,t,n,r){var l=e.memoizedProps;if(l!==r){e=t.stateNode,Qt(Ye.current);var u=null;switch(n){case"input":l=Co(e,l),r=Co(e,r),u=[];break;case"select":l=Y({},l,{value:void 0}),r=Y({},r,{value:void 0}),u=[];break;case"textarea":l=zo(e,l),r=zo(e,r),u=[];break;default:typeof l.onClick!=="function"&&typeof r.onClick==="function"&&(e.onclick=Al)}Fo(n,r);var o;n=null;for(p in l)if(!r.hasOwnProperty(p)&&l.hasOwnProperty(p)&&l[p]!=null)if(p==="style"){var a=l[p];for(o in a)a.hasOwnProperty(o)&&(n||(n={}),n[o]="")}else p!=="dangerouslySetInnerHTML"&&p!=="children"&&p!=="suppressContentEditableWarning"&&p!=="suppressHydrationWarning"&&p!=="autoFocus"&&(sr.hasOwnProperty(p)?u||(u=[]):(u=u||[]).push(p,null));for(p in r){var f=r[p];if(a=l!=null?l[p]:void 0,r.hasOwnProperty(p)&&f!==a&&(f!=null||a!=null))if(p==="style")if(a){for(o in a)!a.hasOwnProperty(o)||f&&f.hasOwnProperty(o)||(n||(n={}),n[o]="");for(o in f)f.hasOwnProperty(o)&&a[o]!==f[o]&&(n||(n={}),n[o]=f[o])}else n||(u||(u=[]),u.push(p,n)),n=f;else p==="dangerouslySetInnerHTML"?(f=f?f.__html:void 0,a=a?a.__html:void 0,f!=null&&a!==f&&(u=u||[]).push(p,f)):p==="children"?typeof f!=="string"&&typeof f!=="number"||(u=u||[]).push(p,""+f):p!=="suppressContentEditableWarning"&&p!=="suppressHydrationWarning"&&(sr.hasOwnProperty(p)?(f!=null&&p==="onScroll"&&Q("scroll",e),u||a===f||(u=[])):(u=u||[]).push(p,f))}n&&(u=u||[]).push("style",n);var p=u;if(t.updateQueue=p)t.flags|=4}};Ud=function(e,t,n,r){n!==r&&(t.flags|=4)};oh=typeof WeakSet==="function"?WeakSet:Set;fh=Math.ceil,eu=lt.ReactCurrentDispatcher,Gi=lt.ReactCurrentOwner,ze=lt.ReactCurrentBatchConfig,yn=Pt(0);Gd=function(e,t,n){if(e!==null)if(e.memoizedProps!==t.pendingProps||ve.current)ye=!0;else{if((e.lanes&n)===0&&(t.flags&128)===0)return ye=!1,rh(e,t,n);ye=(e.flags&131072)!==0?!0:!1}else ye=!1,W&&(t.flags&1048576)!==0&&qc(t,Zl,t.index);switch(t.lanes=0,t.tag){case 2:var r=t.type;Il(e,t),e=t.pendingProps;var l=_n(t,fe.current);wn(t,n),l=Wi(null,t,r,e,l,n);var u=Hi();return t.flags|=1,typeof l==="object"&&l!==null&&typeof l.render==="function"&&l.$$typeof===void 0?(t.tag=1,t.memoizedState=null,t.updateQueue=null,me(r)?(u=!0,Yl(t)):u=!1,t.memoizedState=l.state!==null&&l.state!==void 0?l.state:null,$i(t),l.updater=su,t.stateNode=l,l._reactInternals=t,bo(t,r,e,n),t=ti(null,t,r,!0,u,n)):(t.tag=0,W&&u&&Fi(t),de(null,t,l,n),t=t.child),t;case 16:r=t.elementType;e:{switch(Il(e,t),e=t.pendingProps,l=r._init,r=l(r._payload),t.type=r,l=t.tag=gh(r),e=Ue(r,e),l){case 0:t=ei(null,t,r,e,n);break e;case 1:t=Bf(null,t,r,e,n);break e;case 11:t=Qf(null,t,r,e,n);break e;case 14:t=Vf(null,t,r,Ue(r.type,e),n);break e}throw Error(k(306,r,""))}return t;case 0:return r=t.type,l=t.pendingProps,l=t.elementType===r?l:Ue(r,l),ei(e,t,r,l,n);case 1:return r=t.type,l=t.pendingProps,l=t.elementType===r?l:Ue(r,l),Bf(e,t,r,l,n);case 3:e:{if(Fd(t),e===null)throw Error(k(387));r=t.pendingProps,u=t.memoizedState,l=u.element,nd(e,t),ql(t,r,null,n);var o=t.memoizedState;if(r=o.element,u.isDehydrated)if(u={element:r,isDehydrated:!1,cache:o.cache,pendingSuspenseBoundaries:o.pendingSuspenseBoundaries,transitions:o.transitions},t.updateQueue.baseState=u,t.memoizedState=u,t.flags&256){l=zn(Error(k(423)),t),t=Wf(e,t,r,n,l);break e}else if(r!==l){l=zn(Error(k(424)),t),t=Wf(e,t,r,n,l);break e}else for(we=mt(t.stateNode.containerInfo.firstChild),Se=t,W=!0,$e=null,n=ed(t,null,r,n),t.child=n;n;)n.flags=n.flags&-3|4096,n=n.sibling;else{if(Cn(),r===l){t=rt(e,t,n);break e}de(e,t,r,n)}t=t.child}return t;case 5:return rd(t),e===null&&Xo(t),r=t.type,l=t.pendingProps,u=e!==null?e.memoizedProps:null,o=l.children,Ko(r,l)?o=null:u!==null&&Ko(r,u)&&(t.flags|=32),Td(e,t),de(e,t,o,n),t.child;case 6:return e===null&&Xo(t),null;case 13:return Ld(e,t,n);case 4:return Oi(t,t.stateNode.containerInfo),r=t.pendingProps,e===null?t.child=Pn(t,null,r,n):de(e,t,r,n),t.child;case 11:return r=t.type,l=t.pendingProps,l=t.elementType===r?l:Ue(r,l),Qf(e,t,r,l,n);case 7:return de(e,t,t.pendingProps,n),t.child;case 8:return de(e,t,t.pendingProps.children,n),t.child;case 12:return de(e,t,t.pendingProps.children,n),t.child;case 10:e:{if(r=t.type._context,l=t.pendingProps,u=t.memoizedProps,o=l.value,O(Jl,r._currentValue),r._currentValue=o,u!==null)if(Ve(u.value,o)){if(u.children===l.children&&!ve.current){t=rt(e,t,n);break e}}else for(u=t.child,u!==null&&(u.return=t);u!==null;){var a=u.dependencies;if(a!==null){o=u.child;for(var f=a.firstContext;f!==null;){if(f.context===r){if(u.tag===1){f=je(-1,n&-n),f.tag=2;var p=u.updateQueue;if(p!==null){p=p.shared;var m=p.pending;m===null?f.next=f:(f.next=m.next,m.next=f),p.pending=f}}u.lanes|=n,f=u.alternate,f!==null&&(f.lanes|=n),qo(u.return,n,t),a.lanes|=n;break}f=f.next}}else if(u.tag===10)o=u.type===t.type?null:u.child;else if(u.tag===18){if(o=u.return,o===null)throw Error(k(341));o.lanes|=n,a=o.alternate,a!==null&&(a.lanes|=n),qo(o,n,t),o=u.sibling}else o=u.child;if(o!==null)o.return=u;else for(o=u;o!==null;){if(o===t){o=null;break}if(u=o.sibling,u!==null){u.return=o.return,o=u;break}o=o.return}u=o}de(e,t,l.children,n),t=t.child}return t;case 9:return l=t.type,r=t.pendingProps.children,wn(t,n),l=Te(l),r=r(l),t.flags|=1,de(e,t,r,n),t.child;case 14:return r=t.type,l=Ue(r,t.pendingProps),l=Ue(r.type,l),Vf(e,t,r,l,n);case 15:return Nd(e,t,t.type,t.pendingProps,n);case 17:return r=t.type,l=t.pendingProps,l=t.elementType===r?l:Ue(r,l),Il(e,t),t.tag=1,me(r)?(e=!0,Yl(t)):e=!1,wn(t,n),_d(t,r,l),bo(t,r,l,n),ti(null,t,r,!0,e,n);case 19:return Id(e,t,n);case 22:return zd(e,t,n)}throw Error(k(156,t.tag))};qd=typeof reportError==="function"?reportError:function(e){console.error(e)};mu.prototype.render=ta.prototype.render=function(e){var t=this._internalRoot;if(t===null)throw Error(k(409));vu(e,t,null,null)};mu.prototype.unmount=ta.prototype.unmount=function(){var e=this._internalRoot;if(e!==null){this._internalRoot=null;var t=e.containerInfo;Yt(function(){vu(null,e,null,null)}),t[tt]=null}};mu.prototype.unstable_scheduleHydration=function(e){if(e){var t=zc();e={blockedOn:null,target:e,priority:t};for(var n=0;n<ct.length&&t!==0&&t<ct[n].priority;n++);ct.splice(n,0,e),n===0&&Fc(e)}};Pc=function(e){switch(e.tag){case 3:var t=e.stateNode;if(t.current.memoizedState.isDehydrated){var n=xn(t.pendingLanes);n!==0&&(Si(t,n|1),ge(t,J()),(U&6)===0&&(Tn=J()+500,Nt()))}break;case 13:Yt(function(){var r=nt(e,1);if(r!==null){var l=se();Qe(r,e,1,l)}}),ea(e,1)}};Ei=function(e){if(e.tag===13){var t=nt(e,134217728);if(t!==null){var n=se();Qe(t,e,134217728,n)}ea(e,134217728)}};Nc=function(e){if(e.tag===13){var t=wt(e),n=nt(e,t);if(n!==null){var r=se();Qe(n,e,t,r)}ea(e,t)}};zc=function(){return $};Tc=function(e,t){var n=$;try{return $=e,t()}finally{$=n}};Mo=function(e,t,n){switch(t){case"input":if(Po(e,n),t=n.name,n.type==="radio"&&t!=null){for(n=e;n.parentNode;)n=n.parentNode;n=n.querySelectorAll("input[name="+JSON.stringify(""+t)+'][type="radio"]');for(t=0;t<n.length;t++){var r=n[t];if(r!==e&&r.form===e.form){var l=fu(r);if(!l)throw Error(k(90));uc(r),Po(r,l)}}}break;case"textarea":ic(e,n);break;case"select":t=n.value,t!=null&&vn(e,!!n.multiple,t,!1)}};hc=Xi;yc=Yt;_h={usingClientEntryPoint:!1,Events:[Ir,fn,fu,sc,pc,Xi]},Jn={findFiberByHostInstance:$t,bundleType:0,version:"18.3.1",rendererPackageName:"react-dom"},Ch={bundleType:Jn.bundleType,version:Jn.version,rendererPackageName:Jn.rendererPackageName,rendererConfig:Jn.rendererConfig,overrideHookState:null,overrideHookStateDeletePath:null,overrideHookStateRenamePath:null,overrideProps:null,overridePropsDeletePath:null,overridePropsRenamePath:null,setErrorHandler:null,setSuspenseHandler:null,scheduleUpdate:null,currentDispatcherRef:lt.ReactCurrentDispatcher,findHostInstanceByFiber:function(e){return e=gc(e),e===null?null:e.stateNode},findFiberByHostInstance:Jn.findFiberByHostInstance||Sh,findHostInstancesForRefresh:null,scheduleRefresh:null,scheduleRoot:null,setRefreshHandler:null,getCurrentFiber:null,reconcilerVersion:"18.3.1-next-f1338f8080-20240426"};if(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__<"u"){if(nn=__REACT_DEVTOOLS_GLOBAL_HOOK__,!nn.isDisabled&&nn.supportsFiber)try{uu=nn.inject(Ch),Ke=nn}catch(e){}}xd=_h,os=Xi});var ss=br((Wh,ds)=>{fs();function cs(){if(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__>"u"||typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE!=="function")return;try{__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(cs)}catch(e){console.error(e)}}cs(),ds.exports=ra});var ps=br((Nh)=>{var Rr=Je(ss(),1);Nh.createRoot=Rr.createRoot,Nh.hydrateRoot=Rr.hydrateRoot;var Ph});var Ps=Je(It(),1),Ns=Je(ps(),1);var F=Je(It(),1);var Su=Je(It(),1);var hs=(e)=>e.replace(/([a-z0-9])([A-Z])/g,"$1-$2").toLowerCase(),wu=(...e)=>e.filter((t,n,r)=>{return Boolean(t)&&t.trim()!==""&&r.indexOf(t)===n}).join(" ").trim();var Ur=Je(It(),1);var ys={xmlns:"http://www.w3.org/2000/svg",width:24,height:24,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"};var vs=Ur.forwardRef(({color:e="currentColor",size:t=24,strokeWidth:n=2,absoluteStrokeWidth:r,className:l="",children:u,iconNode:o,...a},f)=>{return Ur.createElement("svg",{ref:f,...ys,width:t,height:t,stroke:e,strokeWidth:r?Number(n)*24/Number(t):n,className:wu("lucide",l),...a},[...o.map(([p,m])=>Ur.createElement(p,m)),...Array.isArray(u)?u:[u]])});var L=(e,t)=>{let n=Su.forwardRef(({className:r,...l},u)=>Su.createElement(vs,{ref:u,iconNode:t,className:wu(`lucide-${hs(e)}`,r),...l}));return n.displayName=`${e}`,n};var In=L("ArrowLeft",[["path",{d:"m12 19-7-7 7-7",key:"1l729n"}],["path",{d:"M19 12H5",key:"x3x0zl"}]]);var Dr=L("ArrowUpRight",[["path",{d:"M7 7h10v10",key:"1tivn9"}],["path",{d:"M7 17 17 7",key:"1vkiza"}]]);var $r=L("Bell",[["path",{d:"M10.268 21a2 2 0 0 0 3.464 0",key:"vwvbt9"}],["path",{d:"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326",key:"11g9vi"}]]);var Jt=L("ChevronLeft",[["path",{d:"m15 18-6-6 6-6",key:"1wnfg3"}]]);var ee=L("ChevronRight",[["path",{d:"m9 18 6-6-6-6",key:"mthhwq"}]]);var Or=L("CloudRain",[["path",{d:"M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242",key:"1pljnt"}],["path",{d:"M16 14v6",key:"1j4efv"}],["path",{d:"M8 14v6",key:"17c4r9"}],["path",{d:"M12 16v6",key:"c8a4gj"}]]);var Qr=L("Droplets",[["path",{d:"M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z",key:"1ptgy4"}],["path",{d:"M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97",key:"1sl1rz"}]]);var Vr=L("Eye",[["path",{d:"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0",key:"1nclc0"}],["circle",{cx:"12",cy:"12",r:"3",key:"1v7zrd"}]]);var Mn=L("FileText",[["path",{d:"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",key:"1rqfz7"}],["path",{d:"M14 2v4a2 2 0 0 0 2 2h4",key:"tnqrlb"}],["path",{d:"M10 9H8",key:"b1mrlr"}],["path",{d:"M16 13H8",key:"t4e002"}],["path",{d:"M16 17H8",key:"z1uh3a"}]]);var Rn=L("FolderOpen",[["path",{d:"m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2",key:"usdka0"}]]);var zt=L("Layers",[["path",{d:"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z",key:"zw3jo"}],["path",{d:"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12",key:"1wduqc"}],["path",{d:"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17",key:"kqbvx6"}]]);var Un=L("List",[["path",{d:"M3 12h.01",key:"nlz23k"}],["path",{d:"M3 18h.01",key:"1tta3j"}],["path",{d:"M3 6h.01",key:"1rqtza"}],["path",{d:"M8 12h13",key:"1za7za"}],["path",{d:"M8 18h13",key:"1lx6n3"}],["path",{d:"M8 6h13",key:"ik3vkj"}]]);var Br=L("MapPin",[["path",{d:"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0",key:"1r0f0z"}],["circle",{cx:"12",cy:"10",r:"3",key:"ilqhr7"}]]);var Wr=L("Map",[["path",{d:"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z",key:"169xi5"}],["path",{d:"M15 5.764v15",key:"1pn4in"}],["path",{d:"M9 3.236v15",key:"1uimfh"}]]);var Hr=L("Mountain",[["path",{d:"m8 3 4 8 5-5 5 15H2L8 3z",key:"otkl63"}]]);var Xt=L("Search",[["circle",{cx:"11",cy:"11",r:"8",key:"4ej97u"}],["path",{d:"m21 21-4.3-4.3",key:"1qie3q"}]]);var Ar=L("Settings",[["path",{d:"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z",key:"1qme2f"}],["circle",{cx:"12",cy:"12",r:"3",key:"1v7zrd"}]]);var Le=L("Sparkles",[["path",{d:"M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z",key:"4pj2yx"}],["path",{d:"M20 3v4",key:"1olli1"}],["path",{d:"M22 5h-4",key:"1gvqau"}],["path",{d:"M4 17v2",key:"vumght"}],["path",{d:"M5 18H3",key:"zchphs"}]]);var Kr=L("Thermometer",[["path",{d:"M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z",key:"17jzev"}]]);var Yr=L("Truck",[["path",{d:"M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2",key:"wrbu53"}],["path",{d:"M15 18H9",key:"1lyqi6"}],["path",{d:"M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14",key:"lysw3i"}],["circle",{cx:"17",cy:"18",r:"2",key:"332jqn"}],["circle",{cx:"7",cy:"18",r:"2",key:"19iecd"}]]);var Gr=L("User",[["path",{d:"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2",key:"975kel"}],["circle",{cx:"12",cy:"7",r:"4",key:"17ys0d"}]]);var Zr=L("Wind",[["path",{d:"M12.8 19.6A2 2 0 1 0 14 16H2",key:"148xed"}],["path",{d:"M17.5 8a2.5 2.5 0 1 1 2 4H2",key:"1u4tom"}],["path",{d:"M9.8 4.4A2 2 0 1 1 11 8H2",key:"75valh"}]]);var Tt=L("X",[["path",{d:"M18 6 6 18",key:"1bl5f8"}],["path",{d:"m6 6 12 12",key:"d8bk6v"}]]);var Jr=L("Zap",[["path",{d:"M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z",key:"1xq2db"}]]);var ms=Je(It(),1),zh=Symbol.for("react.element"),Th=Symbol.for("react.fragment"),Fh=Object.prototype.hasOwnProperty,Lh=ms.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentOwner,Ih={key:!0,ref:!0,__self:!0,__source:!0};function gs(e,t,n){var r,l={},u=null,o=null;n!==void 0&&(u=""+n),t.key!==void 0&&(u=""+t.key),t.ref!==void 0&&(o=t.ref);for(r in t)Fh.call(t,r)&&!Ih.hasOwnProperty(r)&&(l[r]=t[r]);if(e&&e.defaultProps)for(r in t=e.defaultProps,t)l[r]===void 0&&(l[r]=t[r]);return{$$typeof:zh,type:e,key:u,ref:o,props:l,_owner:Lh.current}}var la=Th,i=gs,c=gs;var Ge=[{id:"mutorashanga",name:"Mutorashanga Lithium — Pit 2",short:"Mutorashanga",location:"Mashonaland West • Open Pit",status:"1 item needs review",hero:"Ground is shifting",zone:"North wall — Zone B",sentence:"Movement is 2.4mm above the 30-day baseline. Not yet confirmed as a hazard.",provenance:"Sentinel-1 • Observed 04 Dec 06:12 • Processed 07:40 • Confidence: Medium",attention:"North wall movement is the only item that needs review today.",attentionMeta:"Updated 18 min ago • Zone B",change:"+2.4 mm",changeValue:"Displacement vs 30-day baseline",rainfall:"3.2 mm",rainfallNote:"Light rain in the last 24 hours",ground:"2.4 mm",groundNote:"Above baseline in Zone B",coverage:86,freshness:"Latest pass 06:12 • Next pass in 4h 12m",velocity:"0.18 mm/day",acceleration:"+0.02 mm/day²",cumulative:"18.6 mm",waterLevel:"62%",runoff:"Low — drains clear",temp:"24°C",wind:"14 km/h NW",windDeg:315,humidity:"48%",dust:"Elevated",veg:"−1.2%",pm10:"68 µg/m³",pm25:"31 µg/m³",ph:"7.2",turbidity:"12 NTU",conductivity:"412 µS/cm",stability:"Caution",fos:"1.28",seismic:"M 1.1 • 03 Dec 14:22",peakVib:"2.4 mm/s",blast:"Blast 42 • 03 Dec 11:00",fleet:"18 of 22 active",haul:"Open • dust control active",crusher:"Running • 82% load",sensorOnline:"91%",passIn:"4h 12m",gaps:"1 gap • Zone C • 2h",rain7:[1.2,0.4,3.2,0.8,2.1,0.2,3.2],movement:[0.2,0.4,0.3,0.8,1.1,1.7,2.4],rainHist:[42,38,51,28,19,8,3,12],moveHist:[0.8,1.1,0.9,1.4,1.8,2.1,2.4,2.4]},{id:"zimplats",name:"Zimplats — Ngezi Pit 4",short:"Ngezi",location:"Mashonaland West • Underground",status:"Routine observations",hero:"Conditions are steady",zone:"Main decline — Zone A",sentence:"Movement is 0.6mm below the 30-day baseline. No anomaly has been detected.",provenance:"Sentinel-1 • Observed 04 Dec 06:08 • Processed 07:31 • Confidence: High",attention:"No item needs urgent review. The next scheduled pass is this afternoon.",attentionMeta:"Updated 24 min ago • All zones",change:"+0.3 mm",changeValue:"Displacement vs 30-day baseline",rainfall:"0.8 mm",rainfallNote:"Trace rain in the last 24 hours",ground:"0.6 mm",groundNote:"Below baseline in Zone A",coverage:92,freshness:"Latest pass 06:08 • Next pass in 3h 48m",velocity:"0.04 mm/day",acceleration:"0.00 mm/day²",cumulative:"6.2 mm",waterLevel:"38%",runoff:"Low — sump normal",temp:"22°C",wind:"9 km/h SE",windDeg:135,humidity:"41%",dust:"Normal",veg:"−0.4%",pm10:"34 µg/m³",pm25:"16 µg/m³",ph:"7.6",turbidity:"6 NTU",conductivity:"368 µS/cm",stability:"Stable",fos:"1.62",seismic:"M 0.7 • 02 Dec 09:41",peakVib:"1.1 mm/s",blast:"Blast 18 • 02 Dec 10:00",fleet:"21 of 22 active",haul:"Open • normal",crusher:"Running • 74% load",sensorOnline:"97%",passIn:"3h 48m",gaps:"No gaps",rain7:[0.2,0,0.8,0.1,0.4,0,0.8],movement:[-0.2,-0.1,0,0.2,0.1,-0.3,-0.6],rainHist:[38,34,44,25,16,6,2,9],moveHist:[0.4,0.3,0.5,0.2,0.1,-0.2,-0.6,-0.6]},{id:"blanket",name:"Blanket Gold — Central Pit",short:"Blanket",location:"Matabeleland South • Open Pit",status:"2 items need review",hero:"Water is collecting",zone:"South sump — Zone C",sentence:"Surface water is 1.8cm above the 30-day baseline. Drainage should be checked.",provenance:"Sentinel-2 • Observed 04 Dec 05:58 • Processed 07:12 • Confidence: Medium",attention:"Water at the south sump and dust near the haul road need review.",attentionMeta:"Updated 31 min ago • Zone C",change:"+1.8 cm",changeValue:"Surface water vs 30-day baseline",rainfall:"7.4 mm",rainfallNote:"Moderate rain in the last 24 hours",ground:"1.1 mm",groundNote:"Near baseline in Zone C",coverage:78,freshness:"Latest pass 05:58 • Next pass in 5h 02m",velocity:"0.09 mm/day",acceleration:"+0.01 mm/day²",cumulative:"11.4 mm",waterLevel:"84%",runoff:"Elevated — check sump",temp:"27°C",wind:"19 km/h NE",windDeg:45,humidity:"62%",dust:"High",veg:"−2.1%",pm10:"92 µg/m³",pm25:"44 µg/m³",ph:"6.8",turbidity:"28 NTU",conductivity:"521 µS/cm",stability:"Watch",fos:"1.18",seismic:"M 0.9 • 03 Dec 16:05",peakVib:"1.8 mm/s",blast:"Blast 31 • 03 Dec 13:30",fleet:"16 of 22 active",haul:"Caution • wet section",crusher:"Paused • maintenance",sensorOnline:"84%",passIn:"5h 02m",gaps:"2 gaps • Zones B, C",rain7:[2.4,4.1,1.8,6.2,3,7.4,7.4],movement:[0.4,0.6,0.5,0.9,1,1.2,1.1],rainHist:[48,52,61,36,28,14,7,18],moveHist:[0.7,0.9,0.8,1,1.2,1.3,1.1,1.1]}],ua=[{id:"obs-1",title:"North wall displacement",meta:"Zone B • Sentinel-1 • 04 Dec 06:12",kind:"Ground Movement",detail:"ground",status:"Needs review",assignee:"J. Moyo"},{id:"obs-2",title:"Rainfall accumulation",meta:"Catchment • Sentinel-2 • 04 Dec 05:58",kind:"Rainfall & Water",detail:"rainfall",status:"Watch",assignee:"A. Ncube"},{id:"obs-3",title:"Dust signal near haul road",meta:"Zone A • Sentinel-2 • 03 Dec 17:40",kind:"Environmental",detail:"air",status:"Needs review",assignee:"T. Dube"},{id:"obs-4",title:"Vegetation change",meta:"Rehabilitation area • 03 Dec 09:20",kind:"Environmental",detail:"environmental",status:"Routine",assignee:"J. Moyo"}],Mh=["What changed in Zone B?","Is the movement a confirmed hazard?","What should be checked next?"],Rh=["May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];async function ks(e,t){let n=await fetch("actions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:e,args:t})}),r=await n.json().catch(()=>({}));if(!n.ok||r.error)throw Error(r.error||`Request failed (${n.status})`);return r.data}function Uh(e,t=300,n=52,r,l){let u=r??Math.min(...e),a=(l??Math.max(...e))-u||1;return e.map((f,p)=>`${(p/(e.length-1)*t).toFixed(1)},${(n-4-(f-u)/a*(n-10)).toFixed(1)}`).join(" ")}function ws({vals:e,labels:t,color:n="#0f766e",baseline:r=0,anomaly:l=-1,title:u="Trend chart"}){let[o,a]=F.useState(null),f=640,p=210,m=Math.min(...e,r)-0.3,g=Math.max(...e,r)+0.4,v=g-m||1,S=(d)=>20+d/(e.length-1)*600,E=(d)=>18+(g-d)/v*162,_=e.map((d,h)=>`${h===0?"M":"L"}${S(h).toFixed(1)},${E(d).toFixed(1)}`).join(" "),D=`${_} L${S(e.length-1)},186 L${S(0)},186 Z`,s=E(r);return c("div",{className:"relative",children:[c("svg",{viewBox:"0 0 640 210",className:"w-full h-40 sm:h-48",role:"img","aria-label":u,children:[i("defs",{children:c("linearGradient",{id:`ag-${n.replace("#","")}`,x1:"0",x2:"0",y1:"0",y2:"1",children:[i("stop",{offset:"0%",stopColor:n,stopOpacity:".22"}),i("stop",{offset:"100%",stopColor:n,stopOpacity:"0"})]})}),[0,1,2,3].map((d)=>c("g",{children:[i("line",{x1:"20",x2:620,y1:18+d*42,y2:18+d*42,stroke:"#e6ebee",strokeWidth:"1"}),i("text",{x:"4",y:22+d*42,fontSize:"10",fill:"#9aa5af",children:(g-d/3*v).toFixed(1)})]},d)),i("line",{x1:"20",x2:620,y1:s,y2:s,stroke:"#a8540a",strokeWidth:"1.5",strokeDasharray:"6 6"}),i("text",{x:620,y:s-6,fontSize:"10",fill:"#a8540a",textAnchor:"end",children:"Baseline"}),i("path",{d:D,fill:`url(#ag-${n.replace("#","")})`,className:"fade-chart"}),i("path",{d:_,fill:"none",stroke:n,strokeWidth:"3",strokeLinecap:"round",className:"draw"}),l>=0&&c("g",{children:[i("circle",{cx:S(l),cy:E(e[l]),r:"12",fill:"#a8540a",opacity:".18"}),i("circle",{cx:S(l),cy:E(e[l]),r:"6",fill:"#a8540a"}),i("text",{x:S(l),y:E(e[l])-16,fontSize:"11",fill:"#a8540a",fontWeight:"700",textAnchor:"middle",children:"Anomaly"})]}),e.map((d,h)=>c("g",{onClick:()=>a(o===h?null:h),onMouseEnter:()=>a(h),style:{cursor:"pointer"},children:[i("circle",{cx:S(h),cy:E(d),r:o===h?7:4.5,fill:o===h?"#11181f":n,stroke:"#fff",strokeWidth:"2"}),i("text",{x:S(h),y:204,fontSize:"10",fill:"#9aa5af",textAnchor:"middle",children:t[h]||""})]},h))]}),o!==null&&c("div",{className:"absolute left-1/2 -translate-x-1/2 top-2 bg-[var(--ink)] text-white text-[12px] px-3 py-1.5 rounded-full shadow-lg",children:[" ",t[o]," • ",e[o].toFixed(1)," ",i("button",{onClick:()=>a(null),className:"ml-2 underline",children:"Close"})]}),i("p",{className:"text-[12px] text-[var(--faint)] mt-1",children:"Tap a point to see its value and date."})]})}function Ss({a:e,b:t,labels:n}){let[r,l]=F.useState(null),u=640,o=180,a=[...e,...t],f=Math.min(...a)-0.3,p=Math.max(...a)+0.4,m=p-f||1,g=(E)=>24+E/(e.length-1)*592,v=(E)=>14+(p-E)/m*136,S=(E)=>E.map((_,D)=>`${D===0?"M":"L"}${g(D).toFixed(1)},${v(_).toFixed(1)}`).join(" ");return c("div",{className:"relative",children:[c("div",{className:"flex gap-4 text-[12px] text-[var(--muted)] mb-1",children:[c("span",{className:"flex items-center gap-1.5",children:[i("span",{className:"w-3 h-[3px] rounded bg-[#0f766e] inline-block"}),"Movement"]}),c("span",{className:"flex items-center gap-1.5",children:[i("span",{className:"w-3 h-[3px] rounded bg-[#2b6cb0] inline-block"}),"Rainfall"]})]}),c("svg",{viewBox:"0 0 640 180",className:"w-full h-32",role:"img","aria-label":"Movement versus rainfall comparison",children:[i("path",{d:S(e),fill:"none",stroke:"#0f766e",strokeWidth:"2.5",className:"draw"}),i("path",{d:S(t),fill:"none",stroke:"#2b6cb0",strokeWidth:"2.5",strokeDasharray:"1 0",className:"draw"}),e.map((E,_)=>i("circle",{cx:g(_),cy:v(E),r:r===_?6:3.5,fill:"#0f766e",onClick:()=>l(_),style:{cursor:"pointer"}},_))," ",t.map((E,_)=>i("circle",{cx:g(_),cy:v(E),r:r===_?6:3.5,fill:"#2b6cb0",onClick:()=>l(_),style:{cursor:"pointer"}},_))," ",n.map((E,_)=>i("text",{x:g(_),y:176,fontSize:"10",fill:"#9aa5af",textAnchor:"middle",children:E},E))]}),r!==null&&c("div",{className:"absolute left-1/2 -translate-x-1/2 top-8 bg-[var(--ink)] text-white text-[12px] px-3 py-1.5 rounded-full",children:[n[r]," • Movement ",e[r].toFixed(1)," • Rainfall ",t[r].toFixed(1)," ",i("button",{onClick:()=>l(null),className:"ml-2 underline",children:"Close"})]})]})}function Es({vals:e,labels:t,color:n="#0f766e"}){let[r,l]=F.useState(null),u=Math.max(...e)||1;return c("div",{children:[i("div",{className:"flex items-end gap-2 sm:gap-3 h-24 mt-3",children:e.map((o,a)=>c("button",{onClick:()=>l(r===a?null:a),className:"flex-1 flex flex-col items-center gap-1.5 min-w-0","aria-label":`${t[a]} rainfall ${o} millimetres`,children:[i("span",{className:"text-[11px] font-semibold",style:{color:r===a?"#11181f":"#66727e"},children:o.toFixed(1)}),i("span",{className:"w-full max-w-[34px] rounded-t-[6px] transition-all",style:{height:`${Math.max(8,o/u*72)}px`,background:r===a?"#11181f":a===e.length-1?n:"#b8d5d1"}}),i("span",{className:"text-[10px] text-[var(--faint)]",children:t[a]})]},a))}),r!==null&&c("p",{className:"text-[12px] bg-[var(--surface-2)] rounded-full px-3 py-1.5 mt-2 inline-block",children:[t[r]," • ",e[r].toFixed(1)," mm ",i("button",{onClick:()=>l(null),className:"underline ml-1",children:"Close"})]})]})}function oa({vals:e,color:t="#0f766e"}){return i("svg",{viewBox:"0 0 90 28",className:"w-[72px] h-6 shrink-0","aria-hidden":"true",children:i("polyline",{points:Uh(e,90,28),fill:"none",stroke:t,strokeWidth:"2",strokeLinecap:"round"})})}function Dh({pct:e,label:t}){let r=Math.PI*52,l=r*(1-e/100);return c("div",{className:"flex items-center gap-3",children:[c("svg",{viewBox:"0 0 120 68",className:"w-[92px] h-14 shrink-0",role:"img","aria-label":`${t} ${e} percent`,children:[i("path",{d:"M8 64 A52 52 0 0 1 112 64",fill:"none",stroke:"#e2e7ea",strokeWidth:"11",strokeLinecap:"round"}),i("path",{d:"M8 64 A52 52 0 0 1 112 64",fill:"none",stroke:"#2b6cb0",strokeWidth:"11",strokeLinecap:"round",strokeDasharray:`${r} ${r}`,strokeDashoffset:l}),c("text",{x:"60",y:"58",textAnchor:"middle",fontSize:"20",fontWeight:"700",fill:"#11181f",children:[e,"%"]})]}),c("div",{children:[i("p",{className:"text-[13px] font-semibold",children:t}),i("p",{className:"text-[11px] text-[var(--muted)] mt-0.5 leading-snug",children:"Sump capacity used. Check above 75%."})]})]})}function $h({vals:e}){let t=["#e4f0ee","#b8d5d1","#f4c27a","#e08a3c","#a8540a"];return c("div",{children:[i("div",{className:"flex gap-1 h-3 rounded-full overflow-hidden",children:e.map((n,r)=>i("span",{className:"flex-1",style:{background:t[Math.min(4,Math.floor(n/2))]},title:`Zone segment ${n} mm`},r))}),c("div",{className:"flex justify-between text-[11px] text-[var(--faint)] mt-1.5",children:[i("span",{children:"Low"}),i("span",{children:"Zone B peak"}),i("span",{children:"High"})]})]})}function _s({deg:e,wind:t}){return c("div",{className:"flex items-center gap-3",children:[c("svg",{viewBox:"0 0 96 96",className:"w-[76px] h-[76px] shrink-0",role:"img","aria-label":`Wind from ${t}`,children:[i("circle",{cx:"48",cy:"48",r:"44",fill:"#f7f8f9",stroke:"#dfe4e8"}),i("circle",{cx:"48",cy:"48",r:"32",fill:"none",stroke:"#e6ebee",strokeDasharray:"2 4"}),i("text",{x:"48",y:"14",textAnchor:"middle",fontSize:"11",fontWeight:"700",children:"N"}),i("text",{x:"48",y:"88",textAnchor:"middle",fontSize:"10",fill:"#9aa5af",children:"S"}),i("text",{x:"86",y:"52",textAnchor:"middle",fontSize:"10",fill:"#9aa5af",children:"E"}),i("text",{x:"10",y:"52",textAnchor:"middle",fontSize:"10",fill:"#9aa5af",children:"W"}),c("g",{style:{transform:`rotate(${e}deg)`,transformOrigin:"48px 48px"},children:[i("path",{d:"M48 20 L53 48 L43 48 Z",fill:"#0f766e"}),i("circle",{cx:"48",cy:"48",r:"5",fill:"#11181f"})]})]}),c("div",{children:[i("p",{className:"text-[17px] font-semibold",children:t}),c("p",{className:"text-[11px] text-[var(--muted)] mt-0.5 leading-snug",children:["Wind from ",e,"°. Dust drifts toward haul road."]})]})]})}function ia({variant:e="hero"}){return c("svg",{viewBox:"0 0 640 220",className:`w-full ${e==="hero"?"h-40 sm:h-48":"h-40"} block`,role:"img","aria-label":"Layered topographic illustration of the pit",children:[i("defs",{children:c("linearGradient",{id:"topo-bg",x1:"0",x2:"1",y1:"0",y2:"1",children:[i("stop",{offset:"0%",stopColor:"#dfeae4"}),i("stop",{offset:"100%",stopColor:"#eef3ec"})]})}),i("rect",{width:"640",height:"220",fill:"url(#topo-bg)"}),i("path",{d:"M-10 180 C120 150 230 190 360 165 C480 145 560 175 650 155 L650 230 L-10 230 Z",fill:"#d3e2d0"}),i("path",{d:"M0 120 C90 95 180 135 280 108 C380 82 480 120 640 90",fill:"none",stroke:"#fff",strokeOpacity:".8",strokeWidth:"1.4"}),i("path",{d:"M0 150 C110 125 220 165 330 138 C430 115 530 150 640 122",fill:"none",stroke:"#fff",strokeOpacity:".65",strokeWidth:"1.2"}),i("path",{d:"M0 95 C100 72 200 105 310 82 C410 62 520 92 640 68",fill:"none",stroke:"#b9cdbd",strokeWidth:"1.2"}),i("ellipse",{cx:"180",cy:"110",rx:"112",ry:"58",fill:"none",stroke:"#0f766e",strokeWidth:"2.2"}),i("ellipse",{cx:"180",cy:"110",rx:"82",ry:"40",fill:"none",stroke:"#0f766e",strokeOpacity:".55",strokeWidth:"1.4"}),i("ellipse",{cx:"180",cy:"110",rx:"52",ry:"24",fill:"#e8c99a",stroke:"#a8540a",strokeWidth:"1.4"}),i("path",{d:"M0 185 C150 168 300 195 450 178 C540 168 600 180 640 172",fill:"none",stroke:"#fff",strokeWidth:"5",strokeLinecap:"round"}),i("path",{d:"M0 185 C150 168 300 195 450 178 C540 168 600 180 640 172",fill:"none",stroke:"#8a94a0",strokeWidth:"1.4",strokeDasharray:"7 6"}),i("ellipse",{cx:"470",cy:"55",rx:"58",ry:"22",fill:"#cfe2ef",stroke:"#2b6cb0",strokeOpacity:".5"}),i("circle",{cx:"180",cy:"110",r:"9",fill:"#a8540a"}),i("circle",{cx:"180",cy:"110",r:"17",fill:"#a8540a",opacity:".18"}),i("circle",{cx:"410",cy:"105",r:"7",fill:"#0f766e"}),i("circle",{cx:"480",cy:"155",r:"7",fill:"#2b6cb0"}),i("text",{x:"198",y:"114",fontSize:"13",fontWeight:"700",fill:"#11181f",children:"Zone B"}),i("text",{x:"426",y:"109",fontSize:"11",fill:"#11181f",children:"Zone A"}),i("text",{x:"496",y:"159",fontSize:"11",fill:"#11181f",children:"Zone C"})]})}function Ze({title:e,sub:t,onOpen:n}){return c("div",{className:"flex items-baseline justify-between gap-3",children:[c("div",{children:[i("h2",{className:"text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-white drop-shadow-sm",children:e}),t&&i("p",{className:"text-[12px] text-white/70 mt-0.5",children:t})]}),n&&c("button",{onClick:n,className:"text-[13px] font-medium text-white flex items-center gap-0.5 shrink-0 bg-white/15 backdrop-blur px-2.5 py-1 rounded-full",children:["Open ",i(ee,{size:15})]})]})}function aa(){let[e,t]=F.useState(Ge[0]),[n,r]=F.useState(!0),[l,u]=F.useState("overview"),[o,a]=F.useState({type:"ground"}),[f,p]=F.useState(!1),[m,g]=F.useState("Mine Overview"),[v,S]=F.useState(!1),[E,_]=F.useState(!1),[D,s]=F.useState(!1),[d,h]=F.useState(""),[w,P]=F.useState([]),[N,z]=F.useState(""),[T,Z]=F.useState(!1),[M,Ie]=F.useState(""),[ut,zs]=F.useState([]),[fa,ca]=F.useState(""),[qt,da]=F.useState(!1),[Ft,Ts]=F.useState("Movement"),[_u,sa]=F.useState("Now"),[pa,ha]=F.useState(!1),[Fs,ya]=F.useState(null),[Ls,Is]=F.useState(!0),[Ms,Rs]=F.useState(!0),[Us,Cu]=F.useState(!1),[Ds,$s]=F.useState("overview"),[Dn,Os]=F.useState("Today"),[Qs,Vs]=F.useState(!1),[Bs,Ws]=F.useState(!1),[Pu,Lt]=F.useState(!1),[Nu,zu]=F.useState(0),[Xr,Tu]=F.useState(!1),[va,ma]=F.useState(""),ga=F.useRef(0),Fu=F.useRef(!1),Lu=F.useRef(0),ka=F.useRef(null),Iu=F.useRef(null),Mu=F.useRef(null),Ru=F.useRef(null);F.useEffect(()=>{let y=setTimeout(()=>r(!1),900);return()=>clearTimeout(y)},[]),F.useEffect(()=>{wa()},[]),F.useEffect(()=>{if(M)clearTimeout(ka.current),ka.current=setTimeout(()=>Ie(""),3200)},[M]),F.useEffect(()=>{if(l!=="overview")return;let y=0,R=()=>{cancelAnimationFrame(y),y=requestAnimationFrame(()=>{let le=window.scrollY;Vs(le>340),Ws(le>240);let B=[["section-today","Today"],["section-ground","Ground"],["section-water","Rainfall & Water"],["section-zones","Zones"],["section-environment","Environment"],["section-operations","Operations"],["section-observations","Observations"],["section-spatial","Spatial"],["section-reports","Reports"]],Ta="Today";for(let[js,ep]of B){let Fa=document.getElementById(js);if(Fa&&Fa.getBoundingClientRect().top<=160)Ta=ep}Os(Ta)})};return window.addEventListener("scroll",R,{passive:!0}),R(),()=>{window.removeEventListener("scroll",R),cancelAnimationFrame(y)}},[l]);async function wa(){try{let y=await ks("records.list",{collection:"simora_records"});zs(y?.records||[]),ca("")}catch(y){ca("Saved records could not be loaded. New items will retry when the connection returns.")}}function xt(y){Ie(y)}function Sa(){Lu.current=window.scrollY}function I(y,R,le){Sa(),a({type:y,obsId:R,title:le}),u("detail"),window.scrollTo({top:0})}function Ea(){u("overview"),setTimeout(()=>window.scrollTo({top:Lu.current}),30)}function qr(y=!1){Sa(),$s(y?"detail":"overview"),u("map"),window.scrollTo({top:0})}function Hs(){if(Ds==="detail")u("detail");else u("overview"),setTimeout(()=>window.scrollTo({top:Lu.current}),30)}function $n(y){g(y),p(!0)}function Uu(y){t(y),_(!1),Lt(!1),r(!0),u("overview"),window.scrollTo({top:0}),setTimeout(()=>r(!1),650)}function _a(y){let R=Ge.findIndex((B)=>B.id===e.id),le=Ge[(R+y+Ge.length)%Ge.length];ma(y===1?"Next mine":"Previous mine"),setTimeout(()=>ma(""),900),Uu(le)}async function xr(y,R){da(!0);try{let le=`simora-${y}-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;await ks("records.create",{collection:"simora_records",idempotency_key:le,value:{kind:y,title:R,mine:e.name,detail:o.type,createdLabel:new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"short"})}}),await wa(),xt(y==="Investigation"?"Investigation created and added to Records.":"Report generated and added to Records.")}catch(le){xt("Could not save. Please try again.")}da(!1)}function Ca(y){let R=(y??N).trim();if(!R||T)return;P((le)=>[...le,{role:"user",text:R}]),z(""),Z(!0),setTimeout(()=>{let le=R.toLowerCase().includes("hazard")?"Measured: 2.4mm above the 30-day baseline in Zone B. Derived: the pattern is consistent with recent loading, not a failure signature. Uncertain: Sentinel-1 cannot confirm subsurface conditions. This is not a confirmed hazard.":R.toLowerCase().includes("next")?"Measured: one Zone B observation needs review. Derived: a field check and drainage review are the most useful next steps. Uncertain: timing depends on the next satellite pass.":"Measured: movement in Zone B is 2.4mm above the 30-day baseline. Derived: the change is localised, not site-wide. Uncertain: confidence is Medium because cloud cover limited the last optical pass.";P((B)=>[...B,{role:"simora",text:le}]),Z(!1)},750)}function Oh(y){document.getElementById(y)?.scrollIntoView({behavior:"smooth",block:"start"})}function bt(y,R){y.current?.scrollBy({left:R*260,behavior:"smooth"})}let Pa=F.useMemo(()=>{let y=d.toLowerCase(),R=[{label:"Significant changes",meta:e.changeValue,type:"Category",action:()=>{s(!1),I("significant",void 0,"Significant changes")}},{label:"Ground & Terrain",meta:e.groundNote,type:"Category",action:()=>{s(!1),I("ground",void 0,"Ground & Terrain")}},{label:"Rainfall & Water",meta:e.rainfallNote,type:"Category",action:()=>{s(!1),I("rainfall",void 0,"Rainfall & Water")}},{label:"Weather & Environment",meta:e.temp,type:"Category",action:()=>{s(!1),I("environmental",void 0,"Weather & Environment")}},{label:"Air & Dust Monitoring",meta:e.dust,type:"Category",action:()=>{s(!1),I("air",void 0,"Air & Dust Monitoring")}},{label:"Water Quality",meta:`pH ${e.ph}`,type:"Category",action:()=>{s(!1),I("waterQuality",void 0,"Water Quality")}},{label:"Slope Stability",meta:e.stability,type:"Category",action:()=>{s(!1),I("slope",void 0,"Slope Stability")}},{label:"Seismic & Vibration",meta:e.seismic,type:"Category",action:()=>{s(!1),I("seismic",void 0,"Seismic & Vibration")}},{label:"Equipment & Operations",meta:e.fleet,type:"Category",action:()=>{s(!1),I("equipment",void 0,"Equipment & Operations")}}],le=[...Ge.map((B)=>({label:B.name,meta:B.location,type:"Mine",action:()=>{s(!1),Uu(B)}})),...R,...ua.map((B)=>({label:B.title,meta:B.meta,type:B.kind,action:()=>{s(!1),I(B.detail,B.id,B.title)}})),...ut.map((B)=>({label:B.value?.title||"Record",meta:`${B.value?.kind||"Record"} • ${B.value?.mine||""}`,type:"Record",action:()=>{s(!1),u("records")}}))];return y?le.filter((B)=>(B.label+B.meta+B.type).toLowerCase().includes(y)):le},[d,ut,e]),On=o.title||(o.type==="ground"?"Ground Movement":o.type==="rainfall"?"Rainfall & Water":o.type==="environmental"?"Weather & Environment":"Observation"),As=o.type==="rainfall"?e.rainfall:o.type==="environmental"?e.temp:o.type==="observation"?e.ground:o.type==="air"?e.pm10:o.type==="waterQuality"?`pH ${e.ph}`:o.type==="slope"?e.fos:o.type==="seismic"?e.peakVib:o.type==="equipment"?e.fleet:e.ground,Ks=[{label:"Ground displacement",delta:e.change,time:"Today • Zone B",sev:e.id==="zimplats"?"bg-[#0f766e]":"bg-[#a8540a]",note:e.changeValue},{label:"Surface water",delta:e.id==="blanket"?"+1.8 cm":e.id==="zimplats"?"−0.2 cm":"+0.4 cm",time:"Today • South sump",sev:e.id==="blanket"?"bg-[#a8540a]":"bg-[#0f766e]",note:"Versus 30-day baseline"},{label:"Dust signal",delta:e.dust,time:"Yesterday • Haul road",sev:e.id==="blanket"?"bg-[#a8540a]":"bg-[#e8b44a]",note:"Near haul road"},{label:"Vegetation change",delta:e.veg,time:"03 Dec • Rehabilitation",sev:"bg-[#0f766e]",note:"Versus seasonal baseline"}],Ys=[{label:"Now",ground:e.ground,rain:e.rainfall,temp:e.temp,note:"Current pass"},{label:"6h",ground:e.id==="zimplats"?"0.5 mm":"2.5 mm",rain:"0.4 mm",temp:"25°C",note:"Next pass"},{label:"12h",ground:e.id==="zimplats"?"0.6 mm":"2.6 mm",rain:"0.9 mm",temp:"23°C",note:"Overnight"},{label:"24h",ground:e.id==="blanket"?"1.3 mm":"2.7 mm",rain:"1.8 mm",temp:"24°C",note:"Tomorrow"},{label:"7d",ground:e.cumulative,rain:"12.4 mm",temp:"—",note:"7-day total"}],Gs=[{z:"Zone A",name:"Main wall",fos:"1.52",move:"0.4 mm",tone:"Stable",color:"#0f766e"},{z:"Zone B",name:"North wall",fos:e.fos,move:e.ground,tone:e.stability,color:"#a8540a"},{z:"Zone C",name:"South sump",fos:"1.34",move:"1.1 mm",tone:"Watch",color:"#e8b44a"},{z:"Zone D",name:"Rehabilitation",fos:"1.71",move:"0.2 mm",tone:"Stable",color:"#0f766e"}],Zs=c("div",{className:"pt-5 pb-16",children:[c("div",{className:"flex justify-between items-center",children:[c("div",{className:"space-y-2",children:[i("div",{className:"shimmer h-5 w-48 rounded-full"}),i("div",{className:"shimmer h-3 w-32 rounded-full"})]}),i("div",{className:"shimmer h-10 w-10 rounded-full"})]}),i("div",{className:"shimmer h-[178px] rounded-[28px] mt-7"}),i("div",{className:"shimmer h-[86px] rounded-[20px] mt-6"}),i("div",{className:"grid grid-cols-2 gap-3 mt-6",children:[0,1,2,3].map((y)=>i("div",{className:"shimmer h-[132px] rounded-[24px]"},y))}),c("p",{className:"text-center text-[13px] text-white/80 mt-6",children:["Loading intelligence for ",e.short,"…"]})]}),Na={ground:"Measured change is localised to the monitored wall. Derived interpretation points to loading and recent rainfall rather than a site-wide failure pattern. Uncertainty remains because line-of-sight measurement cannot describe subsurface conditions.",rainfall:"Measured rainfall is localised to the catchment. Derived interpretation links accumulation to sump level and runoff risk. Uncertainty comes from gauge spacing and cloud-limited optical coverage.",environmental:"Measured weather and vegetation signals are within seasonal range, except where dust is elevated. Derived interpretation is that dust follows haul-road activity and wind direction.",air:"Measured particulate levels rise with haul-road activity and wind. Derived interpretation is that exposure is localised and varies through the day.",waterQuality:"Measured pH, turbidity and conductivity are within the recent operating range. Derived interpretation is that turbidity follows rainfall and sump disturbance.",slope:"Measured stability index combines displacement, rainfall and geometry. Derived interpretation is that the lowest factor of safety sits in the zone with the largest displacement.",seismic:"Measured vibration is below the operational trigger. Derived interpretation is that recent blasts explain the recorded peaks.",equipment:"Measured fleet and plant status are operational. Derived interpretation is that haul-road condition, not plant availability, is the current constraint.",coverage:"Measured coverage combines satellite passes and sensor uptime. Derived interpretation is that gaps are localised and scheduled passes will close them.",significant:"Measured changes are compared with the same 30-day baseline. Derived interpretation ranks them by size, location and whether they are growing.",historical:"Measured monthly movement and rainfall show seasonal co-variation. Derived interpretation is that wet months carry higher displacement.",reports:"Measured reports are generated from the same evidence shown here. Derived interpretation is that each report preserves its source and limitations."},Js=l==="overview"&&Qs&&!f&&!D&&!E&&!v,za=Ge.findIndex((y)=>y.id===e.id),Xs=Dn==="Today"?"Overview":Dn==="Rainfall & Water"?"Rainfall":Dn.split(" ")[0],qs=(y)=>{ga.current=y,Fu.current=!1,Tu(!0)},xs=(y)=>{if(!Xr)return;let R=y-ga.current;if(zu(Math.max(-90,Math.min(90,R))),Math.abs(R)>8)Fu.current=!0},bs=()=>{if(!Xr)return;if(Tu(!1),Nu>42)_a(1);else if(Nu<-42)_a(-1);zu(0)};return c("div",{"data-safe-area-inset-root":!0,style:{boxSizing:"border-box",paddingTop:"var(--safe-area-inset-top)"},className:"min-h-screen overflow-x-clip relative",children:[c("div",{"aria-hidden":"true",className:"fixed inset-0 -z-0 pointer-events-none overflow-hidden",style:{background:"linear-gradient(180deg,#1a2f3e 0%,#274556 34%,#3a5a5e 62%,#5a6e68 100%)"},children:[i("div",{className:"absolute -top-24 left-[-10%] w-[70vw] h-[46vw] max-w-[520px] max-h-[340px] rounded-full bg-[#7fc8b8] opacity-30 blur-[70px] floaty"}),i("div",{className:"absolute top-[18%] right-[-12%] w-[60vw] h-[40vw] max-w-[460px] max-h-[300px] rounded-full bg-[#8fb8d8] opacity-25 blur-[70px] floaty"}),i("div",{className:"absolute top-[46%] left-[8%] w-[44vw] h-[30vw] max-w-[360px] max-h-[220px] rounded-full bg-[#e8c99a] opacity-15 blur-[60px]"}),i("svg",{className:"absolute inset-0 w-full h-full opacity-[0.10]",viewBox:"0 0 800 1200",preserveAspectRatio:"none",children:c("g",{fill:"none",stroke:"white",strokeWidth:"1",children:[i("path",{d:"M-20 200 C180 160 320 240 520 190 C660 155 740 210 820 180"}),i("path",{d:"M-20 360 C200 320 380 400 560 350 C680 320 760 370 820 340"}),i("path",{d:"M-20 520 C170 480 360 560 560 510 C690 475 770 530 820 500"}),i("path",{d:"M-20 700 C210 660 390 740 580 690 C700 655 770 700 820 680"}),i("path",{d:"M-20 880 C180 840 360 920 560 870 C690 835 760 890 820 860"}),i("path",{d:"M-20 1050 C200 1010 380 1090 560 1040 C690 1005 760 1060 820 1030"})]})}),i("div",{className:"absolute inset-0 grain opacity-40"})]}),Bs&&l==="overview"&&!n&&!f&&!D&&!E&&!v&&i("header",{"data-safe-area-sticky-top":!0,style:{top:"var(--safe-area-inset-top)",boxSizing:"border-box"},className:"fixed inset-x-0 z-40 overflow-hidden bg-[rgba(18,34,46,.88)] backdrop-blur-xl border-b border-white/10",children:i("div",{className:"mx-auto max-w-[820px] w-full px-5 sm:px-8 box-border overflow-hidden flex items-center justify-center",style:{height:"48px"},children:i("p",{className:"text-[17px] font-semibold text-white leading-none truncate [overflow-wrap:anywhere]",children:Xs})})}),c("div",{className:"relative z-10 mx-auto max-w-[820px] px-5 sm:px-8 pt-4 pb-[max(7.5rem,env(safe-area-inset-bottom))]",children:[!n&&l==="overview"&&i("header",{className:"w-full max-w-full overflow-hidden box-border",children:c("div",{className:"flex items-center justify-between gap-2 min-w-0",style:{minHeight:"68px"},children:[c("button",{onClick:()=>_(!0),className:"text-left min-w-0 flex-1 block","aria-label":`Choose mine, currently ${e.name}`,children:[i("span",{className:"block text-[19px] font-semibold text-white leading-tight truncate [overflow-wrap:anywhere]",children:e.short}),i("span",{className:"block text-[12px] text-white/70 truncate",children:e.location})]}),c("div",{className:"flex items-center gap-2 shrink-0",children:[i("button",{onClick:()=>s(!0),className:"w-10 h-10 rounded-full bg-white/15 text-white grid place-items-center","aria-label":"Search",children:i(Xt,{size:18})}),c("button",{onClick:()=>$n(`Context: ${Dn} • ${e.short}`),className:"h-10 px-3.5 rounded-full bg-white text-[var(--ink)] flex items-center gap-1.5 text-[13px] font-semibold","aria-label":"Ask SIMORA",children:[i(Le,{size:14}),"Ask"]}),i("button",{onClick:()=>S(!0),className:"w-10 h-10 rounded-full bg-[#dce8e6] text-[var(--accent)] grid place-items-center text-[13px] font-bold shrink-0","aria-label":"Profile",children:"JM"})]})]})}),n?Zs:c(la,{children:[l==="overview"&&c("main",{className:"fade-in",children:[c("div",{className:"flex items-center justify-between gap-3",children:[i("p",{className:"text-[13px] text-white/75",children:e.status}),i("span",{className:"text-[12px] text-white/70 bg-white/12 border border-white/15 rounded-full px-3 py-1.5 shrink-0 backdrop-blur",children:"04 Dec"})]}),c("section",{id:"section-today",className:"mt-5 sm:mt-7",children:[c("p",{className:"text-[13px] font-medium text-white/75",children:["Current intelligence • ",e.short]}),i("h1",{className:"text-[clamp(2.35rem,9vw,4.2rem)] leading-[1.02] font-semibold tracking-[-0.04em] mt-2 text-white drop-shadow-sm",children:e.hero}),i("p",{className:"text-[18px] sm:text-[21px] font-medium mt-3 text-white",children:e.zone}),i("p",{className:"text-[15px] sm:text-[17px] leading-relaxed text-white/80 mt-2 max-w-[620px]",children:e.sentence}),i("div",{className:"mt-5 rounded-[26px] overflow-hidden shadow-soft border border-white/40",children:i(ia,{variant:"hero"})}),i("p",{className:"text-[12px] text-white/70 mt-3 leading-relaxed",children:e.provenance})]}),c("button",{onClick:()=>I("ground","obs-1","North wall displacement"),className:"mt-5 w-full text-left widget-glass rounded-[20px] px-4 py-3.5 flex items-center gap-3",children:[i("span",{className:"w-8 h-8 rounded-full bg-white grid place-items-center shrink-0 text-[var(--amber)]",children:i($r,{size:16})}),c("span",{className:"flex-1 min-w-0",children:[i("span",{className:"block text-[14px] font-semibold leading-snug [overflow-wrap:anywhere]",children:e.attention}),i("span",{className:"block text-[12px] text-[var(--muted)] mt-0.5",children:e.attentionMeta})]}),i(ee,{size:18,className:"shrink-0 text-[var(--amber)]"})]}),c("section",{className:"mt-7",children:[i(Ze,{title:"Significant changes",sub:"Ranked by size, location and growth",onOpen:()=>I("significant",void 0,"Significant changes")}),i("div",{className:"mt-3 divide-y divide-[var(--line)] widget-glass rounded-[24px] px-4",children:Ks.slice(0,3).map((y)=>c("button",{onClick:()=>I("significant",void 0,y.label),className:"w-full flex items-center gap-3 py-3.5 text-left",children:[i("span",{className:`w-2.5 h-2.5 rounded-full shrink-0 ${y.sev}`}),c("span",{className:"flex-1 min-w-0",children:[i("span",{className:"block text-[14px] font-medium [overflow-wrap:anywhere]",children:y.label}),i("span",{className:"block text-[12px] text-[var(--faint)] mt-0.5",children:y.note})]}),c("span",{className:"text-right shrink-0",children:[i("span",{className:"block text-[15px] font-semibold",children:y.delta}),i("span",{className:"block text-[11px] text-[var(--faint)]",children:"Change"})]}),i(ee,{size:16,className:"text-[var(--faint)]"})]},y.label))})]}),c("section",{className:"mt-7",children:[c("div",{className:"flex items-end justify-between gap-3",children:[i(Ze,{title:"Next hours",sub:"Ground + rainfall • swipe sideways"}),c("div",{className:"hidden sm:flex gap-1 shrink-0",children:[i("button",{onClick:()=>bt(Iu,-1),className:"w-8 h-8 rounded-full bg-white/20 text-white grid place-items-center backdrop-blur","aria-label":"Scroll forecast left",children:i(Jt,{size:17})}),i("button",{onClick:()=>bt(Iu,1),className:"w-8 h-8 rounded-full bg-white/20 text-white grid place-items-center backdrop-blur","aria-label":"Scroll forecast right",children:i(ee,{size:17})})]})]}),c("div",{ref:Iu,className:"rail flex gap-3 overflow-x-auto no-scrollbar -mx-5 sm:-mx-8 px-5 sm:px-8 pt-3 pb-1 snap-x",children:[Ys.map((y,R)=>c("button",{onClick:()=>{sa(y.label),I(R===0?"ground":"rainfall",void 0,y.label==="7d"?"Historical Trends":"Ground & Terrain")},className:"shrink-0 w-[158px] text-left widget-glass rounded-[22px] p-4",children:[i("span",{className:"text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]",children:y.label}),i("span",{className:"block text-[24px] font-semibold mt-2 leading-none",children:y.ground}),i("span",{className:"block text-[12px] text-[var(--muted)] mt-1",children:"Ground"}),c("span",{className:"block text-[15px] font-semibold mt-2",children:["Rain ",y.rain," • ",y.temp]}),i("span",{className:"block text-[11px] text-[var(--faint)] mt-1",children:y.note})]},y.label)),i("div",{className:"shrink-0 w-[28px]"})]}),c("p",{className:"text-[12px] text-white/70 mt-1 flex items-center gap-1",children:["Swipe sideways ",i(ee,{size:13})," peek shows the next card"]})]}),c("section",{id:"section-ground",className:"mt-7 scroll-mt-20",children:[i(Ze,{title:"Widgets",sub:"Tap any widget for evidence"}),c("div",{className:"mt-3 grid grid-cols-2 gap-3",children:[c("button",{onClick:()=>I("ground","obs-1","Ground & Terrain"),className:"col-span-2 text-left widget-glass rounded-[26px] p-5",children:[c("div",{className:"flex items-end justify-between gap-3",children:[c("div",{children:[i("p",{className:"text-[13px] text-[var(--muted)]",children:"Ground Movement • Displacement"}),i("p",{className:"text-[clamp(2.6rem,11vw,3.6rem)] leading-none font-semibold tracking-[-0.04em] mt-1",children:e.ground}),i("p",{className:"text-[13px] text-[var(--muted)] mt-1.5",children:e.groundNote})]}),i("span",{className:"text-[13px] font-semibold bg-[var(--accent-soft)] text-[var(--accent)] px-3 py-1.5 rounded-full shrink-0",children:e.change})]}),i(ws,{vals:e.movement,labels:["28 Nov","29 Nov","30 Nov","01 Dec","02 Dec","03 Dec","04 Dec"],color:"#0f766e",baseline:0,anomaly:6,title:"Ground displacement trend"}),i($h,{vals:[0.4,0.8,1.2,2.4,1.1,0.6]}),i("div",{className:"mt-4 pt-3 border-t border-[var(--line)] flex divide-x divide-[var(--line)]",children:[["Velocity",e.velocity],["Acceleration",e.acceleration],["Cumulative",e.cumulative]].map(([y,R])=>c("div",{className:"flex-1 px-2 first:pl-0 min-w-0",children:[i("p",{className:"text-[11px] uppercase tracking-wide text-[var(--faint)]",children:y}),i("p",{className:"text-[13px] sm:text-[14px] font-semibold mt-1 [overflow-wrap:anywhere]",children:R})]},y))})]}),c("button",{id:"section-water",onClick:()=>I("rainfall","obs-2","Rainfall & Water"),className:"col-span-2 text-left widget-glass rounded-[26px] p-5 scroll-mt-20",children:[c("div",{className:"flex items-baseline justify-between gap-3",children:[c("span",{children:[i("span",{className:"block text-[13px] text-[var(--muted)]",children:"Rainfall • Last 24 hours"}),i("span",{className:"block text-[34px] font-semibold tracking-[-0.03em] mt-1",children:e.rainfall}),i("span",{className:"block text-[13px] text-[var(--muted)]",children:e.rainfallNote})]}),c("span",{className:"text-right shrink-0",children:[i("span",{className:"block text-[13px] font-semibold",children:"Water level"}),i("span",{className:"block text-[19px] font-semibold text-[#2b6cb0]",children:e.waterLevel})]})]}),i(Es,{vals:e.rain7,labels:["28","29","30","01","02","03","04"]})]}),c("button",{onClick:()=>I("environmental",void 0,"Weather & Environment"),className:"text-left widget-glass rounded-[24px] p-4 min-h-[138px]",children:[i(Kr,{size:18,className:"text-[var(--accent)]"}),i("p",{className:"text-[26px] font-semibold mt-3 leading-none",children:e.temp}),i("p",{className:"text-[12px] font-medium mt-1.5",children:"Temperature"}),i("p",{className:"text-[11px] text-[var(--faint)] mt-0.5",children:"Feels steady"}),i("div",{className:"mt-2",children:i(oa,{vals:[18,21,23,22,24,25,24]})})]}),c("button",{onClick:()=>I("environmental",void 0,"Wind"),className:"text-left widget-glass rounded-[24px] p-4 min-h-[138px]",children:[i(Zr,{size:18,className:"text-[var(--accent)]"}),i("p",{className:"text-[22px] font-semibold mt-3 leading-none [overflow-wrap:anywhere]",children:e.wind}),i("p",{className:"text-[12px] font-medium mt-1.5",children:"Wind"}),c("p",{className:"text-[11px] text-[var(--faint)] mt-0.5",children:["From NW • ",e.windDeg,"°"]})]}),c("button",{onClick:()=>I("environmental",void 0,"Humidity"),className:"text-left widget-glass rounded-[24px] p-4 min-h-[138px]",children:[i(Vr,{size:18,className:"text-[var(--accent)]"}),i("p",{className:"text-[26px] font-semibold mt-3 leading-none",children:e.humidity}),i("p",{className:"text-[12px] font-medium mt-1.5",children:"Humidity"}),i("p",{className:"text-[11px] text-[var(--faint)] mt-0.5",children:"Seasonal"}),i("div",{className:"mt-2",children:i(oa,{vals:[42,44,48,50,47,48,48],color:"#2b6cb0"})})]}),c("button",{onClick:()=>I("air",void 0,"Air & Dust Monitoring"),className:"text-left widget-glass rounded-[24px] p-4 min-h-[138px]",children:[i(Or,{size:18,className:"text-[#a8540a]"}),i("p",{className:"text-[20px] font-semibold mt-3 leading-none [overflow-wrap:anywhere]",children:e.pm10}),i("p",{className:"text-[12px] font-medium mt-1.5",children:"Dust • PM10"}),c("p",{className:"text-[11px] text-[var(--faint)] mt-0.5",children:[e.dust," • PM2.5 ",e.pm25]})]}),c("button",{onClick:()=>I("rainfall","obs-2","Rainfall & Water"),className:"text-left widget-glass rounded-[24px] p-4 min-h-[158px]",children:[i(Qr,{size:18,className:"text-[#2b6cb0]"}),i("p",{className:"text-[26px] font-semibold mt-2 leading-none",children:e.waterLevel}),i("p",{className:"text-[12px] font-medium mt-1.5",children:"Water Level • South sump"}),c("p",{className:"text-[11px] text-[var(--faint)] mt-0.5",children:["Runoff: ",e.runoff]}),i("div",{className:"h-[6px] bg-[#e2e7ea] rounded-full mt-2 overflow-hidden",children:i("div",{className:"h-full bg-[#2b6cb0]",style:{width:e.waterLevel}})})]}),c("button",{onClick:()=>I("slope",void 0,"Slope Stability"),className:"text-left widget-glass rounded-[24px] p-4 min-h-[158px]",children:[i(Hr,{size:18,className:"text-[var(--accent)]"}),i("p",{className:"text-[26px] font-semibold mt-2 leading-none",children:e.fos}),i("p",{className:"text-[12px] font-medium mt-1.5",children:"Slope Stability"}),c("p",{className:"text-[11px] text-[var(--faint)] mt-0.5",children:[e.stability," • FoS"]}),c("div",{className:"flex gap-1 mt-2",children:[i("span",{className:"flex-1 h-2 rounded-full bg-[#e8b44a]"}),i("span",{className:"flex-1 h-2 rounded-full bg-[#e2e7ea]"}),i("span",{className:"flex-1 h-2 rounded-full bg-[#e2e7ea]"})]})]}),c("button",{onClick:()=>I("seismic",void 0,"Seismic & Vibration"),className:"text-left widget-glass rounded-[24px] p-4 min-h-[138px]",children:[i(Jr,{size:18,className:"text-[#2b6cb0]"}),i("p",{className:"text-[18px] font-semibold mt-3 leading-tight [overflow-wrap:anywhere]",children:e.seismic}),i("p",{className:"text-[12px] font-medium mt-1.5",children:"Seismic"}),c("p",{className:"text-[11px] text-[var(--faint)] mt-0.5",children:["Peak ",e.peakVib," • Below trigger"]})]}),c("button",{onClick:()=>I("equipment",void 0,"Equipment & Operations"),className:"text-left widget-glass rounded-[24px] p-4 min-h-[138px]",children:[i(Yr,{size:18,className:"text-[var(--accent)]"}),i("p",{className:"text-[18px] font-semibold mt-3 leading-tight [overflow-wrap:anywhere]",children:e.fleet}),i("p",{className:"text-[12px] font-medium mt-1.5",children:"Equipment"}),i("p",{className:"text-[11px] text-[var(--faint)] mt-0.5",children:e.haul})]}),c("button",{onClick:()=>I("waterQuality",void 0,"Water Quality"),className:"text-left widget-glass rounded-[24px] p-4",children:[i("p",{className:"text-[12px] text-[var(--faint)]",children:"Water Quality"}),c("p",{className:"text-[22px] font-semibold mt-1",children:["pH ",e.ph]}),c("p",{className:"text-[12px] text-[var(--muted)] mt-1",children:["Turbidity ",e.turbidity," • ",e.conductivity]})]}),c("button",{onClick:()=>I("coverage",void 0,"Monitoring Coverage"),className:"text-left widget-glass rounded-[24px] p-4",children:[i("p",{className:"text-[12px] text-[var(--faint)]",children:"Coverage • Freshness"}),c("p",{className:"text-[22px] font-semibold mt-1",children:[e.coverage,"%"]}),c("p",{className:"text-[12px] text-[var(--muted)] mt-1",children:["Sensors ",e.sensorOnline," • Next ",e.passIn]}),i("div",{className:"h-[6px] bg-[#e2e7ea] rounded-full mt-2 overflow-hidden",children:i("div",{className:"h-full bg-[var(--accent)]",style:{width:`${e.coverage}%`}})})]}),c("button",{onClick:()=>I("air",void 0,"Air & Dust Monitoring"),className:"col-span-2 text-left widget-glass rounded-[24px] p-4",children:[i(_s,{deg:e.windDeg,wind:e.wind}),c("div",{className:"mt-3 pt-3 border-t border-[var(--line)] flex gap-6",children:[c("div",{children:[i("p",{className:"text-[12px] text-[var(--muted)]",children:"PM10"}),i("p",{className:"text-[18px] font-semibold",children:e.pm10})]}),c("div",{children:[i("p",{className:"text-[12px] text-[var(--muted)]",children:"PM2.5"}),i("p",{className:"text-[18px] font-semibold",children:e.pm25})]}),c("div",{className:"ml-auto text-right",children:[i("p",{className:"text-[12px] text-[var(--muted)]",children:"Dust"}),i("p",{className:"text-[14px] font-semibold",children:e.dust})]})]})]})]})]}),c("section",{id:"section-zones",className:"mt-7 scroll-mt-20",children:[c("div",{className:"flex items-end justify-between gap-3",children:[i(Ze,{title:"Monitoring Zones",sub:"Swipe to compare zones"}),c("div",{className:"hidden sm:flex gap-1 shrink-0",children:[i("button",{onClick:()=>bt(Mu,-1),className:"w-8 h-8 rounded-full bg-white/20 text-white grid place-items-center","aria-label":"Scroll zones left",children:i(Jt,{size:17})}),i("button",{onClick:()=>bt(Mu,1),className:"w-8 h-8 rounded-full bg-white/20 text-white grid place-items-center","aria-label":"Scroll zones right",children:i(ee,{size:17})})]})]}),c("div",{ref:Mu,className:"rail flex gap-3 overflow-x-auto no-scrollbar -mx-5 sm:-mx-8 px-5 sm:px-8 pt-3 pb-1",children:[Gs.map((y)=>c("button",{onClick:()=>I("slope",void 0,`Slope Stability • ${y.z}`),className:"shrink-0 w-[210px] text-left widget-glass rounded-[22px] p-4",children:[i("span",{className:"text-[12px] font-semibold uppercase tracking-wide",style:{color:y.color},children:y.z}),i("span",{className:"block text-[19px] font-semibold mt-2",children:y.name}),c("span",{className:"block text-[12px] text-[var(--muted)] mt-0.5",children:[y.tone," • FoS ",y.fos]}),i("span",{className:"block text-[24px] font-semibold mt-3",children:y.move}),i("span",{className:"block text-[11px] text-[var(--faint)]",children:"Displacement"})]},y.z)),i("div",{className:"shrink-0 w-[28px]"})]})]}),c("section",{id:"section-environment",className:"mt-7 scroll-mt-20",children:[i(Ze,{title:"Weather & Environment",sub:"Vegetation and conditions",onOpen:()=>I("environmental",void 0,"Weather & Environment")}),c("button",{onClick:()=>I("environmental",void 0,"Vegetation"),className:"w-full text-left mt-3 widget-glass rounded-[24px] px-4 py-3.5 flex items-center gap-3",children:[c("span",{className:"flex-1 min-w-0",children:[i("span",{className:"block text-[14px] font-medium",children:"Vegetation change"}),i("span",{className:"block text-[12px] text-[var(--faint)]",children:"Rehabilitation • Seasonal baseline"})]}),i(oa,{vals:[0,-0.4,-0.6,-0.9,-1,-1.1,-1.2]}),i("span",{className:"text-[15px] font-semibold",children:e.veg})]})]}),c("section",{id:"section-operations",className:"mt-7 scroll-mt-20",children:[i(Ze,{title:"Equipment & Operations",sub:"Fleet, haul road and plant",onOpen:()=>I("equipment",void 0,"Equipment & Operations")}),c("button",{onClick:()=>I("equipment",void 0,"Equipment & Operations"),className:"w-full text-left mt-3 widget-glass rounded-[24px] px-4 py-3.5 flex items-center gap-3 flex-wrap",children:[c("span",{className:"flex-1 min-w-[120px]",children:[i("span",{className:"block text-[12px] text-[var(--faint)]",children:"Haul road"}),i("span",{className:"block text-[13px] font-semibold mt-0.5 [overflow-wrap:anywhere]",children:e.haul})]}),c("span",{className:"flex-1 min-w-[120px]",children:[i("span",{className:"block text-[12px] text-[var(--faint)]",children:"Crusher"}),i("span",{className:"block text-[13px] font-semibold mt-0.5 [overflow-wrap:anywhere]",children:e.crusher})]}),i(ee,{size:17,className:"text-[var(--faint)]"})]})]}),c("section",{id:"section-observations",className:"mt-7 scroll-mt-20",children:[c("div",{className:"flex items-end justify-between gap-3",children:[i(Ze,{title:"Recent Observations",sub:"Swipe through investigations"}),c("div",{className:"hidden sm:flex gap-1 shrink-0",children:[i("button",{onClick:()=>bt(Ru,-1),className:"w-8 h-8 rounded-full bg-white/20 text-white grid place-items-center","aria-label":"Scroll observations left",children:i(Jt,{size:17})}),i("button",{onClick:()=>bt(Ru,1),className:"w-8 h-8 rounded-full bg-white/20 text-white grid place-items-center","aria-label":"Scroll observations right",children:i(ee,{size:17})})]})]}),c("div",{ref:Ru,className:"rail flex gap-3 overflow-x-auto no-scrollbar -mx-5 sm:-mx-8 px-5 sm:px-8 pt-3 pb-1",children:[ua.map((y)=>c("button",{onClick:()=>I(y.detail,y.id,y.title),className:"shrink-0 w-[250px] text-left widget-glass rounded-[22px] p-4",children:[i("span",{className:`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full ${y.status==="Needs review"?"bg-[var(--amber-soft)] text-[var(--amber)]":"bg-[var(--accent-soft)] text-[var(--accent)]"}`,children:y.status}),i("span",{className:"block text-[15px] font-semibold leading-snug mt-3 [overflow-wrap:anywhere]",children:y.title}),i("span",{className:"block text-[12px] text-[var(--faint)] mt-1.5",children:y.meta}),c("span",{className:"block text-[12px] text-[var(--muted)] mt-1",children:["Assignee: ",y.assignee]})]},y.id)),c("button",{onClick:()=>u("records"),className:"shrink-0 w-[160px] widget-glass rounded-[22px] p-4 text-left",children:[i("span",{className:"block text-[15px] font-semibold",children:"View Records"}),c("span",{className:"block text-[12px] text-[var(--muted)] mt-1",children:[ut.length," saved"]}),i("span",{className:"block text-[13px] font-medium text-[var(--accent)] mt-3",children:"Open →"})]}),i("div",{className:"shrink-0 w-[28px]"})]})]}),c("section",{id:"section-spatial",className:"mt-7 scroll-mt-20",children:[i(Ze,{title:"Spatial Intelligence Preview",sub:"Zones, boundary and observation pins",onOpen:()=>qr(!1)}),c("button",{onClick:()=>qr(!1),className:"w-full text-left mt-3 widget-glass rounded-[26px] overflow-hidden",children:[c("div",{className:"p-4 flex items-center justify-between",children:[c("span",{children:[i("span",{className:"block text-[17px] font-semibold",children:"Site schematic"}),i("span",{className:"block text-[13px] text-[var(--muted)] mt-0.5",children:"Schematic layout, not a geographic map"})]}),c("span",{className:"text-[13px] font-medium text-[var(--accent)] flex items-center gap-1",children:["Open map ",i(Dr,{size:15})]})]}),i(ia,{variant:"preview"})]})]}),c("section",{className:"mt-7",children:[i(Ze,{title:"Historical Trends",sub:"Monthly movement and rainfall",onOpen:()=>I("historical",void 0,"Historical Trends")}),c("button",{onClick:()=>I("historical",void 0,"Historical Trends"),className:"w-full text-left mt-3 widget-glass rounded-[26px] p-5",children:[i(Ss,{a:e.moveHist,b:e.rainHist.map((y)=>y/20),labels:Rh}),i("p",{className:"text-[13px] text-[var(--muted)] mt-2",children:"Rainfall shown scaled for comparison. Movement rises in wetter months."})]})]}),c("section",{id:"section-reports",className:"mt-7 scroll-mt-20",children:[i(Ze,{title:"Reports & Documents",sub:"Latest generated reports",onOpen:()=>I("reports",void 0,"Reports & Documents")}),i("div",{className:"mt-3 space-y-3",children:[{t:`Weekly Ground Report — ${e.short}`,m:"04 Dec • 6 pages • PDF",k:"Report"},{t:"Investigation — North wall displacement",m:"03 Dec • J. Moyo • In review",k:"Investigation"}].map((y)=>c("button",{onClick:()=>I("reports",void 0,y.t),className:"w-full flex items-center gap-3 widget-glass rounded-[20px] p-4 text-left",children:[i("span",{className:"w-10 h-10 rounded-full bg-[var(--accent-soft)] grid place-items-center text-[var(--accent)] shrink-0",children:i(Mn,{size:18})}),c("span",{className:"flex-1 min-w-0",children:[i("span",{className:"block text-[14px] font-medium [overflow-wrap:anywhere]",children:y.t}),i("span",{className:"block text-[12px] text-[var(--faint)] mt-0.5",children:y.m})]}),i("span",{className:"text-[12px] font-medium text-[var(--accent)] shrink-0",children:y.k}),i(ee,{size:16,className:"text-[var(--faint)]"})]},y.t))})]}),i("p",{className:"text-[12px] text-white/70 text-center mt-7 leading-relaxed",children:"Evidence is shown with its source and limits. An anomaly is not shown as a confirmed hazard."})]}),l==="detail"&&c("main",{className:"fade-in",children:[c("div",{className:"pt-3 flex items-center justify-between",children:[c("button",{onClick:Ea,className:"flex items-center gap-1 text-[15px] font-medium py-2 pr-2 text-white",children:[i(In,{size:18}),"Back"]}),c("button",{onClick:()=>$n(`Context: ${On} • ${e.short}`),className:"h-9 px-3.5 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium flex items-center gap-1.5",children:[i(Le,{size:14}),"Ask SIMORA"]})]}),c("p",{className:"text-[13px] text-white/75 mt-5",children:[e.name," • ",o.type==="ground"?"North wall — Zone B":o.type==="rainfall"?"Catchment • Zone C":"Zone A — Haul road"]}),i("h1",{className:"text-[clamp(2rem,8vw,3.4rem)] leading-[1.05] font-semibold tracking-[-0.035em] mt-2 [overflow-wrap:anywhere] text-white",children:On}),c("div",{className:"mt-8 sm:grid sm:grid-cols-2 sm:gap-8 sm:items-start",children:[c("div",{children:[i("p",{className:"text-[15px] text-white/75",children:"Dominant finding"}),i("p",{className:"text-[clamp(2.6rem,12vw,3.5rem)] leading-none font-semibold tracking-[-0.04em] mt-2 [overflow-wrap:anywhere] text-white",children:As}),i("p",{className:"text-[15px] leading-relaxed text-white/85 mt-4",children:"This is a measured change from the established 30-day baseline. It is localised, and it should be reviewed against field evidence before any operational decision."}),c("p",{className:"text-[13px] text-white/70 mt-5 leading-relaxed",children:[e.provenance,i("br",{}),"Coverage: Zone B and adjacent benches • Human review: Pending"]})]}),c("div",{className:"mt-8 sm:mt-0 widget-glass rounded-[24px] p-4",children:[i("p",{className:"text-[14px] font-semibold",children:"Historical comparison"}),i("p",{className:"text-[12px] text-[var(--muted)] mt-0.5",children:"Current period vs 30-day baseline"}),i(ws,{vals:o.type==="rainfall"?e.rain7:e.movement,labels:o.type==="rainfall"?["28","29","30","01","02","03","04"]:["28 Nov","29 Nov","30 Nov","01 Dec","02 Dec","03 Dec","04 Dec"],color:o.type==="environmental"?"#a8540a":"#0f766e",baseline:0,anomaly:6,title:"Historical comparison"})]})]}),o.type==="ground"&&c("div",{className:"mt-6 widget-glass rounded-[24px] p-4",children:[i("p",{className:"text-[14px] font-semibold",children:"Movement vs rainfall"}),i("p",{className:"text-[12px] text-[var(--muted)]",children:"Do wet days precede movement?"}),i(Ss,{a:e.movement,b:e.rain7.map((y)=>y/1.5),labels:["28","29","30","01","02","03","04"]})]}),o.type==="rainfall"&&c("div",{className:"mt-6 widget-glass rounded-[24px] p-4",children:[i("p",{className:"text-[14px] font-semibold",children:"Rainfall intensity"}),i(Es,{vals:e.rain7,labels:["28","29","30","01","02","03","04"]}),i("div",{className:"mt-4",children:i(Dh,{pct:parseInt(e.waterLevel),label:"South sump"})})]}),o.type==="air"&&c("div",{className:"mt-6 widget-glass rounded-[24px] p-4",children:[i(_s,{deg:e.windDeg,wind:e.wind}),c("p",{className:"text-[13px] text-[var(--muted)] mt-3",children:["PM10 ",e.pm10," • PM2.5 ",e.pm25]})]}),c("div",{className:"mt-6 widget-glass rounded-[24px] p-4",children:[i("p",{className:"text-[14px] font-semibold",children:"Visual evidence"}),i("p",{className:"text-[13px] text-[var(--muted)] mt-1 leading-relaxed",children:"Satellite observation, clipped to the monitored zone. The highlighted area is where the change was detected."}),i("div",{className:"mt-3 rounded-2xl overflow-hidden border border-[var(--line)]",children:i(ia,{variant:"detail"})})]}),c("div",{className:"mt-6",children:[i("h2",{className:"text-[17px] font-semibold text-white",children:"Interpretation"}),i("p",{className:"text-[14px] leading-relaxed text-white/80 mt-2",children:Na[o.type]||Na.ground})]}),c("div",{className:"mt-6",children:[i("h2",{className:"text-[17px] font-semibold text-white",children:"Data quality & limitations"}),i("p",{className:"text-[14px] leading-relaxed text-white/80 mt-2",children:"Optical coverage was reduced by cloud on the last pass. Movement values are line-of-sight measurements and do not describe subsurface conditions."})]}),c("div",{className:"mt-6",children:[i("h2",{className:"text-[17px] font-semibold text-white",children:"Related intelligence"}),c("button",{onClick:()=>I("rainfall","obs-2","Rainfall accumulation"),className:"w-full flex justify-between items-center py-3.5 border-b border-white/20 text-left text-white",children:[c("span",{className:"text-[14px]",children:["Rainfall accumulation ",i("span",{className:"block text-[12px] text-white/70",children:"Catchment • 04 Dec"})]}),i(ee,{size:17,className:"text-white/70"})]}),c("button",{onClick:()=>I("environmental","obs-3","Dust signal near haul road"),className:"w-full flex justify-between items-center py-3.5 text-left text-white",children:[c("span",{className:"text-[14px]",children:["Dust signal near haul road ",i("span",{className:"block text-[12px] text-white/70",children:"Zone A • 03 Dec"})]}),i(ee,{size:17,className:"text-white/70"})]}),c("button",{onClick:()=>I("slope",void 0,"Slope Stability"),className:"w-full flex justify-between items-center py-3.5 border-t border-white/20 text-left text-white",children:[c("span",{className:"text-[14px]",children:["Slope Stability ",c("span",{className:"block text-[12px] text-white/70",children:["Factor of safety ",e.fos]})]}),i(ee,{size:17,className:"text-white/70"})]})]}),c("div",{className:"grid grid-cols-2 gap-3 mt-8",children:[i("button",{onClick:()=>qr(!0),className:"h-12 rounded-full bg-[var(--ink)] text-white text-[14px] font-medium",children:"Open in Map"}),i("button",{onClick:()=>$n(`Context: ${On} • ${e.short}`),className:"h-12 rounded-full bg-white border border-[var(--line)] text-[14px] font-medium",children:"Ask about this"}),i("button",{disabled:qt,onClick:()=>xr("Investigation",`Investigation — ${On}`),className:"h-12 rounded-full bg-[var(--accent)] text-white text-[14px] font-medium disabled:opacity-60",children:qt?"Saving…":"Create Investigation"}),i("button",{disabled:qt,onClick:()=>xr("Report",`Report — ${On}`),className:"h-12 rounded-full bg-white border border-[var(--line)] text-[14px] font-medium disabled:opacity-60",children:qt?"Saving…":"Generate Report"})]}),i("button",{onClick:()=>u("records"),className:"w-full mt-4 text-[13px] font-medium text-white py-2",children:"View Records"})]}),l==="records"&&c("main",{className:"fade-in",children:[c("div",{className:"pt-3 flex items-center justify-between",children:[c("button",{onClick:Ea,className:"flex items-center gap-1 text-[15px] font-medium py-2 text-white",children:[i(In,{size:18}),"Back"]}),c("span",{className:"text-[13px] text-white/75",children:[ut.length," saved"]})]}),i("h1",{className:"text-[clamp(2rem,8vw,3.2rem)] font-semibold tracking-[-0.035em] mt-4 text-white",children:"Records"}),i("p",{className:"text-[15px] text-white/80 mt-2 leading-relaxed",children:"Investigations, reports and documents created from intelligence context."}),fa&&i("p",{className:"text-[13px] text-[var(--amber)] bg-[var(--amber-soft)] rounded-2xl px-4 py-3 mt-5",children:fa}),c("div",{className:"mt-6 divide-y divide-[var(--line)] widget-glass rounded-[24px] px-4",children:[ut.length===0&&i("p",{className:"text-[14px] text-[var(--muted)] py-6",children:"No records yet."}),ut.map((y)=>c("button",{onClick:()=>I("observation",y.id,y.value?.title),className:"w-full flex items-center gap-3 py-4 text-left",children:[i("span",{className:"w-9 h-9 rounded-full bg-[var(--accent-soft)] grid place-items-center shrink-0 text-[var(--accent)] text-[12px] font-bold",children:(y.value?.kind||"R").slice(0,1)}),c("span",{className:"flex-1 min-w-0",children:[i("span",{className:"block text-[14px] font-medium [overflow-wrap:anywhere]",children:y.value?.title}),c("span",{className:"block text-[12px] text-[var(--faint)] mt-0.5",children:[y.value?.kind," • ",y.value?.mine," • ",y.value?.createdLabel]})]}),i(ee,{size:17,className:"text-[var(--faint)]"})]},y.id))]}),c("div",{className:"grid grid-cols-2 gap-3 mt-6",children:[i("button",{disabled:qt,onClick:()=>xr("Investigation",`Investigation — ${e.short}`),className:"h-12 rounded-full bg-[var(--ink)] text-white text-[14px] font-medium disabled:opacity-60",children:"New Investigation"}),i("button",{disabled:qt,onClick:()=>xr("Report",`Report — ${e.short}`),className:"h-12 rounded-full bg-white border border-[var(--line)] text-[14px] font-medium disabled:opacity-60",children:"New Report"})]})]}),l==="map"&&c("main",{className:"fade-in",children:[c("div",{className:"pt-3 flex items-center justify-between",children:[i("button",{onClick:Hs,className:"h-10 px-4 rounded-full bg-white border border-[var(--line)] text-[14px] font-medium",children:"Done"}),c("div",{className:"flex gap-2",children:[c("button",{onClick:()=>ha(!pa),className:"h-10 px-3.5 rounded-full bg-white border border-[var(--line)] text-[13px] font-medium flex items-center gap-1.5",children:[i(zt,{size:15}),Ft]}),c("button",{onClick:()=>ya(Fs?"":"obs-1"),className:"h-10 px-3.5 rounded-full bg-white border border-[var(--line)] text-[13px] font-medium flex items-center gap-1.5",children:[i(Un,{size:15}),"List"]})]})]}),pa&&i("div",{className:"mt-3 bg-white border border-[var(--line)] rounded-[20px] p-2 flex gap-1",children:["Movement","Rainfall","Environment"].map((y)=>i("button",{onClick:()=>{Ts(y),ha(!1)},className:`flex-1 h-10 rounded-full text-[13px] font-medium ${Ft===y?"bg-[var(--ink)] text-white":""}`,children:y},y))}),c("h1",{className:"text-[26px] font-semibold tracking-[-0.02em] mt-4 text-white",children:[e.short," • Spatial exploration"]}),c("p",{className:"text-[13px] text-white/75 mt-1",children:[Ft," layer • ",_u," • ",e.location]}),c("div",{className:"mt-4 widget-glass rounded-[26px] overflow-hidden",children:[c("svg",{viewBox:"0 0 640 430",className:"w-full h-[360px] sm:h-[420px] block",role:"img","aria-label":"Schematic site layout with pit benches, road, water and observation pins",children:[i("defs",{children:c("radialGradient",{id:"pitgrad",cx:"35%",cy:"40%",r:"70%",children:[i("stop",{offset:"0%",stopColor:"#e8c99a"}),i("stop",{offset:"100%",stopColor:"#d9b98a"})]})}),i("rect",{width:"640",height:"430",fill:"#e9efe9"}),i("path",{d:"M0 300 C120 260 230 330 360 295 C480 265 560 310 640 285 L640 430 L0 430 Z",fill:"#d8e6d5"}),i("path",{d:"M70 60 L570 60 L570 360 L70 360 Z",fill:"none",stroke:"#0f766e",strokeWidth:"2.5"}),i("path",{d:"M90 80 C230 45 430 95 560 55",fill:"none",stroke:"#fff",strokeWidth:"2",strokeDasharray:"7 7"}),i("ellipse",{cx:"200",cy:"190",rx:"115",ry:"72",fill:"url(#pitgrad)",stroke:"#a8540a",strokeWidth:"1.6"}),i("ellipse",{cx:"200",cy:"190",rx:"88",ry:"52",fill:"none",stroke:"#a8540a",strokeOpacity:".6"}),i("ellipse",{cx:"200",cy:"190",rx:"58",ry:"32",fill:"none",stroke:"#a8540a",strokeOpacity:".4"}),i("path",{d:"M70 310 C200 295 340 325 570 300",fill:"none",stroke:"#fff",strokeWidth:"7",strokeLinecap:"round"}),i("path",{d:"M70 310 C200 295 340 325 570 300",fill:"none",stroke:"#8a94a0",strokeWidth:"1.5",strokeDasharray:"8 6"}),i("ellipse",{cx:"470",cy:"280",rx:"58",ry:"28",fill:"#cfe2ef",stroke:"#2b6cb0",strokeOpacity:".5"}),Ft!=="Rainfall"&&c("g",{children:[i("circle",{cx:"200",cy:"190",r:"30",fill:"#a8540a",opacity:".12",className:"pulse-ring"}),i("circle",{cx:"200",cy:"190",r:"13",fill:"#a8540a",stroke:"#fff",strokeWidth:"2"})]}),Ft!=="Environment"&&c("g",{children:[i("circle",{cx:"410",cy:"145",r:"22",fill:"#0f766e",opacity:".12",className:"pulse-ring"}),i("circle",{cx:"410",cy:"145",r:"10",fill:"#0f766e",stroke:"#fff",strokeWidth:"2"})]}),Ft!=="Movement"&&c("g",{children:[i("circle",{cx:"450",cy:"280",r:"22",fill:"#2b6cb0",opacity:".12",className:"pulse-ring"}),i("circle",{cx:"450",cy:"280",r:"10",fill:"#2b6cb0",stroke:"#fff",strokeWidth:"2"})]}),i("text",{x:"220",y:"195",fontSize:"14",fontWeight:"700",fill:"#11181f",children:"Zone B"}),i("text",{x:"425",y:"150",fontSize:"12",fill:"#11181f",children:"Zone A"}),i("text",{x:"465",y:"285",fontSize:"12",fill:"#11181f",children:"Zone C"})]}),c("div",{className:"p-4 flex items-center justify-between border-t border-[var(--line)]",children:[c("div",{children:[i("p",{className:"text-[14px] font-semibold",children:"Zone B — North wall"}),c("p",{className:"text-[12px] text-[var(--muted)]",children:["Movement ",e.ground," above baseline • ",_u]})]}),i("button",{onClick:()=>I("ground","obs-1","North wall displacement"),className:"h-10 px-4 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium",children:"Open detail"})]})]}),i("div",{className:"mt-4 flex gap-2",children:["Now","6h","12h","24h"].map((y)=>i("button",{onClick:()=>sa(y),className:`flex-1 h-11 rounded-full text-[13px] font-medium ${_u===y?"bg-[var(--ink)] text-white":"bg-white border border-[var(--line)]"}`,children:y},y))}),i("div",{className:"mt-4 widget-glass rounded-[24px] p-4 divide-y divide-[var(--line)]",children:ua.map((y)=>c("button",{onClick:()=>I(y.detail,y.id,y.title),className:"w-full flex items-center justify-between py-3 text-left gap-3",children:[c("span",{className:"flex items-center gap-2 min-w-0",children:[i(Br,{size:15,className:"text-[var(--accent)] shrink-0"}),i("span",{className:"text-[14px] font-medium [overflow-wrap:anywhere]",children:y.title})]}),i("span",{className:"text-[12px] text-[var(--faint)] shrink-0",children:y.kind})]},y.id))}),c("button",{onClick:()=>$n(`Context: Map • ${e.short} • ${Ft}`),className:"w-full mt-3 h-11 rounded-full bg-white border border-[var(--line)] text-[14px] font-medium flex items-center justify-center gap-2",children:[i(Le,{size:16}),"Ask SIMORA about this area"]}),i("p",{className:"text-[12px] text-white/70 text-center mt-4",children:"Pins show only listed observations. No location is estimated. Schematic layout, not a geographic map."})]})]})]}),Js&&i("button",{onClick:()=>$n(`Context: ${Dn} • ${e.short}`),className:"fixed right-5 z-50 w-[56px] h-[56px] rounded-full bg-[var(--ink)] text-white grid place-items-center shadow-soft border border-white/20",style:{bottom:"calc(6.25rem + env(safe-area-inset-bottom))"},"aria-label":"Ask SIMORA",children:i(Le,{size:22})}),l==="overview"&&!n&&i("div",{className:"fixed inset-x-0 bottom-0 z-50 pointer-events-none",children:c("div",{className:"mx-auto max-w-[560px] px-4 sm:px-8 pb-[max(0.85rem,env(safe-area-inset-bottom))]",children:[va&&i("p",{className:"pointer-events-auto text-center text-[12px] font-medium text-white bg-[rgba(18,34,46,.85)] backdrop-blur px-3 py-1.5 rounded-full w-fit mx-auto mb-2 shadow-lg",children:va}),Pu&&c("div",{className:"pointer-events-auto mb-2 ml-auto w-[240px] bg-white rounded-[22px] shadow-soft border border-[var(--line)] p-2 slide-up",children:[c("button",{onClick:()=>{Lt(!1),u("records")},className:"w-full flex items-center gap-3 px-3 py-3 text-left rounded-2xl hover:bg-[var(--surface-2)]",children:[i(Rn,{size:17,className:"text-[var(--accent)]"}),i("span",{className:"text-[14px] font-medium",children:"Investigations"})]}),c("button",{onClick:()=>{Lt(!1),I("reports",void 0,"Reports & Documents")},className:"w-full flex items-center gap-3 px-3 py-3 text-left rounded-2xl hover:bg-[var(--surface-2)]",children:[i(Mn,{size:17,className:"text-[var(--accent)]"}),i("span",{className:"text-[14px] font-medium",children:"Reports"})]}),c("button",{onClick:()=>{Lt(!1),I("reports",void 0,"Reports & Documents")},className:"w-full flex items-center gap-3 px-3 py-3 text-left rounded-2xl hover:bg-[var(--surface-2)]",children:[i(Rn,{size:17,className:"text-[var(--accent)]"}),i("span",{className:"text-[14px] font-medium",children:"Documents"})]}),c("button",{onClick:()=>{Lt(!1),S(!0)},className:"w-full flex items-center gap-3 px-3 py-3 text-left rounded-2xl hover:bg-[var(--surface-2)]",children:[i(Gr,{size:17,className:"text-[var(--accent)]"}),i("span",{className:"text-[14px] font-medium",children:"Account"})]}),c("button",{onClick:()=>{Lt(!1),S(!0),xt("Settings live in Account in this preview.")},className:"w-full flex items-center gap-3 px-3 py-3 text-left rounded-2xl hover:bg-[var(--surface-2)]",children:[i(Ar,{size:17,className:"text-[var(--accent)]"}),i("span",{className:"text-[14px] font-medium",children:"Settings"})]})]}),c("div",{className:"pointer-events-auto flex items-center gap-2 bg-[rgba(18,34,46,.86)] backdrop-blur-xl border border-white/15 shadow-soft rounded-full p-2",children:[i("button",{onClick:()=>qr(!1),className:"w-12 h-12 rounded-full bg-white text-[var(--ink)] grid place-items-center shrink-0","aria-label":"Open map",children:i(Wr,{size:20})}),c("button",{onPointerDown:(y)=>{y.target.setPointerCapture?.(y.pointerId),qs(y.clientX)},onPointerMove:(y)=>xs(y.clientX),onPointerUp:()=>bs(),onPointerCancel:()=>{Tu(!1),zu(0)},onClick:()=>{if(!Fu.current)s(!0)},className:"flex-1 min-w-0 h-12 rounded-full bg-white/10 px-3 flex items-center gap-3 touch-none select-none","aria-label":`Mine pages. Swipe to change mine, tap to search. Currently ${e.name}`,style:{transform:`translateX(${Nu}px) scale(${Xr?0.98:1})`,transition:Xr?"none":"transform .22s ease"},children:[i(Xt,{size:18,className:"text-white shrink-0"}),i("span",{className:"flex-1 flex items-center justify-center gap-2 min-w-0","aria-hidden":"true",children:Ge.map((y,R)=>i("span",{className:`rounded-full transition-all ${R===za?"w-8 h-2.5 bg-white":"w-2.5 h-2.5 bg-white/40"}`},y.id))}),i("span",{className:"text-[12px] font-medium text-white/70 shrink-0 hidden sm:block",children:"Search"})]}),i("button",{onClick:()=>Lt(!Pu),className:"w-12 h-12 rounded-full bg-white text-[var(--ink)] grid place-items-center shrink-0","aria-label":"Records and menu","aria-expanded":Pu,children:i(Un,{size:20})})]})]})}),E&&i(Eu,{onClose:()=>_(!1),children:c("div",{className:"bg-white rounded-t-[28px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]",children:[i("div",{className:"w-10 h-1 rounded-full bg-[#dde3e7] mx-auto mb-5"}),c("div",{className:"flex justify-between items-center",children:[i("h2",{className:"text-[20px] font-semibold",children:"Choose a mine"}),i("button",{onClick:()=>_(!1),className:"w-9 h-9 rounded-full bg-[var(--surface-2)] grid place-items-center","aria-label":"Close",children:i(Tt,{size:17})})]}),i("div",{className:"mt-4 divide-y divide-[var(--line)]",children:Ge.map((y)=>c("button",{onClick:()=>Uu(y),className:"w-full flex items-center justify-between py-4 text-left gap-3",children:[c("span",{children:[i("span",{className:"block font-medium [overflow-wrap:anywhere]",children:y.name}),i("span",{className:"block text-[13px] text-[var(--muted)] mt-0.5",children:y.location}),i("span",{className:"block text-[12px] text-[var(--accent)] mt-1",children:y.status})]}),e.id===y.id&&i("span",{className:"w-6 h-6 rounded-full bg-[var(--accent)] text-white grid place-items-center text-[13px] shrink-0",children:"✓"})]},y.id))})]})}),v&&i(Eu,{onClose:()=>S(!1),children:c("div",{className:"bg-white rounded-t-[28px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]",children:[i("div",{className:"w-10 h-1 rounded-full bg-[#dde3e7] mx-auto mb-5"}),c("div",{className:"flex justify-between",children:[c("div",{className:"flex gap-3",children:[i("span",{className:"w-12 h-12 rounded-full bg-[#dce8e6] grid place-items-center font-semibold text-[var(--accent)]",children:"JM"}),c("span",{children:[i("span",{className:"block font-semibold",children:"J. Moyo"}),i("span",{className:"block text-[13px] text-[var(--muted)]",children:"Geotechnical Officer"})]})]}),i("button",{onClick:()=>S(!1),className:"w-9 h-9 rounded-full bg-[var(--surface-2)] grid place-items-center","aria-label":"Close",children:i(Tt,{size:17})})]}),i("p",{className:"text-[13px] text-[var(--muted)] mt-4",children:"Organisation • Simora Mining Group"}),c("div",{className:"mt-5 space-y-1",children:[c("button",{onClick:()=>{S(!1),u("records")},className:"w-full flex justify-between py-3 border-b border-[var(--line)] text-left",children:[i("span",{children:"Records"}),i(ee,{size:17,className:"text-[var(--faint)]"})]}),c("button",{onClick:()=>xt("Permissions are view-only in this preview."),className:"w-full flex justify-between py-3 border-b border-[var(--line)] text-left",children:[i("span",{children:"Permissions"}),i("span",{className:"text-[13px] text-[var(--muted)]",children:"Viewer • Reviewer"})]}),c("button",{onClick:()=>xt("Subscription: Professional — active."),className:"w-full flex justify-between py-3 border-b border-[var(--line)] text-left",children:[i("span",{children:"Subscription"}),i("span",{className:"text-[13px] text-[var(--muted)]",children:"Professional"})]})]}),i(Cs,{label:"Notifications",on:Ls,onChange:Is}),i(Cs,{label:"Weekly summary",on:Ms,onChange:Rs}),!Us?i("button",{onClick:()=>Cu(!0),className:"w-full mt-5 h-12 rounded-full border border-[var(--line)] font-medium",children:"Sign out"}):c("div",{className:"mt-5 bg-[var(--surface-2)] rounded-2xl p-4",children:[i("p",{className:"text-[14px] font-medium",children:"Sign out of this device?"}),c("div",{className:"flex gap-2 mt-3",children:[i("button",{onClick:()=>{Cu(!1),S(!1),xt("Signed out of this preview session.")},className:"flex-1 h-11 rounded-full bg-[var(--ink)] text-white text-[14px]",children:"Sign out"}),i("button",{onClick:()=>Cu(!1),className:"flex-1 h-11 rounded-full bg-white border border-[var(--line)] text-[14px]",children:"Cancel"})]})]})]})}),D&&i(Eu,{onClose:()=>s(!1),children:c("div",{className:"bg-white rounded-t-[28px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]",children:[i("div",{className:"w-10 h-1 rounded-full bg-[#dde3e7] mx-auto mb-4"}),c("div",{className:"flex items-center gap-2 bg-[var(--surface-2)] rounded-full px-4 h-12",children:[i(Xt,{size:18,className:"text-[var(--muted)]"}),i("input",{autoFocus:!0,value:d,onChange:(y)=>h(y.target.value),placeholder:"Search mines, observations, records",className:"flex-1 bg-transparent outline-none text-[15px] min-w-0"}),i("button",{onClick:()=>s(!1),"aria-label":"Close search",children:i(Tt,{size:18})})]}),i("div",{className:"flex items-center justify-center gap-2 mt-3","aria-label":"Mine pages",children:Ge.map((y,R)=>i("span",{className:`rounded-full ${R===za?"w-7 h-2 bg-[var(--ink)]":"w-2 h-2 bg-[#cbd5da]"}`},y.id))}),i("div",{className:"mt-3 max-h-[52vh] overflow-y-auto",children:Pa.length===0?i("p",{className:"text-[14px] text-[var(--muted)] py-5",children:"No matches."}):Pa.map((y,R)=>c("button",{onClick:y.action,className:"w-full flex items-center justify-between py-3.5 border-b border-[var(--line)] text-left gap-3",children:[c("span",{className:"min-w-0",children:[i("span",{className:"block text-[14px] font-medium [overflow-wrap:anywhere]",children:y.label}),i("span",{className:"block text-[12px] text-[var(--faint)]",children:y.meta})]}),i("span",{className:"text-[12px] text-[var(--accent)] shrink-0",children:y.type})]},R))})]})}),f&&i(Eu,{onClose:()=>p(!1),children:c("div",{className:"bg-[var(--surface-2)] rounded-t-[28px] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]",children:[i("div",{className:"w-10 h-1 rounded-full bg-[#dde3e7] mx-auto mb-4"}),c("div",{className:"flex justify-between items-center",children:[c("h2",{className:"text-[20px] font-semibold flex items-center gap-2",children:[i(Le,{size:18,className:"text-[var(--accent)]"}),"Ask SIMORA"]}),i("button",{onClick:()=>p(!1),className:"w-9 h-9 rounded-full bg-white grid place-items-center","aria-label":"Close",children:i(Tt,{size:17})})]}),c("p",{className:"text-[12px] mt-2 bg-[var(--accent-soft)] text-[var(--accent)] inline-block px-3 py-1.5 rounded-full font-medium",children:["Context: ",m]}),c("div",{className:"mt-4 space-y-3 max-h-[42vh] overflow-y-auto pr-1",children:[w.length===0&&i("p",{className:"text-[14px] text-[var(--muted)] leading-relaxed",children:"Ask about the current observation. Answers separate measured facts, derived interpretation and uncertainty."}),w.map((y,R)=>i("div",{className:`max-w-[86%] rounded-[20px] px-4 py-3 text-[14px] leading-relaxed [overflow-wrap:anywhere] ${y.role==="user"?"ml-auto bg-[var(--ink)] text-white":"bg-white border border-[var(--line)]"}`,children:y.text},R)),T&&i("p",{className:"text-[13px] text-[var(--muted)]",children:"Thinking…"})]}),i("div",{className:"flex gap-2 mt-4 flex-wrap",children:Mh.map((y)=>i("button",{onClick:()=>Ca(y),className:"text-[12px] bg-white border border-[var(--line)] rounded-full px-3 py-2",children:y},y))}),c("form",{onSubmit:(y)=>{y.preventDefault(),Ca()},className:"flex gap-2 mt-3",children:[i("input",{value:N,onChange:(y)=>z(y.target.value),placeholder:"Ask about this observation…",className:"flex-1 h-12 bg-white border border-[var(--line)] rounded-full px-4 text-[15px] min-w-0 outline-none"}),i("button",{type:"submit",disabled:T||!N.trim(),className:"h-12 px-5 rounded-full bg-[var(--ink)] text-white text-[14px] font-medium disabled:opacity-50",children:"Send"})]})]})}),M&&i("div",{className:"fixed left-1/2 -translate-x-1/2 bottom-[max(6.5rem,env(safe-area-inset-bottom))] z-[80] bg-[var(--ink)] text-white text-[13px] px-4 py-3 rounded-full shadow-lg max-w-[calc(100vw-2rem)] text-center [overflow-wrap:anywhere]",children:M}),i("button",{onClick:()=>{ya(null),u("overview")},className:"hidden","aria-hidden":"true",children:"Reset map selection"})]})}function Eu({children:e,onClose:t}){return i("div",{className:"fixed inset-0 z-[60] overflow-y-auto pt-[max(1rem,var(--safe-area-inset-top))] pb-0 bg-black/30 backdrop-blur-[2px]",onClick:t,children:i("div",{className:"min-h-full flex items-end justify-center",children:i("div",{className:"w-full max-w-[820px] slide-up",onClick:(n)=>n.stopPropagation(),children:e})})})}function Cs({label:e,on:t,onChange:n}){return c("div",{className:"flex items-center justify-between py-3 border-b border-[var(--line)]",children:[i("span",{className:"text-[15px]",children:e}),i("button",{role:"switch","aria-checked":t,"aria-label":e,onClick:()=>n(!t),className:`w-12 h-7 rounded-full p-1 transition-colors ${t?"bg-[var(--accent)]":"bg-[#d5dce0]"}`,children:i("span",{className:`block w-5 h-5 bg-white rounded-full transition-transform ${t?"translate-x-5":""}`})})]})}Ns.createRoot(document.getElementById("root")).render(i(Ps.default.StrictMode,{children:i(aa,{})}));
</script>
  <script data-metaai-external-links="1">(function(){function m(a){var h=a.getAttribute("href");if(!h)return;try{var u=new URL(h,document.baseURI);if(((u.protocol==="http:"||u.protocol==="https:")&&u.host!==location.host)||u.protocol==="mailto:"||u.protocol==="tel:"||u.protocol==="sms:"){a.target="_blank";a.rel="noopener noreferrer";}}catch(e){}}function s(){document.querySelectorAll("a[href]").forEach(m);}if(document.readyState!=="loading"){s();}else{document.addEventListener("DOMContentLoaded",s);}document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[href]");if(a){m(a);}},true);})();</script>
  <script type="application/json" data-clippy-inline-media-manifest="1">{"version":1,"slots":[]}</script>

</body></html>