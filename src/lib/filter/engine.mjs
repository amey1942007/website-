/** AC nodal analysis for the filter-design PS. Units are ohms, farads, henries, Hz. */

const C0 = { re: 0, im: 0 };

function cadd(a, b) {
  return { re: a.re + b.re, im: a.im + b.im };
}
function csub(a, b) {
  return { re: a.re - b.re, im: a.im - b.im };
}
function cmul(a, b) {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}
function cdiv(a, b) {
  const d = b.re * b.re + b.im * b.im;
  if (d < 1e-30) return null;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
}
function mag(a) {
  return Math.hypot(a.re, a.im);
}

function solve(matrix, vector) {
  const n = vector.length;
  const A = matrix.map((row) => row.map((v) => ({ re: v.re, im: v.im })));
  const b = vector.map((v) => ({ re: v.re, im: v.im }));
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    let best = mag(A[col][col]);
    for (let r = col + 1; r < n; r += 1) {
      const m = mag(A[r][col]);
      if (m > best) {
        best = m;
        pivot = r;
      }
    }
    if (best < 1e-14) return null;
    if (pivot !== col) {
      const tmp = A[col];
      A[col] = A[pivot];
      A[pivot] = tmp;
      const tb = b[col];
      b[col] = b[pivot];
      b[pivot] = tb;
    }
    const div = A[col][col];
    for (let c = col; c < n; c += 1) {
      const next = cdiv(A[col][c], div);
      if (!next) return null;
      A[col][c] = next;
    }
    const nb = cdiv(b[col], div);
    if (!nb) return null;
    b[col] = nb;
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const factor = A[r][col];
      if (mag(factor) < 1e-18) continue;
      for (let c = col; c < n; c += 1) {
        A[r][c] = csub(A[r][c], cmul(factor, A[col][c]));
      }
      b[r] = csub(b[r], cmul(factor, b[col]));
    }
  }
  return b;
}

function zeros(n) {
  return Array.from({ length: n }, () => Array.from({ length: n }, () => ({ re: 0, im: 0 })));
}
function zeroVec(n) {
  return Array.from({ length: n }, () => ({ re: 0, im: 0 }));
}

function compile(circuit) {
  const nodes = circuit.nodes || [];
  const edges = circuit.edges || [];
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const vins = nodes.filter((node) => node.kind === "VIN");
  const vouts = nodes.filter((node) => node.kind === "VOUT");
  const grounds = nodes.filter((node) => node.kind === "GND");
  const opamps = nodes.filter((node) => node.kind === "OPAMP");
  if (vins.length !== 1) return { error: "Add exactly one input source." };
  if (vouts.length !== 1) return { error: "Add exactly one output probe." };
  if (grounds.length < 1) return { error: "Add a ground and connect the return path." };

  const ports = [];
  function addPorts(node, names) {
    names.forEach((name) => ports.push(`${node.id}:${name}`));
  }
  nodes.forEach((node) => {
    if (node.kind === "R" || node.kind === "C" || node.kind === "L") addPorts(node, ["a", "b"]);
    else if (node.kind === "OPAMP") addPorts(node, ["inp", "inn", "out"]);
    else if (node.kind === "VIN") addPorts(node, ["hot"]);
    else if (node.kind === "VOUT") addPorts(node, ["probe"]);
    else if (node.kind === "GND") addPorts(node, ["gnd"]);
  });

  const parent = new Map(ports.map((port) => [port, port]));
  function find(port) {
    let root = port;
    while (parent.get(root) !== root) root = parent.get(root);
    let cursor = port;
    while (parent.get(cursor) !== root) {
      const next = parent.get(cursor);
      parent.set(cursor, root);
      cursor = next;
    }
    return root;
  }
  function union(a, b) {
    if (!parent.has(a) || !parent.has(b)) return;
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  }
  edges.forEach((edge) => {
    union(`${edge.source}:${edge.sourceHandle}`, `${edge.target}:${edge.targetHandle}`);
  });

  const groundRoots = new Set();
  grounds.forEach((node) => groundRoots.add(find(`${node.id}:gnd`)));
  const index = new Map();
  let next = 1;
  ports.forEach((port) => {
    const root = find(port);
    if (groundRoots.has(root)) {
      index.set(root, 0);
      return;
    }
    if (!index.has(root)) {
      index.set(root, next);
      next += 1;
    }
  });
  function ei(nodeId, handle) {
    return index.get(find(`${nodeId}:${handle}`)) ?? 0;
  }

  for (const amp of opamps) {
    for (const handle of ["inp", "inn", "out"]) {
      const wired = edges.some(
        (edge) =>
          (edge.source === amp.id && edge.sourceHandle === handle) ||
          (edge.target === amp.id && edge.targetHandle === handle),
      );
      if (!wired) return { error: "Wire both op-amp inputs and the output." };
    }
  }

  const vinNode = ei(vins[0].id, "hot");
  const voutNode = ei(vouts[0].id, "probe");
  if (vinNode === 0) return { error: "The input source is shorted to ground." };
  const ng = next - 1;
  const sources = [{ type: "vin" }, ...opamps.map((amp) => ({ type: "op", amp }))];
  const n = ng + sources.length;
  if (n < 1 || n > 48) return { error: "This circuit is too large to simulate." };

  return { byId, nodes, ei, ng, n, sources, vinNode, voutNode };
}

