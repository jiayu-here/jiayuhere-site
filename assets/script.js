const navToggle = document.querySelector(".nav-toggle");
const siteNav = document.querySelector("#siteNav");
const siteHeader = document.querySelector(".site-header");
const isEnglish = document.documentElement.lang.toLowerCase().startsWith("en");
const t = (chinese, english) => isEnglish ? english : chinese;
const normalizeSearch = (value) => String(value || "")
  .replace(/[\uFF01-\uFF5E]/g, (character) => String.fromCharCode(character.charCodeAt(0) - 0xFEE0))
  .replaceAll("\u3000", " ")
  .normalize("NFC")
  .toLowerCase();

const newTabHint = t("（在新标签页打开）", " (opens in new tab)");
const markNewTabLinks = (root = document) => {
  root.querySelectorAll('a[target="_blank"]:not([data-new-tab-hint])').forEach((link) => {
    const ariaLabel = link.getAttribute("aria-label");
    if (ariaLabel) link.setAttribute("aria-label", `${ariaLabel}${newTabHint}`);
    else {
      const hint = document.createElement("span");
      hint.className = "visually-hidden";
      hint.textContent = newTabHint;
      link.append(hint);
    }
    link.dataset.newTabHint = "";
  });
};
markNewTabLinks();

const setNavOpen = (open) => {
  if (!navToggle || !siteNav) return;
  siteNav.classList.toggle("is-open", open);
  navToggle.setAttribute("aria-expanded", String(open));
  navToggle.setAttribute("aria-label", open ? t("关闭导航", "Close navigation") : t("打开导航", "Open navigation"));
};

const isNavOpen = () => siteNav?.classList.contains("is-open");
navToggle?.addEventListener("click", () => setNavOpen(!isNavOpen()));
siteNav?.addEventListener("click", (event) => {
  if (event.target instanceof HTMLAnchorElement) setNavOpen(false);
});
const dismissNavOutsideHeader = (event) => {
  if (isNavOpen() && siteHeader && !siteHeader.contains(event.target)) setNavOpen(false);
};
document.addEventListener("pointerdown", dismissNavOutsideHeader);
document.addEventListener("focusin", dismissNavOutsideHeader);
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && isNavOpen()) {
    setNavOpen(false);
    navToggle?.focus();
  }
});
window.addEventListener("resize", () => {
  if (window.innerWidth > 1040) setNavOpen(false);
});

document.querySelectorAll("[data-current-year]").forEach((element) => {
  element.textContent = String(new Date().getFullYear());
});

const articleToc = document.querySelector(".article-toc");
const compactArticleToc = window.matchMedia("(max-width: 980px)");
const syncArticleToc = ({ matches }) => {
  if (articleToc instanceof HTMLDetailsElement) articleToc.open = !matches;
};
syncArticleToc(compactArticleToc);
compactArticleToc.addEventListener("change", syncArticleToc);

const articleTocLinks = articleToc ? Array.from(articleToc.querySelectorAll('a[href^="#"]')) : [];
const articleSections = articleTocLinks.map((link) => {
  const section = document.getElementById(decodeURIComponent(link.hash.slice(1)));
  return section ? { link, section } : null;
}).filter(Boolean);
if (articleSections.length) {
  let articleTocFramePending = false;
  const syncActiveArticleSection = () => {
    articleTocFramePending = false;
    const fragmentOffset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const readingLine = Math.max(fragmentOffset + 2, Math.min(180, window.innerHeight * 0.28));
    let activeSection = articleSections[0];
    articleSections.forEach((entry) => {
      if (entry.section.getBoundingClientRect().top <= readingLine) activeSection = entry;
    });
    articleSections.forEach(({ link }) => {
      if (link === activeSection.link) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  };
  const requestArticleTocSync = () => {
    if (articleTocFramePending) return;
    articleTocFramePending = true;
    window.requestAnimationFrame(syncActiveArticleSection);
  };
  syncActiveArticleSection();
  window.addEventListener("scroll", requestArticleTocSync, { passive: true });
  window.addEventListener("resize", requestArticleTocSync);
  window.addEventListener("hashchange", requestArticleTocSync);
  window.addEventListener("load", requestArticleTocSync, { once: true });
}

const sectionLabels = isEnglish
  ? { projects: "Project", articles: "Blog", notes: "Note", toolbox: "Toolbox", resources: "Resources", logs: "Lab log" }
  : { projects: "项目", articles: "博客", notes: "笔记", toolbox: "工具箱", resources: "资源", logs: "日志" };
const searchTrigger = document.createElement("button");
searchTrigger.type = "button";
searchTrigger.className = "nav-search";
searchTrigger.innerHTML = `
  <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M11.5 10.5 15 14l-1 1-3.5-3.5a5.5 5.5 0 1 1 1-1ZM7.5 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Z"/></svg>
  <span class="nav-search-text">${t("搜索六个栏目", "Search all six sections")}</span>
  <kbd>Ctrl K</kbd>`;
searchTrigger.setAttribute("aria-label", t("搜索六个栏目 Ctrl K：项目、博客、笔记、工具箱、资源和日志", "Search all six sections Ctrl K: projects, blog, notes, toolbox, resources and lab logs"));
searchTrigger.setAttribute("aria-keyshortcuts", "Control+K Meta+K");
searchTrigger.setAttribute("aria-haspopup", "dialog");
searchTrigger.setAttribute("aria-controls", "siteSearchDialog");
searchTrigger.setAttribute("aria-expanded", "false");

const searchDialog = document.createElement("div");
searchDialog.className = "search-overlay";
searchDialog.id = "siteSearchDialog";
searchDialog.hidden = true;
searchDialog.innerHTML = `
  <section class="search-dialog" role="dialog" aria-modal="true" aria-labelledby="siteSearchTitle">
    <div class="search-dialog-head">
      <div><p class="eyebrow">Site Search</p><h2 id="siteSearchTitle">${t("搜索全站内容", "Search the site")}</h2></div>
      <button class="search-close" type="button" aria-label="${t("关闭搜索", "Close search")}">×</button>
    </div>
    <label class="search-dialog-field"><span>${t("输入栏目内容或技术关键词", "Enter content or a technical keyword")}</span><input type="search" enterkeyhint="search" autocomplete="off" autocapitalize="none" spellcheck="false" aria-controls="siteSearchResults" aria-describedby="siteSearchStatus" placeholder="${t("例如：FPGA、FreeRTOS、波特率", "For example: FPGA, FreeRTOS, baud rate")}"></label>
    <p class="search-dialog-status" id="siteSearchStatus" role="status" aria-live="polite" aria-atomic="true">${t("输入关键词后开始搜索。", "Enter a keyword to search.")}</p>
    <div class="search-results" id="siteSearchResults" aria-busy="false"></div>
  </section>`;

const themeStorageKey = "jiayuhere-theme";
const systemDarkTheme = window.matchMedia("(prefers-color-scheme: dark)");
const themeModes = ["system", "light", "dark"];
const themeLabels = isEnglish
  ? { system: "System", light: "Light", dark: "Dark" }
  : { system: "跟随系统", light: "浅色", dark: "深色" };
let themeMode = "system";
try {
  const storedTheme = localStorage.getItem(themeStorageKey);
  if (themeModes.includes(storedTheme)) themeMode = storedTheme;
} catch {
  themeMode = "system";
}

const themeToggle = document.createElement("button");
themeToggle.type = "button";
themeToggle.className = "theme-toggle";
const themeStatus = document.createElement("p");
themeStatus.className = "visually-hidden";
themeStatus.setAttribute("role", "status");
themeStatus.setAttribute("aria-live", "polite");
themeStatus.setAttribute("aria-atomic", "true");
const themeIcon = document.createElement("span");
themeIcon.className = "theme-toggle-icon";
themeIcon.setAttribute("aria-hidden", "true");
const themeText = document.createElement("span");
themeText.className = "theme-toggle-text";
themeToggle.append(themeIcon, themeText);

const applyTheme = (mode) => {
  themeMode = themeModes.includes(mode) ? mode : "system";
  if (themeMode === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = themeMode;
  try {
    if (themeMode === "system") localStorage.removeItem(themeStorageKey);
    else localStorage.setItem(themeStorageKey, themeMode);
  } catch {
    // Theme selection still works for the current page when storage is unavailable.
  }
  const icons = { system: "◐", light: "☀", dark: "☾" };
  themeIcon.textContent = icons[themeMode];
  themeText.textContent = themeLabels[themeMode];
  themeToggle.setAttribute("aria-label", t(`当前主题：${themeLabels[themeMode]}，点击切换`, `Current theme: ${themeLabels[themeMode]}. Activate to switch.`));
  themeToggle.title = themeToggle.getAttribute("aria-label");
  const effectiveTheme = themeMode === "system" ? (systemDarkTheme.matches ? "dark" : "light") : themeMode;
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    if (themeMode === "system") meta.content = meta.media.includes("dark") ? "#0d1117" : "#f7f8fb";
    else meta.content = effectiveTheme === "dark" ? "#0d1117" : "#f7f8fb";
  });
};

themeToggle.addEventListener("click", () => {
  const nextTheme = themeModes[(themeModes.indexOf(themeMode) + 1) % themeModes.length];
  applyTheme(nextTheme);
  themeStatus.textContent = t(`主题已切换为${themeLabels[nextTheme]}。`, `Theme set to ${themeLabels[nextTheme]}.`);
});
systemDarkTheme.addEventListener("change", () => {
  if (themeMode === "system") applyTheme("system");
});
applyTheme(themeMode);

siteHeader?.insertBefore(searchTrigger, navToggle || siteNav || null);
siteHeader?.insertBefore(themeToggle, navToggle || siteNav || null);
document.body.append(searchDialog, themeStatus);

const dialogInput = searchDialog.querySelector("input");
const dialogStatus = searchDialog.querySelector(".search-dialog-status");
const dialogResults = searchDialog.querySelector(".search-results");
let searchIndexPromise;
let searchRequest = 0;
let renderedSearchQuery = "";
let composingSearch = false;
const debounce = (callback, delay = 120) => {
  let timer;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => callback(...args), delay);
  };
};

