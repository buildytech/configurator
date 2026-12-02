import { test } from "node:test";
import assert from "node:assert/strict";
import { preset, PROFILES } from "../src/presets.ts";
import { validate } from "../src/validate.ts";

test("every profile preset is valid against the schema", () => {
	for (const p of PROFILES) {
		const problems = validate(preset(p.id));
		assert.deepEqual(problems, [], p.id + ": " + JSON.stringify(problems));
	}
});

test("SaaS refuses the Cursor SDK", () => {
	for (const id of ["saas-ru", "saas-eu"] as const) {
		const e = preset(id);
		e.runtimes = ["pi", "cursor-sdk"];
		assert.ok(validate(e).length > 0, id);
	}
});

test("the RU contour refuses a non-RU provider and a non-RU data region", () => {
	const e = preset("saas-ru");
	e.providers = [...e.providers, { ...e.providers[0], id: "openrouter", jurisdiction: "global" }];
	assert.ok(validate(e).some((p) => p.path.startsWith("/providers")));
	const f = preset("saas-ru");
	(f as Record<string, unknown>).dataRegion = "eu";
	assert.ok(validate(f).length > 0);
});

test("unknown fields and keys are rejected", () => {
	const e = preset("saas-eu") as Record<string, unknown>;
	e.apiKey = "x";
	assert.ok(validate(e).length > 0);
});

test("oidc needs at least one issuer registered by DCR", () => {
	const e = preset("saas-eu");
	e.auth = { kind: "oidc", issuers: [] };
	assert.ok(validate(e).length > 0);
});

test("pi needs a provider", () => {
	const e = preset("private-browser");
	e.providers = [];
	assert.ok(validate(e).length > 0);
	e.runtimes = ["cursor-sdk"];
	assert.deepEqual(validate(e), []);
});

test("license tiers: regular is private only, extended runs every profile", async () => {
	const { TIERS, tierFor, deploySecrets } = await import("../src/presets.ts");
	assert.equal(tierFor("saas-ru"), "extended");
	assert.equal(tierFor("private-browser"), "regular");
	assert.deepEqual(TIERS.find((t) => t.id === "regular")!.profiles, ["private-server", "private-browser"]);
	for (const p of PROFILES) {
		assert.deepEqual(validate(preset(p.id, "extended")), [], p.id + " extended");
	}
	const bad = preset("saas-ru", "regular");
	const problems = validate(bad);
	assert.ok(problems.some((x) => x.message.startsWith("profile-tier")), JSON.stringify(problems));
	const names = deploySecrets(preset("saas-ru")).map((x) => x.name);
	for (const n of ["VPS_HOST", "VPS_USER", "SSH_KEY", "LICENSE_FILE", "SECRETS_AGE", "CP_YOOKASSA_SECRET_KEY", "CP_MASTER_KEY"]) assert.ok(names.includes(n), n);
});

test("private editions: deploy secrets have no CP_* names, and the server preparation is stated", async () => {
	const { deploySecrets, privateServerPrep, applyAgent, preset, isPrivate } = await import("../src/presets.ts");
	assert.ok(isPrivate("private-browser") && isPrivate("private-server") && !isPrivate("saas-eu"));
	const e = applyAgent(preset("private-browser"), "both");
	const names = deploySecrets(e).map((x) => x.name);
	for (const n of ["VPS_HOST", "VPS_USER", "SSH_KEY", "VPS_KNOWN_HOSTS", "LICENSE_FILE", "CURSOR_API_KEY"]) assert.ok(names.includes(n), n);
	assert.ok(!names.some((n) => n.startsWith("CP_")), names.join(" "));
	assert.ok(names.includes(e.providers[0].keyEnv));
	const cursorOnly = deploySecrets(applyAgent(preset("private-browser"), "cursor-sdk")).map((x) => x.name);
	assert.ok(cursorOnly.includes("CURSOR_API_KEY") && !cursorOnly.some((n) => n.startsWith("VIBECHAT_")), cursorOnly.join(" "));
	assert.ok(privateServerPrep(e).join("\n").includes("80 and 443"));
	assert.ok(!privateServerPrep(preset("private-server")).join("\n").includes("80 and 443"));
});

