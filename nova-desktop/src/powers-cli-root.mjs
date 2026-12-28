import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';

export function resolvePowersCliRoot(env = process.env, home = homedir()) {
  const configured = String(env.NOVA_POWERS_ROOT || '').trim();
  const root = resolve(configured || join(home, 'Nova-Powers-CLI'));
  if (basename(root) !== 'Nova-Powers-CLI' || !existsSync(join(root, '.git')) || !existsSync(join(root, 'nova-powers.mjs'))) {
    throw new Error(`The canonical Nova Powers CLI repository was not found at ${root}. Set NOVA_POWERS_ROOT to the Nova-Powers-CLI Git checkout.`);
  }
  return root;
}
