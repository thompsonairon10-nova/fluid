import test from 'node:test';
import assert from 'node:assert/strict';
import {appOpenIntent,isTaskRequest} from '../Resources/launch.js';

test('computer actions and project work use the tool-enabled task worker',()=>{
  for(const text of ['open Preview','please open /Applications/Preview.app','launch Activity Monitor','pull up Finder','click the Save button','type hello','scroll down','inspect the current window','read the screen','build a website'])
    assert.equal(isTaskRequest(text),true,text);
});

test('ordinary chat stays on the conversation lane',()=>{
  for(const text of ['what is Preview','tell me what is open','how does Finder work','can you explain this'])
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
