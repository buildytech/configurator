// Presets of the configurator: data only, no secrets. Provider keys are environment variables (keyEnv) that the
// installer asks for on the operator's machine; the configurator never sees them.

export type Profile = "saas-ru" | "saas-eu" | "private-server" | "private-browser";

export type Model = {
	id: string;
	label: string;
	upstream: string;
	contextWindow: number;
	maxTokens: number;
	price?: { inputPer1M: number; outputPer1M: number };
};

export type Provider = {
	id: string;
	label: string;
	jurisdiction: "ru" | "eu" | "us" | "global";
	baseUrl: string;
	keyEnv: string;
	headers?: Record<string, string>;
	quirks?: { uniqueToolCallIds?: boolean; echoFields?: string[] };
	body?: Record<string, unknown>;
	models: Model[];
};

export type Edition = Record<string, unknown> & {
	schemaVersion: 1;
	edition: string;
	profile: Profile;
	contour: "ru" | "eu" | "global";
	runtimes: string[];
	providers: Provider[];
	templates: string[];
};

/** Providers offered per contour. The first enabled one is the default model menu entry. */
export const PROVIDERS: Record<"ru" | "eu", { provider: Provider; note: string; defaultOn: boolean }[]> = {
	ru: [
		{
			defaultOn: true,
			note: "Default. Tool calling with Pi verified (vibechat-desktop ADR 0002 step 5).",
			provider: {
				id: "cloudru",
				label: "Cloud.ru GigaChat-4",
				jurisdiction: "ru",
				baseUrl: "https://foundation-models.api.cloud.ru/v1",
				keyEnv: "VIBECHAT_CLOUDRU_KEY",
				quirks: { echoFields: ["tool_state_id"] },
				models: [
					{
						id: "gigachat-4",
						label: "GigaChat-4 708B",
						upstream: "GigaChat/GigaChat-4-708B-A41",
						contextWindow: 1000000,
						maxTokens: 8192
					}
				]
			}
		},
		{
			defaultOn: false,
			note: "Yandex AI Studio, OpenAI-compatible. Replace FOLDER_ID with your Yandex Cloud folder (GET /v1/models lists it). Pi tool calling verified with DeepSeek V4.1 Flash on 2026-12-02.",
			provider: {
				id: "yandex",
				label: "Yandex Cloud Foundation Models",
				jurisdiction: "ru",
				baseUrl: "https://llm.api.cloud.yandex.net/v1",
				keyEnv: "VIBECHAT_YANDEX_KEY",
				quirks: { uniqueToolCallIds: true },
				models: [
					{
						id: "deepseek-v4.1-flash",
						label: "DeepSeek V4.1 Flash (Yandex)",
						upstream: "gpt://FOLDER_ID/deepseek-v4.1-flash/latest",
						contextWindow: 128000,
						maxTokens: 8192
					},
					{
						id: "yandexgpt",
						label: "YandexGPT 5.1",
						upstream: "gpt://FOLDER_ID/yandexgpt-5.1/latest",
						contextWindow: 32768,
						maxTokens: 8000
					}
				]
			}
		},
		{
			defaultOn: false,
			note: "Any OpenAI-compatible provider inside RU jurisdiction (for example immers). Edit the address and model.",
			provider: {
				id: "rucompat",
				label: "OpenAI-compatible (RU)",
				jurisdiction: "ru",
				baseUrl: "https://api.example.ru/v1",
				keyEnv: "VIBECHAT_RUCOMPAT_KEY",
				models: [{ id: "model", label: "Model", upstream: "model", contextWindow: 131072, maxTokens: 8192 }]
			}
		}
	],
	eu: [
		{
			defaultOn: true,
			note: "OpenRouter (credits sold as a product feature, not as raw model access).",
			provider: {
				id: "openrouter",
				label: "OpenRouter",
				jurisdiction: "global",
				baseUrl: "https://openrouter.ai/api/v1",
				keyEnv: "VIBECHAT_OPENROUTER_KEY",
				headers: { "X-Title": "VibeChat" },
				models: [
					{ id: "gpt-oss-120b", label: "gpt-oss-120b", upstream: "openai/gpt-oss-120b", contextWindow: 131072, maxTokens: 8192 }
				]
			}
		},
		{
			defaultOn: false,
			note: "xAI Grok API (OpenAI-compatible). Pi tool calling verified with Grok 4.20 on 2026-12-02.",
			provider: {
				id: "xai",
				label: "xAI Grok",
				jurisdiction: "us",
				baseUrl: "https://api.x.ai/v1",
				keyEnv: "VIBECHAT_XAI_KEY",
				models: [
					{ id: "grok-4.20", label: "Grok 4.20", upstream: "grok-4.20-0309-non-reasoning", contextWindow: 2000000, maxTokens: 8192 }
				]
			}
		}
	]
};