const loadSearchIndex = () => {
  searchIndexPromise ||= fetch(isEnglish ? "/assets/data/search-index.en.json" : "/assets/data/search-index.json")
    .then((response) => {
      if (!response.ok) throw new Error("Search index unavailable");
      return response.json();
    })
    .then((index) => {
      if (!Array.isArray(index)) throw new Error("Invalid search index");
      return index;
    })
    .catch((error) => {
      searchIndexPromise = undefined;
      throw error;
    });
  return searchIndexPromise;
};

const renderSearchResults = async () => {
  if (composingSearch || !dialogInput || !dialogStatus || !dialogResults) return;
  const request = ++searchRequest;
  const query = normalizeSearch(dialogInput.value).trim();
  const isCurrentRequest = () => !composingSearch && request === searchRequest && normalizeSearch(dialogInput.value).trim() === query;
  renderedSearchQuery = "";
  dialogResults.replaceChildren();
  if (!query) {
    dialogResults.setAttribute("aria-busy", "false");
    dialogStatus.classList.remove("is-error");
    dialogStatus.textContent = t("输入关键词后开始搜索。", "Enter a keyword to search.");
    return;
  }

  dialogResults.setAttribute("aria-busy", "true");
  dialogStatus.classList.remove("is-error");
  dialogStatus.textContent = t("正在搜索…", "Searching…");
  try {
    const index = await loadSearchIndex();
    if (!isCurrentRequest()) return;
    const terms = query.split(/\s+/).filter(Boolean);
    const matches = index.map((item) => {
      const title = normalizeSearch(item.title);
      const description = normalizeSearch(item.description);
      const category = normalizeSearch(item.category);
      const tags = (item.tags || []).map(normalizeSearch);
      const keywords = normalizeSearch(item.keywords);
      const haystack = [title, description, category, ...tags, keywords].join(" ");
      if (!terms.every((term) => haystack.includes(term))) return null;
      let score = title === query ? 160 : title.startsWith(query) ? 110 : title.includes(query) ? 80 : 0;
      terms.forEach((term) => {
        if (title.includes(term)) score += 24;
        if (tags.some((tag) => tag === term)) score += 18;
        else if (tags.some((tag) => tag.includes(term))) score += 10;
        if (category.includes(term)) score += 8;
        if (description.includes(term)) score += 4;
        if (keywords.includes(term)) score += 1;
      });
      return { item, score };
    }).filter(Boolean).sort((left, right) => right.score - left.score || left.item.title.localeCompare(right.item.title)).map(({ item }) => item);

    const shownCount = Math.min(matches.length, 12);
    dialogStatus.textContent = matches.length
      ? matches.length > shownCount
        ? t(`找到 ${matches.length} 项内容，显示前 ${shownCount} 项。`, `${matches.length} results found; showing the first ${shownCount}.`)
        : t(`找到 ${matches.length} 项内容。`, `${matches.length} result${matches.length === 1 ? "" : "s"} found.`)
      : t("没有找到匹配内容，请换一个关键词。", "No matching content. Try another keyword.");
    matches.slice(0, 12).forEach((item) => {
      const link = document.createElement("a");
      link.className = "search-result";
      link.href = item.url;

      const meta = document.createElement("span");
      meta.className = "search-result-meta";
      meta.textContent = `${sectionLabels[item.section] || t("内容", "Content")} · ${item.category || t("未分类", "Uncategorized")}`;

      const title = document.createElement("strong");
      title.textContent = item.title;

      const description = document.createElement("span");
      description.textContent = item.description;
      link.append(meta, title, description);
      dialogResults.append(link);
    });
    renderedSearchQuery = query;
  } catch {
    if (!isCurrentRequest()) return;
    dialogStatus.classList.add("is-error");
    dialogStatus.textContent = t("搜索内容暂时无法加载，请稍后重试。", "Search is temporarily unavailable. Please try again later.");
    const retry = document.createElement("button");
    retry.className = "button secondary-button";
    retry.type = "button";
    retry.textContent = t("重试搜索", "Retry search");
    retry.addEventListener("click", () => {
      dialogInput.focus();
      renderSearchResults();
    });
    dialogResults.append(retry);
  } finally {
    if (request === searchRequest) dialogResults.setAttribute("aria-busy", "false");
  }
};

document.querySelectorAll("img").forEach((image) => {
  const showFallback = () => {
    const fallback = document.createElement("span");
    fallback.className = "image-error";
    fallback.textContent = image.alt ? t(`图片暂时无法加载：${image.alt}`, `Image unavailable: ${image.alt}`) : t("图片暂时无法加载。", "Image unavailable.");
    (image.closest("picture") || image).replaceWith(fallback);
  };
  if (image.complete && image.naturalWidth === 0) showFallback();
  else image.addEventListener("error", showFallback, { once: true });
});

let searchReturnFocus = searchTrigger;
let searchInertSiblings = [];

