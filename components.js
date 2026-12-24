// Omit demo attributes and changes made by ui.js.
function markup(el) {
  const html = el.outerHTML
    .replace(' onsubmit="return false;"', "")
    .replace(
      / (checked|disabled|hidden|open|selected|data-wp-confirm-danger|data-wp-dialog-close|data-wp-marquee|data-wp-sort|data-wp-tabs|data-wp-toc)=""/g,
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

// Sidebar layout
const sidebarButton = document.getElementById("sidebar-demo");
sidebarButton.addEventListener("click", function () {
  const top = sidebarButton.getBoundingClientRect().top;
  setSidebar(!document.body.classList.contains("wp-sidebar"));
  scrollBy(0, sidebarButton.getBoundingClientRect().top - top);
});

function setSidebar(on) {
  document.body.classList.toggle("wp-sidebar", on);
  sidebarButton.textContent = on
    ? "Back to the top bar"
    : "Try the sidebar layout";
}

// Force narrow header via iframe
const narrowHeader = document.getElementById("narrow-header");
function fitNarrowHeader() {
  if (!narrowHeader.clientWidth || !narrowHeader.contentDocument.body) return;
  narrowHeader.style.height =
    narrowHeader.contentDocument.body.offsetHeight + "px";
}
narrowHeader.addEventListener("load", function () {
  new narrowHeader.contentWindow.ResizeObserver(fitNarrowHeader).observe(
    narrowHeader.contentDocument.body,
  );
});
function showNarrowHeader() {
  if (narrowHeader.srcdoc) {
    fitNarrowHeader();
    return;
  }
  narrowHeader.srcdoc =
    '<!doctype html><html lang="en" class="wp-js"><head><meta charset="utf-8">' +
    '<link rel="stylesheet" href="dist/css/tokens.css">' +
    '<link rel="stylesheet" href="dist/css/base.css">' +
    '<link rel="stylesheet" href="dist/css/components.css">' +
    '<link rel="stylesheet" href="dist/css/header-footer.css">' +
    "<style>html{overflow:hidden;scrollbar-gutter:auto}" +
    "body{min-height:0;background:none}" +
    ".wp-header{border-radius:var(--wp-radius)}</style>" +
    "</head><body>" +
    document
      .getElementById("header-demo")
      .outerHTML.replace(' id="header-demo"', "")
      .replace('aria-expanded="false"', 'aria-expanded="true"')
      .replace('class="wp-menu"', 'class="wp-menu wp-open"') +
    "</body></html>";
}

// Busy button
document.getElementById("busy-demo").addEventListener("click", function () {
  wpBusy(this, function () {
    return new Promise(function (resolve) {
      setTimeout(resolve, 1500);
    }).then(function () {
      wpToast("Saved.");
    });
  });
});

// Combobox
function setUpCombobox() {
  const input = document.getElementById("combo-demo");
  const paintings = [
    {
      label: "Girl with a Pearl Earring",
      meta: "The Hague",
      description: "Johannes Vermeer, around 1665",
    },
    { label: "Mona Lisa", meta: "Paris" },
    {
      label: "Lady with an Ermine",
      meta: "Kraków",
      description: "Leonardo da Vinci, around 1490",
    },
  ];
  wpCombobox(input, {
    sources: [
      // Search your own data here
      async function (text) {
        const lower = text.toLowerCase();
        return paintings
          .filter(function (painting) {
            return painting.label.toLowerCase().includes(lower);
          })
          .map(function (painting) {
            return { group: "Paintings", ...painting };
          });
      },
      async function (text) {
        return [{ label: 'Add "' + text + '"', action: true }];
      },
    ],
    onPick: function (item) {
      input.value = item.action ? "" : item.label;
      document.getElementById("combo-picked").textContent = item.action
        ? "Would add a new painting."
        : "Picked " + item.label + ".";
    },
    emptyText: function (text) {
      return "No painting titled " + text;
    },
  });
}
// Read field markup before the script adds the list
const comboSource = setUpCombobox.toString();
const comboBody = comboSource.slice(
  comboSource.indexOf("\n") + 1,
  comboSource.lastIndexOf("\n"),
);
document.getElementById("combo-markup").textContent =
  markup(document.querySelector("#combobox .wp-field")) +
  "\n" +
  markup(document.getElementById("combo-picked")) +
  "\n\n" +
  dedent(comboBody);
setUpCombobox();

// Tag input
function setUpTagInput() {
  const tags = wpTagInput(document.getElementById("tag-demo"));
  const form = document.getElementById("tag-form");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    // Add the text still in the box
    tags.commit();
    wpToast("Saved " + tags.get().join(", ") + ".");
  });
}
// Read form markup before the script adds its status line
const tagSource = setUpTagInput.toString();
const tagBody = tagSource.slice(
  tagSource.indexOf("\n") + 1,
  tagSource.lastIndexOf("\n"),
);
document.getElementById("tag-markup").textContent =
  markup(document.getElementById("tag-form")) + "\n\n" + dedent(tagBody);
