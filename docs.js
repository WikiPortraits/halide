// Theme switch
const themeButtons = document.querySelectorAll("[data-set-theme]");
themeButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    const theme = button.dataset.setTheme;
    if (theme) document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
    themeButtons.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b === button));
    });
  });
});

// Build contents and mark the section in view
const contents = document.getElementById("contents");
const sections = [...document.querySelectorAll("main section[id]")];
const groupStarts = {
  tokens: "Foundations",
  header: "Layout",
  cards: "Content",
  buttons: "Controls",
  badges: "Status",
  avatars: "Pictures",
  tags: "Lists",
  tables: "Tables",
  tabs: "Navigation",
  dialogs: "Overlays",
  script: "Reference",
};
let list = null;
sections.forEach(function (sec) {
  const group = groupStarts[sec.id];
  if (group) {
    const heading = document.createElement("h3");
    heading.textContent = group;
    contents.append(heading);
  }
  if (group || !list) {
    list = document.createElement("ol");
    contents.append(list);
  }
  const li = document.createElement("li");
  const a = document.createElement("a");
  a.href = "#" + sec.id;
  a.textContent = sec.querySelector("h2").textContent;
  li.append(a);
  list.append(li);
});
const contentsBox = contents.parentElement;
let marked = null;
function markSection() {
  let current = sections[0];
  for (const sec of sections) {
    if (sec.getBoundingClientRect().top <= innerHeight / 5) current = sec;
  }
  const atEnd =
    innerHeight + scrollY >= document.documentElement.scrollHeight - 1;
  if (atEnd) current = sections[sections.length - 1];
  if (current === marked) return;
  marked = current;
  contents.querySelectorAll("a").forEach(function (a) {
    const here = a.hash === "#" + current.id;
    if (here) {
      a.setAttribute("aria-current", "true");
      contentsBox.scrollTop = a.offsetTop - contentsBox.clientHeight / 2;
    } else {
      a.removeAttribute("aria-current");
    }
  });
}
addEventListener(
  "scroll",
  function () {
    requestAnimationFrame(markSection);
  },
  { passive: true },
);
markSection();

// Returns an element's markup as a code sample
// Strips docs-only and ui.js additions and rewrites paths
function markup(el) {
  const html = el.outerHTML
    .replace(' onsubmit="return false;"', "")
    .replace(
      / (checked|disabled|hidden|open|selected|data-wp-confirm-danger|data-wp-dialog-close|data-wp-sort|data-wp-tabs)=""/g,
      " $1",
    )
    .replace(/ onclick="[^"]*"/g, "")
    .replace(/ style="[^"]*"/g, "")
    .replace(/ data-markup(="[^"]*")?/g, "")
    .replace(/<button class="wp-sort" type="button">([^<]*)<\/button>/g, "$1")
    .replace(/ (id|aria-labelledby)="[\w-]+-tab"/g, "")
    .replace(/ role="tabpanel"/g, "")
    .replace(/ aria-selected="false"/g, "")
    .replace(/( role="tab"[^>]*) tabindex="(0|-1)"/g, "$1")
    .replace('class="wp-clamp"', 'class="wp-clamp" data-wp-clamp')
    .replace(/href="\.\/"/g, 'href="/"')
    .replace(/href="#(\w)/g, 'href="/$1')
    .replace(/(href="\?[^"#]*)#\w+"/g, '$1"')
    .replace(/"dist\/img\//g, '"/halide/img/');
  return dedent(html);
}

// Removes the element's own indent, read from its closing line
function dedent(text) {
  const lines = text.split("\n");
  const indent = lines[lines.length - 1].match(/^ */)[0].length;
  const lead = new RegExp("^ {0," + indent + "}");
  return lines
    .map(function (line) {
      return line.replace(lead, "");
    })
    .join("\n");
}
