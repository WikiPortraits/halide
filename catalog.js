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

  function indexSection(section) {
    const name = section.querySelector("h2").textContent;
    const headings = section.querySelectorAll(":scope > h3, :scope > h4");
    const jumps = document.createElement("nav");
    jumps.className = "jump-links";
    jumps.setAttribute("aria-label", "On this page");
    for (const heading of headings) {
      const sub = heading.matches("h4");
      const next = document.createElement(sub ? "h3" : "h2");
      next.textContent = heading.textContent;
      next.id =
        section.id + (sub ? "-ref-" : "-") + headingId(next.textContent);
      heading.replaceWith(next);
      if (!sub) jumps.append(link(next.id, next.textContent));
    }
    if (jumps.childElementCount > 1 && section.id !== "script") {
      const intro = section.children[1];
      if (intro.matches("p")) intro.after(jumps);
      else intro.before(jumps);
    }

    const terms = new Map();
    for (const code of section.querySelectorAll('th[scope="row"] code')) {
      const term = code.textContent.trim().split("(")[0];
      const row = code.closest("tr");
      if (terms.has(term)) continue;
      if (!row.id) {
        const id = section.id + "-" + headingId(term);
        if (document.getElementById(id)) continue;
        row.id = id;
      }
      terms.set(term, row.id);
    }
    const keywords = [
      ...section.querySelectorAll("code:not(pre code), figcaption"),
    ].map((el) => el.textContent.toLowerCase());
    for (const el of section.querySelectorAll(".demo [class]")) {
      for (const cls of el.classList) {
        if (cls.startsWith("wp-")) keywords.push("." + cls);
      }
    }
    entries.set(section.id, { id: section.id, name, terms, keywords });
    section.firstElementChild.hidden = true;
  }
  sections.forEach(indexSection);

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
      searchOrder.push(item);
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
  searchOrder.push(...guides, entries.get("script"));
  addGroup("Foundations", guides, "tokens");
  const topics = [...script.querySelectorAll(":scope > h2[id]")].map((el) => ({
    id: el.id,
    name: el.textContent,
  }));
  addGroup(
    "JavaScript",
    [{ id: "script", name: "Overview" }, ...topics],
    "script",
  );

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
    const references = [];
    const examples = [];
    for (const { id, name, terms, keywords, group } of searchOrder) {
      const hits = [...terms].filter(([term]) =>
        term.toLowerCase().includes(key),
      );
      const named = name.toLowerCase().includes(key) || group === key;
      if (
        !named &&
        !hits.length &&
        !keywords.some((word) => word.includes(key))
      )
        continue;
      const row = document.createElement("div");
      row.append(link(id, name));
      for (const [term, target] of hits.slice(0, 5)) {
        row.append(link(target, term));
      }
      if (named) matches.append(row);
      else if (hits.length) references.push(row);
      else examples.push(row);
    }
    matches.append(...references);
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
    picker.value = selected;
    for (const a of links.querySelectorAll("a")) {
      if (!search.value && a.hash === "#" + selected) {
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

  function showPage(moveFocus) {
    const hash = location.hash.slice(1);
    const target = document.getElementById(hash);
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
    if (page !== catalog) wpClamp(page);
    if (page.id === "header") showNarrowHeader();
    else if (document.body.classList.contains("wp-sidebar")) setSidebar(false);
    let focus = title;
    if (page !== catalog && page !== target) {
      focus = target;
      focus.tabIndex = -1;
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
    if (moveFocus) focus.focus({ preventScroll: true });
  }

  picker.addEventListener("change", function () {
    location.hash = picker.value;
  });
  search.addEventListener("input", function () {
    const url = search.value
      ? "#search=" + encodeURIComponent(search.value)
      : "#catalog";
    if (location.hash.startsWith("#search="))
      history.replaceState(null, "", url);
    else history.pushState(null, "", url);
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
  document.querySelector(".browse").hidden = false;
  reader.classList.add("ready");
  showPage(false);
})();