const setSearchBackgroundInert = (inert) => {
  if (inert) {
    searchInertSiblings = Array.from(document.body.children)
      .filter((element) => element !== searchDialog)
      .map((element) => ({ element, inert: element.inert }));
    searchInertSiblings.forEach(({ element }) => { element.inert = true; });
    return;
  }
  searchInertSiblings.forEach(({ element, inert: wasInert }) => {
    if (element.isConnected) element.inert = wasInert;
  });
  searchInertSiblings = [];
};

const openSearch = () => {
  if (searchDialog.hidden) {
    const activeElement = document.activeElement;
    const opener = isNavOpen() && siteNav.contains(activeElement) ? navToggle : activeElement;
    searchReturnFocus = opener instanceof HTMLElement && opener !== document.body && opener.isConnected ? opener : searchTrigger;
    setSearchBackgroundInert(true);
  }
  setNavOpen(false);
  searchDialog.hidden = false;
  searchTrigger.setAttribute("aria-expanded", "true");
  document.body.classList.add("search-open");
  dialogInput?.focus();
};

const closeSearch = () => {
  searchDialog.hidden = true;
  searchTrigger.setAttribute("aria-expanded", "false");
  document.body.classList.remove("search-open");
  setSearchBackgroundInert(false);
  const returnFocus = searchReturnFocus.isConnected ? searchReturnFocus : searchTrigger;
  searchReturnFocus = searchTrigger;
  returnFocus.focus();
  if (document.activeElement !== returnFocus) searchTrigger.focus();
};

searchTrigger.addEventListener("click", openSearch);
searchDialog.querySelector(".search-close")?.addEventListener("click", closeSearch);
searchDialog.addEventListener("click", (event) => {
  if (event.target === searchDialog) closeSearch();
  if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const result = event.target instanceof Element && event.target.closest(".search-result");
  if (result && result.hash && result.pathname === location.pathname && result.search === location.search) closeSearch();
});
searchDialog.addEventListener("keydown", (event) => {
  if (composingSearch || event.isComposing || event.keyCode === 229 || event.altKey || event.ctrlKey || event.metaKey || (event.shiftKey && event.key !== "Tab")) return;
  if (event.target === dialogInput || event.target instanceof Element && event.target.matches(".search-result")) {
    const links = [...dialogResults.querySelectorAll(".search-result")];
    const focusedResult = links.indexOf(event.target);
    const currentResults = links.length && renderedSearchQuery === normalizeSearch(dialogInput.value).trim();
    if (currentResults && event.key === "ArrowDown") {
      event.preventDefault();
      links[Math.min(focusedResult + 1, links.length - 1)].focus();
      return;
    }
    if (currentResults && event.key === "ArrowUp" && focusedResult !== -1) {
      event.preventDefault();
      (links[focusedResult - 1] || dialogInput).focus();
      return;
    }
    if (currentResults && event.key === "Enter" && event.target === dialogInput) {
      event.preventDefault();
      links[0].click();
      return;
    }
  }
  if (event.key !== "Tab") return;
  const focusable = Array.from(searchDialog.querySelectorAll("a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])"));
  const first = focusable[0];
  const last = focusable.at(-1);
  if (!first || !last) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
const scheduleSearch = debounce(renderSearchResults);
dialogInput?.addEventListener("input", (event) => {
  if (!event.isComposing) scheduleSearch();
});
dialogInput?.addEventListener("compositionstart", () => { composingSearch = true; });
dialogInput?.addEventListener("compositionend", () => {
  composingSearch = false;
  scheduleSearch();
});
window.addEventListener("keydown", (event) => {
  if (composingSearch || event.isComposing || event.keyCode === 229) return;
  if (event.key === "Escape" && !searchDialog.hidden) closeSearch();
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openSearch();
  }
});

const horizontalScrollAreas = [];
const codeBlocks = document.querySelectorAll(".prose pre > code");
codeBlocks.forEach((code, index) => {
  const pre = code.parentElement;
  const wrapper = document.createElement("div");
  wrapper.className = "code-block";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "copy-code";
  const language = Array.from(code.classList).find((name) => name.startsWith("language-"))?.slice(9).toUpperCase();
  const block = t(`${language ? `${language} ` : ""}代码块 ${index + 1}/${codeBlocks.length}`,
    `${language ? `${language} ` : ""}code block ${index + 1} of ${codeBlocks.length}`);
  const idleLabel = t("复制代码", "Copy code");
  const setCopyLabel = (label) => {
    button.textContent = label;
    button.setAttribute("aria-label", `${label}${t("：", ": ")}${block}`);
  };
  setCopyLabel(idleLabel);
  const status = document.createElement("span");
  status.className = "visually-hidden";
  status.setAttribute("role", "status");
  status.setAttribute("aria-atomic", "true");
  let resetTimer;
  let copyRequest = 0;
  button.addEventListener("click", async () => {
    const request = ++copyRequest;
    window.clearTimeout(resetTimer);
    status.textContent = "";
    let copied = false;
    try {
      await navigator.clipboard.writeText(code.textContent || "");
      copied = true;
    } catch {
      // The button remains available for another attempt.
    }
    if (request !== copyRequest) return;
    setCopyLabel(copied ? t("已复制", "Copied") : t("复制失败", "Copy failed"));
    status.textContent = copied ? t("代码已复制到剪贴板。", "Code copied to clipboard.")
      : t("代码复制失败。", "Code could not be copied.");
    resetTimer = window.setTimeout(() => {
      setCopyLabel(idleLabel);
      status.textContent = "";
    }, 1600);
  });
  if (language) {
    const label = document.createElement("span");
    label.className = "code-language";
    label.textContent = language;
    wrapper.append(label);
  }
  pre.before(wrapper);
  wrapper.append(button, status, pre);
  horizontalScrollAreas.push({
    element: pre,
    label: `${block}${t("，可横向滚动", ", horizontally scrollable")}`
  });
});

const noteTables = document.querySelectorAll(".note-table-scroll");
noteTables.forEach((element, index) => {
  horizontalScrollAreas.push({
    element,
    content: element.querySelector("table"),
    label: t(
      `表格 ${index + 1}/${noteTables.length}，可横向滚动`,
      `Table ${index + 1} of ${noteTables.length}, horizontally scrollable`
    )
  });
});

const mermaidDiagrams = document.querySelectorAll(".prose pre.mermaid");
mermaidDiagrams.forEach((element, index) => {
  horizontalScrollAreas.push({
    element,
    label: t(
      `图表 ${index + 1}/${mermaidDiagrams.length}，可横向滚动`,
      `Diagram ${index + 1} of ${mermaidDiagrams.length}, horizontally scrollable`
    )
  });
});

const syncHorizontalScrollAccess = () => {
  horizontalScrollAreas.forEach(({ element, label }) => {
    if (element.scrollWidth > element.clientWidth + 1) {
      element.tabIndex = 0;
      element.setAttribute("role", "region");
      element.setAttribute("aria-label", label);
    } else {
      element.removeAttribute("tabindex");
      element.removeAttribute("role");
      element.removeAttribute("aria-label");
    }
  });
};
syncHorizontalScrollAccess();
if (horizontalScrollAreas.length && "ResizeObserver" in window) {
  const scrollObserver = new ResizeObserver(syncHorizontalScrollAccess);
  horizontalScrollAreas.forEach(({ element, content }) => {
    scrollObserver.observe(element);
    if (content) scrollObserver.observe(content);
  });
} else if (horizontalScrollAreas.length) {
  window.addEventListener("resize", syncHorizontalScrollAccess, { passive: true });
}

const systemFlowScrollAreas = [];
document.querySelectorAll(".system-flow").forEach((flow) => {
  const rows = Array.from(flow.querySelectorAll(".system-flow-row"));
  rows.forEach((row, index) => {
    const path = Array.from(row.querySelectorAll(".system-flow-node"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean)
      .join(t(" 到 ", " to "));
    row.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key) || row.scrollWidth <= row.clientWidth + 1) return;
      event.preventDefault();
      row.scrollBy({ left: event.key === "ArrowRight" ? 64 : -64 });
    });
    systemFlowScrollAreas.push({
      row,
      label: t(
        `系统架构第 ${index + 1} 行，共 ${rows.length} 行：${path}。可横向滚动。`,
        `System architecture row ${index + 1} of ${rows.length}: ${path}. Horizontally scrollable.`
      )
    });
  });
});

