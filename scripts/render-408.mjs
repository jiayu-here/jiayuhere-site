import MarkdownIt from "markdown-it";

const markdown = new MarkdownIt({ html: false, linkify: true });
const escape = markdown.utils.escapeHtml;
const originalFence = markdown.renderer.rules.fence;
const conceptPattern = /(?<![\p{L}\p{N}_/])#([\p{L}_][\p{L}\p{N}_/-]*)/gu;
// Keep TeX opaque to Markdown (notably standalone "=" lines, \\ and _).
markdown.block.ruler.before("table", "display_math", (state, start, end, silent) => {
  const line = (i) => state.src.slice(state.bMarks[i] + state.tShift[i], state.eMarks[i]).trimEnd();
  if (state.sCount[start] - state.blkIndent >= 4 || !line(start).startsWith("$$")) return false;
  // An unindented formula after a list item starts a new outer block.
  if (silent && state.sCount[start] < state.blkIndent) return true;
  let last = start;
  while (!(line(last).endsWith("$$") && (last > start || line(last).length > 2))) {
    if (++last >= end || (!state.isEmpty(last) && state.sCount[last] < state.blkIndent)) return false;
  }
  if (!silent) {
    const token = state.push("display_math", "div", 0);
    token.content = state.getLines(start, last + 1, state.blkIndent, false).trim();
    token.map = [start, last + 1];
    state.line = last + 1;
  }
  return true;
}, { alt: ["paragraph", "reference", "blockquote", "list"] });
markdown.renderer.rules.display_math = (tokens, i) => '<div class="math-display">' + escape(tokens[i].content) + "</div>\n";

markdown.inline.ruler.before("escape", "inline_math", (state, silent) => {
  const start = state.pos;
  if (state.src[start] !== "$") return false;
  let end = start + 1;
  while (end < state.posMax && state.src[end] !== "\n") {
    if (state.src[end] === "\\") end++;
    else if (state.src[end] === "$") break;
    end++;
  }
  if (end === start + 1 || end >= state.posMax || state.src[end] !== "$") return false;
  if (!silent) state.push("inline_math", "", 0).content = state.src.slice(start, end + 1);
  state.pos = end + 1;
  return true;
});
markdown.renderer.rules.inline_math = (tokens, i) => escape(tokens[i].content);
export const imageSizeAttributes = ({ width, height } = {}) =>
  width && height ? ` width="${width}" height="${height}"` : "";

markdown.renderer.rules.table_open = () => '<div class="note-table-scroll"><table>\n';
markdown.renderer.rules.table_close = () => '</table></div>\n';
markdown.renderer.rules.blockquote_open = (tokens, index) => {
  const callout = tokens[index].meta?.callout;
  return callout
    ? `<details class="note-callout"${callout.open ? " open" : ""}><summary>${escape(callout.title)}</summary>\n`
    : "<blockquote>\n";
};
markdown.renderer.rules.blockquote_close = (tokens, index) => tokens[index].meta?.callout ? "</details>\n" : "</blockquote>\n";

markdown.renderer.rules.text = (tokens, index, _options, environment) => {
  const value = tokens[index].content;
  let linkDepth = 0;
  for (let sibling = 0; sibling < index; sibling += 1) {
    if (tokens[sibling].type === "link_open") linkDepth += 1;
    if (tokens[sibling].type === "link_close") linkDepth -= 1;
  }
  if (linkDepth || !conceptPattern.test(value)) return escape(value);
  conceptPattern.lastIndex = 0;
  let result = "";
  let previous = 0;
  for (const match of value.matchAll(conceptPattern)) {
    result += escape(value.slice(previous, match.index));
    const tag = `#${match[1]}`;
    result += `<a class="note-concept-tag" href="/${environment.locale === "en" ? "en/" : ""}notes/?tag=${encodeURIComponent(tag)}">${escape(tag)}</a>`;
    previous = match.index + tag.length;
  }
  return result + escape(value.slice(previous));
};

