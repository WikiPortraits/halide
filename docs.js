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

const samples = document.querySelectorAll(
  "section > pre.wp-code, .markup > pre.wp-code",
);
samples.forEach(function (pre, i) {
  const code = pre.querySelector("code");
  if (!code.id) code.id = "example-" + i;
  const wrap = document.createElement("div");
  wrap.className = "wp-code-wrapper";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "wp-button wp-button-sm";
  button.dataset.wpCopy = code.id;
  button.textContent = "Copy";
  pre.replaceWith(wrap);
  wrap.append(pre, button);
});
