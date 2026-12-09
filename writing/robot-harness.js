const languageLink = document.querySelector(".language a");
const paragraphs = Array.from(document.querySelectorAll(".field-notes > [id]"));

// Fit the viewer chrome inside the article without changing the standalone files.
function fitDiagram(frame) {
  const viewer = frame.contentDocument;
  if (!viewer || !viewer.querySelector(".diagram-container")) return;
  const style = viewer.createElement("style");
  style.textContent = `
    @media (min-width: 721px) {
      html[data-present="true"] .container .header { padding-right: 26rem; }
      html[data-present="true"] body h1 { font-size: 1.125rem; text-wrap: balance; }
    }
    @media (max-width: 720px) {
      html[data-present="true"] body .header h1 { white-space: normal; }
      html[data-present="true"] body .diagram-container[data-wide-diagram="true"] {
        justify-content: flex-start;
      }
      .diagram-nav button { min-width: 2rem; }
    }
  `;
  viewer.head.append(style);
}

for (const frame of document.querySelectorAll(".original-diagram iframe")) {
  frame.addEventListener("load", () => fitDiagram(frame));
  if (frame.contentDocument?.readyState === "complete") fitDiagram(frame);
}

// Both editions use the same anchors, including the three figures.
languageLink.addEventListener("click", () => {
  const readingLine = document.querySelector(".site-header").getBoundingClientRect().bottom + 24;
  const linkedBlock = document.getElementById(location.hash.slice(1));
  const bounds = linkedBlock?.getBoundingClientRect();
  if (bounds && bounds.top >= readingLine - 40 && bounds.top < innerHeight * .7) {
    languageLink.hash = linkedBlock.id;
    return;
  }
  const paragraph = paragraphs.find(block => block.getBoundingClientRect().bottom > readingLine);
  languageLink.hash = paragraphs[0].getBoundingClientRect().top <= readingLine && paragraph ? paragraph.id : "";
});

const camera = document.querySelector("#camera");
const views = camera.querySelectorAll(".switches button");
const captions = camera.querySelectorAll(".figure-reading p");

function showCameraView(active) {
  camera.dataset.view = active;
  views.forEach((button, index) => {
    button.setAttribute("aria-pressed", index === active);
    captions[index].hidden = index !== active;
  });
}

views.forEach((button, index) => button.addEventListener("click", () => showCameraView(index)));
camera.querySelector(".camera-frame").addEventListener("click", () => {
  showCameraView((Number(camera.dataset.view) + 1) % views.length);
});

for (const table of document.querySelectorAll(".field-notes table")) {
  const headers = table.tHead.rows[0].cells;
  for (const cell of table.querySelectorAll("td")) {
    cell.dataset.label = headers[cell.cellIndex].textContent;
  }
}
