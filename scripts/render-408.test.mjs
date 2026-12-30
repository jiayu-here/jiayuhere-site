import assert from "node:assert/strict";
import test from "node:test";
import { conceptTagsFor408, headingAnchorFor408, render408Markdown } from "./render-408.mjs";

test("408 TeX survives Markdown without introducing headings or links", () => {
  const matrix = ["$$", "M", "=", "\\begin{bmatrix}a & b\\\\", "c & d\\end{bmatrix}", "$$"].join("\n");
  const inline = "$a^{[l](i)}=\\|w\\|\\,x_1$";
  for (const locale of ["zh", "en"]) {
    const { html, headings } = render408Markdown(["+ Matrix:", matrix, "", "> $$", "> x^2", "> $$", "", "## Result", inline, "", "~~~tex", matrix, "~~~"].join("\n"), locale);
    assert.deepEqual(headings.map(({ id, text }) => [id, text]), [["section-1", "Result"]]);
    assert.ok(html.includes('<div class="math-display">' + matrix.replaceAll("&", "&amp;") + "</div>"));
    assert.ok(html.includes('<blockquote>\n<div class="math-display">$$\nx^2\n$$</div>'));
    assert.ok(html.includes(inline));
    assert.ok(html.includes('<code class="language-tex">$$'));
  }
});

test("collapsed Obsidian callout keeps its content and closed state", () => {
  const body = "> [!note]- 原始知识网（点击展开）\n> [下载原件](/source.md)\n";
  const html = render408Markdown(body).html;
  assert.match(html, /<details class="note-callout"><summary>原始知识网（点击展开）<\/summary>/);
  assert.match(html, /<a href="\/source\.md">下载原件<\/a>/);
  assert.doesNotMatch(html, /\[!note\]/);
});

test("concept tags link to the correct language index without touching code or links", () => {
  const body = "### 定义：#算法 #时间复杂度\n\n`#代码` [#已有链接](/existing) 控存地址 #13\n\n```text\n#代码块\n```\n";
  const zh = render408Markdown(body, "zh").html;
  const en = render408Markdown(body, "en").html;
  assert.match(zh, /href="\/notes\/\?tag=%23%E7%AE%97%E6%B3%95"/);
  assert.match(en, /href="\/en\/notes\/\?tag=%23%E7%AE%97%E6%B3%95"/);
  assert.match(zh, /<a href="\/existing">#已有链接<\/a>/);
  assert.doesNotMatch(zh, /tag=%2313/);
  assert.deepEqual(conceptTagsFor408(body), ["#算法", "#时间复杂度"]);
});

test("heading levels follow the note outline without changing section fragments", () => {
  const body = "### First topic\n\n##### Detail\n\n### Second topic\n\n# Overview\n\n###### Deep detail\n";
  const { html, headings } = render408Markdown(body);
  assert.deepEqual(headings.map(({ sourceLevel, level, id }) => [sourceLevel, level, id]), [
    [3, 2, "section-1"], [5, 3, "section-2"], [3, 2, "section-3"],
    [1, 2, "section-4"], [6, 3, "section-5"]
  ]);
  assert.match(html, /<h3 id="section-2">Detail<\/h3>/);
  assert.equal(headingAnchorFor408(body, "Deep detail"), "section-5");
});

test("images reserve their original aspect ratio and retain preview and original links", () => {
  const original = "/assets/408/images/example.png";
  const preview = "/assets/408/previews/example.webp";
  const images = new Map([[original, { width: 1200, height: 900, preview }]]);
  for (const locale of ["zh", "en"]) {
    const { html } = render408Markdown(`![Timing diagram](${original})`, locale, images);
    assert.ok(html.includes(`href="${original}"`));
    assert.ok(html.includes(`srcset="${preview}"`));
    assert.match(html, /alt="Timing diagram" width="1200" height="900" loading="lazy" decoding="async"/);
    assert.doesNotMatch(render408Markdown("![External image](https://example.com/image.png)", locale, images).html, /\b(?:width|height)=/);
  }
});
