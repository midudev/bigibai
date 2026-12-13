import { bindings, defineConfig, exports, triggers } from "cf/config";

export default defineConfig({
	// Cuenta dueña de la zona bigibai.com (Adrian Satue)
	accountId: "8817a7505a3fb59b2a44ab4b00edede0",
	worker: {
		name: "bigibai-factory-hub",
		compatibilityDate: "2026-10-12",
		entrypoint: "src/index.ts",
		workersDev: false,
		previewUrls: false,
		observability: {
			enabled: true,
			redactQueryString: true,
			logs: {
				invocationLogs: false,
			},
		},
		triggers: [
			triggers.fetch({
				pattern: "www.bigibai.com/factory-hub/*",
				zone: "bigibai.com",
			}),
			triggers.fetch({
				pattern: "bigibai.com/factory-hub/*",
				zone: "bigibai.com",
			}),
		],
		env: {
			ALLOWED_ORIGINS: bindings.text("https://www.bigibai.com,https://bigibai.com"),
			FACTORY_ROOM: bindings.durableObject({
				/**
				 * cf migrate: `FACTORY_ROOM` binds to `FactoryRoom`, which this Worker exports. Use `exports.FactoryRoom` from `cloudflare:workers` (or `ctx.exports.FactoryRoom`) instead: it's typed, and in a Preview it stays inside the Preview. Then remove `FACTORY_ROOM` from `worker.env`.
				 * @see https://developers.cloudflare.com/workers/runtime-apis/context/#exports
				 */
				worker: "bigibai-factory-hub",
				exportName: "FactoryRoom",
			}),
			CONNECT_GUARD: bindings.durableObject({
				/**
				 * cf migrate: `CONNECT_GUARD` binds to `ConnectGuard`, which this Worker exports. Use `exports.ConnectGuard` from `cloudflare:workers` (or `ctx.exports.ConnectGuard`) instead: it's typed, and in a Preview it stays inside the Preview. Then remove `CONNECT_GUARD` from `worker.env`.
				 * @see https://developers.cloudflare.com/workers/runtime-apis/context/#exports
				 */
				worker: "bigibai-factory-hub",
				exportName: "ConnectGuard",
			}),
			HUB_DIRECTORY: bindings.durableObject({
				/**
				 * cf migrate: `HUB_DIRECTORY` binds to `HubDirectory`, which this Worker exports. Use `exports.HubDirectory` from `cloudflare:workers` (or `ctx.exports.HubDirectory`) instead: it's typed, and in a Preview it stays inside the Preview. Then remove `HUB_DIRECTORY` from `worker.env`.
				 * @see https://developers.cloudflare.com/workers/runtime-apis/context/#exports
				 */
				worker: "bigibai-factory-hub",
				exportName: "HubDirectory",
			}),
			// Conexiones nuevas por IP (src/index.ts). El namespace no puede repetirse en la cuenta (ver ../../cloudflare.config.ts)
			CONNECT_LIMITER: bindings.rateLimit({
				namespace: "2026005",
				simple: {
					limit: 60,
					period: 60,
				},
			}),
		},
		exports: {
			FactoryRoom: exports.durableObject({
				storage: "sqlite",
			}),
			ConnectGuard: exports.durableObject({
				storage: "sqlite",
			}),
			HubDirectory: exports.durableObject({
				storage: "sqlite",
			}),
		},
	},
});
