// Owner takeover for the PC display. The lease is shared between the display
// server and Powers processes. No input is accepted before an owner starts it.
import { readFileSync, writeFileSync, mkdirSync, renameSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { macDesktop } from './nova-macos-desktop.mjs';
const dir = join(homedir(), '.nova-cli');
const file = join(dir, 'desktop-takeover.json');
const LEASE_MS = 15 * 60 * 1000;

export function desktopLease(now = Date.now()) {
  try {
    const state = JSON.parse(readFileSync(file, 'utf8'));
    return normalizeDesktopLease(state, now);
  } catch (e) {
    if (e.code === 'ENOENT') return { takenOver: false };
    // An unreadable lease must never enable automation.
    return { takenOver: true, error: 'Desktop control state is unreadable.' };
  }
}
export function normalizeDesktopLease(state, now = Date.now()) {
  if (state?.owner && Number.isFinite(state.until)) {
    const inputExpired = state.until <= now;
    return { takenOver: !inputExpired, until: state.until, inputExpired };
  }
  return { takenOver: false };
}
export function setDesktopTakeover(active, now = Date.now()) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (!active) {
    try { unlinkSync(file); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    return { takenOver: false };
  }
  const temp = file + '.' + randomUUID() + '.tmp';
  writeFileSync(temp, JSON.stringify({ owner: true, until: now + LEASE_MS }), { mode: 0o600, flag: 'wx' });
  renameSync(temp, file);
  return { takenOver: true, until: now + LEASE_MS };
}

export function normalizePointer(x, y, geometry) {
  if (![x,y,geometry?.left,geometry?.top,geometry?.width,geometry?.height].every(Number.isFinite) ||
      x < 0 || x > 1 || y < 0 || y > 1 || geometry.width < 1 || geometry.height < 1) return null;
  return { x: Math.round(geometry.left + x * (geometry.width - 1)),
    y: Math.round(geometry.top + y * (geometry.height - 1)) };
}
const keys = new Set(['enter','return','tab','escape','esc','backspace','delete','left','right','up','down','space']);
export function validDesktopKey(key) {
  const p = String(key || '').toLowerCase().split('+');
  return p.length <= 5 && (keys.has(p.at(-1)) || /^[a-z0-9]$/.test(p.at(-1) || '')) &&
    p.slice(0,-1).every(x => ['cmd','command','ctrl','control','alt','option','shift'].includes(x));
}
let geometryCache = null;
export async function desktopAccess(prompt = false) {
  const status = await macDesktop(prompt ? 'prompt' : 'status');
  return status?.ok === true && status.accessibility === true;
}
export async function desktopGeometry() {
  if (geometryCache && Date.now() - geometryCache.at < 5000) return geometryCache.value;
  const value = await readDesktopGeometry();
  if (value?.ok) geometryCache = { at: Date.now(), value };
  return value;
}
async function readDesktopGeometry() {
  return macDesktop('screen-info');
}
export async function ownerDesktopInput(body) {
  const lease = desktopLease();
  if (!lease.takenOver || lease.inputExpired || lease.error) return { ok:false, error:'Take over the computer first.' };
  const action = body?.action;
  let result;
  if (action === 'move' || action === 'click' || action === 'down' || action === 'up') {
    const geometry = await desktopGeometry();
    const point = normalizePointer(body.x, body.y, geometry);
    if (!point) return { ok:false, error:'Invalid screen coordinates.' };
    const right = body.button === 'right';
    if (action === 'move') result = await macDesktop('move', { ...point, drag: body.drag === 'left' || body.drag === 'right' ? body.drag : '' });
    else if (action === 'down' || action === 'up') result = await macDesktop('button', { ...point, button:right?'right':'left', down: action === 'down' });
    else result = await macDesktop('click', { ...point, button:right?'right':'left', double:body.double === true });
  } else if (action === 'key') {
    if (!validDesktopKey(body.key)) return { ok:false, error:'Unsupported key.' };
    result = await macDesktop('keys', { sequence:body.key });
  } else if (action === 'type') {
    if (typeof body.text !== 'string' || !body.text || body.text.length > 1000 || /[\r\n\x00]/.test(body.text))
      return {ok:false,error:'Enter a single line of up to 1000 characters.'};
    result = await macDesktop('type', { text:body.text });
  } else if (action === 'scroll') {
    const amount = body.amount;
    if (!Number.isInteger(amount) || Math.abs(amount) > 20 || amount === 0) return {ok:false,error:'Invalid scroll amount.'};
    result = await macDesktop('scroll', { amount });
  } else return {ok:false,error:'Unsupported desktop input.'};
  if (!result?.ok) return result || {ok:false,error:'Desktop input is unavailable.'};
  setDesktopTakeover(true);
  return {ok:true};
}