const syncSystemFlowScrollAccess = () => {
  systemFlowScrollAreas.forEach(({ row, label }) => {
    if (row.scrollWidth > row.clientWidth + 1) {
      row.tabIndex = 0;
      row.setAttribute("role", "region");
      row.setAttribute("aria-label", label);
    } else {
      row.removeAttribute("tabindex");
      row.removeAttribute("role");
      row.removeAttribute("aria-label");
    }
  });
};
syncSystemFlowScrollAccess();
if (systemFlowScrollAreas.length && "ResizeObserver" in window) {
  const systemFlowScrollObserver = new ResizeObserver(syncSystemFlowScrollAccess);
  systemFlowScrollAreas.forEach(({ row }) => systemFlowScrollObserver.observe(row));
} else if (systemFlowScrollAreas.length) {
  window.addEventListener("resize", syncSystemFlowScrollAccess, { passive: true });
}

document.querySelectorAll(".prose :is(h2, h3, h4, h5, h6)[id]").forEach((heading) => {
  const sectionTitle = heading.textContent?.trim() || t("本节", "this section");
  const anchor = document.createElement("a");
  anchor.className = "section-anchor";
  anchor.href = `#${heading.id}`;
  anchor.setAttribute("aria-label", t(`链接至“${sectionTitle}”`, `Link to “${sectionTitle}”`));
  anchor.title = t("链接至本节", "Link to this section");
  anchor.innerHTML = '<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M6.5 2.5a3.5 3.5 0 0 1 5 5l-1.4 1.4-.9-.9 1.4-1.4a2.2 2.2 0 0 0-3.1-3.1L5.6 5.4l-.9-.9 1.8-1.8Zm3 6.8.9.9-1.8 1.8a3.5 3.5 0 0 1-5-5L5 5.6l.9.9-1.4 1.4a2.2 2.2 0 1 0 3.1 3.1l1.9-1.8ZM6 10.6l-.9-.9 5-5 .9.9-5 5Z"/></svg>';
  heading.append(anchor);
});

const backToTop = document.createElement("button");
backToTop.type = "button";
backToTop.className = "back-to-top";
backToTop.textContent = "↑";
backToTop.setAttribute("aria-label", t("返回页面顶部", "Back to top"));
backToTop.hidden = true;
document.body.append(backToTop);

const updateBackToTop = () => { backToTop.hidden = window.scrollY < 700; };
window.addEventListener("scroll", updateBackToTop, { passive: true });
backToTop.addEventListener("click", () => {
  document.querySelector("#main")?.focus({ preventScroll: true });
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
});

const searchInput = document.querySelector("[data-content-search]");
const filterButtons = Array.from(document.querySelectorAll("[data-filter]"));
const contentCards = searchInput
  ? Array.from(document.querySelectorAll("[data-content-card], .tool-grid > .tool-card, .timeline > .timeline-item"))
  : Array.from(document.querySelectorAll("[data-content-card]"));
const resourceGroups = searchInput ? Array.from(document.querySelectorAll(".resource-grid > .resource-group")) : [];
const resourceItems = resourceGroups.flatMap((group) => Array.from(group.querySelectorAll("li")));
const noteGroups = Array.from(document.querySelectorAll("[data-note-group]"));
const notesIndex = document.querySelector("[data-notes-index]");
const noteDetails = notesIndex ? Array.from(notesIndex.querySelectorAll("[data-note-details]")) : [];
const resultStatus = document.querySelector("[data-result-status]");
const emptyState = document.querySelector("[data-empty-state]");
const resultContainer = searchInput
  ? notesIndex || document.querySelector("[data-content-grid], .tool-grid, .resource-grid, .timeline")
  : null;
let activeFilter = "all";
const noteIndexStateKey = `jiayuhere-notes-index-state-v1-${document.documentElement.lang}`;
let savedNoteIndexState = null;
const autoOpenedNoteDetails = new Set();

if (resultContainer) {
  resultContainer.id = resultContainer.id || "filtered-results";
  searchInput?.setAttribute("aria-controls", resultContainer.id);
  filterButtons.forEach((button) => button.setAttribute("aria-controls", resultContainer.id));
}

if (resultStatus) {
  resultStatus.id = resultStatus.id || "filtered-results-status";
  resultStatus.setAttribute("aria-atomic", "true");
  searchInput?.setAttribute("aria-describedby", resultStatus.id);
  filterButtons.forEach((button) => button.setAttribute("aria-describedby", resultStatus.id));
}

if (notesIndex) {
  try {
    savedNoteIndexState = JSON.parse(sessionStorage.getItem(noteIndexStateKey) || "null");
    if (savedNoteIndexState) sessionStorage.removeItem(noteIndexStateKey);
  } catch {
    savedNoteIndexState = null;
  }
}

const closeAutoOpenedNoteGroups = () => {
  autoOpenedNoteDetails.forEach((detail) => {
    detail.open = false;
  });
  autoOpenedNoteDetails.clear();
};

const updateContentList = ({ autoExpandMatchingNotes = false, expandAllMatchingNotes = false } = {}) => {
  if (!contentCards.length && !resourceItems.length) return;
  const query = normalizeSearch(searchInput?.value).trim();
  const terms = query.split(/\s+/).filter(Boolean);
  const matchesQuery = (text) => terms.every((term) => text.includes(term));
  let visibleCount = 0;

  contentCards.forEach((card) => {
    const matchesFilter = activeFilter === "all" || card.dataset.category === activeFilter;
    const searchableText = normalizeSearch(card.dataset.search || card.textContent);
    const visible = matchesFilter && matchesQuery(searchableText);
    card.classList.toggle("is-hidden", !visible);
    if (visible) visibleCount += 1;
  });

  resourceItems.forEach((item) => {
    const group = item.closest(".resource-group");
    const groupName = group?.querySelector("h2")?.textContent || "";
    const link = item.querySelector("a");
    const searchableText = normalizeSearch(`${groupName} ${item.textContent || ""} ${link?.href || ""}`);
    const visible = matchesQuery(searchableText);
    item.classList.toggle("is-hidden", !visible);
    if (visible) visibleCount += 1;
  });
  resourceGroups.forEach((group) => {
    group.hidden = !Array.from(group.querySelectorAll("li")).some((item) => !item.classList.contains("is-hidden"));
  });

  noteGroups.forEach((group) => {
    const hasVisibleCard = Array.from(group.querySelectorAll("[data-content-card]")).some((card) => !card.classList.contains("is-hidden"));
    group.hidden = !hasVisibleCard;
  });

  closeAutoOpenedNoteGroups();
  if (autoExpandMatchingNotes && query && (expandAllMatchingNotes || visibleCount <= 12)) {
    noteDetails.forEach((group) => {
      const hasVisibleCard = Array.from(group.querySelectorAll("[data-content-card]")).some((card) => !card.classList.contains("is-hidden"));
      if (hasVisibleCard) {
        group.open = true;
        autoOpenedNoteDetails.add(group);
      }
    });
  }

  if (resultStatus) resultStatus.textContent = t(`找到 ${visibleCount} 项内容。`, `${visibleCount} item${visibleCount === 1 ? "" : "s"} shown.`);
  if (emptyState) emptyState.hidden = visibleCount > 0;
};

