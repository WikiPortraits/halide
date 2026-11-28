const hero = document.querySelector(".hero");
if (
  matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)")
    .matches
) {
  const home = { x: 0.25, y: 0.5 };
  let target = home;
  let x = home.x;
  let y = home.y;
  let frame = null;
  const step = function () {
    x += (target.x - x) * 0.18;
    y += (target.y - y) * 0.18;
    hero.style.setProperty("--light-x", x * 100 + "%");
    hero.style.setProperty("--light-y", y * 100 + "%");
    const settled =
      Math.abs(target.x - x) < 0.001 && Math.abs(target.y - y) < 0.001;
    frame = settled ? null : requestAnimationFrame(step);
  };
  const aim = function (point) {
    target = point;
    if (frame === null) frame = requestAnimationFrame(step);
  };
  hero.addEventListener("pointermove", function (e) {
    const box = hero.getBoundingClientRect();
    const pointer = {
      x: (e.clientX - box.left) / box.width,
      y: (e.clientY - box.top) / box.height,
    };
    aim({
      x: home.x + (pointer.x - home.x) * 0.75,
      y: home.y + (pointer.y - home.y) * 0.75,
    });
  });
  hero.addEventListener("pointerleave", function () {
    aim(home);
  });
}
