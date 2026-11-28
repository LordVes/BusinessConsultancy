// MSP Compass digital maturity self-assessment (framework: 4 levels x 4 areas x 4 questions, scored 1-4).
// Runs entirely in the browser: no network requests, no analytics. Answers are kept only in this
// browser's localStorage so a half-finished assessment survives a reload; "Clear answers" removes them.
(() => {
  const form = document.getElementById("dma-form");
  if (!form) return;
  const DATA = JSON.parse(document.getElementById("dma-data").textContent);
  const KEY = "msp-dma-v2";
  const AREAS = DATA.areas;
  const TOTAL = AREAS.reduce((n, a) => n + a.questions.length, 0);

  try { localStorage.removeItem("msp-dma-v1"); } catch (e) { /* storage unavailable */ }
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage unavailable */ } };
  let state = load();

  Object.entries(state).forEach(([name, value]) => {
    const el = form.querySelector(`[name="${name}"][value="${value}"]`);
    if (el) el.checked = true;
  });

  const lang = () => (document.documentElement.dataset.lang === "en" ? "en" : "bg");
  const ui = () => DATA.ui[lang()];
  const fmt = (x) => (lang() === "en" ? x.toFixed(2) : x.toFixed(2).replace(".", ","));
  const val = (id) => { const v = Number(state[id]); return v >= 1 && v <= 4 ? v : null; };

  // Level thresholds: below 1.75 -> 1; 1.75 to below 2.5 -> 2; 2.5 to 3.25 inclusive -> 3; above 3.25 -> 4.
  const levelOf = (avg) => (avg < 1.75 ? 1 : avg < 2.5 ? 2 : avg <= 3.25 ? 3 : 4);
  const levelName = (n) => DATA.levels.find((l) => l.n === n).name[lang()];
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

  const el = (id) => document.getElementById(id);

  function render() {
    const U = ui(), L = lang();
    const all = [];
    const rows = AREAS.map((a) => {
      const qs = a.questions.map((q) => ({ q, v: val(q.id) })).filter((x) => x.v);
      qs.forEach((x) => all.push(x.v));
      return { a, qs, avg: qs.length ? mean(qs.map((x) => x.v)) : null };
    });
    const answered = all.length;
    el("dma-progress").textContent = `${answered} / ${TOTAL}`;
    el("dma-progress-bar").style.width = `${(answered / TOTAL) * 100}%`;
    el("dma-progress-bar").parentElement.setAttribute("aria-valuenow", String(answered));

    el("dma-empty").hidden = answered > 0;
    el("dma-results").hidden = answered === 0;
    if (!answered) return;

    // Overall level.
    const overall = mean(all);
    const lvl = levelOf(overall);
    el("dma-level").innerHTML = `
      <span class="lvl lvl--${lvl} lvl--xl">${lvl}</span>
      <div>
        <p class="t-label t-label--accent">${answered < TOTAL ? `${U.prelim} · ${U.answered} ${answered} ${U.of} ${TOTAL}` : U.yourLevel}</p>
        <p class="t-h2">${levelName(lvl)}</p>
        <p class="t-body">${U.overall}: <strong>${fmt(overall)}</strong> ${U.outOf}</p>
      </div>`;

    // Table by area.
    el("dma-head").innerHTML = [U.area, U.score, U.avg, U.level, U.weakest]
      .map((h, i) => `<th scope="col"${i === 2 ? ' class="t-num"' : ""}>${h}</th>`).join("");
    el("dma-profile").innerHTML = rows.map(({ a, qs, avg }) => {
      if (avg === null) return `<tr><th scope="row">${a.name[L]}</th><td colspan="4" class="t-muted">${U.none}</td></tr>`;
      const low = qs.reduce((x, y) => (y.v < x.v ? y : x));
      const lv = levelOf(avg);
      const pct = ((avg - 1) / 3) * 100;
      return `<tr>
        <th scope="row">${a.name[L]}<span class="dma-sub">${qs.length} ${U.of} ${a.questions.length} ${U.q}</span></th>
        <td data-label="${U.score}"><div class="dma-bar" role="img" aria-label="${fmt(avg)}"><span class="dma-bar__fill" style="width:${pct}%"></span></div></td>
        <td class="t-num" data-label="${U.avg}">${fmt(avg)}</td>
        <td data-label="${U.level}"><span class="lvl lvl--${lv}">${lv}</span> ${levelName(lv)}</td>
        <td data-label="${U.weakest}">${low.v} · ${low.q.name[L]}</td>
      </tr>`;
    }).join("");

    // Priorities: the weakest area (all areas tied for lowest) and its lowest-scored questions.
    const scored = rows.filter((r) => r.avg !== null);
    const min = Math.min(...scored.map((r) => r.avg));
    const weakest = scored.filter((r) => Math.abs(r.avg - min) < 1e-9);
    const items = [];
    weakest.forEach(({ a, qs }) => {
      qs.filter((x) => x.v < 4).sort((x, y) => x.v - y.v).slice(0, 2).forEach(({ q, v }) => {
        items.push(`<li>
          <p class="t-label t-label--accent">${U.startHere}: ${a.name[L]} · ${q.name[L]}</p>
          <p class="t-h4">${v} → ${v + 1}</p>
          <p class="t-small">${U.next}: ${q.levels[L][v]}</p>
        </li>`);
      });
    });
    const tieNote = weakest.length > 1 ? `<li><p class="t-small">${U.tie}</p></li>` : "";
    el("dma-next").innerHTML = items.length ? tieNote + items.join("") : `<li><p class="t-body">${U.noGap}</p></li>`;
  }

  form.addEventListener("change", (e) => {
    const t = e.target;
    if (!t.name) return;
    state[t.name] = t.value;
    save(state);
    render();
  });

  el("dma-reset").addEventListener("click", () => {
    state = {};
    try { localStorage.removeItem(KEY); } catch (e) { /* storage unavailable */ }
    form.reset();
    render();
  });

  document.addEventListener("msp:lang", render);
  render();
})();
