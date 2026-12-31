import { defineConfig } from 'vite';

// Las redes sociales solo aceptan una dirección completa para la imagen de portada.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export default defineConfig({
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { host: '127.0.0.1' },
  plugins: [{ name: 'portada', transformIndexHtml: (html) => (host ? html.replace('content="/portada.jpg"', `content="https://${host}/portada.jpg"`) : html) }],
});
