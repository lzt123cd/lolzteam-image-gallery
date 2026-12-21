"use strict";

const $ = (s) => document.getElementById(s);
$("desc").textContent = $("desc").textContent.trim();
// Исходные снимки с Unsplash в порядке показа.
// https://unsplash.com/photos/2rQoMZLVXHc
// https://unsplash.com/photos/T_Z_o3k5QjA
// https://unsplash.com/photos/mHm1ASYNC0I
// https://unsplash.com/photos/zHzRrYV_Ars
// https://unsplash.com/photos/LFVBohYmtgc
const originals = [
  "assets/setup-1.jpg",
  "assets/setup-2.jpg",
  "assets/setup-3.jpg",
  "assets/setup-4.jpg",
  "assets/setup-5.jpg",
];
const descriptions = [
  "Фиолетовая подсветка игрового стола",
  "Светлый стол у окна",
  "Монитор на фоне голубых панелей",
  "Несколько мониторов с красной подсветкой",
  "Игровая комната с неоновой вывеской",
];

// pool хранит доступные вложения, photos вставленные в тему, selected текущий выбор в окне.
let pool = originals.map((src, i) => ({ src, alt: descriptions[i], sample: true })),
  photos = [],
  selected = [],
  index = 0,
  preview = false,
  one = false,
  point = null,
  previousFocus;
const gallery = $("gallery"),
  slide = $("slide"),
  strip = $("strip"),
  shade = $("shade"),
  viewer = $("viewer");
function tip(on) {
  const r = $("add").getBoundingClientRect(),
    t = $("tip");
  t.style.left = Math.min(innerWidth - 95, Math.max(95, r.x + r.width / 2)) + scrollX + "px";
  t.style.top = r.top + scrollY + "px";
  t.style.opacity = on ? "1" : "0";
}
$("add").onmouseenter = () => tip(true);
$("add").onmouseleave = () => tip(false);
$("add").onfocus = () => tip(true);
$("add").onblur = () => tip(false);

// Работаем с копией списка. При отмене исходная галерея сохраняется.
function choose() {
  tip(false);
  previousFocus = document.activeElement;
  selected = [...photos];
  shade.hidden = false;
  $("page").inert = true;
  document.body.classList.add("lock");
  $("remove").hidden = !photos.length;
  drawGrid();
  $("close").focus({ preventScroll: true });
}
function closePanel() {
  shade.hidden = true;
  $("page").inert = false;
  document.body.classList.remove("lock");
  previousFocus?.focus?.({ preventScroll: true });
  tip(false);
}
function drawGrid() {
  $("grid").replaceChildren();
  pool.forEach((p, i) => {
    const b = document.createElement("button"),
      img = new Image();
    img.src = p.src;
    img.alt = p.alt;
    b.className = "thumb";
    b.append(img, document.createElement("i"));
    b.onclick = () => {
      if (selected.includes(p)) selected.splice(selected.indexOf(p), 1);
      else selected.push(p);
      update();
    };
    $("grid").append(b);
  });
  update();
}
function update() {
  [...$("grid").children].forEach((el, i) => {
    const n = selected.indexOf(pool[i]);
    el.classList.toggle("sel", n >= 0);
    el.setAttribute("aria-pressed", String(n >= 0));
    el.lastChild.textContent = n >= 0 ? n + 1 : "";
  });
  $("attachments").textContent = "Вложения (" + pool.length + ")";
  $("selected").textContent = "Выбрано фото: " + selected.length;
  $("chooseAll").textContent = selected.length === pool.length ? "Снять выделение" : "Выбрать все";
  $("insert").disabled = selected.length < 2;
  $("insert").textContent = photos.length > 1 ? "Сохранить" : "Вставить галерею";
}
$("chooseAll").onclick = () => {
  selected =
    selected.length === pool.length ? [] : selected.concat(pool.filter((p) => !selected.includes(p)));
  update();
};
$("add").onclick = $("edit").onclick = choose;
$("close").onclick = $("cancel").onclick = closePanel;
shade.onclick = (e) => {
  if (e.target === shade) closePanel();
};
$("remove").onclick = () => {
  render([]);
  closePanel();
};
$("insert").onclick = () => {
  if (selected.length < 2) return;
  render([...selected]);
  closePanel();
  gallery.scrollIntoView({ block: "nearest", behavior: "smooth" });
};

// Локальные файлы доступны через временные адреса внутри вкладки.
function pick(single) {
  one = single;
  $("files").multiple = !one;
  $("files").click();
}
$("single").onclick = () => pick(true);
$("upload").onclick = () => pick(false);
$("files").onchange = async (e) => {
  const fs = [...e.target.files];
  e.target.value = "";
  const isSingle = one,
    added = [];
  for (const file of fs) {
    const src = URL.createObjectURL(file),
      im = new Image();
    im.src = src;
    try {
      await im.decode();
      added.push({ src, alt: file.name });
    } catch {
      URL.revokeObjectURL(src);
    }
  }
  if (added.length !== fs.length)
    alert("Некоторые файлы не удалось открыть. Попробуйте JPG, PNG или WebP.");
  if (!added.length) return;
  pool.push(...added);
  if (isSingle) {
    render(added);
    gallery.scrollIntoView({ block: "nearest" });
  } else {
    selected.push(...added);
    drawGrid();
    $("grid").scrollTop = $("grid").scrollHeight;
  }
};

