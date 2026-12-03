import { cpSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: './',
  envDir: root,
  publicDir: false,
  plugins: [{
    name: 'copy-static-assets',
    apply: 'build',
    closeBundle() {
      cpSync(resolve(root, 'assets'), resolve(root, 'dist', 'assets'), { recursive: true });
      mkdirSync(resolve(root, 'dist', 'js'), { recursive: true });
      cpSync(
        resolve(root, 'js', 'theme-bootstrap.js'),
        resolve(root, 'dist', 'js', 'theme-bootstrap.js'),
      );
    },
  }],
  build: {
    rollupOptions: {
      input: {
        home: resolve(root, 'index.html'),
        marketplace: resolve(root, 'marketplace.html'),
        product: resolve(root, 'product.html'),
        createListing: resolve(root, 'create-listing.html'),
        login: resolve(root, 'login.html'),
        signup: resolve(root, 'signup.html'),
        legal: resolve(root, 'legal.html'),
        profile: resolve(root, 'profile.html'),
        settings: resolve(root, 'settings.html'),
        cart: resolve(root, 'cart.html'),
        messages: resolve(root, 'messages.html'),
        requests: resolve(root, 'requests.html'),
      },
    },
  },
});