export const TEMPLATES = [
	{ id: "svelte", label: "Svelte (Vite, SPA, JSON fixtures)" },
	{ id: "react", label: "React (Vite, SPA, JSON fixtures)" },
	{ id: "templ", label: "Go templ (fastygo/starter, SSR, PocketBase)" },
	{ id: "empty", label: "Empty (import a ZIP)" }
];

export const PROFILES: { id: Profile; title: string; text: string }[] = [
	{ id: "saas-ru", title: "SaaS RU", text: "Your own cloud constructor in Russia: Pi agents, RU providers only, YooKassa, data on a Russian VPS." },
	{ id: "saas-eu", title: "SaaS EU", text: "Your own cloud constructor in the EU/USA: Pi agents, OpenRouter or OpenAI-compatible providers, Robokassa." },
	{ id: "private-server", title: "Private server", text: "One user, own server, headless (the desktop app connects over SSH). Cursor SDK with your own key, or Pi." },
	{ id: "private-browser", title: "Private browser", text: "One user, own VPS, opened in a browser: a single isolated cell, a one-time sign-in token. Cursor SDK or Pi." }
];

export type Tier = "regular" | "extended";

/** License tiers (ADR 0004, Envato naming): the code is open, the license pays for rights, support, updates and content. */
export const TIERS: { id: Tier; title: string; price: string; text: string; profiles: Profile[] }[] = [
	{
		id: "regular",
		title: "Regular",
		price: "5000 RUB",
		text: "Private edition: one user (the owner), your own server, the Cursor SDK with your own key. 12 months of updates.",
		profiles: ["private-server", "private-browser"]
	},
	{
		id: "extended",
		title: "Extended",
		price: "from 20000 RUB",
		text: "SaaS: unlimited users (a free team or paid external users). The install runs Pi agents through the provider gateway. Per-tenant Cursor keys (BYOK) are planned, not available yet. 12 months of updates.",
		profiles: ["saas-ru", "saas-eu", "private-server", "private-browser"]
	}
];

/** The tier a profile is sold under by default. */
export function tierFor(profile: Profile): Tier {
	return profile.startsWith("saas-") ? "extended" : "regular";
}

/** The "Use this template" link of the SaaS template repository (Git is the control plane of an extended install). */
export const TEMPLATE_REPO = "https://github.com/buildytech/saas-template";
export const USE_TEMPLATE = "https://github.com/new?template_name=saas-template&template_owner=buildytech";

export const CURSOR_SDK_KEY_ENV = "CURSOR_API_KEY";

/** Private editions (private-server, private-browser) have no control plane: no CP_* secret, no billing. */
export function isPrivate(profile: string): boolean {
	return !profile.startsWith("saas-");
}

