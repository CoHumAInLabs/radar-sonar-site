/* Risk atlas: treemap of documents sized by the number of mapped controls. Data is embedded in the page as JSON. */
(function () {
  "use strict";
  var D = JSON.parse(document.getElementById("atlas-data").textContent);
  // Tile colour per source (design brief palette). ink = text colour on that fill.
  var PAL = {
    "EU law (EUR-Lex)": { fill: "#0B7D40", ink: "#FFFFFF" },
    "NIST SP 800-53": { fill: "#0060C0", ink: "#FFFFFF" },
    "US Federal Register": { fill: "#7A6E36", ink: "#FFFFFF" },
    "SEC news": { fill: "#7A6E36", ink: "#FFFFFF" },
    "MITRE ATLAS": { fill: "#B8352B", ink: "#FFFFFF" },
    "MITRE ATT&CK": { fill: "#ED7D31", ink: "#15191E" },
    "Vulnerabilities (NVD, CISA KEV, OSV)": { fill: "#39434C", ink: "#FFFFFF" }
  };
  var KEY = "rs-atlas-watch";
  var $ = function (id) { return document.getElementById(id); };
  var map = $("atlas-map"), detail = $("atlas-detail"), empty = $("atlas-empty");
  var byId = {};
  D.items.forEach(function (it) {
    byId[it.id] = it;
    it.hay = [it.name, it.ref, it.domain, it.source, it.scanner].concat(it.controls.map(function (c) {
      return c.code + " " + D.controls[c.code].name;
    })).join(" ").toLowerCase();
  });
  var state = { scan: "ALL", dom: null, q: "", watchOnly: false, sel: D.items.length ? D.items[0].id : null, watch: loadWatch() };

  function loadWatch() {
    try {
      var v = JSON.parse(window.localStorage.getItem(KEY) || "[]");
      return Array.isArray(v) ? v.filter(function (id) { return byId[id]; }) : [];
    } catch (e) { return []; }
  }
  function saveWatch() {
    try { window.localStorage.setItem(KEY, JSON.stringify(state.watch)); } catch (e) { /* stays in memory */ }
  }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag), k;
    for (k in attrs || {}) {
      if (k === "text") n.textContent = attrs[k];
      else if (k === "on") n.addEventListener("click", attrs[k]);
      else n.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }

  function visible() {
    var q = state.q.trim().toLowerCase();
    return D.items.filter(function (it) {
      return (state.scan === "ALL" || it.scanner === state.scan) && (!state.dom || it.domain === state.dom) &&
        (!state.watchOnly || state.watch.indexOf(it.id) >= 0) && (!q || it.hay.indexOf(q) >= 0);
    });
  }

  // Sort by size, split the list into two groups of near-equal total, cut the rectangle along its longer side.
  function split(items, x, y, w, h, ar, out) {
    if (!items.length) return;
    if (items.length === 1) { out.push({ it: items[0], x: x, y: y, w: w, h: h }); return; }
    var total = items.reduce(function (n, i) { return n + i.controls.length; }, 0), acc = 0, k = 0;
    while (k < items.length - 1 && acc + items[k].controls.length / 2 < total / 2) { acc += items[k].controls.length; k++; }
    if (k === 0) { acc = items[0].controls.length; k = 1; }
    var f = acc / total;
    if (w * ar >= h) {
      split(items.slice(0, k), x, y, w * f, h, ar, out);
      split(items.slice(k), x + w * f, y, w * (1 - f), h, ar, out);
    } else {
      split(items.slice(0, k), x, y, w, h * f, ar, out);
      split(items.slice(k), x, y + h * f, w, h * (1 - f), ar, out);
    }
  }

  function renderMap(items) {
    var W = map.clientWidth || 800, H = map.clientHeight || 540, out = [];
    var sorted = items.slice().sort(function (a, b) { return b.controls.length - a.controls.length; });
    split(sorted, 0, 0, 100, 100, W / H, out);
    map.textContent = "";
    out.forEach(function (r) {
      var it = r.it, p = PAL[it.domain], pw = r.w / 100 * W, ph = r.h / 100 * H, n = it.controls.length;
      var b = el("button", {
        type: "button", "class": "tile", "data-id": it.id, "aria-pressed": String(it.id === state.sel),
        "aria-label": it.name + ". " + it.scanner + ", " + it.domain + ", " + plural(n, "mapped control") + ".",
        title: it.name,
        style: "left:" + r.x + "%;top:" + r.y + "%;width:" + r.w + "%;height:" + r.h + "%;background:" + p.fill + ";color:" + p.ink,
        on: function () { state.sel = it.id; render(); }
      });
      if (pw >= 96 && ph >= 76) b.appendChild(el("span", { "class": "t-name", text: it.name }));
      else if (pw >= 64 && ph >= 46) b.appendChild(el("span", { "class": "t-ref", text: it.ref }));
      if (pw >= 44 && ph >= 36) b.appendChild(el("span", { "class": "t-n", text: String(n) }));
      if (state.watch.indexOf(it.id) >= 0 && pw >= 44) b.appendChild(el("span", { "class": "t-star", "aria-hidden": "true", text: "★" }));
      map.appendChild(b);
    });
  }

  function renderDomains() {
    var box = $("atlas-domains"), counts = {};
    D.items.forEach(function (it) {
      if (state.scan === "ALL" || it.scanner === state.scan) counts[it.domain] = (counts[it.domain] || 0) + 1;
    });
    box.textContent = "";
    Object.keys(counts).forEach(function (dom) {
      var sw = el("i"); sw.style.background = PAL[dom].fill;
      box.appendChild(el("button", {
        type: "button", "class": "chip", "aria-pressed": String(state.dom === dom),
        on: function () { state.dom = state.dom === dom ? null : dom; render(); }
      }, [sw, el("span", { text: dom }), el("b", { text: String(counts[dom]) })]));
    });
  }

  function watchButton(it) {
    var on = state.watch.indexOf(it.id) >= 0;
    return el("button", {
      type: "button", "class": "btn", text: on ? "Remove from watch list" : "Add to watch list",
      on: function () {
        if (on) state.watch = state.watch.filter(function (id) { return id !== it.id; });
        else state.watch.push(it.id);
        saveWatch(); render();
      }
    });
  }

  function renderDetail(items) {
    var it = byId[state.sel];
    detail.textContent = "";
    if (!it || items.indexOf(it) < 0) {
      detail.appendChild(el("p", { "class": "muted", text: items.length ? "Select a tile to see its mapped controls." : "No document selected." }));
      return;
    }
    var sw = el("i", { "class": "swatch" }); sw.style.background = PAL[it.domain].fill;
    var dl = el("dl", {}, [
      el("dt", { text: "ID" }), el("dd", { text: it.ref }),
      el("dt", { text: "Source" }), el("dd", { text: it.source + ", version " + it.version }),
      el("dt", { text: "Published" }), el("dd", { text: it.published || "No date in the feed" })
    ]);
    var list = el("ul", { "class": "ctl" }, it.controls.map(function (c) {
      var conf = typeof c.confidence === "number" ? ", confidence " + c.confidence.toFixed(2) : "";
      return el("li", {}, [
        el("strong", { text: D.controls[c.code].name }), el("span", { text: D.controls[c.code].description }),
        el("em", { text: (c.basis === "predicted" ? "Predicted by model" : "Human label") + conf })
      ]);
    }));
    var link = el("a", { "class": "btn", href: it.url, target: "_blank", rel: "noopener", text: "Open source" });
    [el("span", { "class": "label" }, [sw, document.createTextNode(it.scanner + " · " + it.domain)]), el("h2", { text: it.name }), dl,
      el("h3", { text: plural(it.controls.length, "mapped control") }), list,
      el("div", { "class": "actions" }, [watchButton(it), it.url ? link : null])
    ].forEach(function (n) { detail.appendChild(n); });
  }

  function renderWatch() {
    var ul = $("atlas-watch");
    ul.textContent = "";
    var items = state.watch.map(function (id) { return byId[id]; }).filter(Boolean).sort(function (a, b) {
      return (b.published || "").localeCompare(a.published || "") || a.name.localeCompare(b.name);
    });
    if (!items.length) { ul.appendChild(el("li", { "class": "none", text: "Nothing watched yet. Select a tile and add it." })); return; }
    items.forEach(function (it) {
      ul.appendChild(el("li", {}, [
        el("button", { type: "button", "class": "open", text: it.name, on: function () {
          state.sel = it.id;
          if (visible().indexOf(it) < 0) { state.scan = "ALL"; state.dom = null; state.q = ""; $("atlas-q").value = ""; }
          render(); detail.scrollIntoView({ block: "nearest" });
        } }),
        el("span", { "class": "meta", text: it.published || "no date" }),
        el("button", { type: "button", "class": "rm", "aria-label": "Remove " + it.name + " from watch list", text: "Remove", on: function () {
          state.watch = state.watch.filter(function (id) { return id !== it.id; }); saveWatch(); render();
        } })
      ]));
    });
  }

  function renderTable(items) {
    var tb = $("atlas-rows");
    tb.textContent = "";
    items.forEach(function (it) {
      tb.appendChild(el("tr", {}, [
        el("td", {}, [el("button", { type: "button", "class": "pick", text: it.name, on: function () { state.sel = it.id; render(); detail.scrollIntoView({ block: "nearest" }); } })]),
        el("td", { text: it.scanner }), el("td", { text: it.source }),
        el("td", { text: it.controls.map(function (c) { return D.controls[c.code].name; }).join(", ") }),
        el("td", { text: it.published || "no date" })
      ]));
    });
  }

  function render() {
    var items = visible();
    Array.prototype.forEach.call(document.querySelectorAll(".seg button"), function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-scan") === state.scan));
    });
    $("atlas-watchonly").checked = state.watchOnly;
    renderDomains();
    $("atlas-count").textContent = "Showing " + items.length + " of " + D.items.length + " documents";
    empty.hidden = items.length > 0;
    renderMap(items);
    renderDetail(items);
    renderWatch();
    renderTable(items);
  }

  Array.prototype.forEach.call(document.querySelectorAll(".seg button"), function (b) {
    b.addEventListener("click", function () { state.scan = b.getAttribute("data-scan"); state.dom = null; render(); });
  });
  $("atlas-q").addEventListener("input", function (e) { state.q = e.target.value; render(); });
  $("atlas-watchonly").addEventListener("change", function (e) { state.watchOnly = e.target.checked; render(); });
  $("atlas-clear").addEventListener("click", function () {
    state.scan = "ALL"; state.dom = null; state.q = ""; state.watchOnly = false; $("atlas-q").value = ""; render();
  });
  var timer;
  window.addEventListener("resize", function () { clearTimeout(timer); timer = setTimeout(function () { renderMap(visible()); }, 120); });
  render();
})();