filterButtons.forEach((button) => {
  button.setAttribute("aria-pressed", String(button.classList.contains("is-active")));
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter || "all";
    filterButtons.forEach((item) => {
      const isActive = item === button;
      item.classList.toggle("is-active", isActive);
      item.setAttribute("aria-pressed", String(isActive));
    });
    updateContentList();
  });
});
searchInput?.addEventListener("input", debounce(() => updateContentList({ autoExpandMatchingNotes: true })));

if (savedNoteIndexState) {
  const storedFilter = filterButtons.some((button) => button.dataset.filter === savedNoteIndexState.filter) ? savedNoteIndexState.filter : "all";
  activeFilter = storedFilter;
  if (searchInput && typeof savedNoteIndexState.query === "string") searchInput.value = savedNoteIndexState.query;
  filterButtons.forEach((button) => {
    const isActive = button.dataset.filter === activeFilter;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
  const openById = new Map(Array.isArray(savedNoteIndexState.details) ? savedNoteIndexState.details.map((detail) => [detail.id, detail.open]) : []);
  noteDetails.forEach((detail) => {
    if (openById.has(detail.dataset.noteGroupId)) detail.open = Boolean(openById.get(detail.dataset.noteGroupId));
  });
}

const requestedNoteTag = notesIndex ? new URLSearchParams(window.location.search).get("tag") : null;
if (requestedNoteTag && searchInput) {
  searchInput.value = requestedNoteTag;
  activeFilter = "all";
  filterButtons.forEach((button) => {
    const isActive = button.dataset.filter === "all";
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}
updateContentList({ autoExpandMatchingNotes: Boolean(requestedNoteTag), expandAllMatchingNotes: Boolean(requestedNoteTag) });

if (!requestedNoteTag && savedNoteIndexState && Number.isFinite(savedNoteIndexState.scrollY)) {
  requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: Math.max(0, savedNoteIndexState.scrollY), behavior: "instant" })));
}

const saveNoteIndexState = () => {
  if (!notesIndex) return;
  try {
    sessionStorage.setItem(noteIndexStateKey, JSON.stringify({
      filter: activeFilter,
      query: searchInput?.value || "",
      scrollY: window.scrollY,
      details: noteDetails.map((detail) => ({ id: detail.dataset.noteGroupId, open: detail.open }))
    }));
  } catch {
    // Browsers that disable session storage still retain the normal back-link behavior.
  }
};

notesIndex?.addEventListener("click", (event) => {
  if (!(event.target instanceof Element) || !event.target.closest("[data-content-card] a[href]")) return;
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  saveNoteIndexState();
});

const toolPanels = new Map();
document.querySelectorAll(".tool-card").forEach((card, index) => {
  const form = card.querySelector(".tool-form");
  if (!form) return;

  const panelId = form.id || `tool-panel-${index + 1}`;
  const toggleId = `tool-toggle-${index + 1}`;
  const heading = card.querySelector("h2");
  const headingId = heading?.id || `tool-heading-${index + 1}`;
  const toolName = heading?.textContent?.trim() || t(`工具 ${index + 1}`, `Tool ${index + 1}`);
  if (heading) heading.id = headingId;
  form.id = panelId;
  form.hidden = true;
  form.setAttribute("aria-labelledby", headingId);

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.id = toggleId;
  toggle.className = "tool-card-toggle";
  toggle.setAttribute("aria-controls", panelId);
  toggle.innerHTML = `<span>${t("展开使用", "Open tool")}</span><span class="tool-toggle-icon" aria-hidden="true">+</span>`;

  const setToolOpen = (open) => {
    const action = open ? t("收起工具", "Close tool") : t("展开使用", "Open tool");
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", isEnglish ? `${action}: ${toolName}` : `${action}：${toolName}`);
    toggle.firstElementChild.textContent = action;
    form.hidden = !open;
    card.classList.toggle("is-expanded", open);
  };

  setToolOpen(false);
  if (card.id) toolPanels.set(`#${card.id}`, setToolOpen);
  toggle.addEventListener("click", () => {
    setToolOpen(toggle.getAttribute("aria-expanded") !== "true");
  });

  form.before(toggle);
});
if (toolPanels.size) {
  const openLinkedTool = () => toolPanels.get(window.location.hash)?.(true);
  openLinkedTool();
  window.addEventListener("hashchange", openLinkedTool);
}

const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

document.querySelector("[data-base-form]")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const input = form.querySelector("[name='baseValue']");
  const sourceBase = Number(form.querySelector("[name='sourceBase']")?.value);
  const result = form.querySelector("[data-tool-result]");
  if (!result) return;
  const rawValue = normalizeSearch(input?.value).trim();
  const digits = rawValue.replace(/^[+-]/, "");
  const formats = {
    2: [/^[01]+$/, "0b"],
    8: [/^[0-7]+$/, "0o"],
    10: [/^\d+$/, ""],
    16: [/^[\da-f]+$/, "0x"]
  };
  const format = formats[sourceBase];
  if (digits.length > 1024) {
    result.textContent = t("请输入不超过 1024 位的整数。", "Enter an integer with at most 1024 digits.");
    return;
  }
  if (!format?.[0].test(digits)) {
    result.textContent = t("请输入与当前进制匹配的有效整数。", "Enter a valid integer for the selected base.");
    return;
  }
  const magnitude = BigInt(format[1] + digits);
  const decimal = rawValue.startsWith("-") ? -magnitude : magnitude;
  result.textContent = `BIN  ${decimal.toString(2)}\nDEC  ${decimal}\nHEX  ${decimal.toString(16).toUpperCase()}\nOCT  ${decimal.toString(8)}`;
});

document.querySelector("[data-baud-form]")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const clock = toNumber(form.querySelector("[name='clock']")?.value);
  const baud = toNumber(form.querySelector("[name='baud']")?.value);
  const result = form.querySelector("[data-tool-result]");
  if (!result) return;
  if (!clock || !baud || clock <= 0 || baud <= 0) {
    result.textContent = t("请输入大于 0 的时钟频率和目标波特率。", "Clock frequency and target baud rate must be greater than zero.");
    return;
  }
  const divider = Math.max(1, Math.round(clock / baud));
  const actual = clock / divider;
  const error = ((actual - baud) / baud) * 100;
  result.textContent = t(`整数分频值  ${divider}\n实际波特率  ${actual.toFixed(2)} bps\n相对误差    ${error.toFixed(3)}%`, `Integer divider  ${divider}\nActual baud rate ${actual.toFixed(2)} bps\nRelative error   ${error.toFixed(3)}%`);
});

