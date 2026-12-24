// Build contents and mark the section in view
const contents = document.getElementById("contents");
const sections = [...document.querySelectorAll("main section[id]")];
const list = document.createElement("ol");
contents.append(list);
sections.forEach(function (sec) {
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
  if (atEnd) {
    // At the end of a page, mark the section linked in the URL if in view
    const linked = document.getElementById(location.hash.slice(1));
    const linkedInView =
      sections.includes(linked) && linked.getBoundingClientRect().top >= 0;
    current = linkedInView ? linked : sections[sections.length - 1];
  }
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
addEventListener("hashchange", markSection);
markSection();
