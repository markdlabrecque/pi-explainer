import assert from "node:assert/strict";
import { it } from "node:test";
import { defaultPath, isExplainer, pathProblem, withBar, withoutBar } from "../page.ts";

const HTML = "<!doctype html><body><h1>Hi</h1></body>";

it("puts one bar in the body and takes it out whole", () => {
	const twice = withBar(withBar(HTML, "A", "1"), "A", "2");
	assert.equal(twice.split('id="pix-bar"').length, 2);
	assert.ok(isExplainer(twice) && twice.indexOf("pix-bar") < twice.indexOf("</body>"));
	assert.equal(withoutBar(twice).replace(/\n/g, ""), HTML);
});

it("names the file after the title, inside docs/", () => {
	assert.equal(defaultPath("Écrire: the WAL?"), "docs/ecrire-the-wal.html");
	assert.equal(defaultPath("??"), "docs/explainer.html");
});

it("refuses paths that leave the project folder or name no HTML file", () => {
	for (const bad of ["/etc/a.html", "~/a.html", "docs/../../a.html", "docs/a.md", "docs/.html", "C:\\a.html"])
		assert.ok(pathProblem(bad), bad);
	assert.equal(pathProblem("docs/a.html"), undefined);
});