/** The repository Secrets the deploy workflow reads: fixed ones plus the raw secret names of the edition. */
export function deploySecrets(e: Edition): { name: string; what: string }[] {
	const priv = isPrivate(e.profile);
	const out = [
		{ name: "VPS_HOST", what: "server host" },
		{ name: "VPS_USER", what: priv ? "SSH user (root, or a user with passwordless sudo)" : "SSH user" },
		{ name: "SSH_KEY", what: "private SSH key of that user (a key used only for the deploy)" },
		{ name: "VPS_KNOWN_HOSTS", what: "line from ssh-keyscan -t ed25519 <host> (recommended)" },
		{ name: "LICENSE_FILE", what: priv ? "content of license.json (its host is your appDomain)" : "content of license.json" },
		{ name: "SECRETS_AGE", what: "optional: age-encrypted env file instead of the raw secrets below" }
	];
	const seen = new Set<string>();
	for (const p of e.providers) {
		if (!seen.has(p.keyEnv)) {
			seen.add(p.keyEnv);
			out.push({ name: p.keyEnv, what: p.label + " API key" });
		}
	}
	if (e.runtimes.includes("cursor-sdk")) {
		out.push({
			name: CURSOR_SDK_KEY_ENV,
			what: "your Cursor API key; the deploy stores it in the server's secrets file and removes it from the env file. Optional: leave it unset and paste the key in Studio, Settings, Models and keys"
		});
	}
	if (priv) return out;
	const bill = e.billing as { gateway?: string } | undefined;
	if (bill?.gateway === "yookassa") out.push({ name: "CP_YOOKASSA_SHOP_ID", what: "YooKassa shop id" }, { name: "CP_YOOKASSA_SECRET_KEY", what: "YooKassa secret key" });
	if (bill?.gateway === "robokassa")
		out.push({ name: "CP_ROBOKASSA_LOGIN", what: "Robokassa login" }, { name: "CP_ROBOKASSA_PASSWORD1", what: "Robokassa password 1" }, { name: "CP_ROBOKASSA_PASSWORD2", what: "Robokassa password 2" });
	out.push({ name: "CP_MASTER_KEY", what: "openssl rand -base64 32 (encrypts login provider secrets)" });
	return out;
}

/** What to prepare on the server before the first deploy of a private edition (Debian 13, amd64). */
export function privateServerPrep(e: Edition): string[] {
	const domain = (e.branding as { appDomain?: string } | undefined)?.appDomain || "<your domain>";
	const out = [
		"A fresh Debian 13 (trixie) amd64 server. The deploy installs the vibechat-server package (it carries the Cursor SDK bridge) with apt-get; nothing else to install by hand.",
		"An SSH user for the deploy with an SSH key used only for this, and passwordless sudo (a line in /etc/sudoers.d/ such as: deploy ALL=(ALL) NOPASSWD:ALL), or use root."
	];
	if (e.profile === "private-browser") {
		out.push(
			`The A record of ${domain} points at the server; ports 80 and 443 are open. The deploy installs Caddy, which gets the TLS certificate by itself (DEPLOY_TLS=none in deploy.env if you run your own proxy).`
		);
	} else {
		out.push("The server has no public site: the desktop app reaches it through an SSH tunnel.");
	}
	out.push("Put the server's key in VPS_KNOWN_HOSTS (ssh-keyscan -t ed25519 <host>).");
	return out;
}

/** Agent runtimes of an edition: Pi (model providers), Cursor SDK (its own key), or both. */
export type Agent = "pi" | "cursor-sdk" | "both";

export const AGENTS: { id: Agent; title: string; text: string; saas: boolean }[] = [
	{ id: "pi", title: "Pi", text: "The Pi agent uses the model providers you pick below. Each provider has its own key (keyEnv).", saas: true },
	{
		id: "cursor-sdk",
		title: "Cursor SDK",
		text: "A standalone Cursor agent with your own Cursor key. Not a model provider. Private profiles only.",
		saas: false
	},
	{
		id: "both",
		title: "Both",
		text: "Pi (with the providers below) and the Cursor SDK (your own Cursor key) on the same private server.",
		saas: false
	}
];

export function agentOf(e: Edition): Agent {
	const pi = e.runtimes.includes("pi");
	const cur = e.runtimes.includes("cursor-sdk");
	if (pi && cur) return "both";
	if (cur) return "cursor-sdk";
	return "pi";
}

const defaultProviders = (contour: Edition["contour"]): Provider[] =>
	PROVIDERS[contour === "ru" ? "ru" : "eu"].filter((p) => p.defaultOn).map((p) => structuredClone(p.provider));

/** Apply an agent choice: Pi-only is ["pi"], Cursor-only is ["cursor-sdk"] with no providers, Both is both (Pi first). */
export function applyAgent(e: Edition, agent: Agent): Edition {
	const out: Edition = { ...e, providers: e.providers.map((p) => structuredClone(p)) };
	if (out.profile.startsWith("saas-")) agent = "pi";
	if (agent === "pi") {
		out.runtimes = ["pi"];
		delete out.cursorSdk;
		if (!out.providers.length) out.providers = defaultProviders(out.contour);
	} else if (agent === "cursor-sdk") {
		out.runtimes = ["cursor-sdk"];
		out.cursorSdk = { keyEnv: CURSOR_SDK_KEY_ENV };
		out.providers = [];
	} else {
		out.runtimes = ["pi", "cursor-sdk"];
		out.cursorSdk = { keyEnv: CURSOR_SDK_KEY_ENV };
		if (!out.providers.length) out.providers = defaultProviders(out.contour);
	}
	return out;
}

