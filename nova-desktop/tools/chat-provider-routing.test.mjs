import test from 'node:test';
import assert from 'node:assert/strict';
import { conversationProviderOptions } from '../src/embedded-powers-runtime.mjs';

test('normal chat uses the selected cloud provider/model at low effort',()=>{
  assert.deepEqual(conversationProviderOptions({provider:'openrouter',model:'anthropic/claude-opus-5.5'}),{
    desktopProvider:'openrouter',localOnly:false,model:'anthropic/claude-opus-5.5',level:'low',
  });
});

test('normal chat keeps local provider selection local',()=>{
  assert.deepEqual(conversationProviderOptions({provider:'ollama',model:'qwen3.5:4b'}),{
    desktopProvider:'ollama',localOnly:true,model:'qwen3.5:4b',level:'low',
  });
});

test('invalid or missing selection falls back to the existing configured provider',()=>{
  assert.deepEqual(conversationProviderOptions(null),{level:'low'});
  assert.deepEqual(conversationProviderOptions({provider:'unknown',model:'secret'}),{level:'low'});
  assert.deepEqual(conversationProviderOptions({provider:'openrouter',model:'bad\nmodel'}),{level:'low'});
});
