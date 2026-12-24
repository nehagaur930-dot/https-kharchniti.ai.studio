import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import type {Plugin} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

function oklchToRgb(lStr: string, cStr: string, hStr?: string, aStr?: string): string {
  const L = lStr.endsWith('%') ? parseFloat(lStr) / 100 : parseFloat(lStr);
  const C = parseFloat(cStr);
  const h = (parseFloat(hStr || '0') * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  const toSrgb = (v: number) => {
    const c = Math.max(0, Math.min(1, v));
    return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  };
  const r = Math.round(toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) * 255);
  const g = Math.round(toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) * 255);
  const bl = Math.round(toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s) * 255);
  if (aStr !== undefined) {
    const alpha = aStr.endsWith('%') ? parseFloat(aStr) / 100 : parseFloat(aStr);
    return `rgba(${r}, ${g}, ${bl}, ${+alpha.toFixed(4)})`;
  }
  return `rgb(${r}, ${g}, ${bl})`;
}

function unwrapCssLayers(css: string): string {
  // Remove bare @layer order declarations like "@layer properties, theme, base;"
  const withoutOrder = css.replace(/@layer\s+[\w,\s-]+;/g, '');
  let result = '';
  let i = 0;

  while (i < withoutOrder.length) {
    const idx = withoutOrder.indexOf('@layer', i);
    if (idx === -1) {
      result += withoutOrder.slice(i);
      break;
    }
    const openBrace = withoutOrder.indexOf('{', idx);
    const nextSemi = withoutOrder.indexOf(';', idx);
    if (openBrace === -1 || (nextSemi !== -1 && nextSemi < openBrace)) {
      result += withoutOrder.slice(i, nextSemi === -1 ? withoutOrder.length : nextSemi + 1);
      i = nextSemi === -1 ? withoutOrder.length : nextSemi + 1;
      continue;
    }
    const header = withoutOrder.slice(idx, openBrace);
    if (!/^@layer\s+[\w\s,.-]+$/.test(header.trim())) {
      result += withoutOrder.slice(i, openBrace + 1);
      i = openBrace + 1;
      continue;
    }
    // Emit content before @layer
    result += withoutOrder.slice(i, idx);
    // Walk braces to find the matching closing brace
    let depth = 1;
    let j = openBrace + 1;
    while (j < withoutOrder.length && depth > 0) {
      const ch = withoutOrder[j];
      if (ch === '{') depth += 1;
      else if (ch === '}') depth -= 1;
      j += 1;
    }
    result += withoutOrder.slice(openBrace + 1, j - 1);
    i = j;
  }

  return result;
}

function legacyCssCompat(): Plugin {
  return {
    name: 'legacy-css-compat',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const indexAsset = bundle['index.html'];
      if (!indexAsset || indexAsset.type !== 'asset' || typeof indexAsset.source !== 'string') {
        return;
      }

      let html = indexAsset.source;
      const inlinedFiles: string[] = [];

      for (const fileName of Object.keys(bundle)) {
        if (!fileName.endsWith('.css')) continue;
        const asset = bundle[fileName];
        if (asset.type !== 'asset' || typeof asset.source !== 'string') continue;

        let css = unwrapCssLayers(asset.source);
        // Convert oklch(L% C H [/ A]) -> rgb()/rgba() for older mobile WebViews
        css = css.replace(
          /oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+|none)(?:\s*\/\s*([\d.]+%?))?\s*\)/gi,
          (_match, l, c, h, a) => oklchToRgb(l, c, h === 'none' ? '0' : h, a),
        );
        // Add 100vh fallback before 100dvh declarations
        css = css.replace(/min-height:\s*100dvh/gi, 'min-height:100vh;min-height:100dvh');
        // Prevent accidental closing </style> breakout
        const safeCss = css.replace(/<\/style/gi, '<\\/style');

        const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const linkRegex = new RegExp(
          `<link\\b[^>]*rel=["']stylesheet["'][^>]*href=["']\\/${escaped}(?:\\?[^"']*)?["'][^>]*>`,
          'gi',
        );
        if (linkRegex.test(html)) {
          html = html.replace(linkRegex, `<style data-kharchniti-css="inline">${safeCss}</style>`);
          inlinedFiles.push(fileName);
        } else {
          asset.source = css;
        }
      }

      for (const fileName of inlinedFiles) {
        delete bundle[fileName];
      }

      indexAsset.source = html;
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      legacyCssCompat(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'og-card.png',
          'robots.txt',
          'sitemap.xml',
        ],
        manifest: {
          id: '/',
          name: 'KharchNiti – Daily Expense & Budget Tracker',
          short_name: 'KharchNiti',
          description:
            'Track daily expenses in English or Hinglish, manage monthly budgets, view spending charts, and export CSV reports with KharchNiti.',
          theme_color: '#059669',
          background_color: '#f8fafc',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          categories: ['finance', 'productivity'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          clientsClaim: true,
          skipWaiting: true,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/assets/aistudio/**', '**/node_modules/**', '**/*.apk'],
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/\.well-known\//,
            /^\/download\/?$/,
            /^\/download\.html$/,
            /^\/download\//,
            /\.apk$/i,
            /^\/privacy\.html$/,
            /^\/sitemap\.xml$/,
            /^\/robots\.txt$/,
          ],
          runtimeCaching: [
            {
              urlPattern: /^\/api\/.*/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const publicWellKnown = path.resolve(__dirname, 'public/.well-known');
          const distWellKnown = path.resolve(distDir, '.well-known');
          if (fs.existsSync(distDir) && fs.existsSync(publicWellKnown)) {
            fs.cpSync(publicWellKnown, distWellKnown, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react', 'recharts'],
    },
    build: {
      target: 'es2020',
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
