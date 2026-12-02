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
