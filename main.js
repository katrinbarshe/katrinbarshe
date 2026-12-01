// Builds the artwork blocks from works.js, runs the photo bands with arrows,
// and opens a painting large when it is clicked.
// You normally do not need to edit this file.
(function () {
  const EMAIL = "katrinbarshe@gmail.com";

  function esc(s) {
    return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function mail(title, what) {
    return "mailto:" + EMAIL + "?subject=" + encodeURIComponent(what + ": " + title);
  }

  // Each work's own address: its image name without the folder and ".jpg" (shell-13, io-1 ...)
  function slug(w) {
    return w.img.split("/").pop().replace(/\.[a-z]+$/i, "");
  }
  function bySlug(s) {
    return WORKS.find(w => slug(w) === s);
  }
  // A lighter WebP copy of a photo, when assets/img/webp.js says one exists (made by _tools/make_pages.py).
  function src(u) {
    return (window.WEBP && window.WEBP.indexOf(u) >= 0) ? u.replace(/\.(jpe?g|png)$/i, ".webp") : u;
  }
  // The page of each work: katrinbarshe.com/shell-13/
  function page(w) { return slug(w) + "/"; }

  // One buy action: a quiet text link. Prices are not shown on the site;
  // they are on the payment and print shop pages (prices in works.js are kept for reference).
  function action(url, label, price, sameTab) {
    return (
      '<span class="action">' +
        '<a class="text-link" href="' + esc(url) + '"' + (sameTab ? "" : ' target="_blank" rel="noopener"') + ">" + esc(label) + "</a>" +
      "</span>"
    );
  }

  // Lines under the title: technique, size, date. The size never breaks in the middle.
  function meta(w) {
    const cut = w.size.lastIndexOf(", ");
    const lines = cut > 0 ? [w.size.slice(0, cut), w.size.slice(cut + 2)] : [w.size];
    lines.push(w.date);
    return lines.map((x, k) => (k === 1 ? esc(x).replace(/ /g, "&nbsp;") : esc(x))).join("<br>");
  }

  function info(w, solo) {
    const o = w.original || {};
    const p = w.print || {};
    let actions = "";

    if (o.status === "sold") actions += '<span class="action">Original sold</span>';
    if (o.status === "available" && o.price) {
      actions += o.buyUrl
        ? action(o.buyUrl, "Buy original", o.price)
        : action(mail(w.title, "Buy original"), "Buy original", o.price, true);
    }
    if (p.url) actions += action(p.url, "Buy print", p.from);
    if (p.options && p.options.length) actions += p.options.map(x => action(x.url, x.label, x.price)).join("");
    if (!actions) actions = action(mail(w.title, "About the painting"), "Ask about this work", "", true);

    return (
      (solo
        ? '<h1 class="work-title">' + esc(w.title) + "</h1>"
        : '<h3 class="work-title"><a href="' + esc(page(w)) + '">' + esc(w.title) + "</a></h3>") +
      (w.subtitle ? '<p class="work-subtitle">' + esc(w.subtitle) + "</p>" : "") +
      '<p class="work-meta">' + meta(w) + "</p>" +
      '<p class="work-actions">' + actions + "</p>"
    );
  }

  // The photos of a painting sit in a strip that can be swiped (phone) or leafed with arrows
  // (computer) right on the page. A click on a photo opens it large in the lightbox.
  function pic(w) {
    const list = (w.gallery && w.gallery.length) ? w.gallery : [w.img];
    const n = list.length;
    const slide = (i, clone) =>
      '<button type="button" class="pic' + (clone ? " pic-clone" : i === 0 ? " pic-first" : "") + '" data-open="' + esc(slug(w)) + '" data-at="' + i + '"' +
        (clone ? ' tabindex="-1" aria-hidden="true"' : ' aria-label="View ' + esc(w.title) + (n > 1 ? ", photo " + (i + 1) + " of " + n : "") + '"') + ">" +
        '<img loading="lazy" src="' + esc(src(list[i])) + '" alt="' + (clone ? "" : esc(w.title) + (n > 1 ? ", photo " + (i + 1) : "")) + '">' +
      "</button>";
    // With several photos the strip is a loop: a copy of the last photo stands before the first
    // and a copy of the first after the last, so it can be swiped both ways from any photo.
    const slides = (n > 1 ? slide(n - 1, true) : "") + list.map((_, i) => slide(i)).join("") + (n > 1 ? slide(0, true) : "");
    return (
      '<div class="pics">' +
        '<div class="pic-track">' + slides + "</div>" +
        (n > 1
          ? '<span class="pic-count" aria-hidden="true">1 / ' + n + "</span>" +
            '<button type="button" class="pics-nav pics-prev" aria-label="Previous photo">&#8249;</button>' +
            '<button type="button" class="pics-nav pics-next" aria-label="Next photo">&#8250;</button>'
          : "") +
      "</div>"
    );
  }

  function tile(w) {
    return (
      '<article class="tile" id="' + esc(slug(w)) + '">' +
        pic(w) +
        '<div class="tile-text">' + info(w) + "</div>" +
      "</article>"
    );
  }

  // The page of one work (made by _tools/make_pages.py) shows just that work, larger.
  document.querySelectorAll("[data-work]").forEach(el => {
    const w = bySlug(el.getAttribute("data-work"));
    if (w) el.innerHTML = pic(w) + '<div class="tile-text">' + info(w, true) + "</div>";
  });

  document.querySelectorAll("[data-series]").forEach(el => {
    const s = el.getAttribute("data-series");
    el.innerHTML = WORKS.filter(w => w.series === s).map(tile).join("");
  });

  // Photo strips under the paintings: the strip takes the shape of the first photo,
  // the counter follows the swipe, the arrows move one photo at a time.
  document.querySelectorAll(".pics").forEach(p => {
    const track = p.querySelector(".pic-track");
    const first = track.querySelector(".pic-first img");
    const fit = () => { if (first.naturalWidth) track.style.aspectRatio = first.naturalWidth + " / " + first.naturalHeight; };
    if (first.complete) fit(); else first.addEventListener("load", fit);
    const n = track.children.length - 2;   // real photos, without the two copies at the ends
    if (n < 2) return;
    const count = p.querySelector(".pic-count");
    let k = 1;                              // the photo shown: 1 ... n (0 and n + 1 are the copies)
    const pos = () => Math.round(track.scrollLeft / track.clientWidth);
    const jump = to => { k = to; track.scrollLeft = to * track.clientWidth; };
    // When the strip stops on a copy, it jumps quietly to the real photo.
    const settle = () => { k = pos(); if (k === 0) jump(n); else if (k === n + 1) jump(1); };
    let t = null;
    track.addEventListener("scroll", () => {
      count.textContent = ((pos() - 1 + n) % n + 1) + " / " + n;
      clearTimeout(t); t = setTimeout(settle, 140);
    }, { passive: true });
    // Whenever the strip changes size (page layout, photo loaded, window resized) it stays on its photo.
    if (window.ResizeObserver) new ResizeObserver(() => jump(Math.min(Math.max(k, 1), n))).observe(track);
    jump(1);
    const goTo = k => track.scrollTo({ left: k * track.clientWidth, behavior: "smooth" });
    p.querySelector(".pics-prev").addEventListener("click", () => goTo(pos() - 1));
    p.querySelector(".pics-next").addEventListener("click", () => goTo(pos() + 1));
  });

  // Photo bands with arrows
  document.querySelectorAll(".slider").forEach(slider => {
    const slides = slider.querySelectorAll(".slide-img");
    if (slides.length < 2) return;
    let i = 0;
    const show = n => {
      slides[i].classList.remove("is-on");
      i = (n + slides.length) % slides.length;
      slides[i].classList.add("is-on");
    };
    slider.querySelector(".prev").addEventListener("click", () => show(i - 1));
    slider.querySelector(".next").addEventListener("click", () => show(i + 1));
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setInterval(() => show(i + 1), 6000);
    }
  });

  // Lightbox: click a painting to see it larger and leaf through its photos.
  const box = document.createElement("div");
  box.className = "lightbox";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.innerHTML =
    '<button type="button" class="lb-close" aria-label="Close">&times;</button>' +
    '<button type="button" class="lb-prev" aria-label="Previous">&#8249;</button>' +
    '<figure class="lb-fig"><img class="lb-img" alt=""><figcaption class="lb-cap"></figcaption></figure>' +
    '<button type="button" class="lb-next" aria-label="Next">&#8250;</button>';
  document.body.appendChild(box);
  const lbImg = box.querySelector(".lb-img");
  const lbCap = box.querySelector(".lb-cap");
  let pics = [], at = 0, title = "", lastFocus = null, current = null, openedWith = null;

  // The address bar follows the open painting, so the link can be copied and shared.
  function setHash(h) {
    try { history.replaceState(null, "", h ? "#" + h : location.pathname + location.search); } catch (e) {}
  }

  // The other works of the same series, in the order of the page: after the last photo
  // of one painting the arrow goes on to the next painting.
  function series(w) { return WORKS.filter(x => x.series === w.series); }
  function sibling(d) {
    const list = series(current), k = list.indexOf(current);
    return list.length > 1 ? list[(k + d + list.length) % list.length] : null;
  }
  function draw() {
    lbImg.src = src(pics[at]);
    lbImg.alt = title + (pics.length > 1 ? ", photo " + (at + 1) + " of " + pics.length : "");
    lbCap.textContent = title + (pics.length > 1 ? "   " + (at + 1) + " / " + pics.length : "");
    box.classList.toggle("single", pics.length < 2 && series(current).length < 2);
    const next = at + 1 < pics.length ? pics[at + 1] : (sibling(1) || current).img;
    new Image().src = src(next);
  }
  function load(w, from) {
    pics = (w.gallery && w.gallery.length) ? w.gallery : [w.img];
    at = from < 0 ? pics.length - 1 : Math.min(from || 0, pics.length - 1);
    title = w.title; current = w;
    draw();
    if (!document.querySelector("[data-work]")) setHash(slug(w));
  }
  function go(d) {
    const t = at + d;
    if (t >= 0 && t < pics.length) { at = t; draw(); return; }
    const w = sibling(d);
    if (w) load(w, d < 0 ? -1 : 0);
    else { at = (t + pics.length) % pics.length; draw(); }
  }
  function open(w, from) {
    lastFocus = document.activeElement; openedWith = w;
    load(w, from);
    box.hidden = false; document.body.classList.add("lb-open");
    box.querySelector(".lb-close").focus();
  }
  function close() {
    box.hidden = true; document.body.classList.remove("lb-open");
    setHash("");
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    // After a direct link the page may have moved while photos loaded: return to the painting.
    const t = current && document.getElementById(slug(current));
    if (t && (lastFocus === document.body || current !== openedWith)) {
      const r = t.getBoundingClientRect();
      if (r.top < 0 || r.top > window.innerHeight * 0.6) t.scrollIntoView();
    }
  }

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-open]");
    if (!b) return;
    const w = bySlug(b.dataset.open);
    if (w) open(w, parseInt(b.dataset.at, 10) || 0);
  });
  box.querySelector(".lb-close").addEventListener("click", close);
  box.querySelector(".lb-prev").addEventListener("click", () => go(-1));
  box.querySelector(".lb-next").addEventListener("click", () => go(1));
  box.addEventListener("click", e => { if (e.target === box || e.target.classList.contains("lb-fig")) close(); });
  // On the page of one work the arrow keys go to the previous / next painting.
  document.addEventListener("keydown", e => {
    if (!box.hidden || !document.querySelector("[data-work]") || e.altKey || e.ctrlKey || e.metaKey) return;
    const a = document.querySelector(e.key === "ArrowLeft" ? 'link[rel="prev"]' : e.key === "ArrowRight" ? 'link[rel="next"]' : null);
    if (a) location.href = a.href;
  });
  // The row of the series under the work: the current painting is moved into view.
  const strip = document.querySelector(".series-strip");
  const here = strip && strip.querySelector('[aria-current="page"]');
  if (here) strip.scrollLeft = here.offsetLeft - (strip.clientWidth - here.clientWidth) / 2;

  // On a phone a swipe across the page (not across the photos or the row) does the same.
  const workPage = document.querySelector(".work-page");
  if (workPage) {
    let sx = null, sy = 0;
    workPage.addEventListener("touchstart", e => {
      sx = e.target.closest(".pic-track, .series-strip") ? null : e.touches[0].clientX; sy = e.touches[0].clientY;
    }, { passive: true });
    workPage.addEventListener("touchend", e => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const a = document.querySelector(dx < 0 ? 'link[rel="next"]' : 'link[rel="prev"]');
      if (a) location.href = a.href;
    }, { passive: true });
  }
  document.addEventListener("keydown", e => {
    if (box.hidden) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") go(-1);
    else if (e.key === "ArrowRight") go(1);
  });
  let x0 = null;
  box.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  });

  // The light on a .glow photo falls only where the photo is opaque: its own picture is the mask.
  document.querySelectorAll(".glow img").forEach(img => {
    const setMask = () => img.parentElement.style.setProperty("--glow-mask", 'url("' + (img.currentSrc || img.src) + '")');
    if (img.complete && img.naturalWidth) setMask();
    img.addEventListener("load", setMask);
  });

  // The cursor as a small lamp over a painting (the light itself is drawn in styles.css).
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.addEventListener("pointermove", e => {
      const b = e.target.closest && e.target.closest(".pic, .glow");
      if (!b) return;
      const r = b.getBoundingClientRect();
      b.style.setProperty("--mx", (e.clientX - r.left) + "px");
      b.style.setProperty("--my", (e.clientY - r.top) + "px");
    }, { passive: true });
  }

  // A link to one painting (for example katrinbarshe.com/#shell-13) scrolls to it and opens it.
  const first = bySlug(decodeURIComponent(location.hash.slice(1)));
  const firstTile = first && document.getElementById(slug(first));
  if (firstTile) {
    firstTile.scrollIntoView();
    open(first);
  }

})();
