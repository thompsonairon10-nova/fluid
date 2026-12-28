import test from 'node:test';
import assert from 'node:assert/strict';
import { conversationProviderOptions, createCredentialScope } from '../src/embedded-powers-runtime.mjs';

test('normal chat uses the selected cloud provider/model at low effort',()=>{
  assert.deepEqual(conversationProviderOptions({provider:'openrouter',model:'anthropic/claude-opus-5.5'}),{
    localOnly:false,model:'anthropic/claude-opus-5.5',level:'low',
  });
});

test('normal chat keeps local provider selection local',()=>{
  assert.deepEqual(conversationProviderOptions({provider:'ollama',model:'qwen3.5:4b'}),{
    localOnly:true,model:'qwen3.5:4b',level:'low',
  });
});

test('credential values are absent while Powers tools run and restored for model calls',()=>{
  const env={OPENROUTER_API_KEY:'old-key',NOVA_OPENROUTER_API_KEY:'alias-key',GITHUB_TOKEN:'github-token',NOVA_LINK_TOKEN_FILE:'/private/link-token',NOVA_POWERS_ROOT:'/Users/me/Nova-Powers-CLI'};
  const scope=createCredentialScope(env,{OPENROUTER_API_KEY:'vault-key'});
  scope.restore();
  assert.equal(env.OPENROUTER_API_KEY,'vault-key');
  scope.hide();
  assert.equal(env.OPENROUTER_API_KEY,undefined);
  assert.equal(env.NOVA_OPENROUTER_API_KEY,undefined);
  assert.equal(env.GITHUB_TOKEN,undefined);
  assert.equal(env.NOVA_LINK_TOKEN_FILE,'/private/link-token');
  assert.equal(env.NOVA_POWERS_ROOT,'/Users/me/Nova-Powers-CLI');
  scope.restore();
  assert.equal(env.OPENROUTER_API_KEY,'vault-key');
  assert.equal(env.GITHUB_TOKEN,'github-token');
  scope.finish();
  assert.equal(env.OPENROUTER_API_KEY,'old-key');
  assert.equal(env.NOVA_OPENROUTER_API_KEY,'alias-key');
  assert.equal(env.GITHUB_TOKEN,'github-token');
});

test('invalid or missing selection falls back to the existing configured provider',()=>{
  assert.deepEqual(conversationProviderOptions(null),{level:'low'});
  assert.deepEqual(conversationProviderOptions({provider:'unknown',model:'secret'}),{level:'low'});
  assert.deepEqual(conversationProviderOptions({provider:'openrouter',model:'bad\nmodel'}),{level:'low'});
});
