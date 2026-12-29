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

/** Why `path` can't be exported to, or `undefined`: it names an .html file inside the project folder. */
export function pathProblem(path: string): string | undefined {
	if (/^([/\\~]|[a-z]:)/i.test(path)) return "the path must be relative to the project folder";
	if (path.split(/[/\\]/).includes("..")) return "the path must stay inside the project folder";
	if (/\p{Cc}/u.test(path)) return "the path holds a control character";
	if (!/[^/\\]\.html?$/i.test(path)) return "the path must name an .html file";
	return undefined;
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
<input id="pix-path" aria-label="Export to" spellcheck="false" style="flex:1;min-width:12em;padding:6px 8px;border:1px solid #555;border-radius:6px;background:#111;color:inherit;font:inherit">
<button id="pix-go" type="button" style="padding:6px 14px;border:0;border-radius:6px;background:#f4f4f5;color:#111;font:inherit;font-weight:600;cursor:pointer">Export</button>
<span id="pix-note" role="status" style="flex-basis:100%"></span>
</div>
<script>
(() => {
	const rev = ${literal(rev)};
	const input = document.getElementById("pix-path");
	const button = document.getElementById("pix-go");
	const note = document.getElementById("pix-note");
	let asked = false;
	input.value = ${literal(path)};
	input.oninput = () => { input.dataset.typed = "1"; };
	pi.state.watch((state) => {
		const done = state.export;
		if (!done) return;
		if (!input.dataset.typed) input.value = done.path;
		button.textContent = "Re-export";
		if (done.rev === rev) asked = false;
		if (asked) return;
		note.textContent = done.rev === rev ? "Exported to " + done.path : "Updated since the export to " + done.path;
	});
	const send = async () => {
		button.disabled = true;
		try {
			await pi.send({ explainer: "export", path: input.value.trim() });
			asked = true;
			note.textContent = "Asked the agent to export…";
		} catch (error) {
			note.textContent = "Could not export: " + error.message;
		}
		button.disabled = false;
	};
	button.onclick = send;
	input.onkeydown = (event) => { if (event.key === "Enter") send(); };
})();
</script>
${END}
`;
