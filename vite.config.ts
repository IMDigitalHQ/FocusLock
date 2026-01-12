import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  server: {
    port: 5173,
    host: '0.0.0.0',
    hmr: {
      protocol: 'ws',
      host: 'localhost',
      port: 5173,
      clientPort: 5173,
    },
    // Proxy API requests to the backend server during development
    proxy: {
      '/api': {
        target: 'http://localhost:4173',
        changeOrigin: true,
      },
    },
  },
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    }
  },
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        pure_funcs: ['console.log', 'console.info'],
        passes: 2, // Extra optimization pass
      },
    },
    rollupOptions: {
      output: {
        manualChunks: {
          // Core dependencies (always needed)
          'vendor': ['react', 'react-dom'],
          'state': ['zustand'],
          'animations': ['framer-motion'],
          'icons': ['lucide-react'],
          'peer': ['peerjs', 'uuid'], // Focus Rooms (actively used)

          // AI libraries (lazy-loaded via dynamic import)
          // These will ONLY be loaded when user opens Voice Assistant or uses AI Coach
          'ai-transformers': ['@huggingface/transformers'],
          'ai-llm': ['@mlc-ai/web-llm'],
        },
      },
    },
    // Warn at 500KB (not 2MB!)
    chunkSizeWarningLimit: 500,
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'zustand', 'framer-motion', 'lucide-react'],
  },
});
