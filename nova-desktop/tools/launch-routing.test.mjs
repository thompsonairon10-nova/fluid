import test from 'node:test';
import assert from 'node:assert/strict';
import {appOpenIntent,isTaskRequest,urlOpenIntent} from '../Resources/launch.js';

test('computer actions and project work use the tool-enabled task worker',()=>{
  for(const text of ['open Preview','please open /Applications/Preview.app','launch Activity Monitor','pull up Finder','click the Save button','type hello','scroll down','inspect the current window','read the screen','build a website'])
    assert.equal(isTaskRequest(text),true,text);
});

test('ordinary chat stays on the conversation lane',()=>{
  for(const text of ['what is Preview','tell me what is open','how does Finder work','can you explain this'])
    assert.equal(isTaskRequest(text),false,text);
});

test('requests for actual Mac files and current machine state use the tool worker',()=>{
  for(const text of [
    "What's on my desktop?",
    'List files in Downloads',
    'Find my project notes in Documents',
    'Tell me what is open on my Mac',
    'Check how much disk storage is free',
    'Give Nova access to my macOS data',
  ]) assert.equal(isTaskRequest(text),true,text);
  for(const text of ['what is Preview','how does Finder work','can you explain disk storage'])
    assert.equal(isTaskRequest(text),false,text);
});

test('explicit app opens outside the visual shortlist use the native app path',()=>{
  assert.equal(appOpenIntent('open Preview').name,'Preview');
  assert.equal(appOpenIntent('please launch Activity Monitor').name,'Activity Monitor');
  assert.equal(appOpenIntent('open /Applications/Custom Tool.app').name,'/Applications/Custom Tool.app');
  assert.equal(appOpenIntent('open Calculator').name,'Calculator');
  assert.equal(appOpenIntent('open https://example.com'),null);
  assert.equal(appOpenIntent('open example.com'),null);
  assert.equal(appOpenIntent('open the website'),null);
  assert.equal(appOpenIntent('tell me about Preview'),null);
});

test('explicit browser requests resolve safe web addresses without misrouting apps or chat',()=>{
  assert.equal(urlOpenIntent('open https://example.com').url,'https://example.com/');
  assert.equal(urlOpenIntent('open example.com in my browser').url,'https://example.com/');
  assert.equal(urlOpenIntent('go to www.example.com').url,'https://www.example.com/');
  for(const text of ['go to www.example.com','visit https://example.com','navigate to example.com','browse to https://example.com'])assert.equal(isTaskRequest(text),true,text);
  assert.equal(urlOpenIntent('open Calculator'),null);
  assert.equal(urlOpenIntent('tell me about example.com'),null);
  assert.equal(urlOpenIntent('open https://user:pass@example.com'),null);
});