// Один снимок отображается без элементов навигации.
function render(list) {
  photos = list;
  index = 0;
  gallery.hidden = !photos.length;
  gallery.classList.toggle("solo", photos.length === 1);
  strip.replaceChildren();
  photos.forEach((p, i) => {
    const img = new Image();
    img.src = p.src;
    img.alt = p.alt;
    img.draggable = false;
    if (p.sample) img.className = "demo";
    strip.append(img);
  });
  $("summary").textContent = photos.length > 1 ? "Галерея · " + photos.length + " фото" : "Одно фото";
  $("edit").lastChild.textContent = photos.length > 1 ? " Изменить галерею" : " Создать галерею";
  if (photos.length) go(0, false);
}

// Сдвигаем ленту на ширину кадра и обновляем счётчик и точки.
function go(n, animate = true) {
  if (!photos.length) return;
  index = (n + photos.length) % photos.length;
  strip.style.transition = animate ? "" : "none";
  strip.style.transform = "translate3d(" + -100 * index + "%,0,0)";
  $("count").textContent = index + 1 + " / " + photos.length;
  $("dots").replaceChildren();
  const start = Math.max(0, Math.min(index - 3, photos.length - 7));
  photos.slice(start, start + 7).forEach((p, j) => {
    let b = document.createElement("button"),
      i = start + j;
    b.className = "dot" + (index === i ? " on" : "");
    b.setAttribute("aria-label", "Фото " + (i + 1));
    b.setAttribute("aria-current", index === i ? "true" : "false");
    b.onclick = () => go(i);
    $("dots").append(b);
  });
}
$("next").onclick = () => go(index + 1);
$("prev").onclick = () => go(index - 1);
function full() {
  const entering = viewer.hidden;
  viewer.hidden = !entering;
  document.body.classList.toggle("lock", entering);
  $("page").inert = entering;
  (entering ? viewer : preview ? $("post") : $("copy")).append(gallery);
  $("expand").innerHTML = entering
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l14 14M19 5L5 19"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/></svg>';
  $("expand").setAttribute("aria-label", entering ? "Закрыть" : "На весь экран");
  $("expand").focus({ preventScroll: true });
}
$("expand").onclick = full;

// Общий обработчик для перетаскивания мышью и свайпа пальцем.
slide.onpointerdown = (e) => {
  if (e.target.closest("button") || e.button || !e.isPrimary) return;
  point = { x: e.clientX, y: e.clientY, id: e.pointerId };
  slide.setPointerCapture(e.pointerId);
  slide.classList.add("drag");
};
slide.onpointermove = (e) => {
  if (!point || point.id !== e.pointerId || photos.length < 2) return;
  let dx = e.clientX - point.x;
  if ((index === 0 && dx > 0) || (index === photos.length - 1 && dx < 0)) dx *= 0.2;
  strip.style.transition = "none";
  strip.style.transform = "translateX(calc(" + -100 * index + "% + " + dx + "px))";
};
slide.onpointerup = (e) => {
  if (!point || point.id !== e.pointerId) return;
  let dx = e.clientX - point.x,
    dy = e.clientY - point.y;
  point = null;
  slide.classList.remove("drag");
  if (Math.abs(dx) < 6 && Math.abs(dy) < 6) {
    go(index, false);
    full();
    return;
  }
  go(
    Math.abs(dx) > Math.min(55, slide.clientWidth * 0.14) && Math.abs(dx) > Math.abs(dy)
      ? Math.min(photos.length - 1, Math.max(0, index - Math.sign(dx)))
      : index,
  );
};
slide.onpointercancel = () => {
  point = null;
  slide.classList.remove("drag");
  go(index);
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!shade.hidden) closePanel();
    else if (!viewer.hidden) full();
    else if (preview) mode(false);
    return;
  }
  if (!shade.hidden || !photos.length || e.target.closest("input,select,[contenteditable]")) return;
  if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
    e.preventDefault();
    go(index + (e.key === "ArrowRight" ? 1 : -1));
  }
});

// В режиме просмотра переносим тот же блок из редактора в макет темы.
function mode(on) {
  const textBefore = $("desc").innerText;
  preview = on;
  $("page").classList.toggle("preview", on);
  $("post").hidden = !on;
  $("form").hidden = on;
  $("heading").textContent = $("title").value || "Без заголовка";
  $("caption").textContent = textBefore || $("desc").textContent;
  (on ? $("post") : $("copy")).append(gallery);
  if (on) go(0, false);
  tip(false);
  window.scrollTo(0, 0);
}
$("showPreview").onclick = () => mode(true);
$("back").onclick = () => mode(false);
$("reset").onclick = () => {
  render(pool.slice(0, 5));
  $("title").value = $("title").defaultValue;
  $("desc").textContent = "Какой сетап вы бы выбрали для игры в CS2?";
  $("choice").selectedIndex = 0;
};
$("credits").onclick = (e) => {
  e.preventDefault();
  $("names").hidden = !$("names").hidden;
};
render(pool.slice(0, 5));
