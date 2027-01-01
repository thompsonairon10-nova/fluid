import { execFileSync } from 'node:child_process';
import { readdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

export function compile() {
  const dir = mkdtempSync(join(tmpdir(), 'nova-fluid-'));
  try {
    const out = join(dir, 'fluid.wasm');
    execFileSync('rustc', ['--edition=2021', '--target=wasm32-unknown-unknown',
      '--crate-type=cdylib', '-Cpanic=abort', '-Copt-level=3', '-Cstrip=symbols',
      fileURLToPath(new URL('../native/fluid.rs', import.meta.url)), '-o', out]);
    return readFileSync(out);
  } finally { rmSync(dir, {recursive:true, force:true}); }
}

export function bridge(base64) {
  try {
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    const wasm = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
    const data = new Float32Array(wasm.memory.buffer, wasm.frame(), 16384);
    let disabled = false;
    return {
      velocity(p, old, dt, v) {
        if (disabled || p.length > 8192 || old.length !== p.length || v.length !== p.length) return false;
        try {
          data.set(p);
          data.set(old, p.length);
          if (!wasm.velocities(p.length, dt)) return false;
          v.set(data.subarray(0, p.length));
          return true;
        } catch {
          disabled = true;
          return false;
        }
      },
      energy(samples) {
        if (disabled || !(samples instanceof Float32Array) || samples.length > 8192) return null;
        try {
          data.set(samples);
          return wasm.energy(samples.length);
        } catch {
          disabled = true;
          return null;
        }
      }
    };
  } catch { return null; }
}

export function integrate(html, bytes) {
  function edit(a,b) {
    if (html.split(a).length !== 2) throw Error('Unexpected renderer marker '+a);
    html = html.replace(a, () => b);
  }
  edit('var PowersWater=', 'const fluidRust=('+bridge.toString()+')("'+bytes.toString('base64')+'");\nvar PowersWater=');
  const step='for(let a=0;a<p.length;a++)v[a]=clamp((p[a]-old[a])/dt,-3.5,3.5);';
  edit(step,'if(!fluidRust?.velocity(p,old,dt,v)) '+step);
  edit('let energy=0;\n for(const sample of samples)energy+=sample*sample;',
    'let energy=fluidRust?.energy(samples);if(energy==null){energy=0;for(const sample of samples)energy+=sample*sample;}');
  edit('let sum=0;for(const v of samples)sum+=v*v;',
    'let sum=fluidRust?.energy(samples);if(sum==null){sum=0;for(const v of samples)sum+=v*v;}');
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m =>
    "'sha256-"+createHash('sha256').update(m[1]).digest('base64')+"'");
  if (!hashes.length) throw Error('Missing inline renderer');
  return html.replace(/script-src [^;]+;/, "script-src 'wasm-unsafe-eval' "+hashes.join(' ')+";");
}

export function prepareRenderer(base, mode = process.env.NOVA_RUST_FLUID ?? 'auto') {
  if (mode === '0') return base;
  if (!['auto','1'].includes(mode)) throw Error('Invalid NOVA_RUST_FLUID');
  if (mode === 'auto') {
    try {
      const dir = execFileSync('rustc',['--print','target-libdir','--target','wasm32-unknown-unknown'],{encoding:'utf8'}).trim();
      if (!readdirSync(dir).some(f => /^libcore-.*\.rlib$/.test(f))) throw Error('Missing wasm target');
    } catch {
      console.warn('Rust wasm target unavailable. Keeping the verified JavaScript renderer.');
      return base;
    }
  }
  const data = integrate(base.data, compile());
  const digest = createHash('sha256').update(data).digest('hex');
  if (digest !== '8513a4771971238bea0a21ddb1538f608336389f4dc23c5053ca50c006c80156') {
    if (mode === '1') throw Error('Rust renderer checksum mismatch. Check rustc version.');
    console.warn('Unrecognized Rust renderer output. Keeping the verified JS renderer.');
    return base;
  }
  return {data, digest};
}
