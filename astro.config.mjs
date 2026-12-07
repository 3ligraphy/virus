// @ts-check
import { defineConfig, envField } from 'astro/config';
import vercel from '@astrojs/vercel';

export default defineConfig({
  vite: { build: { chunkSizeWarningLimit: 900 } },
  output: 'static',
  adapter: vercel(),
  env: {
    schema: {
      GEMINI_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      GEMINI_MODEL: envField.string({ context: 'server', access: 'public', optional: true, default: 'gemini-2.5-flash' }),
      FACTCHECK_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
});
