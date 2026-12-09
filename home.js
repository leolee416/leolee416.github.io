// Navigation is ordinary HTML. Only reading position and open details need JS.
const masthead = document.querySelector(".home-masthead");
const headings = document.querySelectorAll("main > section[id], .work-content h3[id], #repositories");
const details = document.querySelectorAll(".work-content details");
const expanded = new URLSearchParams(location.search).getAll("expanded");

for (const detail of details) {
  if (expanded.includes(detail.parentElement.querySelector("h3").id)) detail.open = true;
}

function readingPosition() {
  const top = getComputedStyle(masthead).position === "sticky" ? masthead.offsetHeight : 0;
  const target = document.getElementById(location.hash.slice(1));
  const targetTop = target?.getBoundingClientRect().top;
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  // Short sections near the footer cannot always align with the top of the screen.
  if (targetTop >= top - 5 && targetTop < (atEnd ? innerHeight : innerHeight * .4)) {
    return target.id;
  }
  let current = "";
  for (const heading of headings) {
    if (heading.getBoundingClientRect().top > top + 60) break;
    current = heading.id;
  }
  return current;
}

function syncLanguageLink({ currentTarget: language }) {
  const params = new URLSearchParams();
  for (const detail of details) {
    if (detail.open) params.append("expanded", detail.parentElement.querySelector("h3").id);
  }
  language.hash = readingPosition();
  language.search = params.toString();
}

for (const link of document.querySelectorAll(".home-language")) {
  link.addEventListener("click", syncLanguageLink);
}
