(function () {
  const catalog = document.getElementById("catalog");
  const search = document.getElementById("doc-search");
  const picker = document.getElementById("doc-picker");
  const links = document.getElementById("doc-links");
  const results = document.getElementById("results");
  const reader = document.querySelector(".reader");
  const title = reader.querySelector("h1");
  const back = reader.querySelector(".wp-back");
  const sections = [...reader.querySelectorAll(":scope > section")];
  const foundations = ["tokens", "custom", "breakpoints"];
  const groups = [...catalog.querySelectorAll(":scope > .wp-grid")];
  const entries = new Map();
  const components = [];
  const searchOrder = [];
  const script = document.getElementById("script");

  function link(id, text) {
    const a = document.createElement("a");
    a.href = "#" + id;
    a.textContent = text;
    return a;
  }

  function headingId(text) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  // Adds a number when another element has the id
  function uniqueId(base) {
    let id = base;
    let count = 2;
    while (document.getElementById(id)) {
      id = base + "-" + count;
      count++;
    }
    return id;
  }

  function jumpLinks(label) {
    const nav = document.createElement("nav");
    nav.className = "jump-links";
    nav.setAttribute("aria-label", label);
    return nav;
  }

  // Lowercase words for searching
  function searchText(text) {
    return " " + text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }

  function indexSection(section) {
    const name = section.querySelector("h2").textContent;
    const headings = section.querySelectorAll(":scope > h3");
    const parts = new Map();
    const jumps = jumpLinks("On this page");
    for (const heading of headings) {
      const next = document.createElement("h2");
      next.textContent = heading.textContent;
      next.id = section.id + "-" + headingId(next.textContent);
      heading.replaceWith(next);
      jumps.append(link(next.id, next.textContent));
      // Leave out common headers from search
      if (!["Reference", "Usage"].includes(next.textContent)) {
        parts.set(next.textContent, next.id);
      }
    }
    if (jumps.childElementCount > 1 && section.id !== "script") {
      const intro = section.children[1];
      if (intro.matches("p")) intro.after(jumps);
      else intro.before(jumps);
    }

    // Link to a long table's row groups above it
    const rowGroups = section.querySelectorAll(
      ':scope > .wp-table-scroll th[scope="rowgroup"]',
    );
    if (rowGroups.length) {
      const groupJumps = jumpLinks("In this table");
      for (const th of rowGroups) {
        const text = th.textContent.trim();
        th.parentElement.id = uniqueId(section.id + "-" + headingId(text));
        parts.set(text, th.parentElement.id);
        groupJumps.append(link(th.parentElement.id, text));
      }
      rowGroups[0].closest(".wp-table-scroll").before(groupJumps);
    }

    const terms = new Map();
    for (const code of section.querySelectorAll('th[scope="row"] code')) {
      const term = code.textContent.trim().split("(")[0];
      const row = code.closest("tr");
      if (!row.id) row.id = uniqueId(section.id + "-" + headingId(term));
      if (!terms.has(term)) terms.set(term, row.id);
    }
    // Rows headed by plain text, such as "Touch screens"
    for (const th of section.querySelectorAll('th[scope="row"]')) {
      const row = th.parentElement;
      if (row.id || th.closest(".demo")) continue;
      row.id = uniqueId(section.id + "-" + headingId(th.textContent));
    }
    const mentions = [...section.querySelectorAll("code, figcaption")]
      .filter((el) => !el.closest(".markup"))
      .map((el) => el.textContent.toLowerCase());
    const demoClasses = [];
    for (const el of section.querySelectorAll(".demo [class]")) {
      for (const cls of el.classList) {
        if (cls.startsWith("wp-")) demoClasses.push("." + cls);
      }
    }
    const prose = [...section.children]
      .filter((el) => !el.matches("h2, .demo, .markup, .jump-links"))
      .map((el) => el.textContent)
      .join(" ");
    entries.set(section.id, {
      id: section.id,
      href: "#" + section.id,
      name,
      terms,
      parts,
      mentions,
      demoClasses,
      prose: searchText(prose),
      labels: searchText(name + " " + (section.dataset.keywords || "")),
    });
    section.firstElementChild.hidden = true;
  }
  sections.forEach(indexSection);

  // Link each demo label to its reference row on the same page
  // Label matches a row's term as written, or without its ="value".
  function withoutValue(term) {
    return term.split("=")[0];
  }
  for (const section of sections) {
    const rows = new Map(entries.get(section.id).terms);
    for (const th of section.querySelectorAll('th[scope="row"]')) {
      let base = "";
      for (const code of th.querySelectorAll("code")) {
        const term = withoutValue(code.textContent.trim().split("(")[0]);
        let names = [term];
        if (/^-[a-z]/.test(term)) {
          names = [base + term, base.replace(/-[a-z0-9]+$/, term)];
        } else {
          base = term;
        }
        for (const name of names) {
          if (!rows.has(name)) rows.set(name, th.parentElement.id);
        }
      }
    }
    for (const code of section.querySelectorAll("figcaption code")) {
      const label = code.textContent.trim().split("(")[0];
      const row = rows.get(label) || rows.get(withoutValue(label));
      if (!row) continue;
      const a = link(row, "");
      code.replaceWith(a);
      a.append(code);
    }
  }

  function addGroup(name, items, area = "catalog") {
    const group = document.createElement("div");
    group.dataset.area = area;
    const label = document.createElement("h2");
    label.textContent = name;
    group.append(label);
    const options = document.createElement("optgroup");
    options.label = name;
    for (const item of items) {
      group.append(link(item.id, item.name));
      options.append(new Option(item.name, item.id));
    }
    links.append(group);
    picker.append(options);
  }

  links.append(link("catalog", "All components"));
  picker.add(new Option("All components", "catalog"));
  for (const grid of groups) {
    const items = [];
    for (const preview of [...grid.children]) {
      const item = entries.get(preview.dataset.doc);
      item.group = grid.previousElementSibling.textContent.toLowerCase();
      items.push(item);
      components.push(item);
      const card = document.createElement("div");
      card.className = "wp-card";
      preview.inert = true;
      const a = link(item.id, item.name);
      const arrow = document.createElement("span");
      arrow.className = "wp-chevron";
      a.append(arrow);
      preview.replaceWith(card);
      card.append(preview, a);
    }
    addGroup(grid.previousElementSibling.textContent, items);
  }
  const guides = foundations.map((id) => entries.get(id));
  searchOrder.push(...components, ...guides, entries.get("script"));
  for (const a of document.querySelectorAll("#wp-menu a[data-keywords]")) {
    searchOrder.push({
      href: a.getAttribute("href"),
      name: a.textContent,
      terms: new Map(),
      parts: new Map(),
      mentions: [],
      demoClasses: [],
      prose: "",
      labels: searchText(a.textContent + " " + a.dataset.keywords),
    });
  }
  addGroup("Foundations", guides, "tokens");
  const topicHeadings = [...script.querySelectorAll(":scope > h2[id]")];
  const topics = topicHeadings.map((el) => ({
    id: el.id,
    name: el.textContent,
  }));
  addGroup(
    "JavaScript",
    [{ id: "script", name: "Overview" }, ...topics],
    "script",
  );

  // List the script's functions, attributes, events, and classes
  // above its first table
  const kinds = new Map([
    ["Functions", []],
    ["Attributes", []],
    ["Events", []],
    ["Classes", []],
  ]);
  for (const code of script.querySelectorAll('th[scope="row"] code')) {
    const text = code.textContent.trim();
    let kind = "Attributes";
    if (/^wp[A-Z]/.test(text)) kind = "Functions";
    else if (code.parentElement.textContent.trim().endsWith("event"))
      kind = "Events";
    else if (text.startsWith(".")) kind = "Classes";
    const label = document.createElement("code");
    label.textContent = kind === "Functions" ? text.split("(")[0] + "()" : text;
    const a = link(code.closest("tr").id, "");
    a.append(label);
    kinds.get(kind).push(a);
  }
  const scriptIndex = document.createElement("dl");
  scriptIndex.className = "script-index";
  // Sort img[data-wp-initials] under data-wp-initials, and
  // data-wp-copy="id" before data-wp-copy-text
  const sortKey = (a) => a.textContent.replace(/^\w*\[/, "").split("=")[0];
  for (const [kind, items] of kinds) {
    items.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
    const row = document.createElement("div");
    const dt = document.createElement("dt");
    dt.textContent = kind;
    const dd = document.createElement("dd");
    dd.append(...items);
    row.append(dt, dd);
    scriptIndex.append(row);
  }
  const indexNav = document.createElement("nav");
  indexNav.setAttribute("aria-label", "Index");
  indexNav.append(scriptIndex);
  script.querySelector(":scope > h2[id]").before(indexNav);

  // Add a link to each sub-heading and reference row
  // Hidden from keyboard and screen readers
  for (const el of reader.querySelectorAll(
    "section > h2[id], section tr[id]",
  )) {
    if (el.closest(".demo")) continue;
    const a = link(el.id, "#");
    a.className = "anchor";
    a.tabIndex = -1;
    a.setAttribute("aria-hidden", "true");
    const th = el.querySelector("th");
    if (th) th.prepend(a);
    else el.append(a);
  }

  const matches = document.createElement("div");
  matches.className = "search-matches";
  results.after(matches);

  function filter(query) {
    const key = query.toLowerCase().trim().replace(/\(\)$/, "");
    matches.replaceChildren();
    for (const group of groups) {
      group.hidden = group.previousElementSibling.hidden = Boolean(key);
    }
    if (!key) {
      results.textContent = "";
      return;
    }
    // Rank pages by where they match:
    // * name, group, or keyword
    // * sub-heading or reference row
    // * text or inline code
    // * a class used only in demos, shown when nothing else matches
    const phrases = key
      .split(/\s+/)
      .map(searchText)
      .filter((phrase) => phrase !== " ");
    const hasPhrases = (text) =>
      phrases.length > 0 && phrases.every((phrase) => text.includes(phrase));
    const matchesKey = ([text]) => text.toLowerCase().includes(key);
    const references = [];
    const mentioned = [];
    const examples = [];
    for (const entry of searchOrder) {
      const parts = [...entry.parts].filter(matchesKey);
      const hits = [...entry.terms].filter(matchesKey);
      const named =
        entry.name.toLowerCase().includes(key) ||
        entry.group === key ||
        hasPhrases(entry.labels);
      const inText =
        hasPhrases(entry.prose) ||
        entry.mentions.some((text) => text.includes(key));
      const inDemo = entry.demoClasses.some((cls) => cls.includes(key));
      const referenced = parts.length > 0 || hits.length > 0;
      if (!named && !referenced && !inText && !inDemo) continue;

      const row = document.createElement("div");
      const page = document.createElement("a");
      page.href = entry.href;
      page.textContent = entry.name;
      row.append(page);
      for (const [text, target] of parts.slice(0, 3)) {
        row.append(link(target, text));
      }
      for (const [term, target] of hits.slice(0, 5)) {
        const a = link(target, term);
        a.className = "term";
        row.append(a);
      }
      if (named) matches.append(row);
      else if (referenced) references.push(row);
      else if (inText) mentioned.push(row);
      else examples.push(row);
    }
    matches.append(...references, ...mentioned);
    if (!matches.childElementCount) matches.append(...examples);
    const count = matches.childElementCount;
    results.textContent = count
      ? count + (count === 1 ? " page found" : " pages found")
      : "No matches. Try a component name, CSS class, or function.";
  }

  function markPage(page, target) {
    let area = "catalog";
    if (foundations.includes(page.id)) area = "tokens";
    if (page === script) area = "script";
    for (const a of document.querySelectorAll('#wp-menu a[href^="#"]')) {
      if (a.hash === "#" + area) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    for (const group of links.querySelectorAll("[data-area]")) {
      group.hidden = group.dataset.area !== area || Boolean(search.value);
    }
    let selected = page.id;
    if (page === script && target !== page) {
      const part = target.closest("table")?.previousElementSibling || target;
      selected = part.id;
    }
    markLink(selected);
  }

  function markLink(id) {
    picker.value = id;
    for (const a of links.querySelectorAll("a")) {
      if (!search.value && a.hash === "#" + id) {
        a.setAttribute("aria-current", "page");
        if (
          a.offsetTop < links.scrollTop ||
          a.offsetTop + a.offsetHeight > links.scrollTop + links.clientHeight
        ) {
          links.scrollTop = a.offsetTop - links.clientHeight / 2;
        }
      } else a.removeAttribute("aria-current");
    }
  }

  // In sidebar, highlight the topic in view
  function markTopic() {
    if (script.hidden) return;
    let current = script;
    for (const heading of topicHeadings) {
      if (heading.getBoundingClientRect().top <= innerHeight / 5) {
        current = heading;
      }
    }
    const atEnd =
      innerHeight + scrollY >= document.documentElement.scrollHeight - 1;
    if (atEnd) {
      // At the end of the page, mark the topic linked in the URL if in view
      const linked = document.getElementById(location.hash.slice(1));
      const linkedInView =
        topicHeadings.includes(linked) &&
        linked.getBoundingClientRect().top >= 0;
      current = linkedInView ? linked : topicHeadings[topicHeadings.length - 1];
    }
    markLink(current.id);
  }

  const pageLinks = document.createElement("nav");
  pageLinks.className = "page-links";
  pageLinks.setAttribute("aria-label", "Previous and next pages");
  reader.append(pageLinks);

  // Link to the pages before and after this one in the sidebar
  function showPageLinks(page) {
    const pages = foundations.includes(page.id) ? guides : components;
    const index = pages.indexOf(entries.get(page.id));
    pageLinks.replaceChildren();
    if (index >= 0) {
      const neighbors = [
        ["prev", "Previous", pages[index - 1]],
        ["next", "Next", pages[index + 1]],
      ];
      for (const [rel, text, entry] of neighbors) {
        if (!entry) continue;
        const a = link(entry.id, entry.name);
        a.rel = rel;
        const label = document.createElement("span");
        label.textContent = text;
        a.prepend(label, " ");
        pageLinks.append(a);
      }
    }
    pageLinks.hidden = pageLinks.childElementCount === 0;
  }

  function showPage(moveFocus) {
    const hash = location.hash.slice(1);
    // Link to a sub-heading or row that no longer exists opens its page
    const target =
      document.getElementById(hash) ||
      sections.find((section) => hash.startsWith(section.id + "-"));
    const page = target?.closest(".reader > section") || catalog;
    const query = hash.startsWith("search=")
      ? new URLSearchParams(hash).get("search")
      : "";
    if (search.value !== query) search.value = query;
    for (const section of sections) section.hidden = page !== section;
    catalog.hidden = page !== catalog;
    back.hidden = page === catalog && !query;
    title.textContent =
      page === catalog ? "Components" : entries.get(page.id).name;
    if (query) title.textContent = "Search results";
    document.title = title.textContent + " - Halide UI";
    filter(query);
    markPage(page, target);
    showPageLinks(page);
    if (page !== catalog) wpClamp(page);
    if (page.id === "header") showNarrowHeader();
    else if (document.body.classList.contains("wp-sidebar-layout"))
      setSidebar(false);
    let focus = title;
    if (page !== catalog && page !== target) {
      focus = target;
      // Make headings and rows focusable
      if (focus.tabIndex < 0) focus.tabIndex = -1;
      focus.scrollIntoView();
    } else if (page === catalog && history.state?.catalogItem) {
      focus =
        [...catalog.querySelectorAll("a")].find(
          (a) => a.hash === history.state.catalogItem,
        ) || title;
      focus.scrollIntoView({ block: "center" });
    } else {
      window.scrollTo(0, 0);
    }
    // "Back" returns to where the reader left the page
    if (history.state?.scrollY) window.scrollTo(0, history.state.scrollY);
    if (moveFocus) focus.focus({ preventScroll: true });
  }

  // Keep scroll position with the history entry
  function saveScroll() {
    history.replaceState({ ...history.state, scrollY }, "");
  }
  document.addEventListener("click", function (event) {
    if (event.target.closest("a")) saveScroll();
  });
  picker.addEventListener("change", function () {
    saveScroll();
    location.hash = picker.value;
  });
  search.addEventListener("input", function () {
    const url = search.value.trim()
      ? "#search=" + encodeURIComponent(search.value)
      : "#catalog";
    if (location.hash.startsWith("#search=")) {
      history.replaceState(null, "", url);
    } else {
      saveScroll();
      history.pushState(null, "", url);
    }
    showPage(false);
  });
  search.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !event.isComposing) {
      matches.querySelector("a")?.click();
    }
  });
  document
    .querySelector(".wp-skip-link")
    .addEventListener("click", function (event) {
      event.preventDefault();
      title.focus();
    });
  reader.addEventListener("click", function (event) {
    const item = event.target.closest("#catalog a");
    if (item) history.replaceState({ catalogItem: item.hash }, "");
    const a = event.target.closest('.demo a[href^="#"]');
    if (a && !document.getElementById(a.hash.slice(1))) event.preventDefault();
  });
  window.addEventListener("hashchange", () => showPage(true));
  window.addEventListener(
    "scroll",
    function () {
      requestAnimationFrame(markTopic);
    },
    { passive: true },
  );
  document.querySelector(".browse").hidden = false;
  reader.classList.add("ready");
  showPage(false);
})();
