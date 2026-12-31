import { defineConfig, type Plugin } from 'vite';

// Las redes sociales solo aceptan una dirección completa para la imagen de portada.
const host = process.env.VERCEL ? 'universo-errante.vercel.app' : '';

/** Los estilos van dentro de la página: la portada se pinta con la primera respuesta y nunca aparece sin ellos. */
const inlineCss: Plugin = {
  name: 'estilos-en-la-pagina',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      return html.replace(/\s*<link rel="stylesheet"[^>]*href="\/([^"]+\.css)"[^>]*>/g, (tag, file: string) => {
        const css = bundle?.[file];
        if (css?.type !== 'asset') return tag;
        delete bundle![file];
        return `\n    <style>${String(css.source).trim()}</style>`;
      });
    },
  },
};

export default defineConfig({
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { host: '127.0.0.1' },
  plugins: [inlineCss, { name: 'portada', transformIndexHtml: (html) => (host ? html.replace('content="/portada.jpg"', `content="https://${host}/portada.jpg"`) : html) }],
});
