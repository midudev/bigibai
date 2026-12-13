import { bindings, defineConfig, triggers } from "cf/config";

/**
 * Secret-like files were detected but not read or migrated: .env.example, .env.local, dist/server/.dev.vars. Only `secrets.required` entries are migrated.
 * @see https://developers.cloudflare.com/workers/configuration/secrets/
 */

export default defineConfig({
	// Cuenta dueña de la zona bigibai.com
	accountId: "8817a7505a3fb59b2a44ab4b00edede0",
	worker: {
		name: "bigibai",
		// El entrypoint y el binding `ASSETS` los añade @astrojs/cloudflare
		compatibilityDate: "2026-10-12",
		// src/utils/crypto.ts usa el módulo `crypto` de Node
		compatibilityFlags: [
			"nodejs_compat",
		],
		// Rutas sobre los registros DNS con proxy de la zona. Sin workers.dev ni URLs de preview:
		// se saltarían el WAF y el rate limiting de la zona
		workersDev: false,
		previewUrls: false,
		observability: {
			enabled: true,
			redactQueryString: true,
			// Conservar sólo los eventos de aplicación, sin peticiones automáticas.
			logs: { invocationLogs: false },
		},
		triggers: [
			triggers.fetch({
				pattern: "www.bigibai.com/*",
				zone: "bigibai.com",
			}),
			triggers.fetch({
				pattern: "bigibai.com/*",
				zone: "bigibai.com",
			}),
		],
		// Rate limiting (src/services/ratelimit.ts). El periodo solo puede ser de 10 o 60 segundos
		// y cada namespace tiene que ser único en la cuenta de Cloudflare
		env: {
			// Enlace mágico: Supabase tampoco deja pedir otro al mismo email antes de un minuto
			MAGIC_LINK_EMAIL_LIMITER: bindings.rateLimit({
				namespace: "2026001",
				simple: {
					limit: 1,
					period: 60,
				},
			}),
			MAGIC_LINK_IP_LIMITER: bindings.rateLimit({
				namespace: "2026002",
				simple: {
					limit: 5,
					period: 60,
				},
			}),
			COUPON_IP_LIMITER: bindings.rateLimit({
				namespace: "2026003",
				simple: {
					limit: 10,
					period: 60,
				},
			}),
			COUPON_USER_LIMITER: bindings.rateLimit({
				namespace: "2026004",
				simple: {
					limit: 5,
					period: 60,
				},
			}),
			// Una muestra acotada de informes CSP por ubicación, sin usar datos de usuario.
			CSP_REPORT_LIMITER: bindings.rateLimit({
				namespace: "2026007",
				simple: { limit: 60, period: 60 },
			}),
			// Logros: cada juego los pide una vez al ganar; cada petición son dos consultas a la base
			ACHIEVEMENT_USER_LIMITER: bindings.rateLimit({
				namespace: "2026006",
				simple: {
					limit: 10,
					period: 60,
				},
			}),
		},
	},
});