document.querySelector("[data-divider-form]")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const vin = toNumber(form.querySelector("[name='vin']")?.value);
  const r1 = toNumber(form.querySelector("[name='r1']")?.value);
  const r2 = toNumber(form.querySelector("[name='r2']")?.value);
  const result = form.querySelector("[data-tool-result]");
  if (!result) return;
  if (vin === null || !r1 || !r2 || r1 <= 0 || r2 <= 0) {
    result.textContent = t("请输入有效的输入电压与正电阻值。", "Enter a valid input voltage and positive resistor values.");
    return;
  }
  const vout = vin * r2 / (r1 + r2);
  const current = vin / ((r1 + r2) * 1000) * 1000;
  const dividerRatio = r2 / (r1 + r2) * 100;
  result.textContent = t(`输出电压  ${vout.toFixed(4)} V\n回路电流  ${current.toFixed(4)} mA\n分压比例  ${dividerRatio.toFixed(2)}%`, `Output voltage ${vout.toFixed(4)} V\nLoop current   ${current.toFixed(4)} mA\nDivider ratio  ${dividerRatio.toFixed(2)}%`);
});

document.querySelector("[data-pwm-form]")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const timerClock = toNumber(form.querySelector("[name='timerClock']")?.value);
  const prescaler = toNumber(form.querySelector("[name='prescaler']")?.value);
  const frequency = toNumber(form.querySelector("[name='pwmFrequency']")?.value);
  const duty = toNumber(form.querySelector("[name='dutyCycle']")?.value);
  const result = form.querySelector("[data-tool-result]");
  if (!result) return;
  if (!timerClock || !Number.isInteger(prescaler) || !frequency || duty === null || timerClock <= 0 || prescaler < 0 || frequency <= 0 || duty < 0 || duty > 100) {
    result.textContent = t("请输入有效参数：时钟和频率应大于 0，PSC 为非负整数，占空比为 0–100%。", "Enter valid parameters: clock and frequency above zero, a non-negative integer PSC, and duty cycle from 0 to 100%.");
    return;
  }
  const counterClock = timerClock / (prescaler + 1);
  const periodCounts = Math.round(counterClock / frequency);
  if (frequency > counterClock || periodCounts < 1) {
    result.textContent = t("当前计数时钟低于目标 PWM 频率，请减小 PSC 或降低目标频率。", "The counter clock is below the target PWM frequency. Reduce PSC or lower the target frequency.");
    return;
  }
  const compare = Math.round(periodCounts * duty / 100);
  const actualFrequency = counterClock / periodCounts;
  const actualDuty = compare / periodCounts * 100;
  const highTimeUs = compare / counterClock * 1e6;
  result.textContent = t(`计数时钟       ${counterClock.toFixed(3)} Hz\n周期计数       ${periodCounts}\nARR            ${periodCounts - 1}\nCCR            ${compare}\n实际频率       ${actualFrequency.toFixed(6)} Hz\n实际占空比     ${actualDuty.toFixed(4)}%\n高电平时间     ${highTimeUs.toFixed(3)} μs`, `Counter clock   ${counterClock.toFixed(3)} Hz\nPeriod counts   ${periodCounts}\nARR             ${periodCounts - 1}\nCCR             ${compare}\nActual frequency ${actualFrequency.toFixed(6)} Hz\nActual duty      ${actualDuty.toFixed(4)}%\nHigh time        ${highTimeUs.toFixed(3)} μs`);
});

document.querySelector("[data-serial-form]")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const baud = toNumber(form.querySelector("[name='serialBaud']")?.value);
  const dataBits = toNumber(form.querySelector("[name='dataBits']")?.value);
  const parity = form.querySelector("[name='parity']")?.value || "N";
  const stopBits = toNumber(form.querySelector("[name='stopBits']")?.value);
  const result = form.querySelector("[data-tool-result]");
  if (!result) return;
  if (!baud || !Number.isInteger(dataBits) || stopBits === null || baud <= 0 || dataBits < 5 || dataBits > 9 || ![1, 1.5, 2].includes(stopBits) || !["N", "E", "O"].includes(parity)) {
    result.textContent = t("请选择有效的数据位、校验位和停止位，并输入大于 0 的波特率。", "Choose valid data, parity and stop bits, and enter a baud rate greater than zero.");
    return;
  }
  const parityBits = parity === "N" ? 0 : 1;
  const frameBits = 1 + dataBits + parityBits + stopBits;
  const framesPerSecond = baud / frameBits;
  const payloadBytesPerSecond = framesPerSecond * dataBits / 8;
  const parityText = isEnglish ? { N: "no parity", E: "even parity", O: "odd parity" }[parity] : { N: "无校验", E: "偶校验", O: "奇校验" }[parity];
  result.textContent = t(`串口格式       ${dataBits}${parity}${stopBits}\n含义           ${dataBits} 数据位、${parityText}、${stopBits} 停止位\n单帧结构       1 起始 + ${dataBits} 数据 + ${parityBits} 校验 + ${stopBits} 停止\n每帧线路位数   ${frameBits}\n最大字符速率   ${framesPerSecond.toFixed(2)} 字符/s\n有效载荷       ${payloadBytesPerSecond.toFixed(2)} Byte/s\n线路效率       ${(dataBits / frameBits * 100).toFixed(2)}%`, `Serial format   ${dataBits}${parity}${stopBits}\nMeaning         ${dataBits} data bits, ${parityText}, ${stopBits} stop bits\nFrame structure 1 start + ${dataBits} data + ${parityBits} parity + ${stopBits} stop\nLine bits/frame ${frameBits}\nMax frame rate  ${framesPerSecond.toFixed(2)} frames/s\nPayload         ${payloadBytesPerSecond.toFixed(2)} Byte/s\nLine efficiency ${(dataBits / frameBits * 100).toFixed(2)}%`);
});

document.querySelector("[data-dds-form]")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const clock = toNumber(form.querySelector("[name='ddsClock']")?.value);
  const frequency = toNumber(form.querySelector("[name='ddsFrequency']")?.value);
  const phaseBits = toNumber(form.querySelector("[name='phaseBits']")?.value);
  const result = form.querySelector("[data-tool-result]");
  if (!result) return;
  if (!clock || !frequency || !Number.isInteger(phaseBits) || clock <= 0 || frequency <= 0 || frequency >= clock / 2 || phaseBits < 4 || phaseBits > 52) {
    result.textContent = t("请输入有效参数：频率应大于 0 且低于系统时钟的一半，位宽为 4–52 的整数。", "Frequency must be above zero and below half the system clock; width must be an integer from 4 to 52.");
    return;
  }
  const phaseScale = 2 ** phaseBits;
  const tuningWord = Math.round(frequency * phaseScale / clock);
  const actualFrequency = tuningWord * clock / phaseScale;
  const errorHz = actualFrequency - frequency;
  const errorPpm = errorHz / frequency * 1e6;
  const hexWidth = Math.ceil(phaseBits / 4);
  result.textContent = t(`频率字 FTW       ${tuningWord} (0x${tuningWord.toString(16).toUpperCase().padStart(hexWidth, "0")})\n实际输出频率      ${actualFrequency.toFixed(6)} Hz\n频率分辨率        ${(clock / phaseScale).toExponential(6)} Hz\n频率误差          ${errorHz.toExponential(6)} Hz (${errorPpm.toFixed(3)} ppm)`, `Frequency word FTW ${tuningWord} (0x${tuningWord.toString(16).toUpperCase().padStart(hexWidth, "0")})\nActual frequency    ${actualFrequency.toFixed(6)} Hz\nResolution          ${(clock / phaseScale).toExponential(6)} Hz\nFrequency error     ${errorHz.toExponential(6)} Hz (${errorPpm.toFixed(3)} ppm)`);
});

