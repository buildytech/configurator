import { AGENTS, CURSOR_SDK_KEY_ENV, PROFILES, PROVIDERS, TEMPLATES, TIERS, TEMPLATE_REPO, USE_TEMPLATE, agentOf, applyAgent, deploySecrets, installCommand, isPrivate, preset, privateServerPrep, tierFor, type Agent, type Edition, type Profile, type Tier } from "./presets.ts";
import { validate } from "./validate.ts";
import { legalDocs } from "./legal.ts";

let state: Edition = preset(fromHash() ?? "saas-ru");

function fromHash(): Profile | null {
	const h = location.hash.replace("#", "");
	return PROFILES.some((p) => p.id === h) ? (h as Profile) : null;
}

const app = document.getElementById("app")!;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...kids: (Node | string)[]) {
	const n = document.createElement(tag);
	for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
	for (const k of kids) n.append(k);
	return n;
}

function render() {
	app.replaceChildren();
	app.append(
		el("h1", {}, "VibeChat configurator"),
		el("p", { class: "lead" }, "Choose a license, a profile, providers, templates and plans. The result is an edition.json (parameters only, no secrets) and how to deploy it. Keys stay on your server or in your repository Secrets."),
		el("h2", {}, "1. License")
	);
	const tier: Tier = (state.license as Tier | undefined) ?? tierFor(state.profile);
	const tiers = el("div", { class: "grid", role: "group", "aria-label": "License" });
	for (const t of TIERS) {
		const b = el("button", { class: "card", type: "button", "aria-pressed": String(tier === t.id) }, el("h3", {}, t.title + " \u00b7 " + t.price), el("span", { class: "muted" }, t.text));
		b.addEventListener("click", () => {
			const profile = t.profiles.includes(state.profile) ? state.profile : t.profiles[0];
			state = preset(profile, t.id);
			history.replaceState(null, "", "#" + profile);
			render();
		});
		tiers.append(b);
	}
	app.append(tiers, el("p", { class: "muted" }, "The code is open (Apache-2.0); the license pays for the right to run the edition, support, updates and the content channel (templates and the agent harness). Without a license file the product runs in base mode: one user, no paid content."));
	app.append(el("h2", {}, "2. Profile"));
	const grid = el("div", { class: "grid", role: "group", "aria-label": "Profile" });
	for (const p of PROFILES.filter((p) => TIERS.find((t) => t.id === tier)!.profiles.includes(p.id))) {
		const b = el("button", { class: "card", type: "button", "aria-pressed": String(state.profile === p.id) }, el("h3", {}, p.title), el("span", { class: "muted" }, p.text));
		b.addEventListener("click", () => {
			state = preset(p.id, tier);
			history.replaceState(null, "", "#" + p.id);
			render();
		});
		grid.append(b);
	}
	app.append(grid);

	const agent: Agent = agentOf(state);
	const saas = state.profile.startsWith("saas-");
	app.append(el("h2", {}, "3. Agent"));
	app.append(el("p", { class: "muted" }, "Pi is an agent that calls the model providers you pick. The Cursor SDK is a separate standalone agent with its own Cursor key, not a model provider."));
	const agents = el("div", { class: "grid", role: "group", "aria-label": "Agent" });
	for (const a of AGENTS) {
		const blocked = saas && !a.saas;
		const reason = blocked
			? "Not available on a SaaS profile: the operator's Cursor key may not be resold. Per-tenant Cursor keys (BYOK) are planned in ADR 0004. SaaS runs Pi through the provider gateway."
			: a.text;
		const b = el(
			"button",
			{ class: "card", type: "button", "aria-pressed": String(agent === a.id), ...(blocked ? { disabled: "", "aria-disabled": "true", title: reason } : {}) },
			el("h3", {}, a.title),
			el("span", { class: "muted" }, reason)
		);
		if (!blocked) {
			b.addEventListener("click", () => {
				state = applyAgent(state, a.id);
				render();
			});
		}
		agents.append(b);
	}
	app.append(agents);
	if (agent === "cursor-sdk" || agent === "both") {
		app.append(
			el(
				"p",
				{},
				"Cursor SDK key: ",
				el("code", {}, CURSOR_SDK_KEY_ENV),
				el("span", { class: "muted" }, " — same idea as a provider's keyEnv. On a private server set it in Studio Settings → Models and keys, or with vibechat-server set-key (stored in secrets/cursor-key). The cursor-sdk-bridge process receives it as CURSOR_API_KEY.")
			)
		);
	}

	const cols = el("div", { class: "cols" });
	const left = el("div");
	const right = el("div");
	cols.append(left, right);
	app.append(cols);

	// Providers: only when Pi is selected (Pi-only or Both). Cursor-only has no providers.
	if (agent === "pi" || agent === "both") {
		left.append(el("h2", {}, "4. Model providers (" + (state.contour === "ru" ? "RU contour" : "EU/global") + ")"));
		const list = PROVIDERS[state.contour === "ru" ? "ru" : "eu"];
		for (const item of list) {
			const on = state.providers.some((p) => p.id === item.provider.id);
			const cb = el("input", { type: "checkbox" }) as HTMLInputElement;
			cb.checked = on;
			cb.addEventListener("change", () => {
				state.providers = cb.checked ? [...state.providers, structuredClone(item.provider)] : state.providers.filter((p) => p.id !== item.provider.id);
				render();
			});
			left.append(el("label", {}, cb, el("span", {}, item.provider.label + " ", el("small", {}, "(" + item.provider.keyEnv + ") " + item.note))));
		}
	}

	// Templates.
	left.append(el("h2", {}, "5. Project templates"));
	for (const t of TEMPLATES) {
		const cb = el("input", { type: "checkbox" }) as HTMLInputElement;
		cb.checked = state.templates.includes(t.id);
		cb.addEventListener("change", () => {
			state.templates = cb.checked ? [...state.templates, t.id] : state.templates.filter((x) => x !== t.id);
			render();
		});
		left.append(el("label", {}, cb, el("span", {}, t.label)));
	}

	// Brand, domains, operator.
	left.append(el("h2", {}, "6. Brand, domains, operator"));
	const b = (state.branding ??= {}) as Record<string, string>;
	left.append(text("Service name", b.name, (v) => (b.name = v)));
	left.append(text("App domain", b.appDomain, (v) => (b.appDomain = v)));
	left.append(text("Preview domain (a separate registrable domain)", b.previewDomain, (v) => (b.previewDomain = v)));
	if (state.profile.startsWith("saas-")) {
		const l = (state.legal ??= {}) as Record<string, string>;
		left.append(text("Operator (legal entity)", l.operatorName, (v) => (l.operatorName = v)));
		left.append(text("Operator contact email", l.operatorContact, (v) => (l.operatorContact = v)));
		const a = state.auth as { kind: string; issuers?: { issuer: string; label?: string; registration: "dcr" }[] };
		left.append(el("h2", {}, "7. Sign-in, billing, security"));
		const sel = el("select") as HTMLSelectElement;
		for (const k of ["pocketbase", "oidc"]) sel.append(el("option", { value: k, ...(a.kind === k ? { selected: "" } : {}) }, k === "pocketbase" ? "PocketBase users (email + password)" : "OpenID Connect issuer (RFC 7591 registration)"));
		sel.addEventListener("change", () => {
			state.auth = sel.value === "oidc" ? { kind: "oidc", issuers: [{ issuer: "https://auth.example.com", label: "Sign in", registration: "dcr" }] } : { kind: "pocketbase" };
			render();
		});
		left.append(el("label", { class: "field" }, "Sign-in", sel));
		if (a.kind === "oidc" && a.issuers?.[0]) {
			const iss = a.issuers[0];
			left.append(text("Issuer URL", iss.issuer, (v) => (iss.issuer = v)));
		}
		const bill = state.billing as Record<string, unknown>;
		left.append(el("p", { class: "muted" }, `Billing: ${bill.gateway} in ${bill.currency}, mode ${bill.mode} (switch to "live" in the JSON once the shop is approved). Plans and limits are editable in the JSON (limits are set after cost measurement; price about 1.5x to 2x the cost).`));
		const sec = el("select") as HTMLSelectElement;
		const levels: [string, string][] = [
			["basic", "basic: password + TOTP for critical actions"],
			["hardware", "hardware: FIDO2 keys, signed edition commits"],
			["max", "max: two hardware keys + TPM"]
		];
		const cur = (state.security as string | undefined) ?? "basic";
		for (const [v, label] of levels) sec.append(el("option", { value: v, ...(cur === v ? { selected: "" } : {}) }, label));
		sec.addEventListener("change", () => {
			if (sec.value === "basic") delete state.security;
			else state.security = sec.value;
			render();
		});
		left.append(el("label", { class: "field" }, "Security level", sec));
		const acc = state.access as Record<string, unknown>;
		left.append(el("p", { class: "muted" }, `Access: signup ${acc.signup}, questionnaire ${acc.questionnaire}, preview moderation ${acc.previewModeration}.`));
	}

	// Output.
	right.append(el("h2", {}, "edition.json"));
	const ta = el("textarea", { "aria-label": "edition.json", spellcheck: "false" }) as HTMLTextAreaElement;
	ta.value = JSON.stringify(state, null, 2);
	const status = el("div");
	ta.addEventListener("change", () => {
		try {
			state = JSON.parse(ta.value);
			render();
		} catch (err) {
			status.replaceChildren(el("p", { class: "bad" }, "Not valid JSON: " + String(err)));
		}
	});
	right.append(ta, status);
	const problems = validate(state);
	status.append(
		problems.length === 0
			? el("p", { class: "ok" }, "Valid against schema/edition.schema.json (schemaVersion 1).")
			: el("div", {}, el("p", { class: "bad" }, `${problems.length} problem(s):`), el("ul", {}, ...problems.map((p) => el("li", {}, `${p.path}: ${p.message}`))))
	);
	const row = el("div", { class: "row" });
	const dl = el("button", { class: "btn", type: "button" }, "Download edition.json");
	dl.addEventListener("click", () => download("edition.json", JSON.stringify(state, null, 2) + "\n"));
	row.append(dl);
	for (const d of legalDocs(state)) {
		const lb = el("button", { class: "btn secondary", type: "button" }, d.id + ".md");
		lb.addEventListener("click", () => download(d.id + ".md", d.text));
		row.append(lb);
	}
	right.append(row, el("h2", {}, "Deploy via GitHub"));
	const priv = isPrivate(state.profile);
	const steps = el("ol", {});
	steps.append(
		el("li", {}, el("a", { href: USE_TEMPLATE, target: "_blank", rel: "noopener" }, "Use this template"), " (", el("a", { href: TEMPLATE_REPO, target: "_blank", rel: "noopener" }, "buildytech/saas-template"), "): create your own private repository (it serves SaaS and private editions)."),
		el("li", {}, "Replace its edition.json with the one above and commit it" + (state.security && state.security !== "basic" ? " (signed: your key goes to allowed_signers)." : ".")),
		priv
			? el("li", {}, "Prepare the server once:", el("ul", {}, ...privateServerPrep(state).map((x) => el("li", {}, x))))
			: el("li", {}, "Prepare the server once with the install command below."),
		el("li", {}, "Set the repository Secrets:", el("ul", {}, ...deploySecrets(state).map((x) => el("li", {}, el("code", {}, x.name), " \u2014 " + x.what)))),
		el("li", {}, "Run the deploy workflow (dry run first). Every push of edition.json deploys again; check-update tells you about new releases."),
		...(priv
			? [el("li", {}, "First sign-in: the deploy writes a one-time token to /opt/vibebuildy/first-login-token on the server (root only, never in the job log): read it once with sudo cat, sign in, delete the file. Then Settings, Agents.")]
			: [])
	);
	right.append(steps);
	if (priv) {
		right.append(el("h2", {}, "Manual install (without GitHub)"), el("pre", {}, installCommand(state)));
	} else {
		right.append(el("h2", {}, "Server preparation"), el("pre", {}, installCommand(state)));
	}
	right.append(
		el(
			"p",
			{ class: "muted" },
			(isPrivate(state.profile)
				? "The deploy checks SHA256SUMS of the GitHub releases and writes your keys to a root-only file on the server over SSH; the configurator never sees a key. The Cursor key ends up in the server's secrets file, not in its environment."
				: "The installer checks SHA256SUMS of the GitHub release, asks for the provider and payment keys on your machine (they are written to a root-only environment file, never sent to the configurator), lays out the edge, the cells, the provider gateway and, for SaaS, the control plane.")
		)
	);
	if (state.profile.startsWith("saas-")) {
		right.append(el("p", { class: "muted" }, "Legal documents are TEMPLATES, not legal advice: review them with a lawyer before publishing."));
	}
}

function text(label: string, value: string | undefined, set: (v: string) => void) {
	const i = el("input", { type: "text", value: value ?? "" }) as HTMLInputElement;
	i.addEventListener("change", () => {
		set(i.value.trim());
		render();
	});
	return el("label", { class: "field" }, label, i);
}

function download(name: string, body: string) {
	const a = el("a", { href: URL.createObjectURL(new Blob([body], { type: "application/octet-stream" })), download: name });
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

render();
