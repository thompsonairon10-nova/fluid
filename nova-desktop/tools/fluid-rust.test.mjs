import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { verifyPackagedRenderer } from './build-contract.mjs';
import { prepareRenderer, bridge } from './fluid-rust.mjs';

const base = await verifyPackagedRenderer('build/web/index.html');
assert.equal(prepareRenderer(base,'0'),base);
const {data} = prepareRenderer(base,'1');
const script = data.match(/<script>([\s\S]*?)<\/script>/)[1];
new Function(script);
assert.ok(data.includes("script-src 'wasm-unsafe-eval' 'sha256-"+createHash('sha256').update(script).digest('base64')+"'"));
const rust = new Function(script.slice(0,script.indexOf('var PowersWater='))+'return fluidRust')();
assert.ok(rust);
assert.equal(bridge('invalid'),null);
const samples=Float32Array.from({length:1024},(_,i)=>Math.sin(i*.125));
assert.equal(rust.energy(samples),samples.reduce((a,v)=>a+v*v,0));
assert.equal(rust.energy(new Float32Array(8193)),null);
assert.equal(script.match(/fluidRust\?\.energy\(samples\)/g).length,2);
const start=script.indexOf('const {ParticleFluid}=');
const end=script.indexOf('return {ParticleFluid}})();',start);
assert.ok(start>0 && end>start);
const create=new Function('fluidRust',script.slice(start,end+'return {ParticleFluid}})();'.length)+'return ParticleFluid');
for(const basin of [false,true]) {
  const a=new (create(rust))({basin}), b=new (create(null))({basin});
  for(let i=0;i<10;i++) { a.step(); b.step(); }
  assert.deepEqual(a.v,b.v);
  assert.deepEqual(a.p,b.p);
}


// Force traps after successful initialization. Both hot paths must fall back.
for (const operation of ['velocity', 'energy']) {
  let calls = 0;
  const trap = () => { calls++; throw new WebAssembly.RuntimeError('test trap'); };
  const fake = {
    Module: class {},
    Instance: class {
      exports = {memory: {buffer: new ArrayBuffer(65536)}, frame: () => 0,
                 velocities: trap, energy: trap};
    }
  };
  const kernel = new Function('WebAssembly', 'return (' + bridge.toString() + ')("")')(fake);
  const v = new Float32Array([42]);
  const fail = () => operation === 'velocity'
    ? kernel.velocity(v,v,1,v) : kernel.energy(v);
  assert.equal(fail(),operation === 'velocity' ? false : null);
  assert.equal(kernel.energy(samples),null);
  assert.equal(kernel.velocity(v,v,1,v),false);
  assert.equal(calls,1);
  assert.equal(v[0],42);
}
console.log('Rust/Wasm renderer, CSP, audio energy, particle parity and fallback passed');
