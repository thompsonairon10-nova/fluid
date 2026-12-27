// Shared live-narration layer. Converts real task/tool events into
// conversation updates. Never invents steps or claims success without
// a confirmed tool result.
import { safeText } from './receipts.mjs';

export const NARRATION_STATUSES = Object.freeze(['running', 'completed', 'failed', 'blocked', 'cancelled']);
const TERMINAL_TOOLS = new Set(['run_command', 'debug_run', 'verify', 'rerun_last', 'repro', 'rerun']);
const LOG_LIMIT = 24000;
const ITEM_LIMIT = 180;

export function narrationSettingIntent(text) {
  const value = String(text ?? '').trim().toLowerCase().replace(/[.!?]+$/g, '');
  if (!value) return null;
  if (/^(?:please\s+)?(?:turn\s+)?(?:live\s+)?narration\s+on$/.test(value) || /^(?:please\s+)?enable live narration$/.test(value) || value === 'narration on') return true;
  if (/^(?:please\s+)?(?:turn\s+)?(?:live\s+)?narration\s+off$/.test(value) || /^(?:please\s+)?disable live narration$/.test(value) || value === 'narration off') return false;
  return null;
}

export function defaultLiveNarration(saved) {
  return saved !== false;
}

export function isWorkNarrationRequest(text, route = '') {
  const value = String(text ?? '').trim();
  // Opening apps/files and general computer control stay quiet, even when the
  // request contains a work word. Narration is for the actual build/debug loop.
  if (/^(?:please\s+)?(?:open|launch|show|close|quit)\b/i.test(value) ||
      /\b(?:use|control|click|type|navigate|browse)\s+(?:the\s+)?(?:computer|desktop|browser|app|window|file|folder)\b/i.test(value) ||
      /\b(?:computer|desktop)\s+(?:control|use|task)\b/i.test(value)) return false;
  return route === 'build' || /\b(?:build|code|coding|debug|debugging|fix|repair|test|verify|compile)\b/i.test(value);
}

function clip(value, max) {
  return safeText(value, max);
}

function toolTarget(input = {}) {
  const cmd = input.cmd ?? input.command;
  if (typeof cmd === 'string' && cmd.trim()) return clip(cmd, 220);
  if (typeof input.path === 'string' && input.path.trim()) return clip(input.path, 220);
  if (typeof input.file === 'string' && input.file.trim()) return clip(input.file, 220);
  if (typeof input.url === 'string' && input.url.trim()) return clip(input.url, 220);
  if (typeof input.query === 'string' && input.query.trim()) return clip(input.query, 220);
  if (typeof input.task === 'string' && input.task.trim()) return clip(input.task, 220);
  if (typeof input.app === 'string' && input.app.trim()) return clip(input.app, 120);
  if (typeof input.action === 'string' && input.action.trim()) return clip(input.action, 80);
  return '';
}

function usingText(tool, input = {}) {
  const name = clip(tool || 'tool', 64);
  const target = toolTarget(input);
  return target ? `${name}: ${target}` : name;
}

function confirmedOutcome(step = {}, out = {}) {
  const status = String(step.status || out.status || '').toUpperCase();
  if (step.cancelled === true || out.cancelled === true || status === 'CANCELLED') {
    return { status: 'cancelled', confirmed: true, assumption: false };
  }
  if (step.recoveryHold === true || out.recoveryHold === true || status === 'BLOCKED') {
    return { status: 'blocked', confirmed: true, assumption: false };
  }
  if (status === 'RUNNING' || out.running === true || out.duplicate === true) {
    return { status: 'running', confirmed: true, assumption: false };
  }
  const exitCode = Number.isInteger(step.exitCode) ? step.exitCode : (Number.isInteger(out.exitCode) ? out.exitCode : null);
  const failed = step.ok === false || out.ok === false || (exitCode != null && exitCode !== 0) || out.timedOut === true || step.timedOut === true;
  if (failed) return { status: 'failed', confirmed: true, assumption: false };
  if (step.ok === true || out.ok === true || (exitCode === 0 && step.ok !== false)) {
    return { status: 'completed', confirmed: true, assumption: false };
  }
  return { status: 'completed', confirmed: false, assumption: true };
}

function nextFromPlan(plan) {
  const steps = Array.isArray(plan?.steps) ? plan.steps : [];
  const pending = steps.find(step => step && step.done !== true && step.text);
  if (pending) return clip(`Plan: ${pending.text}`, 220);
  if (plan?.goal) return clip(`Continue toward: ${plan.goal}`, 220);
  return '';
}