markdown.renderer.rules.fence = (tokens, index, options, environment, self) => {
  const token = tokens[index];
  if (token.info.trim() === "mermaid") {
    return `<pre class="mermaid">${escape(token.content)}</pre>\n`;
  }
  return originalFence(tokens, index, options, environment, self);
};

markdown.renderer.rules.image = (tokens, index, _options, environment) => {
  const token = tokens[index];
  const src = token.attrGet("src") || "";
  const alt = token.content || "";
  const safeSrc = escape(src);
  const source = environment.images?.get(src);
  const image = `<img class="note-image" src="${safeSrc}" alt="${escape(alt)}"${imageSizeAttributes(source)} loading="lazy" decoding="async">`;
  const preview = source?.preview;
  const picture = preview
    ? `<picture><source srcset="${escape(preview)}" type="image/webp">${image}</picture>`
    : image;
  return src.startsWith("/assets/408/")
    ? `<a class="note-image-link" href="${safeSrc}" target="_blank" rel="noreferrer" aria-label="${environment.locale === "en" ? "Open original image" : "打开原图"}: ${escape(alt)}">${picture}</a>`
    : image;
};

const normalizedHeading = (value) => value
  .normalize("NFKC")
  .replace(/<[^>]+>/g, "")
  .replace(/[\*_`]/g, "")
  .replace(/\s+/g, " ")
  .trim();

const headingsIn = (tokens) => {
  const headings = [];
  const ancestors = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token.type !== "heading_open") continue;
    const text = tokens[index + 1]?.content || "";
    const id = `section-${headings.length + 1}`;
    const sourceLevel = Number(token.tag.slice(1));
    while (ancestors.length && ancestors.at(-1) >= sourceLevel) ancestors.pop();
    ancestors.push(sourceLevel);
    const level = Math.min(6, ancestors.length + 1);
    token.tag = tokens[index + 2].tag = `h${level}`;
    token.attrSet("id", id);
    headings.push({ id, text, sourceLevel, level });
  }
  return headings;
};

const prepareCallouts = (tokens) => {
  const stack = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token.type === "blockquote_open") {
      const inline = tokens[index + 2];
      const first = inline?.type === "inline" ? inline.children?.[0] : null;
      const match = first?.type === "text" && first.content.match(/^\[!([a-z]+)\]([-+])\s*(.*)$/i);
      const callout = match ? { open: match[2] === "+", title: match[3] || match[1].toUpperCase() } : null;
      stack.push(callout);
      if (callout) {
        token.meta = { callout };
        inline.children.shift();
        if (inline.children[0]?.type === "softbreak") inline.children.shift();
      }
    } else if (token.type === "blockquote_close") {
      const callout = stack.pop();
      if (callout) token.meta = { callout };
    }
  }
};

export const conceptTagsFor408 = (body) => {
  const tags = new Set();
  for (const token of markdown.parse(body, {})) {
    if (token.type !== "inline") continue;
    let inLink = false;
    for (const child of token.children || []) {
      if (child.type === "link_open") inLink = true;
      else if (child.type === "link_close") inLink = false;
      else if (child.type === "text" && !inLink) {
        for (const match of child.content.matchAll(conceptPattern)) tags.add(`#${match[1]}`);
      }
    }
  }
  return [...tags];
};

export const headingAnchorFor408 = (body, title) => {
  const target = normalizedHeading(title);
  const headings = headingsIn(markdown.parse(body, {}));
  return headings.find((heading) => normalizedHeading(heading.text) === target)?.id || "";
};

export const render408Markdown = (body, locale = "zh", images) => {
  const tokens = markdown.parse(body, {});
  prepareCallouts(tokens);
  const headings = headingsIn(tokens);
  return { html: markdown.renderer.render(tokens, markdown.options, { locale, images }), headings };
};