document.querySelector("[data-uart-budget-form]")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const baud = toNumber(form.querySelector("[name='uartBaud']")?.value);
  const frameBytes = toNumber(form.querySelector("[name='frameBytes']")?.value);
  const frameRate = toNumber(form.querySelector("[name='frameRate']")?.value);
  const bitsPerByte = toNumber(form.querySelector("[name='bitsPerByte']")?.value);
  const result = form.querySelector("[data-tool-result]");
  if (!result) return;
  if (!baud || !Number.isInteger(frameBytes) || !frameRate || !Number.isInteger(bitsPerByte) || baud <= 0 || frameBytes <= 0 || frameRate <= 0 || bitsPerByte <= 0) {
    result.textContent = t("请输入大于 0 的波特率、帧长、更新率和每字节线路位数。", "Baud rate, frame length, update rate and line bits per byte must be greater than zero.");
    return;
  }
  const frameBits = frameBytes * bitsPerByte;
  const requiredRate = frameBits * frameRate;
  const utilization = requiredRate / baud;
  const maxRate = baud / frameBits;
  const frameTime = frameBits / baud * 1000;
  const status = utilization <= 0.7 ? t("利用率留有余量", "healthy margin") : utilization <= 1 ? t("可发送，但链路余量较小", "feasible with little margin") : t("超出当前链路带宽", "exceeds link capacity");
  result.textContent = t(`单帧线路位数      ${frameBits} bit\n所需线路带宽      ${requiredRate.toFixed(2)} bps\n链路利用率        ${(utilization * 100).toFixed(2)}%（${status}）\n理论最大更新率    ${maxRate.toFixed(2)} Hz\n单帧发送时间      ${frameTime.toFixed(3)} ms`, `Line bits/frame   ${frameBits} bit\nRequired bandwidth ${requiredRate.toFixed(2)} bps\nLink utilization   ${(utilization * 100).toFixed(2)}% (${status})\nMaximum update rate ${maxRate.toFixed(2)} Hz\nFrame time          ${frameTime.toFixed(3)} ms`);
});

document.querySelector("[data-adc-form]")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const vref = toNumber(form.querySelector("[name='vref']")?.value);
  const bits = toNumber(form.querySelector("[name='adcBits']")?.value);
  const input = toNumber(form.querySelector("[name='adcInput']")?.value);
  const result = form.querySelector("[data-tool-result]");
  if (!result) return;
  if (!vref || !Number.isInteger(bits) || input === null || vref <= 0 || input < 0 || input > vref || bits < 1 || bits > 24) {
    result.textContent = t("请输入有效参数：输入电压应位于 0 到参考电压之间，位数为 1–24 的整数。", "Input voltage must be between zero and Vref, and ADC width must be an integer from 1 to 24.");
    return;
  }
  const levels = 2 ** bits;
  const maxCode = levels - 1;
  const code = Math.round(input / vref * maxCode);
  const quantizedVoltage = code * vref / maxCode;
  const errorMv = (quantizedVoltage - input) * 1000;
  result.textContent = t(`理想 1 LSB        ${(vref / levels * 1000).toFixed(6)} mV\n量化码            ${code} / ${maxCode} (0x${code.toString(16).toUpperCase()})\n码值对应电压      ${quantizedVoltage.toFixed(6)} V\n量化误差          ${errorMv.toFixed(6)} mV`, `Ideal 1 LSB      ${(vref / levels * 1000).toFixed(6)} mV\nQuantized code    ${code} / ${maxCode} (0x${code.toString(16).toUpperCase()})\nCode voltage      ${quantizedVoltage.toFixed(6)} V\nQuantization error ${errorMv.toFixed(6)} mV`);
});

const erfc = (value) => {
  const x = Math.abs(value);
  const t = 1 / (1 + 0.5 * x);
  const polynomial = 1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))));
  const result = t * Math.exp(-x * x - 1.26551223 + t * polynomial);
  return value >= 0 ? result : 2 - result;
};

document.querySelector("[data-snr-ber-form]")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const modulation = form.querySelector("[name='modulation']")?.value || "qpsk";
  const ebn0Db = toNumber(form.querySelector("[name='ebn0']")?.value);
  const bitRate = toNumber(form.querySelector("[name='bitRate']")?.value);
  const noiseBandwidth = toNumber(form.querySelector("[name='noiseBandwidth']")?.value);
  const bitCount = toNumber(form.querySelector("[name='bitCount']")?.value);
  const result = form.querySelector("[data-tool-result]");
  if (!result) return;
  if (ebn0Db === null || !bitRate || !noiseBandwidth || !Number.isInteger(bitCount) || bitRate <= 0 || noiseBandwidth <= 0 || bitCount < 1 || bitCount > 1e12 || !["bpsk", "qpsk"].includes(modulation)) {
    result.textContent = t("请输入有效的 Eb/N0、比特率、噪声带宽和 1 到 10¹² 之间的整数统计比特数。", "Enter valid Eb/N0, bit rate, noise bandwidth and an integer bit count from 1 to 10¹².");
    return;
  }
  const ebn0Linear = 10 ** (ebn0Db / 10);
  const ber = 0.5 * erfc(Math.sqrt(ebn0Linear));
  const bitsPerSymbol = modulation === "qpsk" ? 2 : 1;
  const esn0Db = ebn0Db + 10 * Math.log10(bitsPerSymbol);
  const snrDb = ebn0Db + 10 * Math.log10(bitRate / noiseBandwidth);
  const expectedErrors = bitCount * ber;
  const anyErrorProbability = -Math.expm1(bitCount * Math.log1p(-ber));
  const model = modulation === "qpsk" ? "Gray QPSK" : "BPSK";
  result.textContent = t(`等效 SNR          ${snrDb.toFixed(3)} dB\nEs/N0             ${esn0Db.toFixed(3)} dB\n理论 BER          ${ber.toExponential(4)}\n预计误码数        ${expectedErrors.toFixed(3)} / ${bitCount}\n至少出现 1 个误码  ${(anyErrorProbability * 100).toFixed(4)}%\n模型              ${model}、相干解调、理想 AWGN`, `Equivalent SNR    ${snrDb.toFixed(3)} dB\nEs/N0             ${esn0Db.toFixed(3)} dB\nTheoretical BER   ${ber.toExponential(4)}\nExpected errors   ${expectedErrors.toFixed(3)} / ${bitCount}\nP(at least 1 error) ${(anyErrorProbability * 100).toFixed(4)}%\nModel             ${model}, coherent detection, ideal AWGN`);
});

const escapeToolHtml = (value) => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;");

const renderMarkdownInline = (value) => escapeToolHtml(value)
  .replace(/`([^`]+)`/g, "<code>$1</code>")
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  .replace(/\*([^*]+)\*/g, "<em>$1</em>")
  .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');

const renderMarkdownPreview = (source) => {
  const html = [];
  let listType = "";
  let inCode = false;
  let codeLines = [];
  const closeList = () => {
    if (listType) html.push(`</${listType}>`);
    listType = "";
  };

  for (const line of String(source).split(/\r?\n/)) {
    if (line.startsWith("```")) {
      closeList();
      if (inCode) {
        html.push(`<pre><code>${escapeToolHtml(codeLines.join("\n"))}</code></pre>`);
        codeLines = [];
      }
      inCode = !inCode;
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      closeList();
      const level = heading[1].length;
      html.push(`<h${level}>${renderMarkdownInline(heading[2])}</h${level}>`);
      continue;
    }
    const unordered = line.match(/^[-*]\s+(.+)$/);
    const ordered = line.match(/^(\d{1,9})\.\s+(.+)$/);
    if (unordered || ordered) {
      const nextType = unordered ? "ul" : "ol";
      if (listType !== nextType) {
        closeList();
        listType = nextType;
        const start = ordered ? Number(ordered[1]) : 1;
        html.push(ordered && start !== 1 ? `<ol start="${start}">` : `<${listType}>`);
      }
      html.push(`<li>${renderMarkdownInline(unordered ? unordered[1] : ordered[2])}</li>`);
      continue;
    }
    closeList();
    if (!line.trim()) continue;
    if (line.startsWith("> ")) html.push(`<blockquote>${renderMarkdownInline(line.slice(2))}</blockquote>`);
    else html.push(`<p>${renderMarkdownInline(line)}</p>`);
  }
  closeList();
  if (inCode) html.push(`<pre><code>${escapeToolHtml(codeLines.join("\n"))}</code></pre>`);
  return html.join("");
};

