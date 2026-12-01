import Ajv2020 from "ajv/dist/2020.js";
import schema from "../schema/edition.schema.json" with { type: "json" };

const ajv = new Ajv2020({ allErrors: true, strict: false });
const check = ajv.compile(schema);

export type Problem = { path: string; message: string };

/** Validates an edition against the one schema (schema/edition.schema.json). */
export function validate(e: unknown): Problem[] {
	if (check(e)) return [];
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
