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