document.querySelector("[data-markdown-form]")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const result = form.querySelector("[data-markdown-result]");
  const markdown = form.querySelector("[name='markdown']")?.value || "";
  if (result) {
    result.innerHTML = renderMarkdownPreview(markdown) || `<p>${t("请输入 Markdown 内容。", "Enter Markdown content.")}</p>`;
    markNewTabLinks(result);
  }
});

const formulasZh = {
  ohm: "欧姆定律\nV = I × R\nV：电压（V），I：电流（A），R：电阻（Ω）",
  power: "电功率\nP = V × I = I²R = V²/R\nP：功率（W）",
  divider: "电阻分压\nVout = Vin × R2 / (R1 + R2)\nR1 接输入端，R2 接地",
  rc: "RC 截止频率\nfc = 1 / (2πRC)\nR：Ω，C：F，fc：Hz",
  lc: "LC 谐振频率\nf0 = 1 / (2π√(LC))\nL：H，C：F，f0：Hz",
  shannon: "香农信道容量\nC = B × log₂(1 + S/N)\nB：带宽（Hz），S/N：线性信噪比",
  nyquist: "奈奎斯特采样定理\nfs ≥ 2fmax\n采样率至少为最高信号频率的两倍",
  wavelength: "波长与频率\nλ = v / f\n电磁波在真空中 v ≈ 3 × 10⁸ m/s",
  db: "功率比与 dB\nGdB = 10 × log₁₀(P2/P1)\n电压比且阻抗相同时：GdB = 20 × log₁₀(V2/V1)"
};
const formulasEn = {
  ohm: "Ohm's law\nV = I × R\nV: voltage (V), I: current (A), R: resistance (Ω)",
  power: "Electrical power\nP = V × I = I²R = V²/R\nP: power (W)",
  divider: "Resistor divider\nVout = Vin × R2 / (R1 + R2)\nR1 connects to input and R2 to ground",
  rc: "RC cutoff frequency\nfc = 1 / (2πRC)\nR: Ω, C: F, fc: Hz",
  lc: "LC resonant frequency\nf0 = 1 / (2π√(LC))\nL: H, C: F, f0: Hz",
  shannon: "Shannon channel capacity\nC = B × log₂(1 + S/N)\nB: bandwidth (Hz), S/N: linear SNR",
  nyquist: "Nyquist sampling theorem\nfs ≥ 2fmax\nSample rate is at least twice the highest signal frequency",
  wavelength: "Wavelength and frequency\nλ = v / f\nFor electromagnetic waves in vacuum, v ≈ 3 × 10⁸ m/s",
  db: "Power ratio and dB\nGdB = 10 × log₁₀(P2/P1)\nFor equal impedance voltage ratios: GdB = 20 × log₁₀(V2/V1)"
};
const formulas = isEnglish ? formulasEn : formulasZh;

document.querySelector("[data-formula-form]")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const key = form.querySelector("[name='formula']")?.value || "ohm";
  const result = form.querySelector("[data-formula-result]");
  if (result) result.textContent = formulas[key] || t("没有找到该公式。", "Formula not found.");
});

let mathJaxPromise;
const loadMathJax = () => {
  if (mathJaxPromise) return mathJaxPromise;
  if (window.MathJax?.tex2svgPromise) return Promise.resolve(window.MathJax);
  window.MathJax = { svg: { fontCache: "global" } };
  const script = document.createElement("script");
  mathJaxPromise = new Promise((resolve, reject) => {
    script.src = "https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js";
    script.async = true;
    script.addEventListener("load", () => {
      const ready = window.MathJax?.startup?.promise || Promise.resolve();
      ready.then(() => {
        const mathJax = window.MathJax;
        if (typeof mathJax?.tex2svgPromise === "function") resolve(mathJax);
        else reject(new Error("MathJax did not initialize"));
      }, reject);
    }, { once: true });
    script.addEventListener("error", () => reject(new Error("MathJax load failed")), { once: true });
    document.head.append(script);
  }).catch((error) => {
    script.remove();
    delete window.MathJax;
    mathJaxPromise = undefined;
    throw error;
  });
  return mathJaxPromise;
};

let latexRequest = 0;
document.querySelector("[data-latex-form]")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const latex = form.querySelector("[name='latex']")?.value.trim() || "";
  const result = form.querySelector("[data-latex-result]");
  if (!result) return;
  const request = ++latexRequest;
  if (!latex) {
    result.textContent = t("请输入 LaTeX 公式。", "Enter a LaTeX expression.");
    return;
  }
  result.textContent = t("正在加载并渲染公式…", "Loading and rendering the formula…");
  try {
    const mathJax = await loadMathJax();
    const rendered = await mathJax.tex2svgPromise(latex, { display: true });
    if (request === latexRequest) result.replaceChildren(rendered);
  } catch {
    if (request === latexRequest) {
      result.textContent = t("公式渲染失败，请检查 LaTeX 语法或网络连接后重试。", "Formula rendering failed. Check the LaTeX syntax or connection and try again.");
    }
  }
});

const toolErrorPattern = /请输入|请选择|请填写|必须|不符合|失败|无效|超出|不能为空|没有找到|低于|enter|choose|must|failed|invalid|unavailable|not found|exceeds|below/i;
document.querySelectorAll(".tool-form").forEach((form) => {
  const result = form.querySelector(".tool-result, [data-markdown-result], [data-latex-result]");
  if (result) {
    result.setAttribute("role", "status");
    result.setAttribute("aria-live", "polite");
    result.setAttribute("aria-atomic", "true");
    const updateResultState = () => {
      const isError = toolErrorPattern.test(result.textContent || "");
      result.classList.toggle("is-error", isError);
      result.setAttribute("aria-live", isError ? "assertive" : "polite");
    };
    new MutationObserver(updateResultState).observe(result, { childList: true, subtree: true, characterData: true });
    updateResultState();
  }

  form.addEventListener("invalid", (event) => {
    const control = event.target;
    if (!(control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement)) return;
    control.setAttribute("aria-invalid", "true");
    if (result) {
      const label = control.closest("label")?.childNodes[0]?.textContent?.trim() || t("输入内容", "Input");
      result.textContent = `${label}: ${control.validationMessage || t("输入不符合要求", "Input does not meet the requirement")}`;
    }
  }, true);

  form.addEventListener("input", (event) => {
    if (event.target instanceof HTMLElement) event.target.removeAttribute("aria-invalid");
  });
});

if ("serviceWorker" in navigator && ["http:", "https:"].includes(window.location.protocol)) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

if (mermaidDiagrams.length) {
  import("https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.esm.min.mjs")
    .then(({ default: mermaid }) => {
      mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "neutral" });
      return mermaid.run({ nodes: mermaidDiagrams });
    })
    .catch(() => {
      // The readable diagram source remains visible when the CDN is unavailable.
    })
    .finally(syncHorizontalScrollAccess);
}
