import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Chuyển `import { Foo, Bar } from 'lucide-react'` sang import trực tiếp từng file icon
 * để tránh Rollup đọc/parse hơn 1.600 module icon trong RAM khi build trên container 384 MiB.
 */
function lucideDirectImports() {
    let iconMap = null;

    function getIconMap() {
        if (iconMap) return iconMap;
        iconMap = new Map();
        const entry = path.resolve('node_modules/lucide-react/dist/esm/lucide-react.js');
        if (!fs.existsSync(entry)) return iconMap;
        const content = fs.readFileSync(entry, 'utf8');
        const lineRe = /^export\s*\{([^}]+)\}\s*from\s*'(\.\/[^']+)';/gm;
        let match;
        while ((match = lineRe.exec(content))) {
            const target = 'lucide-react/dist/esm/' + match[2].slice(2);
            for (const part of match[1].split(',')) {
                const m = part.trim().match(/^default\s+as\s+(\w+)$/);
                if (m) iconMap.set(m[1], target);
            }
        }
        return iconMap;
    }

    return {
        name: 'lucide-direct-imports',
        enforce: 'pre',
        transform(code, id) {
            if (!/\.[tj]sx?$/.test(id) || id.includes('node_modules') || !code.includes('lucide-react')) {
                return null;
            }
            const map = getIconMap();
            if (map.size === 0) return null;

            let changed = false;
            const next = code.replace(
                /import\s*\{([^}]+)\}\s*from\s*['"]lucide-react['"];?/g,
                (full, specifiers) => {
                    const direct = [];
                    const fallback = [];
                    for (const raw of specifiers.split(',')) {
                        const item = raw.trim();
                        if (!item) continue;
                        if (item.startsWith('type ')) {
                            fallback.push(item);
                            continue;
                        }
                        const m = item.match(/^(\w+)(?:\s+as\s+(\w+))?$/);
                        const target = m ? map.get(m[1]) : null;
                        if (target) {
                            direct.push(`import ${m[2] || m[1]} from '${target}';`);
                        } else {
                            fallback.push(item);
                        }
                    }
                    if (direct.length === 0) return full;
                    changed = true;
                    if (fallback.length > 0) {
                        direct.push(`import { ${fallback.join(', ')} } from 'lucide-react';`);
                    }
                    return direct.join('\n');
                }
            );
            return changed ? { code: next, map: null } : null;
        },
    };
}

function loadedByEntry(id, getModuleInfo, seen = new Set()) {
    if (seen.has(id)) return false;
    seen.add(id);
    const info = getModuleInfo(id);
    return info.isEntry || info.importers.some((parent) => loadedByEntry(parent, getModuleInfo, seen));
}

export default defineConfig({
    build: {
        sourcemap: false,
        reportCompressedSize: false,
        rollupOptions: {
            maxParallelFileOps: 2,
            output: {
                onlyExplicitManualChunks: true,
                manualChunks(id, { getModuleInfo }) {
                    if (id.includes('/node_modules/xlsx/')) return 'xlsx';
                    // One shared chunk for lazy pages: the VPS answers 502 to bursts of small files.
                    if (/\/lucide-react\/dist\/|\/resources\/ts\/components\/(?!AdminLayout)/.test(id) && !loadedByEntry(id, getModuleInfo)) return 'shared';
                },
            },
        },
    },
    plugins: [
        lucideDirectImports(),
        laravel({
            input: ['resources/ts/main.tsx'],
            refresh: true,
        }),
        react(),
        tailwindcss(),
    ],
    server: {
        watch: {
            ignored: ['**/storage/framework/views/**'],
        },
    },
});
