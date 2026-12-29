// An explainer's HTML: the export bar put into the widget and taken out of the file, and where the file goes. Pure.

const START = "<!-- pi-explainer:bar -->";
const END = "<!-- /pi-explainer:bar -->";

/** What the widget's state holds once exported: the file, and which build of the explainer it has. */
export type Exported = { readonly path: string; readonly rev: string };

/** `docs/<title as a file name>.html`. */
export function defaultPath(title: string): string {
	const slug = title
		.normalize("NFKD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, "-")
		.slice(0, 80)
		.replace(/^-+|-+$/g, "");
	return `docs/${slug || "explainer"}.html`;
}

/** `html` without the export bar. */
export function withoutBar(html: string): string {
	const start = html.indexOf(START);
	const end = html.indexOf(END);
	return start < 0 || end < start ? html : html.slice(0, start) + html.slice(end + END.length);
}

/** Whether `html` is an explainer as `withBar` made it. */
export const isExplainer = (html: string): boolean => html.includes(START) && html.includes(END);

/** `html` with the export bar at the end of its body. `rev` tells this build from the one exported last. */
export function withBar(html: string, title: string, rev: string): string {
	const plain = withoutBar(html);
	const at = plain.toLowerCase().lastIndexOf("</body>");
	const end = at < 0 ? plain.length : at;
	return plain.slice(0, end) + bar(defaultPath(title), rev) + plain.slice(end);
}

/** A value as a script's literal: `<` escaped, so nothing closes the script. */
const literal = (value: string): string => JSON.stringify(value).replace(/</g, "\\u003c");

const bar = (path: string, rev: string): string => `${START}
<div id="pix-bar" style="position:sticky;bottom:0;z-index:2147483647;display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:24px 0 0;padding:10px 12px;background:#1c1c1f;color:#f4f4f5;border-top:1px solid #444;font:13px/1.4 system-ui,sans-serif">
<button id="pix-go" type="button" style="padding:6px 14px;border:0;border-radius:6px;background:#f4f4f5;color:#111;font:inherit;font-weight:600;cursor:pointer">Export</button>
<span id="pix-note" role="status" style="flex:1;min-width:12em;overflow-wrap:anywhere"></span>
</div>
<script>
(() => {
	const rev = ${literal(rev)};
	const button = document.getElementById("pix-go");
	const note = document.getElementById("pix-note");
	let asked = false;
	const path = ${literal(path)};
	note.textContent = "Exports to " + path;
	pi.state.watch((state) => {
		const done = state.export;
		if (!done) return;
		button.textContent = "Re-export";
		if (done.rev === rev) asked = false;
		if (asked) return;
		note.textContent = done.rev === rev ? "Exported to " + done.path : "Updated since the export to " + done.path;
	});
	const send = async () => {
		button.disabled = true;
		try {
			await pi.send({ explainer: "export" });
			asked = true;
			note.textContent = "Asked the agent to export…";
		} catch (error) {
			note.textContent = "Could not export: " + error.message;
		}
		button.disabled = false;
	};
	button.onclick = send;
})();
</script>
${END}
`;
