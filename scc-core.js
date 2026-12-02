/* scc-core.js: the logic shared by the exercise (index.html) and the batch
   grader (grade.html), so both build the same graph, replay the same steps,
   check the same seal and give the same grade. Exposes window.SCC.          */
(function (root) {
'use strict';

/* ================= seeded randomness ================= */
function hashStr(str) {               // cyrb53 -> 32-bit seed
  var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (var i = 0; i < str.length; i++) {
    var ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 ^ h1) >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rnd) {
  for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
  return arr;
}

/* ================= graph generation =================
   Plant components in a topological order: each multi-vertex component gets a
   cycle through its members plus a few extra internal edges; edges between
   components only go forward in the order, so the planted sets are exactly
   the SCCs. Labels are shuffled so components are not numbered together.   */
function generate(seedStr, n) {
  var rnd = mulberry32(hashStr('scc|' + seedStr + '|' + n));
  var sizes = [], left = n;
  while (left > 0) {
    var r = rnd(), s = r < .2 ? 1 : r < .42 ? 2 : r < .72 ? 3 : r < .9 ? 4 : 5;
    s = Math.min(s, left);
    if (s === 1 && sizes.filter(function (x) { return x === 1; }).length >= Math.max(1, Math.floor(n / 4))) s = Math.min(2, left);
    sizes.push(s); left -= s;
  }
  if (sizes.every(function (x) { return x === 1; }) && n >= 3) sizes = [3].concat(sizes.slice(3));
  var labels = shuffle(Array.from({ length: n }, function (_, i) { return i; }), rnd);
  var comps = [], k = 0;
  sizes.forEach(function (sz) { comps.push(labels.slice(k, k + sz)); k += sz; });
  shuffle(comps, rnd);                                  // topological order of components

  var edges = new Set();
  function add(u, v) { if (u !== v) edges.add(u + '>' + v); }
  comps.forEach(function (c) {
    if (c.length < 2) return;
    var cyc = shuffle(c.slice(), rnd);
    for (var i = 0; i < cyc.length; i++) add(cyc[i], cyc[(i + 1) % cyc.length]);
    if (c.length >= 3) c.forEach(function (u) { c.forEach(function (v) { if (u !== v && rnd() < .18) add(u, v); }); });
  });
  function pick(c) { return c[Math.floor(rnd() * c.length)]; }
  for (var j = 1; j < comps.length; j++) {               // keep it weakly connected
    var i0 = Math.floor(rnd() * j);
    if (rnd() < .5) add(pick(comps[i0]), pick(comps[j]));
    else { add(pick(comps[Math.max(0, j - 1)]), pick(comps[j])); }
  }
  var extra = Math.round(n * .45);                       // forward "decoy" edges
  for (var e = 0; e < extra * 3 && extra > 0; e++) {
    var a = Math.floor(rnd() * comps.length), b = Math.floor(rnd() * comps.length);
    if (a === b) continue;
    if (a > b) { var t = a; a = b; b = t; }
    var before = edges.size; add(pick(comps[a]), pick(comps[b]));
    if (edges.size > before) extra--;
  }
  var list = Array.from(edges).map(function (s) { var p = s.split('>'); return [+p[0], +p[1]]; });
  list.sort(function (x, y) { return x[0] - y[0] || x[1] - y[1]; });
  return { n: n, edges: list, pos: layout(n, list, rnd) };
}

function layout(n, edges, rnd) {
  var W = 600, H = 520, P = [];
  for (var i = 0; i < n; i++) { var a = 2 * Math.PI * i / n + rnd() * .3; P.push({ x: W / 2 + 180 * Math.cos(a), y: H / 2 + 170 * Math.sin(a) }); }
  shuffle(P, rnd);
  var kk = Math.sqrt(W * H / n) * .62, temp = 60;
  for (var it = 0; it < 400; it++) {
    var D = P.map(function () { return { x: 0, y: 0 }; });
    for (var u = 0; u < n; u++) for (var v = u + 1; v < n; v++) {
      var dx = P[u].x - P[v].x, dy = P[u].y - P[v].y, d = Math.max(1, Math.hypot(dx, dy)), f = kk * kk / d;
      D[u].x += dx / d * f; D[u].y += dy / d * f; D[v].x -= dx / d * f; D[v].y -= dy / d * f;
    }
    edges.forEach(function (e) {
      var u = e[0], v = e[1], dx = P[u].x - P[v].x, dy = P[u].y - P[v].y, d = Math.max(1, Math.hypot(dx, dy)), f = d * d / kk;
      D[u].x -= dx / d * f; D[u].y -= dy / d * f; D[v].x += dx / d * f; D[v].y += dy / d * f;
    });
    for (var w = 0; w < n; w++) {
      D[w].x += (W / 2 - P[w].x) * .02 * kk / 10; D[w].y += (H / 2 - P[w].y) * .02 * kk / 10;
      var dl = Math.max(1e-6, Math.hypot(D[w].x, D[w].y)), m = Math.min(dl, temp);
      P[w].x += D[w].x / dl * m; P[w].y += D[w].y / dl * m;
    }
    temp = Math.max(1.5, temp * .985);
  }
  var xs = P.map(function (p) { return p.x; }), ys = P.map(function (p) { return p.y; });
  var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
  // fill the box; allow up to 1.6x stretch in one axis so tall/flat layouts use the space
  var M = 40, sx = (W - 2 * M) / Math.max(1, x1 - x0), sy = (H - 2 * M) / Math.max(1, y1 - y0);
  sx = Math.min(sx, sy * 1.6); sy = Math.min(sy, sx * 1.6);
  return P.map(function (p) { return { x: M + (p.x - x0) * sx + ((W - 2 * M) - (x1 - x0) * sx) / 2, y: M + (p.y - y0) * sy + ((H - 2 * M) - (y1 - y0) * sy) / 2 }; });
}

/* ================= SCCs (Tarjan) + reachability ================= */
function sccs(G) {
  var adj = adjOf(G), idx = 0, st = [], on = [], ix = [], low = [], out = [];
  for (var i = 0; i < G.n; i++) ix[i] = -1;
  function dfs(u) {
    ix[u] = low[u] = idx++; st.push(u); on[u] = true;
    adj[u].forEach(function (v) {
      if (ix[v] < 0) { dfs(v); low[u] = Math.min(low[u], low[v]); }
      else if (on[v]) low[u] = Math.min(low[u], ix[v]);
    });
    if (low[u] === ix[u]) { var c = [], w; do { w = st.pop(); on[w] = false; c.push(w); } while (w !== u); out.push(c.sort(num)); }
  }
  for (var s = 0; s < G.n; s++) if (ix[s] < 0) dfs(s);
  return out.sort(function (a, b) { return a[0] - b[0]; });
}
function adjOf(G) { var adj = Array.from({ length: G.n }, function () { return []; }); G.edges.forEach(function (e) { adj[e[0]].push(e[1]); }); return adj; }
function reach(G) {
  var adj = adjOf(G);
  return adj.map(function (_, s) {
    var seen = new Array(G.n).fill(false), q = [s]; seen[s] = true;
    while (q.length) { var u = q.shift(); adj[u].forEach(function (v) { if (!seen[v]) { seen[v] = true; q.push(v); } }); }
    return seen;
  });
}
function num(a, b) { return a - b; }

/* ================= answer state as an action log =================
   ops:  n ids        new group from ids
         m g ids      move ids to group g (g = -1: unassigned)
         d g          dissolve group g
         r            start over
         u            undo previous op
   Encoded as <seconds since previous><op><payload>, joined by "_":
     4n3.5.7   12m0:2   3mx:5   7d1   2r   1u                                  */
function emptyState(n) { return { assign: new Array(n).fill(-1), order: [], next: 0 }; }
function cloneState(s) { return { assign: s.assign.slice(), order: s.order.slice(), next: s.next }; }
function applyOp(s, op) {
  var t = cloneState(s);
  if (op.op === 'n') { var g = t.next++; t.order.push(g); op.ids.forEach(function (v) { t.assign[v] = g; }); }
  else if (op.op === 'm') { op.ids.forEach(function (v) { t.assign[v] = op.g; }); if (op.g >= 0 && t.order.indexOf(op.g) < 0) t.order.push(op.g); }
  else if (op.op === 'd') { t.assign = t.assign.map(function (x) { return x === op.g ? -1 : x; }); }
  else if (op.op === 'r') { t.assign.fill(-1); }
  t.order = t.order.filter(function (g) { return t.assign.indexOf(g) >= 0; });   // empty groups vanish
  return t;
}
function replay(n, ops) {             // states[k] = after first k ops
  var states = [emptyState(n)], stack = [];
  ops.forEach(function (op) {
    var cur = states[states.length - 1];
    if (op.op === 'u') { states.push(stack.length ? stack.pop() : cur); }
    else { stack.push(cur); states.push(applyOp(cur, op)); }
  });
  return states;
}
function encodeOps(ops) {
  return ops.map(function (o) {
    var p = o.op === 'n' ? o.ids.join('.') : o.op === 'm' ? (o.g < 0 ? 'x' : o.g) + ':' + o.ids.join('.') : o.op === 'd' ? String(o.g) : '';
    return o.dt + o.op + p;
  }).join('_');
}
function decodeOps(str, n) {
  if (!str) return [];
  var ids = function (s) { return s.split('.').filter(Boolean).map(Number).filter(function (v) { return v >= 0 && v < n; }); };
  return str.split('_').map(function (tok) {
    var m = /^(\d+)([nmdru])(.*)$/.exec(tok); if (!m) return null;
    var o = { dt: +m[1], op: m[2] };
    if (o.op === 'n') o.ids = ids(m[3]);
    else if (o.op === 'm') { var q = m[3].split(':'); o.g = q[0] === 'x' ? -1 : +q[0]; o.ids = ids(q[1] || ''); }
    else if (o.op === 'd') o.g = +m[3];
    return o;
  }).filter(Boolean);
}

/* ================= links =================
   #s=<seed>&n=<vertices>[&lock=1][&per=1][&name=..][&p=1][&at=<ms base36>][&a=<ops>][&z=<seal>]
   lock=1  exam mode: no new graph / size / check / answer
   per=1   each student's graph is seeded by seed + their name
   p=1     playback (a submitted answer)                                     */
function readHash(src) {
  var h = String(src || '').replace(/^[^#]*#/, '').replace(/^#/, ''), out = {};
  h.split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); var k = i < 0 ? kv : kv.slice(0, i); var v = i < 0 ? '' : kv.slice(i + 1); try { out[k] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { out[k] = v; } });
  return out;
}
function clampN(n) { return Math.max(3, Math.min(16, parseInt(n, 10) || 8)); }
/* per=1: each student gets their own graph. New links carry a random code r
   (assigned by the page on first open, kept in the link and saved work);
   older links without r seeded the graph from the student's name.          */
function graphSeedOf(q) {
  if (!q.per) return q.s;
  return q.r ? q.s + '/' + q.r : q.s + '/' + (q.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/* Seal: a keyed checksum over every field of the link (graph, name, each step
   and its timing, submit time). Hand-edited links fail it. It only keeps
   honest people honest: the key is in this file, so it can be forged by
   someone who reads the code.                                              */
var SEALED = ['s', 'n', 'lock', 'per', 'name', 'p', 'at', 'a'];
var _k = [108,105,105,60,105,106,105,111,63,57,59,105,57,106,106,60,109,56,104,98,109,60,62,60].map(function (c) { return String.fromCharCode(c ^ 0x5a); }).join('');
function seal(q) {
  var str = SEALED.map(function (k) { return k + '=' + (q[k] === undefined || q[k] === null ? '' : String(q[k])); }).join('&') +
            (q.r ? '&r=' + q.r : '') +      // r and t0 added later; appended only when present
            (q.t0 ? '&t0=' + q.t0 : '');    // so older links keep their valid seals
  var a = hashStr(_k + '|' + str), b = hashStr(str + '|' + _k + '|' + a);
  return a.toString(36).padStart(7, '0') + b.toString(36).padStart(7, '0');
}
function sealOk(q) { return !q.a && !q.p ? true : q.z === seal(q); }
/* ================= instructor key (hash only; key itself not in source) ================= */
var KEY_HASH = '2452ae6f6e5af04e4fbda87f2b2dad6d2d00b047eb0a7ca1337ee8281df67d86';
async function sha256(s) {
  var b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
}

/* ================= grading =================
   An SCC counts only when a group equals it exactly. Each wrong group gets a
   reason: 'mix' (two members with no path u -> w) or 'incomplete' (a proper
   subset of one SCC; `missing` lists the rest).                             */
function gradeState(G, TRUE, REACH, s) {
  var groups = s.order.map(function (g) { var m = []; for (var v = 0; v < G.n; v++) if (s.assign[v] === g) m.push(v); return { g: g, m: m }; });
  var key = function (a) { return a.join(','); }, trueKeys = new Set(TRUE.map(key));
  var unassigned = []; for (var v = 0; v < G.n; v++) if (s.assign[v] < 0) unassigned.push(v);
  groups.forEach(function (x) {
    if (trueKeys.has(key(x.m))) { x.verdict = 'ok'; return; }
    for (var i = 0; i < x.m.length; i++) for (var j = 0; j < x.m.length; j++) {
      var u = x.m[i], w = x.m[j];
      if (u !== w && !REACH[u][w]) { x.verdict = 'mix'; x.u = u; x.w = w; return; }
    }
    var whole = TRUE.find(function (c) { return c.indexOf(x.m[0]) >= 0; });
    x.verdict = 'incomplete'; x.missing = whole.filter(function (v) { return x.m.indexOf(v) < 0; });
  });
  var correct = groups.filter(function (x) { return x.verdict === 'ok'; }).length;
  return { correct: correct, total: TRUE.length, perfect: correct === TRUE.length && groups.length === TRUE.length, groups: groups, unassigned: unassigned };
}

/* at / t0 are millisecond timestamps in base 36. t0 = when this answer was
   first opened (kept through reloads), at = when the submit link was made.  */
function toDate(b36) { if (!b36) return null; var d = new Date(parseInt(b36, 36)); return isNaN(d) ? null : d; }

/* Everything about one link, for playback and the grader. */
function analyze(link) {
  var q = readHash(link), n = clampN(q.n);
  var G = generate(graphSeedOf(q), n), TRUE = sccs(G), REACH = reach(G);
  var ops = decodeOps(q.a, n), states = replay(n, ops), fin = states[states.length - 1];
  return { q: q, n: n, G: G, TRUE: TRUE, REACH: REACH, ops: ops, states: states, final: fin,
           sealOk: sealOk(Object.assign({}, q, { n: String(n) })), grade: gradeState(G, TRUE, REACH, fin),
           seconds: ops.reduce(function (t, o) { return t + o.dt; }, 0), submitted: toDate(q.at), started: toDate(q.t0),
           total: q.t0 && q.at ? Math.max(0, Math.round((parseInt(q.at, 36) - parseInt(q.t0, 36)) / 1000)) : null };
}

root.SCC = { hashStr: hashStr, mulberry32: mulberry32, shuffle: shuffle, generate: generate, sccs: sccs, reach: reach,
  emptyState: emptyState, applyOp: applyOp, replay: replay, encodeOps: encodeOps, decodeOps: decodeOps,
  readHash: readHash, clampN: clampN, graphSeedOf: graphSeedOf, SEALED: SEALED, seal: seal, sealOk: sealOk,
  toDate: toDate, KEY_HASH: KEY_HASH, sha256: sha256, gradeState: gradeState, analyze: analyze };
})(typeof window !== 'undefined' ? window : global);
