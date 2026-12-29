// The agent's tools: make or update an explainer widget, and write it into the project folder. A prompt section says
// when to use them.
import { randomUUID } from "node:crypto";
import { bool, defineFacet, obj, opt, str } from "@earendil-works/pi-roam/v1";
import { WidgetHtml, WidgetId, WidgetKind, WidgetVersion } from "@earendil-works/pi-roam/v1/html-widgets";
import { chord, defineExtension, section } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	defineTool,
	getThingWith,
	HarnessPlugins,
	makeAsAgents,
	type SessionObjects,
	thingTools,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { PageKind } from "./contract.ts";
import { defaultPath, type Exported, isExplainer, pathProblem, withBar, withoutBar } from "./page.ts";
import { piExplainerPlugin } from "./plugin.ts";

const WHEN = [
	'When the person asks for more information about something ("Give me more information about X"), explain it as an',
	'interactive explainer widget with `api("pi_explainer__page")`, not only as text. When they ask to clarify or change',
	'an explainer, update that same widget. A widget send `{ explainer: "export", path }` is them pressing Export:',
	"call export with that widget and path.",
].join(" ");

const INSTRUCTIONS = [
	"An explainer teaches one concept from the conversation. Take what the person means by it from the conversation, and",
	"check facts you are unsure of before writing them (read the code or the docs).",
	"`html` is one whole, self-contained document: inline CSS and scripts, readable on a narrow pane, in light and dark.",
	"Make it interactive where that teaches something (steps to click through, a diagram, a value to vary). Keep state in",
	"plain variables and never use `pi.*`: the exported file opens without Pi. Add no export button: show adds it.",
	"After a new explainer, show it with pi__things__workspace__open({ thing: widget }). To clarify or update one, call",
	"show with its `widget` and the whole new document, never a second widget for the same concept.",
	"(pi__html_widgets__widget__read gives the current one.)",
	"Export only when asked. After an update, don't re-export unless asked.",
].join(" ");

export default defineFacet((_host, self) => {
	thingTools(self, PageKind, {
		description: "Explainers: interactive HTML in a widget that explains something from the conversation.",
		instructions: INSTRUCTIONS,
		tools: ({ here }) => [show(here), exportPage()],
	});
	self.contribute(HarnessPlugins, [
		defineExtension({
			name: piExplainerPlugin.id("when"),
			sections: [section("explainer", () => WHEN)],
		}),
	]);
});

function show(here: SessionObjects["here"]) {
	return defineTool({
		name: "show",
		description:
			"Writes an explainer: a new widget in your session, or with `widget` the next version of that explainer. " +
			"Adds the export button. Answers `{ widget, version }`. A new one is seen only once you open it.",
		parameters: obj({ title: str({ min: 1, max: 200 }), html: WidgetHtml, widget: opt(WidgetId) }),
		structuredOutputSchema: obj({ widget: WidgetId, version: WidgetVersion }),
		scope: "main",
		execute: async ({ title, html, widget }, _api, context) => {
			const whole = withBar(html, title, randomUUID());
			return answered(
				await chord(async (ctx) => {
					if (widget === undefined) {
						const made = await makeAsAgents(
							here,
							undefined,
							WidgetKind,
							{ name: title, input: { html: whole } },
							ctx,
						);
						return { widget: made, version: 1 };
					}
					const held = await getThingWith(WidgetKind, widget, "write", ctx);
					return { widget, version: await held.writeVersion({ html: whole }, ctx) };
				}, context),
			);
		},
	});
}

function exportPage() {
	return defineTool({
		name: "export",
		description:
			"Writes an explainer's newest version as an HTML file in the project folder, replacing its earlier export. " +
			"`path` is relative to the folder; left out, the path used last, else `docs/<name>.html`. A file that is " +
			"not this explainer's export is refused unless `overwrite`, which needs the person's yes.",
		parameters: obj({ widget: WidgetId, path: opt(str({ min: 1, max: 500 })), overwrite: opt(bool()) }),
		structuredOutputSchema: obj({ path: str(), file: str(), version: WidgetVersion }),
		scope: "main",
		execute: async ({ widget, path: asked, overwrite }, api, context) => {
			const env = api.env;
			if (env === undefined) throw new Error("No machine to write on.");
			const { html, version, last, name } = await chord(async (ctx) => {
				const source = await getThingWith(WidgetKind, widget, "source", ctx);
				const read = await getThingWith(WidgetKind, widget, "read", ctx);
				const current = await source.readVersion({}, ctx);
				const state = read.widgetState.value.value as { export?: Exported };
				return { ...current, last: state.export?.path, name: read.name.value };
			}, context);
			if (!isExplainer(html)) throw new Error("That widget is no explainer: make one with show.");
			const path = asked ?? last ?? defaultPath(name);
			const problem = pathProblem(path);
			if (problem !== undefined) throw new Error(`Can't export to ${path}: ${problem}.`);

			const marker = `<!-- pi-explainer:${widget} -->`;
			const full = value(await env.joinPath([env.cwd, path], context));
			const old = await env.readTextFile(full, context);
			if (old.ok) {
				if (!overwrite && !old.value.includes(marker))
					throw new Error(
						`${path} exists and is not this explainer's export: ask for another path or to overwrite.`,
					);
			} else if (old.error.code !== "not_found") throw old.error;
			value(await env.createDir(value(await env.joinPath([full, ".."], context)), { recursive: true }, context));
			value(await env.writeFile(full, `${withoutBar(html).trimEnd()}\n${marker}\n`, context));

			// The bar reads this: the path to offer next, and whether the explainer changed since.
			const rev = /const rev = "([^"]*)";/.exec(html)?.[1] ?? "";
			await chord(async (ctx) => {
				const read = await getThingWith(WidgetKind, widget, "read", ctx);
				await read.changeState({ ops: [["s", ["export"], { path, rev }]] }, ctx);
			}, context);
			return answered({ path, file: full, version });
		},
	});
}

/** A file operation's value; its failure thrown. */
function value<T>(result: { ok: true; value: T } | { ok: false; error: Error }): T {
	if (!result.ok) throw result.error;
	return result.value;
}