setUpTagInput();

// Star and select toggles
document
  .querySelectorAll("#toggles .wp-photo-toggle")
  .forEach(function (button) {
    button.addEventListener("click", function () {
      const pressed = button.getAttribute("aria-pressed") === "true";
      button.setAttribute("aria-pressed", String(!pressed));
    });
  });

const venueRows = document.querySelectorAll("#rows .wp-row-select");
venueRows.forEach(function (button, index) {
  button.addEventListener("click", function () {
    venueRows.forEach(function (row) {
      row.setAttribute("aria-pressed", row === button);
    });
    document.getElementById("venue-subjects").textContent =
      index === 0
        ? "Billie Holiday, Louis Armstrong, Charlie Parker"
        : "Thelonious Monk";
  });
});

// Markup samples

document.getElementById("header-markup").textContent =
  '<a class="wp-skip-link" href="#main">Skip to main content</a>\n' +
  markup(document.getElementById("header-demo"))
    .replace(' id="header-demo"', "")
    .replace(/demo-menu/g, "wp-menu")
    .replace('aria-label="Example"', 'aria-label="Main"')
    .replace(' aria-current="page"', "");
document.getElementById("form-markup").textContent = markup(
  document.querySelector("#forms form"),
);
// Leave out the toast holder the script adds
const dialogMarkup = markup(document.getElementById("demo-dialog"))
  .replace(/demo-dialog/g, "publish")
  .replace('<div class="wp-toasts" role="status"></div></dialog>', "</dialog>");
document.getElementById("dialog-markup").textContent =
  '<button class="wp-button" type="button" data-wp-dialog="publish">Open</button>\n\n' +
  dialogMarkup;
