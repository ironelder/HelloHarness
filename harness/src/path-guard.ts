import * as path from 'node:path'

export function resolveInside(root: string, requested: string): string | null {
    const rootPath = path.resolve(root);
    const target = path.resolve(rootPath, requested);
    const rel = path.relative(rootPath, target);
    if(rel === '..' || rel.startsWith('..'+path.sep)) return null;
    return target;
}