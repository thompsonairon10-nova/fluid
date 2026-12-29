import json
import sys
import traceback

from vboxapi import VirtualBoxManager

manager = None
session = None

def emit(value):
    sys.stdout.write(json.dumps(value, separators=(',', ':')) + '\n')
    sys.stdout.flush()

def click_mask(button):
    return {'left': 1, 'right': 2, 'middle': 4}.get(str(button or 'left').lower(), 1)

def main():
    global manager, session
    if len(sys.argv) != 2 or sys.argv[1] != 'Nova Isolated macOS':
        raise RuntimeError('Unexpected VM target.')
    manager = VirtualBoxManager(None, None)
    machine = manager.getVirtualBox().findMachine(sys.argv[1])
    session = manager.getSessionObject()
    session_type = getattr(manager.constants, 'LockType_Shared')
    machine.lockMachine(session, session_type)
    console = session.console
    emit({'ready': True})
    for line in sys.stdin:
        msg = {}
        try:
            msg = json.loads(line)
            if not isinstance(msg, dict):
                raise ValueError('Invalid input message.')
            payload = msg.get('payload') or {}
            if not isinstance(payload, dict):
                raise ValueError('Invalid input payload.')
            kind = payload.get('type')
            width = max(1, min(8192, int(payload.get('width', 1024))))
            height = max(1, min(8192, int(payload.get('height', 768))))
            x = max(1, min(width, round(float(payload.get('x', .5)) * (width - 1)) + 1))
            y = max(1, min(height, round(float(payload.get('y', .5)) * (height - 1)) + 1))
            if kind == 'move':
                console.mouse.putMouseEventAbsolute(x, y, 0, 0, 0)
            elif kind in ('click', 'down', 'up'):
                mask = click_mask(payload.get('button') or payload.get('key'))
                if kind in ('click', 'down'):
                    console.mouse.putMouseEventAbsolute(x, y, 0, 0, mask)
                if kind in ('click', 'up'):
                    console.mouse.putMouseEventAbsolute(x, y, 0, 0, 0)
            elif kind == 'scroll':
                delta = int(max(-15, min(15, round(-float(payload.get('deltaY', 0)) / 120))))
                console.mouse.putMouseEventAbsolute(x, y, delta, 0, 0)
            elif kind == 'type':
                text = payload.get('text', '')
                if not isinstance(text, str) or len(text) > 1000 or '\x00' in text:
                    raise ValueError('Invalid text input.')
                console.keyboard.putString(text)
            elif kind == 'press':
                raw_key = str(payload.get('key', ''))
                parts = raw_key.lower().split('+')
                key = parts[-1]
                modifiers = {'meta':0xe05b, 'command':0xe05b, 'control':0x1d,
                             'ctrl':0x1d, 'alt':0x38, 'option':0x38,
                             'shift':0x2a}
                held = [modifiers[item] for item in parts[:-1] if item in modifiers]
                scan = {'enter':0x1c, 'return':0x1c, 'escape':0x01, 'esc':0x01,
                        'tab':0x0f, 'backspace':0x0e, 'delete':0xe053,
                        'space':0x39, 'arrowup':0xe048, 'up':0xe048,
                        'arrowdown':0xe050, 'down':0xe050,
                        'arrowleft':0xe04b, 'left':0xe04b,
                        'arrowright':0xe04d, 'right':0xe04d}.get(key)
                if scan is None:
                    if not held and len(key) == 1:
                        console.keyboard.putString(key)
                    else:
                        raise ValueError('Unsupported key.')
                else:
                    for modifier in held:
                        console.keyboard.putScancode(modifier)
                    console.keyboard.putScancode(scan)
                    console.keyboard.putScancode((scan & 0xff00) | ((scan & 0xff) | 0x80))
                    for modifier in reversed(held):
                        console.keyboard.putScancode((modifier & 0xff00) | ((modifier & 0xff) | 0x80))
            else:
                raise ValueError('Unsupported input type.')
            emit({'id': msg.get('id'), 'ok': True})
        except Exception as exc:
            emit({'id': msg.get('id') if isinstance(msg, dict) else None, 'ok': False, 'error': str(exc)[:200]})

if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        traceback.print_exc(file=sys.stderr)
        emit({'ready': False, 'error': str(exc)[:300]})
        sys.exit(1)
    finally:
        try:
            if session is not None:
                session.unlockMachine()
        except Exception:
            pass
        try:
            if manager is not None:
                manager.deinit()
        except Exception:
            pass
