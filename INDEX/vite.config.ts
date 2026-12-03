import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ and builds standalone single-file HTML bundle.
      {
        name: 'copy-assets-and-export-single-html',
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

          const distHtmlPath = path.join(distDir, 'index.html');
          if (!fs.existsSync(distHtmlPath)) return;

          let html = fs.readFileSync(distHtmlPath, 'utf8');

          // Inline stylesheet links pointing to /assets/*.css
          html = html.replace(
            /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["'](\/assets\/[^"']+\.css)["'][^>]*>/gi,
            (_match, href: string) => {
              const cssPath = path.join(distDir, href.replace(/^\//, ''));
              if (!fs.existsSync(cssPath)) return _match;
              const css = fs.readFileSync(cssPath, 'utf8').replace(/<\/style/gi, '<\\/style');
              return `<style>${css}</style>`;
            }
          );

          // Inline module scripts pointing to /assets/*.js
          html = html.replace(
            /<script\b[^>]*type=["']module["'][^>]*src=["'](\/assets\/[^"']+\.js)["'][^>]*><\/script>/gi,
            (_match, src: string) => {
              const jsPath = path.join(distDir, src.replace(/^\//, ''));
              if (!fs.existsSync(jsPath)) return _match;
              const js = fs.readFileSync(jsPath, 'utf8').replace(/<\/script/gi, '<\\/script');
              return `<script type="module">${js}</script>`;
            }
          );

          fs.writeFileSync(path.join(distDir, 'boithokkhana.html'), html, 'utf8');
          const publicDir = path.resolve(__dirname, 'public');
          fs.mkdirSync(publicDir, {recursive: true});
          fs.writeFileSync(path.join(publicDir, 'boithokkhana.html'), html, 'utf8');
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
