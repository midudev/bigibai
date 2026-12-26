// @ts-check
import path from 'node:path'

import { defineConfig, envField } from 'astro/config'
import sitemap from '@astrojs/sitemap'

import tailwindcss from '@tailwindcss/vite'

import cloudflare from '@astrojs/cloudflare'

// https://astro.build/config
export default defineConfig({
  site: 'https://www.bigibai.com',
  devToolbar: { enabled: false },
  // 'compile': imágenes optimizadas en build, sin binding de Cloudflare Images
  adapter: cloudflare({ imageService: 'compile' }),
  // No usamos Astro.session: evita que el adapter cree un KV para sesiones
  session: false,
  integrations: [
    sitemap({
      // Las páginas privadas llevan noindex
      filter: (page) => !/^\/(admin|dashboard|auth\/confirmar)\/?$/.test(new URL(page).pathname),
      // Mismas URLs que el canonical: sin barra final
      serialize(item) {
        const url = new URL(item.url)
        if (url.pathname !== '/') url.pathname = url.pathname.replace(/\/$/, '')
        return { ...item, url: url.href }
      },
    }),
  ],
  output: 'server',
  // Las acciones solo reciben un email, un token de Turnstile, un código o un id de logro
  security: { checkOrigin: true, actionBodySizeLimit: 16 * 1024 },
  // Se leen al ejecutar (secrets del Worker; en local, .env.local), así que no acaban en el bundle
  env: {
    schema: {
      PUBLIC_SUPABASE_URL: envField.string({ context: 'server', access: 'secret' }),
      PUBLIC_SUPABASE_KEY: envField.string({ context: 'server', access: 'secret' }),
      // Sólo para el cliente de datos y el reenvío de IP en llamadas concretas de Auth.
      SUPABASE_SECRET_KEY: envField.string({ context: 'server', access: 'secret' }),
      TURNSTILE_SECRET_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      COUPON_HMAC_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
      ENCRYPTION_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
      SALT_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      ADMIN_USERS_IDS: envField.string({ context: 'server', access: 'secret', default: '' }),
      TOTAL_COUPONS: envField.number({ context: 'server', access: 'secret', default: 0 }),
      EXPERIENCE_ENABLED: envField.boolean({ context: 'server', access: 'secret', default: true }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve('./src'),
      },
    },
    build: {
      // No incrustar scripts pequeños en el HTML: la CSP prohíbe scripts inline
      assetsInlineLimit: (filePath) => (/\.[cm]?js$/.test(filePath) ? false : undefined),
      rolldownOptions: {
        output: {
          // three.js en su propio chunk: un cambio en el juego no obliga a volver a descargarlo
          codeSplitting: {
            groups: [{ name: 'three', test: /[\\/]node_modules[\\/]three[\\/]/ }],
          },
        },
      },
    },
  },
})
