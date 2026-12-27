import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
const home = process.env.NOVA_LINK_HOME || join(homedir(), '.nova-cli');
const id = String(process.argv[2] || '').replace(/[^a-z0-9-]/gi, '');
if (!id) process.exitCode = 2;
else { let record; try { record = JSON.parse(readFileSync(join(home, 'schedules', `${id}.json`), 'utf8')); } catch (error) { console.error(error.message); process.exitCode = 1; }
  if (record) { const args = String(record.args || '').trim() ? String(record.args).match(/"(?:\\.|[^"])*"|'(?:\\.|[^'])*'|\S+/g)?.map(value => value.replace(/^['"]|['"]$/g, '')) || [] : []; const child = spawn(record.command, args, { cwd: process.env.NOVA_FLUID_WORKSPACE || homedir(), env: { ...process.env, NOVA_SCHEDULE_ID: record.id }, stdio: 'inherit' }); child.on('exit', (code, signal) => { process.exitCode = code ?? (signal ? 1 : 0); }); child.on('error', error => { console.error(error.message); process.exitCode = 1; }); }
}
