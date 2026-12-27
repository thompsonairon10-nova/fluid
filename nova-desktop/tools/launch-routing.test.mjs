import test from 'node:test';
import assert from 'node:assert/strict';
import {isTaskRequest} from '../Resources/launch.js';

test('computer actions and project work use the tool-enabled task worker',()=>{
  for(const text of ['open Preview','please open /Applications/Preview.app','launch Activity Monitor','pull up Finder','click the Save button','type hello','scroll down','inspect the current window','read the screen','build a website'])
    assert.equal(isTaskRequest(text),true,text);
});

test('ordinary chat stays on the conversation lane',()=>{
  for(const text of ['what is Preview','tell me what is open','how does Finder work','can you explain this'])
    assert.equal(isTaskRequest(text),false,text);
});