export class NarrationSession {
  constructor({ emit = () => {}, enabled = true, persist = () => {} } = {}) {
    this.emit = emit;
    this.enabled = enabled !== false;
    this.persist = persist;
    this.sequence = 0;
    this.items = [];
    this.current = null;
    this.request = '';
    this.lastThought = '';
    this.turnId = '';
    this.persistTimer = null;
    this.pendingSnapshot = null;
    this.turnEnabled = true;
  }

  setEnabled(enabled) {
    this.enabled = enabled !== false;
    this.queuePersist(true);
  }

  snapshot() {
    return {
      enabled: this.enabled,
      items: this.items.slice(-ITEM_LIMIT),
      request: this.request,
    };
  }

  restore(saved = {}) {
    this.enabled = defaultLiveNarration(saved.enabled);
    this.items = (Array.isArray(saved.items) ? saved.items.slice(-ITEM_LIMIT) : []).map(item => {
      if (item?.status !== 'running') return item;
      return {
        ...item,
        status: 'blocked',
        doing: item.doing || 'Recovered an unfinished task.',
        error: item.error || 'Fluid restarted before this step finished.',
        next: item.next || 'Send the request again to resume from the preserved conversation.',
        confirmed: true,
        assumption: false,
      };
    });
    this.request = clip(saved.request || '', 400);
    this.sequence = this.items.reduce((max, item) => Math.max(max, Number(item.seq) || 0), 0);
    this.current = null;
  }

  nextId(prefix) {
    this.sequence += 1;
    return `${prefix}-${this.sequence}`;
  }

  publish(item, { update = false } = {}) {
    if (!this.enabled) return item;
    const event = {
      type: update ? 'narration-update' : 'narration',
      id: item.id,
      seq: item.seq,
      status: item.status,
      doing: item.doing,
      why: item.why,
      using: item.using,
      progress: item.progress,
      result: item.result,
      next: item.next,
      error: item.error || '',
      confirmed: item.confirmed === true,
      assumption: item.assumption === true,
      log: item.log || '',
      logSummary: item.logSummary || '',
      speak: item.speak || '',
    };
    this.emit(event);
    this.queuePersist();
    return item;
  }