test("security levels", () => {
	const e = preset("saas-eu");
	for (const s of ["hardware", "max"]) {
		e.security = s;
		assert.deepEqual(validate(e), [], s);
	}
	e.security = "paranoid";
	assert.ok(validate(e).length > 0);
});

test("the vendored schema matches its pin (schema/SOURCE.json)", async () => {
	const { readFileSync } = await import("node:fs");
	const { createHash } = await import("node:crypto");
	const src = JSON.parse(readFileSync(new URL("../schema/SOURCE.json", import.meta.url), "utf8"));
	const sum = createHash("sha256").update(readFileSync(new URL("../schema/edition.schema.json", import.meta.url))).digest("hex");
	assert.equal(src.repo, "buildytech/control-plane");
	assert.equal(sum, src.sha256);
});

test("agent choices: Pi-only, Cursor-only, Both", async () => {
	const { applyAgent, agentOf, CURSOR_SDK_KEY_ENV, preset } = await import("../src/presets.ts");
	const both = preset("private-browser");
	assert.deepEqual(both.runtimes, ["pi", "cursor-sdk"]);
	assert.equal(agentOf(both), "both");
	assert.deepEqual(both.cursorSdk, { keyEnv: CURSOR_SDK_KEY_ENV });
	assert.ok(both.providers.length > 0);
	assert.deepEqual(validate(both), [], JSON.stringify(validate(both)));

	const pi = applyAgent(both, "pi");
	assert.deepEqual(pi.runtimes, ["pi"]);
	assert.equal(pi.cursorSdk, undefined);
	assert.ok(pi.providers.length > 0);
	assert.deepEqual(validate(pi), [], "pi-only: " + JSON.stringify(validate(pi)));

	const cur = applyAgent(preset("private-server"), "cursor-sdk");
	assert.deepEqual(cur.runtimes, ["cursor-sdk"]);
	assert.deepEqual(cur.providers, []);
	assert.deepEqual(cur.cursorSdk, { keyEnv: "CURSOR_API_KEY" });
	assert.deepEqual(validate(cur), [], "cursor-only: " + JSON.stringify(validate(cur)));
});

test("SaaS refuses Cursor SDK and Both; applyAgent stays on Pi", async () => {
	const { applyAgent, agentOf, preset } = await import("../src/presets.ts");
	for (const id of ["saas-ru", "saas-eu"] as const) {
		const e = preset(id);
		assert.equal(agentOf(e), "pi");
		assert.deepEqual(e.runtimes, ["pi"]);
		assert.equal(e.cursorSdk, undefined);
		const forced = applyAgent(e, "cursor-sdk");
		assert.deepEqual(forced.runtimes, ["pi"]);
		assert.ok(forced.providers.length > 0);
		const both = applyAgent(e, "both");
		assert.deepEqual(both.runtimes, ["pi"]);
		e.runtimes = ["pi", "cursor-sdk"];
		e.cursorSdk = { keyEnv: "CURSOR_API_KEY" };
		const problems = validate(e);
		assert.ok(problems.length > 0, id + " accepted cursor-sdk");
	}
});

test("deploySecrets lists CURSOR_API_KEY only when Cursor SDK is selected", async () => {
	const { applyAgent, deploySecrets, preset } = await import("../src/presets.ts");
	const names = (e: ReturnType<typeof preset>) => deploySecrets(e).map((x) => x.name);
	assert.ok(!names(preset("saas-ru")).includes("CURSOR_API_KEY"));
	assert.ok(names(preset("private-browser")).includes("CURSOR_API_KEY"));
	assert.ok(names(applyAgent(preset("private-browser"), "cursor-sdk")).includes("CURSOR_API_KEY"));
	assert.ok(!names(applyAgent(preset("private-browser"), "pi")).includes("CURSOR_API_KEY"));
});