function addY(A, a, b, y) {
  if (a > 0) A[a - 1][a - 1] = cadd(A[a - 1][a - 1], y);
  if (b > 0) A[b - 1][b - 1] = cadd(A[b - 1][b - 1], y);
  if (a > 0 && b > 0) {
    A[a - 1][b - 1] = csub(A[a - 1][b - 1], y);
    A[b - 1][a - 1] = csub(A[b - 1][a - 1], y);
  }
}

/** H(f) = Vprobe / 1V. Returns { re, im } or { error }. */
export function responseAt(circuit, frequencyHz) {
  const model = compile(circuit);
  if (model.error) return { error: model.error };
  const w = 2 * Math.PI * Math.max(frequencyHz, 0);
  const A = zeros(model.n);
  const b = zeroVec(model.n);

  for (const node of model.nodes) {
    if (node.kind === "R") {
      const r = Number(node.value);
      if (!(r > 0)) return { error: "Resistors need a value above 0." };
      addY(A, model.ei(node.id, "a"), model.ei(node.id, "b"), { re: 1 / r, im: 0 });
    } else if (node.kind === "C") {
      const c = Number(node.value);
      if (!(c >= 0)) return { error: "Capacitors need a value of 0 or more." };
      const y = w === 0 || c === 0 ? C0 : { re: 0, im: w * c };
      addY(A, model.ei(node.id, "a"), model.ei(node.id, "b"), y);
    } else if (node.kind === "L") {
      const l = Number(node.value);
      if (!(l > 0)) return { error: "Inductors need a value above 0." };
      const y = w < 1e-6 ? { re: 1e6, im: 0 } : { re: 0, im: -1 / (w * l) };
      addY(A, model.ei(node.id, "a"), model.ei(node.id, "b"), y);
    }
  }

  model.sources.forEach((source, s) => {
    const k = model.ng + s;
    if (source.type === "vin") {
      A[model.vinNode - 1][k] = cadd(A[model.vinNode - 1][k], { re: 1, im: 0 });
      A[k][model.vinNode - 1] = cadd(A[k][model.vinNode - 1], { re: 1, im: 0 });
      b[k] = { re: 1, im: 0 };
      return;
    }
    const out = model.ei(source.amp.id, "out");
    const inp = model.ei(source.amp.id, "inp");
    const inn = model.ei(source.amp.id, "inn");
    if (out === 0) return;
    const gain = Number(source.amp.value) > 0 ? Number(source.amp.value) : 1e5;
    A[out - 1][k] = cadd(A[out - 1][k], { re: 1, im: 0 });
    A[k][out - 1] = cadd(A[k][out - 1], { re: 1, im: 0 });
    if (inp > 0) A[k][inp - 1] = csub(A[k][inp - 1], { re: gain, im: 0 });
    if (inn > 0) A[k][inn - 1] = cadd(A[k][inn - 1], { re: gain, im: 0 });
  });

  const solved = solve(A, b);
  if (!solved) return { error: "The circuit could not be solved. Check for a floating node or a short." };
  if (model.voutNode === 0) return { re: 0, im: 0 };
  return { re: solved[model.voutNode - 1].re, im: solved[model.voutNode - 1].im };
}

