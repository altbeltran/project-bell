// The loading screen in full is for somebody who opens the game. Whoever was here within the last half hour has seen it: when their
// page has to be loaded again, for example because the phone had closed it, they see the sky for a moment and go on.
// The full one begins as soon as the name of the game is here, or after 2.5 seconds without it. The runner and the village
// are larger pictures, and each appears when it is complete. This has a file of its own because the game itself arrives much
// later, and because the page allows no scripts within it.
(() => {
  const screen = document.getElementById("loading");
  let last = 0;
  try { last = Number(localStorage.getItem("here")); } catch { /* Without storage, everybody is new */ }
  if (Math.abs(Date.now() - last) < 1800000) screen.dataset.since = String(performance.now()); else screen.classList.add("full");
  const here = (part, then) => Promise.all([...screen.querySelectorAll(`${part} img, img${part}`)].map((picture) => picture.decode().catch(() => undefined))).then(then);
  const begin = () => { screen.dataset.since ??= String(performance.now()); screen.classList.add("ready"); };
  here(".logo", begin);
  setTimeout(begin, 2500);
  for (const part of [".l-town", ".l-runner"]) here(part, () => screen.querySelector(part).classList.add("here"));
})();
