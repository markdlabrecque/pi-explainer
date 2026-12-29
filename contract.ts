// What the agent's tools are named under (`pi_explainer__page__show`). No thing of it is ever made: an explainer is a
// widget of Pi Roam's own.
import { viewer } from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { piExplainerPlugin } from "./plugin.ts";

export const PageKind = piExplainerPlugin.thing("page", {
	version: 1,
	state: {},
	methods: {},
	ticks: { read: { label: messages.message("tickRead"), gives: [], atLeast: viewer } },
});