function fft(input, invert) {
  const n = input.length;
  const a = input.map((v) => ({ re: v.re, im: v.im }));
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((2 * Math.PI) / len) * (invert ? -1 : 1);
    const wlen = { re: Math.cos(ang), im: Math.sin(ang) };
    for (let i = 0; i < n; i += len) {
      let w = { re: 1, im: 0 };
      for (let j = 0; j < len / 2; j += 1) {
        const u = a[i + j];
        const v = cmul(a[i + j + len / 2], w);
        a[i + j] = cadd(u, v);
        a[i + j + len / 2] = csub(u, v);
        w = cmul(w, wlen);
      }
    }
  }
  if (invert) {
    for (let i = 0; i < n; i += 1) {
      a[i].re /= n;
      a[i].im /= n;
    }
  }
  return a;
}

export function makeSignal(level) {
  const n = Math.round(level.sampleRate * level.seconds);
  const samples = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    let s = 0;
    for (const tone of level.tones) {
      s += tone.amp * Math.sin((2 * Math.PI * tone.freq * i) / level.sampleRate);
    }
    samples[i] = s;
  }
  return samples;
}

export function applyCircuit(circuit, level) {
  const input = makeSignal(level);
  const n = input.length;
  const spectrum = fft(
    Array.from(input, (sample) => ({ re: sample, im: 0 })),
    false,
  );
  const outputSpec = spectrum.map((bin) => ({ re: bin.re, im: bin.im }));
  const cache = new Map();
  function hAt(freq) {
    const key = freq.toFixed(5);
    if (cache.has(key)) return cache.get(key);
    const h = responseAt(circuit, freq);
    cache.set(key, h);
    return h;
  }
  for (let k = 0; k <= n / 2; k += 1) {
    const freq = (k * level.sampleRate) / n;
    const h = hAt(freq);
    if (h.error) return { error: h.error };
    outputSpec[k] = cmul(spectrum[k], h);
    if (k > 0 && k < n / 2) {
      outputSpec[n - k] = { re: outputSpec[k].re, im: -outputSpec[k].im };
    }
  }
  const time = fft(outputSpec, true).map((v) => v.re);
  const checks = [];
  for (const check of level.checks) {
    const bin = Math.round((check.freq * n) / level.sampleRate);
    const inMag = mag(spectrum[bin]);
    const outMag = mag(outputSpec[bin]);
    const ratio = inMag < 1e-9 ? 0 : outMag / inMag;
    checks.push({ freq: check.freq, ratio, inMag, outMag });
  }
  let pass = true;
  const notes = [];
  for (let i = 0; i < level.checks.length; i += 1) {
    const check = level.checks[i];
    const row = checks[i];
    if (check.minRatio != null && row.ratio + 1e-6 < check.minRatio) {
      pass = false;
      notes.push(`${check.freq} Hz is attenuated too much`);
    }
    if (check.maxRatio != null && row.ratio - 1e-6 > check.maxRatio) {
      pass = false;
      notes.push(`${check.freq} Hz is still too strong`);
    }
    if (check.maxRatioTo) {
      const other = checks.find((item) => item.freq === check.maxRatioTo.freq);
      const rel = other && other.ratio > 1e-9 ? row.ratio / other.ratio : Infinity;
      if (rel > check.maxRatioTo.max) {
        pass = false;
        notes.push(`${check.freq} Hz is not rejected steeply enough against ${check.maxRatioTo.freq} Hz`);
      }
    }
  }
  return {
    input: Array.from(input),
    output: time,
    checks,
    pass,
    notes,
  };
}

export function spectrumPairs(samples, sampleRate, bins) {
  const n = samples.length;
  const spec = fft(
    samples.map((sample) => ({ re: sample, im: 0 })),
    false,
  );
  const points = [];
  const nyquist = sampleRate / 2;
  for (let i = 0; i < bins; i += 1) {
    const freq = (nyquist * i) / (bins - 1);
    const k = Math.round((freq * n) / sampleRate);
    const clamped = Math.max(0, Math.min(n / 2, k));
    points.push({ freq, mag: mag(spec[clamped]) });
  }
  return points;
}
