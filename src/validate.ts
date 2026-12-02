import Ajv2020 from "ajv/dist/2020.js";
import schema from "../schema/edition.schema.json" with { type: "json" };

const ajv = new Ajv2020({ allErrors: true, strict: false });
const check = ajv.compile(schema);

export type Problem = { path: string; message: string };

/** The compatibility rules the schema cannot express (the same ids as control-plane edition check). */
function compat(e: unknown): Problem[] {
	const ed = e as { profile?: string; license?: string };
	if (ed?.license === "regular" && ed.profile?.startsWith("saas-")) {
		return [{ path: "/license", message: `profile-tier: ${ed.profile} needs the extended license (hint: choose extended, or a private profile)` }];
	}
	return [];
}

/** Validates an edition against the one schema (schema/edition.schema.json) and the compatibility rules. */
export function validate(e: unknown): Problem[] {
	if (check(e)) return compat(e);
	const seen = new Set<string>();
	const out: Problem[] = [];
	for (const err of check.errors ?? []) {
		if (err.keyword === "if") continue;
		const p = { path: err.instancePath || "/", message: err.message ?? err.keyword };
		const k = p.path + p.message;
		if (!seen.has(k)) {
			seen.add(k);
			out.push(p);
		}
	}
	return out;
}
