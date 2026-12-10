// All section and project links work as plain anchors, even without JavaScript.
const header = document.querySelector(".site-header");
const menu = header.querySelector(".menu");
const navigation = header.querySelector("nav");
const language = header.querySelector(".home-language");
const compact = matchMedia("(max-width: 800px)");
const anchors = [...navigation.querySelectorAll('a[href^="#"]')];
const sections = anchors.map(link => document.querySelector(link.hash));
const headings = document.querySelectorAll("main section[id], .work-content h3[id], #repositories");
const details = document.querySelectorAll(".work-content details");
const expanded = new URLSearchParams(location.search).getAll("expanded");
const detailId = detail => detail.parentElement.querySelector("h3").id;
for (const detail of details) {
  if (expanded.includes(detailId(detail))) detail.open = true;
}

function toggleMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
}
function syncLayout() {
  toggleMenu(false);
  menu.hidden = !compact.matches;
}
syncLayout();
compact.addEventListener("change", syncLayout);
menu.addEventListener("click", () => toggleMenu(menu.getAttribute("aria-expanded") !== "true"));
document.addEventListener("click", event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    toggleMenu(false);
    menu.focus();
  }
});
header.addEventListener("focusout", event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) toggleMenu(false);
});

function nearEnd() {
  return scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
}

function readingPosition() {
  const top = header.offsetHeight;
  const target = document.getElementById(location.hash.slice(1));
  const targetTop = target?.getBoundingClientRect().top;
  if (targetTop >= top - 5 && targetTop < (nearEnd() ? innerHeight : innerHeight * .4)) {
    return target.id;
  }
  let current = "";
  for (const heading of headings) {
    if (heading.getBoundingClientRect().top > top + 90) break;
    current = heading.id;
  }
  return current;
}

language.addEventListener("click", () => {
  const params = new URLSearchParams();
  for (const detail of details) {
    if (detail.open) params.append("expanded", detailId(detail));
  }
  language.hash = readingPosition();
  language.search = params.toString();
});

let selected = -1;
let scheduled = false;
function highlightSection() {
  scheduled = false;
  const threshold = header.offsetHeight + Math.min(140, innerHeight * .18);
  let index = 0;
  for (let i = 1; i < sections.length; i++) {
    if (sections[i].getBoundingClientRect().top > threshold) break;
    index = i;
  }
  if (nearEnd()) index = anchors.length - 1;
  if (selected === index) return;
  anchors[selected]?.removeAttribute("aria-current");
  anchors[index].setAttribute("aria-current", "location");
  selected = index;
}
function scheduleHighlight() {
  if (!scheduled) requestAnimationFrame(highlightSection);
  scheduled = true;
}
addEventListener("scroll", scheduleHighlight, { passive: true });
addEventListener("resize", scheduleHighlight);
addEventListener("pageshow", scheduleHighlight);
new ResizeObserver(scheduleHighlight).observe(document.querySelector("main"));
highlightSection();