/** A fresh edition for a profile with the defaults the owner agreed on (ADR 0003). */
export function preset(profile: Profile, tier?: Tier, agent?: Agent): Edition {
	const ru = profile === "saas-ru";
	const saas = profile.startsWith("saas-");
	const contour = ru ? "ru" : "eu";
	const providers = PROVIDERS[contour].filter((p) => p.defaultOn).map((p) => structuredClone(p.provider));
	const e: Edition = {
		schemaVersion: 1,
		edition: ru ? "vibebuildy-ru" : profile === "saas-eu" ? "vibebuildy-eu" : profile,
		profile,
		contour,
		dataRegion: ru ? "ru" : "eu",
		channel: "stable",
		runtimes: ["pi"],
		providers,
		templates: ["svelte", "react", "templ"],
		license: tier ?? tierFor(profile)
	};
	if (saas) {
		e.auth = ru ? { kind: "pocketbase" } : { kind: "oidc", issuers: [{ issuer: "https://auth.example.com", label: "Sign in", registration: "dcr" }] };
		e.access = { signup: "invite", questionnaire: true, previewModeration: "manual" };
		e.billing = ru
			? { gateway: "yookassa", currency: "RUB", mode: "fake", creditsPerUnit: 1, fiscal: "54fz" }
			: { gateway: "robokassa", currency: "EUR", mode: "fake", creditsPerUnit: 100, fiscal: "none" };
		e.plans = ru
			? [
					{ id: "start", name: "Start", price: 2000, period: "month", credits: 2000, limits: { cells: 1, projects: 5, members: 1, sleepAfterMinutes: 30 } },
					{ id: "pro", name: "Pro", price: 5000, period: "month", credits: 5000, limits: { cells: 1, projects: 20, members: 3, sleepAfterMinutes: 60 } },
					{ id: "team", name: "Team", price: 20000, period: "month", credits: 20000, limits: { cells: 3, projects: 100, members: 10, sleepAfterMinutes: 120 } }
				]
			: [
					{ id: "start", name: "Start", price: 25, period: "month", credits: 2500, limits: { cells: 1, projects: 5, members: 1, sleepAfterMinutes: 30 } },
					{ id: "pro", name: "Pro", price: 60, period: "month", credits: 6000, limits: { cells: 1, projects: 20, members: 3, sleepAfterMinutes: 60 } }
				];
		e.creditPacks = ru
			? [
					{ id: "c1000", price: 1000, credits: 1000 },
					{ id: "c5000", price: 5000, credits: 5000 }
				]
			: [{ id: "c1000", price: 10, credits: 1000 }];
		e.branding = { name: ru ? "VibeBuildy" : "VibeBuildy EU", appDomain: ru ? "app.example.ru" : "app.example.com", previewDomain: ru ? "preview.example-usercontent.ru" : "preview.example-usercontent.com" };
		e.legal = { operatorName: "", operatorContact: "", offer: ru ? "offer-ru-v1" : "terms-eu-v1", privacy: ru ? "pd-policy-ru-v1" : "privacy-eu-v1", ...(ru ? {} : { cookies: "cookies-eu-v1", dpa: "dpa-eu-v1" }) };
	} else {
		e.branding = { name: "VibeChat", appDomain: "localhost", previewDomain: "preview.localhost" };
	}
	return saas ? e : applyAgent(e, agent ?? "both");
}

/** The install command for an edition file saved next to it as edition.json. */
export function installCommand(e: Edition): string {
	const url = "https://github.com/buildytech/control-plane/releases/latest/download/install.sh";
	if (e.profile === "private-server") {
		return "Desktop app: Start screen > Set up a new server (the existing wizard), then copy edition.json to /var/lib/vibechat/edition.json";
	}
	return `curl -fsSL ${url} -o install.sh && sh install.sh --edition ./edition.json`;
}
