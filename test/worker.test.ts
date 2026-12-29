// The agent's tools through a real session worker: an explainer is made, exported, updated and exported again over
// its own file; a file of someone else's is left alone.
import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { OneThing } from "@earendil-works/pi-roam/v1/server";
import {
	builtInPlugin,
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

let copy: string;
let t: TestServer;
let h: TestHarness;
beforeEach(async () => {
	// The plugin's files alone: its folder holds Pi Roam in `node_modules`, and plugins never lie inside one another.
	copy = await realpath(await mkdtemp(join(tmpdir(), "pi-explainer-")));
	await cp(ROOT, copy, { recursive: true, filter: (from) => !/\/(node_modules|\.git|test)$/.test(from) });
	t = await testServer({ plugins: [copy, TEST_MODEL_PROVIDER] }, context);
	const machine = await t.host.root(
		async (ctx) => (await ctx.get(OneThing, { kind: ThisDevice.name })).thing.value,
		context,
	);
	// The project folder: the copy of the plugin, removed after the case.
	const location = { machine, folder: copy } as unknown as Parameters<typeof testHarness>[1]["location"];
	h = await testHarness(t, { plugins: [copy, builtInPlugin("environments")], location }, context);
});
afterEach(async () => {
	try {
		await h?.close(context);
	} finally {
		await t?.close(context);
		await rm(copy, { recursive: true, force: true });
	}
});

it("exports an explainer, and again over its own file only", async () => {
	const code = `
		const show = (text, widget) => tools.pi_explainer__page__show({ title: "The WAL", html: "<body><p>" + text + "</p></body>", ...(widget && { widget }) });
		const one = await show("first");
		const a = await tools.pi_explainer__page__export({ widget: one.widget, path: "docs/pi-explainer-test.html" });
		const two = await show("second", one.widget);
		const b = await tools.pi_explainer__page__export({ widget: one.widget });
		const other = await show("other");
		let refused = "";
		try { await tools.pi_explainer__page__export({ widget: other.widget, path: a.path }); } catch (e) { refused = String(e.message ?? e); }
		return { a, b, version: two.version, file: b.file, refused };
	`;
	h.respond([
		fauxAssistantMessage([fauxToolCall("codemode", { code })], { stopReason: "toolUse" }),
		fauxAssistantMessage([fauxText("Done.")]),
	]);
	assert.equal((await h.ask("Explain the WAL.", context)).status, "done");
	const text = h.results()[0]!.text;

	const got = JSON.parse(text.slice(text.indexOf("{")));
	const file = await readFile(got.file, "utf8");
	assert.deepEqual([got.b.path, got.b.version], [got.a.path, 2], text);
	assert.equal(got.version, 2);
	assert.match(file, /<p>second<\/p>/);
	assert.doesNotMatch(file, /pix-bar|first/);
	assert.match(got.refused, /not this explainer's export/);
});