document.getElementById("toc-markup").textContent = markup(
  document.getElementById("toc-demo"),
)
  .replace(' id="toc-demo"', "")
  .replace(' aria-current="location"', "")
  .replace(/href="\/section-/g, 'href="#section-')
  .replace(/<(\/?)h3\b/g, "<$1h2");
document.getElementById("photos-markup").textContent = markup(
  document.querySelector("#photos .wp-photos"),
);
document.getElementById("photos-toggle-markup").textContent = markup(
  document.querySelector("#toggles .wp-photos"),
);
document
  .querySelectorAll("#marquee .demo > .wp-marquee")
  .forEach(function (marquee) {
    const sample = marquee.cloneNode(true);
    sample.querySelector(".wp-marquee-toggle").remove();
    sample
      .querySelector(".wp-marquee-view")
      .replaceWith(sample.querySelector("ul"));
    const code = marquee.parentElement.nextElementSibling.querySelector("code");
    code.textContent = markup(sample);
  });
const toastButtons = document.querySelectorAll("#toasts [onclick]");
const toastCalls = [...toastButtons].map(function (button) {
  const call = dedent(button.getAttribute("onclick").trim());
  return call.replace(/href: '#(\w)/, "href: '/$1") + ";";
});
document.getElementById("toast-markup").textContent =
  markup(document.querySelector("body > .wp-toasts")) +
  "\n\n" +
  toastCalls.join("\n");

// List each demo's data-markup elements in a Markup bar under it
document.querySelectorAll(".demo").forEach(function (demo) {
  const samples = [...demo.querySelectorAll("[data-markup]")].map(
    function (el) {
      const heading = el.dataset.markup;
      const text = markup(el);
      if (!heading) return text;
      return text.replace(/<(\/?)h3\b/g, "<$1" + heading);
    },
  );
  if (samples.length === 0) return;
  const details = document.createElement("details");
  details.className = "markup";
  const summary = document.createElement("summary");
  summary.textContent = "Markup";
  const pre = document.createElement("pre");
  pre.className = "wp-code";
  const code = document.createElement("code");
  code.textContent = samples.join("\n\n");
  pre.append(code);
  details.append(summary, pre);
  demo.after(details);
});

const swatches = document.getElementById("swatches");
const swatchGroups = {
  Surfaces: ["bg", "card-bg", "band-bg", "sunken-bg", "hover-bg"],
  "Text and borders": ["text", "text-subtle", "border", "border-strong"],
  Links: ["link", "link-hover", "link-soft", "on-link"],
  Brand: [
    "brand",
    "brand-hover",
    "on-brand",
    "brand-blue",
    "brand-blue-hover",
    "on-brand-blue",
    "brand-green",
    "brand-green-hover",
    "on-brand-green",
    "logo-bg",
    "logo-color",
  ],
  "Black and accent": [
    "black",
    "black-hover",
    "on-black",
    "accent",
    "accent-soft",
    "on-accent",
    "current",
  ],
  Status: [
    "danger",
    "danger-soft",
    "success",
    "success-soft",
    "warning",
    "warning-soft",
  ],
  "Header and footer": [
    "bar-bg",
    "bar-text",
    "bar-current",
    "bar-text-subtle",
    "bar-hover",
  ],
  Media: ["on-media", "overlay", "media-bg", "photo-pressed"],
};
const barColors = ["bar-text", "bar-text-subtle", "bar-hover", "bar-current"];
Object.entries(swatchGroups).forEach(function ([group, names]) {
  const heading = document.createElement("h3");
  heading.textContent = group;
  const grid = document.createElement("div");
  grid.className = "wp-grid";
  names.forEach(function (name) {
    const swatch = document.createElement("div");
    swatch.className = "swatch";
    if (barColors.includes(name)) swatch.classList.add("swatch-bar");
    swatch.innerHTML =
      '<i><span style="background: var(--wp-' +
      name +
      ')"></span></i><code>--wp-' +
      name +
      "</code>";
    grid.append(swatch);
  });
  swatches.append(heading, grid);
});

// Parses computed rgb(), rgba(), or color(srgb ...) colors
// Scales color() channels from 0–1 to 0–255
function parseColor(value) {
  const numbers = value.match(/[\d.]+/g).map(Number);
  const scale = value.startsWith("color") ? 255 : 1;
  return {
    channels: numbers.slice(0, 3).map(function (n) {
      return n * scale;
    }),
    alpha: numbers.length > 3 ? numbers[3] : 1,
  };
}

// Returns WCAG relative luminance
function luminance(channels) {
  const linear = channels.map(function (c) {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

// Writes each color's value in its box
function labelSwatches() {
  swatches.querySelectorAll("span").forEach(function (box) {
    const color = parseColor(getComputedStyle(box).backgroundColor);
    const frame = parseColor(
      getComputedStyle(box.parentElement).backgroundColor,
    );

    const hex = color.channels
      .map(function (c) {
        return Math.round(c).toString(16).padStart(2, "0");
      })
      .join("");
    box.textContent = "#" + hex;
    if (color.alpha < 1)
      box.textContent += " " + Math.round(color.alpha * 100) + "%";

    const shown = color.channels.map(function (c, i) {
      return c * color.alpha + frame.channels[i] * (1 - color.alpha);
    });
    box.style.color = luminance(shown) > 0.179 ? "#000" : "#fff";
  });
}
labelSwatches();
new MutationObserver(labelSwatches).observe(document.documentElement, {
  attributeFilter: ["data-theme"],
});
matchMedia("(prefers-color-scheme: dark)").addEventListener(
  "change",
  labelSwatches,
);
matchMedia("print").addEventListener("change", labelSwatches);
