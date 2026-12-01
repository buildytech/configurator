import { PROFILES, PROVIDERS, TEMPLATES, installCommand, preset, type Edition, type Profile } from "./presets.ts";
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
		el("p", { class: "lead" }, "Choose a profile, providers, templates and plans. The result is an edition.json (parameters only, no secrets) and the install command. Keys are asked for by the installer on your server."),
		el("h2", {}, "1. Profile")
	);
	const grid = el("div", { class: "grid", role: "group", "aria-label": "Profile" });
	for (const p of PROFILES) {
		const b = el("button", { class: "card", type: "button", "aria-pressed": String(state.profile === p.id) }, el("h3", {}, p.title), el("span", { class: "muted" }, p.text));
		b.addEventListener("click", () => {
			state = preset(p.id);
			history.replaceState(null, "", "#" + p.id);
			render();
		});
		grid.append(b);
	}
	app.append(grid);

	const cols = el("div", { class: "cols" });
	const left = el("div");
	const right = el("div");
	cols.append(left, right);
	app.append(cols);

	// Providers by contour.
	left.append(el("h2", {}, "2. Model providers (" + (state.contour === "ru" ? "RU contour" : "EU/global") + ")"));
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
	if (state.profile.startsWith("private-")) {
		left.append(el("p", { class: "muted" }, "Private profiles may also use the Cursor SDK with your own key (BYOK, outside the RU contour). Runtimes: " + state.runtimes.join(", ")));
	} else {
		left.append(el("p", { class: "muted" }, "SaaS profiles run Pi agents only (the Cursor SDK may not be resold)."));
	}

	// Templates.
	left.append(el("h2", {}, "3. Project templates"));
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
	left.append(el("h2", {}, "4. Brand, domains, operator"));
	const b = (state.branding ??= {}) as Record<string, string>;
	left.append(text("Service name", b.name, (v) => (b.name = v)));
	left.append(text("App domain", b.appDomain, (v) => (b.appDomain = v)));
	left.append(text("Preview domain (a separate registrable domain)", b.previewDomain, (v) => (b.previewDomain = v)));
	if (state.profile.startsWith("saas-")) {
		const l = (state.legal ??= {}) as Record<string, string>;
		left.append(text("Operator (legal entity)", l.operatorName, (v) => (l.operatorName = v)));
		left.append(text("Operator contact email", l.operatorContact, (v) => (l.operatorContact = v)));
		const a = state.auth as { kind: string; issuers?: { issuer: string; label?: string; registration: "dcr" }[] };
		left.append(el("h2", {}, "5. Sign-in and billing"));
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
	right.append(row, el("h2", {}, "Install"), el("pre", {}, installCommand(state)));
	right.append(
		el(
			"p",
			{ class: "muted" },
			"The installer checks SHA256SUMS of the GitHub release, asks for the provider and payment keys on your machine (they are written to a root-only environment file, never sent to the configurator), lays out the edge, the cells, the provider gateway and, for SaaS, the control plane."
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
