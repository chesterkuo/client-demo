import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// Enable Electron only when explicitly requested
const isElectron = process.env.VITE_ELECTRON === 'true';

export default defineConfig(async () => {
  const electronPlugins = isElectron
    ? await (async () => {
        const { default: electron } = await import('vite-plugin-electron');
        const { default: renderer } = await import('vite-plugin-electron-renderer');
        return [
          electron([
            {
              entry: 'electron/main.ts',
              onstart(options) { options.startup(); },
              vite: { build: { outDir: 'dist-electron', rollupOptions: { external: ['electron'] } } },
            },
            {
              entry: 'electron/preload.ts',
              onstart(options) { options.reload(); },
              vite: { build: { outDir: 'dist-electron', rollupOptions: { external: ['electron'] } } },
            },
          ]),
          renderer(),
        ];
      })()
    : [];

  return {
  plugins: [
    react(),
    ...electronPlugins,
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: [
      'insightvex-demo.boxverse.ai',
      'localhost',
      '.localhost',
      '10.74.53.15',
      '127.0.0.1',
    ],
    hmr: false, // Completely disable HMR and WebSocket
    watch: {
      usePolling: false, // Disable file watching
    },
    proxy: {
      '/api': {
        // Smoke runs override via VITE_PROXY_TARGET (e.g. http://localhost:3001)
        // when validating against a fresh dev server instead of the demo box's PM2 cluster.
        target: process.env.VITE_PROXY_TARGET || 'http://localhost:3000',
        // PR8 multi-tenant: preserve the original Host header (e.g. hahow.localhost:5173)
        // so backend resolveTenantFromHostHeader can derive the subdomain. Setting
        // changeOrigin:true would rewrite Host to localhost:3000 and collapse every
        // tenant subdomain into the apex.
        changeOrigin: false,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    emptyOutDir: true,
    // Raise from default 500kB so the build doesn't warn on the (now smaller)
    // remaining oversized chunks. Real protection lives in CI / size budget.
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        // Split heavy vendor libs out of the entry chunk so they cache
        // independently of app code.
        //
        // CRITICAL RULE: any package that touches React at module-init
        // (reads React.version, extends React.PureComponent, etc.) MUST live
        // in the SAME chunk as React. Splitting those into separate chunks
        // makes them evaluate before React's exports populate, which throws
        // "Cannot read properties of undefined" on first paint.
        //
        // Verified 2026-05-01:
        //   - antd reads React.version synchronously
        //   - echarts-for-react extends React.PureComponent
        //   - react-markdown / react-syntax-highlighter wrap React components
        //
        // So the safe partition is:
        //   - vendor-ui:        everything React-touching (react, antd, rc-*,
        //                       @ant-design, react-markdown, echarts-for-react)
        //   - vendor-echarts:   echarts engine + zrender only (React-free)
        //   - vendor-markdown:  remark/rehype/micromark/refractor (React-free
        //                       text processors)
        //   - vendor-utils:     dayjs, luxon, axios, lodash
        //   - everything else:  rolled into the entry chunk
        manualChunks: (id: string) => {
          if (!id.includes('node_modules')) return undefined;
          // React-dependent vendor code — must stay together.
          if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler|antd|rc-[^/]+|@ant-design|@rc-component|react-markdown|react-syntax-highlighter|echarts-for-react)[\\/]/.test(id)) {
            return 'vendor-ui';
          }
          // Pure echarts engine — no React dependency at init.
          if (/[\\/]node_modules[\\/](echarts|zrender)[\\/]/.test(id)) {
            return 'vendor-echarts';
          }
          // Markdown text processors — no React.
          if (/[\\/]node_modules[\\/](remark-[^/]+|rehype-[^/]+|micromark[^/]*|mdast-[^/]+|unist-[^/]+|hast-[^/]+|refractor)[\\/]/.test(id)) {
            return 'vendor-markdown';
          }
          if (/[\\/]node_modules[\\/](dayjs|luxon|axios|lodash|lodash-es)[\\/]/.test(id)) {
            return 'vendor-utils';
          }
          return undefined;
        },
      },
    },
  },
  };
});
