import { cpSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [{
    name: 'copy-static-assets',
    apply: 'build',
    closeBundle() {
      cpSync(resolve(root, 'assets'), resolve(root, 'dist', 'assets'), { recursive: true });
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
        profile: resolve(root, 'profile.html'),
        settings: resolve(root, 'settings.html'),
        cart: resolve(root, 'cart.html'),
        messages: resolve(root, 'messages.html'),
        requests: resolve(root, 'requests.html'),
      },
    },
  },
});