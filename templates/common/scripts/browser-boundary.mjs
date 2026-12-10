import { basename, relative } from 'node:path';
import { normalizePath } from 'vite';

export function browserBoundary() {
  return {
    name: 'browser-boundary',
    enforce: 'pre',
    transform(_source, id) {
      if (this.environment.config.consumer !== 'client' || id.startsWith('\0')) return;
      const file = normalizePath(relative(this.environment.config.root, id.split('?')[0]));
      if (file.startsWith('../') || file.startsWith('node_modules/')) return;
      if (/^(convex|confect|infra|worker|server)\//.test(file) ||
          /(^|\/)server\//.test(file) || /\.server\./.test(basename(file)) ||
          file === 'alchemy.run.ts') {
        this.error(`Browser import of server-only module: ${file}`);
      }
    },
  };
}