  queuePersist(immediate = false) {
    this.pendingSnapshot = this.snapshot();
    if (immediate) {
      if (this.persistTimer) clearTimeout(this.persistTimer);
      this.persistTimer = null;
      const snapshot = this.pendingSnapshot;
      this.pendingSnapshot = null;
      this.persist(snapshot);
      return;
    }
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      const snapshot = this.pendingSnapshot;
      this.pendingSnapshot = null;
      if (snapshot) this.persist(snapshot);
    }, 150);
  }

  push(fields) {
    const item = {
      id: fields.id || this.nextId('step'),
      seq: this.sequence,
      status: NARRATION_STATUSES.includes(fields.status) ? fields.status : 'running',
      doing: clip(fields.doing || '', 280),
      why: clip(fields.why || '', 280),
      using: clip(fields.using || '', 280),
      progress: clip(fields.progress || '', 280),
      result: clip(fields.result || '', 500),
      next: clip(fields.next || '', 280),
      error: clip(fields.error || '', 400),
      confirmed: fields.confirmed === true,
      assumption: fields.assumption === true,
      log: clip(fields.log || '', LOG_LIMIT),
      logSummary: clip(fields.logSummary || '', 220),
      speak: clip(fields.speak || '', 240),
      tool: fields.tool || '',
    };
    this.items.push(item);
    if (this.items.length > ITEM_LIMIT) this.items.splice(0, this.items.length - ITEM_LIMIT);
    if (item.status === 'running') this.current = item;
    return this.publish(item);
  }

  update(item, fields) {
    if (!item) return null;
    for (const key of ['status', 'doing', 'why', 'using', 'progress', 'result', 'next', 'error', 'log', 'logSummary', 'speak']) {
      if (fields[key] != null) item[key] = clip(fields[key], key === 'log' ? LOG_LIMIT : key === 'result' || key === 'error' ? 500 : 280);
    }
    if (typeof fields.confirmed === 'boolean') item.confirmed = fields.confirmed;
    if (typeof fields.assumption === 'boolean') item.assumption = fields.assumption;
    if (item.status !== 'running' && this.current === item) this.current = null;
    return this.publish(item, { update: true });
  }

  whyForStep() {
    if (this.lastThought) return `The last stated reason was: ${this.lastThought}`;
    if (this.request) return `This step is part of the current request: ${this.request}`;
    return 'No separate reason was stated for this step.';
  }

  startTurn(request, { enabled = true } = {}) {
    this.request = clip(request, 400);
    this.lastThought = '';
    this.turnId = this.nextId('turn');
    this.turnEnabled = this.enabled && enabled;
    this.lookupAnnounced = false;
    this.current = null;
    if (!this.turnEnabled) return;
    this.push({
      id: this.turnId,
      status: 'running',
      doing: 'Starting the requested work.',
      why: this.request ? `You asked: ${this.request}` : 'A request was received.',
      using: 'Powers runtime',
      progress: 'Turn started. Waiting for the first real step.',
      result: '',
      next: 'Choose and run the first permitted tool for this request.',
      confirmed: false,
      speak: 'Starting the requested work.',
    });
  }

  onStep(step) {
    if (!this.turnEnabled) {
      if (!this.enabled || this.lookupAnnounced || step?.type !== 'action') return;
      if (/\b(?:open|launch|click|navigate|close|quit)\b/i.test(this.request)) return;
      const phone = /\b(?:adb|android|phone)\b/i.test(this.request) &&
        /\b(?:look up|check|find|model|version|what|which|battery)\b/i.test(this.request) &&
        /^(?:adb_action|phone_debug|phone_link|droid_phone|phone_workshop|run_command|computer|list_devices)$/.test(step.tool);
      const web = /^(?:search_web|web_fetch|search_resources|weather|fetch_url)$/.test(step.tool);
      const search = /\b(?:look up|search|find out|weather)\b/i.test(this.request) &&
        /^(?:jarvis|browser|run_command|computer|search_files|grep|glob)$/.test(step.tool);
      if (!phone && !web && !search) return;
      this.lookupAnnounced = true;
      this.emit({type:'lookup-start', speak: phone ? 'Let me check your phone.' : 'Let me look that up.'});
      return;
    }
    if (!step || typeof step !== 'object') return;
    // Internal model reasoning is never shown or spoken. Only real actions,
    // tool output, results, failures, and recovery updates are user-facing.
    if (step.type === 'thought' || (step.type === 'phase' && step.phase === 'thinking')) return;
    if (step.type === 'phase') {
      const text = clip(step.text || step.phase, 220);
      if (this.current && this.current.status === 'running' && this.current.tool) {
        this.update(this.current, { progress: text, next: this.current.next || 'Finish the current tool, then continue.' });
        return;
      }
      this.push({
        status: 'running',
        doing: text,
        why: this.whyForStep(),
        using: 'Powers runtime',
        progress: text,
        next: 'Run a real tool if the request needs one, otherwise answer.',
        confirmed: false,
        speak: text,
      });
      return;
    }
    if (step.type === 'action-parse-recovery') {
      this.push({
        status: 'running',
        doing: 'Retrying after an invalid action block.',
        why: 'The previous action text did not parse, so no tool ran from that batch.',
        using: 'action parser',
        progress: `Retry ${step.retry || 1}. Failures: ${step.failures || 0}.`,
        error: clip(step.kinds || 'invalid action JSON', 180),
        next: 'Resend a valid tool call and continue from confirmed results.',
        confirmed: true,
        speak: 'Retrying after an invalid action.',
      });
      return;
    }
    if (step.type === 'action') {
      const tool = String(step.tool || 'tool');
      const input = step.input && typeof step.input === 'object' ? step.input : {};
      const using = usingText(tool, input);
      this.push({
        status: 'running',
        doing: clip(step.announce || `Running ${tool}.`, 220),
        why: this.whyForStep(),
        using,
        progress: TERMINAL_TOOLS.has(tool) ? 'Command started. Waiting for real output and an exit result.' : 'Tool started. Waiting for its actual result.',
        next: 'Report the confirmed tool result, then continue or recover.',
        confirmed: false,
        speak: `Running ${tool}.`,
        tool,
      });
      return;
    }
    if (step.type === 'work') {
      const progress = [
        step.step != null ? `step ${step.step}` : '',
        step.method ? `method ${step.method}` : '',
        step.attempts != null ? `${step.attempts} checks` : '',
        step.proven === true ? 'check passed' : 'unverified',
        step.unresolved != null ? `${step.unresolved} unresolved` : '',
      ].filter(Boolean).join(' · ');
      if (this.current) this.update(this.current, { progress: progress || 'Work progress updated from the runtime ledger.', confirmed: step.proven === true, assumption: step.proven !== true });
      return;
    }
    if (step.type === 'result') {
      const outcome = confirmedOutcome(step);
      const tool = String(step.tool || this.current?.tool || 'tool');
      const summary = clip(step.summary || '', 400);
      const next = nextFromPlan(step.plan) || (outcome.status === 'failed' ? 'Explain the failure and try a safe recovery if one is permitted.' : outcome.status === 'blocked' ? 'Stop and report the blocker.' : 'Continue with the next confirmed step, or give the final answer.');
      const fields = {
        status: outcome.status,
        progress: outcome.confirmed ? 'Tool returned a result.' : 'A result arrived without an explicit success flag.',
        result: summary || (outcome.status === 'completed' ? 'Tool reported completion.' : outcome.status),
        error: outcome.status === 'failed' || outcome.status === 'blocked' || outcome.status === 'cancelled' ? (summary || outcome.status) : '',
        next,
        confirmed: outcome.confirmed,
        assumption: outcome.assumption,
        speak: outcome.status === 'failed' ? `${tool} failed.` : outcome.status === 'cancelled' ? `${tool} was cancelled.` : `${tool} finished.`,
        logSummary: summary ? clip(summary.split('\n')[0], 180) : '',
      };
      if (this.current && (!this.current.tool || this.current.tool === tool)) this.update(this.current, fields);
      else this.push({ doing: `${tool} returned.`, why: this.whyForStep(), using: tool, tool, ...fields });
    }
  }

  onStream({ channel, text } = {}) {
    if (!this.turnEnabled) return;
    if (!text) return;
    const chunk = clip(text, 4000);
    if (!chunk) return;
    const item = this.current;
    if (!item) {
      this.push({
        status: 'running',
        doing: 'Streaming command output.',
        why: this.whyForStep(),
        using: channel === 'stderr' ? 'stderr' : 'stdout',
        progress: 'Live command output is arriving.',
        next: 'Wait for the command to finish and confirm the exit result.',
        confirmed: false,
        log: chunk,
        logSummary: clip(chunk.split('\n').filter(Boolean).slice(-1)[0] || 'Command output', 180),
      });
      return;
    }
    const log = clip(`${item.log || ''}${chunk}`, LOG_LIMIT);
    const lines = log.split('\n').filter(Boolean);
    this.update(item, {
      log,
      logSummary: clip(lines.slice(-1)[0] || `${lines.length} lines of output`, 180),
      progress: `Streaming ${channel === 'stderr' ? 'stderr' : 'stdout'} (${lines.length} lines so far).`,
    });
  }

  finishTurn({ cancelled = false, error = '', answer = '' } = {}) {
    if (!this.turnEnabled) return;
    if (this.current && this.current.status === 'running') {
      this.update(this.current, {
        status: cancelled ? 'cancelled' : error ? 'failed' : 'completed',
        result: cancelled ? 'Stop requested. Already dispatched actions may finish.' : error ? clip(error, 400) : 'Turn finished.',
        error: cancelled || error ? clip(error || 'cancelled', 400) : '',
        next: cancelled ? 'Send the request again if you want to continue.' : error ? 'Report the blocker or retry with a different permitted method.' : 'No further tool step is running.',
        confirmed: cancelled || Boolean(error),
      });
    }
    this.push({
      id: this.nextId('turn-end'),
      status: cancelled ? 'cancelled' : error ? 'failed' : 'completed',
      doing: cancelled ? 'The current turn was cancelled.' : error ? 'The current turn stopped with an error.' : 'The current turn finished.',
      why: this.request ? `You asked: ${this.request}` : 'The request ended.',
      using: 'Powers runtime',
      progress: cancelled ? 'Cancelled.' : error ? 'Failed.' : 'Completed.',
      result: clip(answer || error || (cancelled ? 'Cancelled.' : 'Finished.'), 500),
      error: error ? clip(error, 400) : '',
      next: cancelled || error ? 'Resume from the preserved conversation when ready.' : 'Ready for the next request.',
      confirmed: cancelled || Boolean(error),
      speak: cancelled ? 'The task was cancelled.' : error ? 'The task hit an error.' : 'The task finished.',
    });
    this.queuePersist(true);
  }

  note(fields) {
    return this.push(fields);
  }
}

export function sanitizeNarrationEvent(event) {
  if (!event || (event.type !== 'narration' && event.type !== 'narration-update')) return event;
  const clean = { ...event };
  for (const key of ['doing', 'why', 'using', 'progress', 'result', 'next', 'error', 'log', 'logSummary', 'speak']) {
    if (clean[key] != null) clean[key] = clip(clean[key], key === 'log' ? LOG_LIMIT : 500);
  }
  if (!NARRATION_STATUSES.includes(clean.status)) clean.status = 'running';
  clean.confirmed = clean.confirmed === true;
  clean.assumption = clean.assumption === true;
  return clean;
}
