(() => {
  const dashboard = document.getElementById("coding-dashboard");
  if (!dashboard) return;

  const byId = (id) => document.getElementById(`coding-${id}`);
  const number = (value) => new Intl.NumberFormat("en-US").format(value);
  const date = (value) =>
    new Date(`${value.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const colors = {
    codeforces: "#55b6eb",
    codechef: "#e3ae72",
    cses: "#a8a2f3",
    uva: "#ed8796",
    leetcode: "#e6c05a",
    atcoder: "#8cd2b1",
    spoj: "#78c8c7",
    hackerrank: "#64d58f",
  };
  const statuses = {
    fresh: "Synced",
    stale: "Cached",
    manual: "Recorded",
    unavailable: "Sync unavailable",
    manual_required: "Data pending",
    unconfigured: "Profile pending",
  };
  const pageSize = 15;
  let page = 0;
  let platforms = [];
  let problems = [];

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function dot(platform) {
    const node = element("span", "coding-dot");
    node.style.setProperty("--judge-color", colors[platform.id] || "#8da4b3");
    node.setAttribute("aria-hidden", "true");
    return node;
  }

  function link(text, href) {
    if (!href || !/^https:\/\//i.test(href)) return element("span", "", text);
    const node = element("a", "", text);
    node.href = href;
    return node;
  }

  function overview() {
    const reported = platforms.filter((p) => Number.isInteger(p.count));
    const total = reported.reduce((sum, p) => sum + p.count, 0);
    const positive = reported.filter((p) => p.count > 0).sort((a, b) => b.count - a.count);
    byId("total").textContent = reported.length ? number(total) : "—";
    byId("coverage").textContent = `Totals from ${reported.length} of ${platforms.length} platforms`;
    const segments = byId("segments");
    segments.setAttribute("aria-label", positive.map((p) => `${p.name}: ${number(p.count)} solved`).join(", ") || "No reported solves");
    for (const p of positive) {
      const segment = element("span", "coding-segment");
      segment.style.setProperty("--judge-color", colors[p.id] || "#8da4b3");
      segment.style.flex = String(p.count);
      segment.title = `${p.name}: ${number(p.count)}`;
      segments.append(segment);
      const item = element("li");
      item.append(dot(p), element("span", "", `${p.name} · ${number(p.count)}`));
      byId("legend").append(item);
    }
    const updates = reported
      .map((p) => p.updated_at)
      .filter(Boolean)
      .sort();
    byId("updated").textContent = updates.length ? `Latest recorded update ${date(updates.at(-1))}` : "Awaiting judge data";
  }

  function platformCards() {
    for (const p of platforms) {
      const card = element("article", "coding-platform");
      const top = element("div", "coding-platform-top");
      const name = element("h3", "coding-platform-name");
      name.append(dot(p), document.createTextNode(p.name));
      top.append(name, element("span", `coding-platform-status ${p.status}`, statuses[p.status] || ""));
      const count = element("p", "coding-platform-number", Number.isInteger(p.count) ? number(p.count) : "—");
      count.setAttribute("aria-label", `${Number.isInteger(p.count) ? number(p.count) : "Unknown"} problems solved`);
      const handle = element("p", "coding-platform-handle");
      if (p.handle) handle.append(link(p.handle + (p.url ? " ↗" : ""), p.url));
      else handle.textContent = "Awaiting account";
      card.append(top, count, handle);
      if (Number.isInteger(p.rating)) {
        const rating = `Rating ${number(p.rating)}${Number.isInteger(p.max_rating) ? ` · Peak ${number(p.max_rating)}` : ""}`;
        card.append(element("p", "coding-platform-meta", rating));
      }
      if (p.scope) card.append(element("p", "coding-platform-meta", p.scope));
      if (p.updated_at) card.append(element("p", "coding-note", `Updated ${date(p.updated_at)}`));
      if (p.id === "cses" && p.status !== "fresh" && p.count === null) card.append(element("p", "coding-note", "Solved statistics require login."));
      if (p.id === "uva" && p.count === null) card.append(element("p", "coding-note", "Solution archive linked below."));
      byId("platforms").append(card);
      const option = element("option", "", p.name);
      option.value = p.id;
      byId("filter").append(option);
    }
  }

  function activity() {
    const sources = platforms.filter((p) => p.history && p.problems.some((row) => row.solved_at));
    const dated = sources.flatMap((p) => p.problems).filter((row) => row.solved_at);
    if (!dated.length) return;
    const counts = new Map();
    for (const row of dated) counts.set(row.solved_at, (counts.get(row.solved_at) || 0) + 1);
    const years = [...new Set(dated.map((row) => Number(row.solved_at.slice(0, 4))))].sort((a, b) => b - a);
    const yearControl = byId("year");
    const currentYear = new Date().getUTCFullYear();
    for (const year of [...new Set([currentYear, ...years])]) {
      const option = element("option", "", String(year));
      option.value = String(year);
      yearControl.append(option);
    }
    yearControl.value = String(years[0]);
    const chart = byId("heatmap");
    byId("activity-source").textContent = `Dated first acceptances from ${sources.map((p) => p.name).join(", ")}.`;

    function draw() {
      const year = Number(yearControl.value);
      const first = new Date(Date.UTC(year, 0, 1));
      const day = new Date(Date.UTC(year, 0, 1 - first.getUTCDay()));
      const end = new Date(Date.UTC(year, 11, 31));
      const now = new Date().toISOString().slice(0, 10);
      let solved = 0;
      let active = 0;
      let previousMonth = -1;
      let column = 1;
      chart.replaceChildren();
      while (day <= end) {
        for (let weekday = 0; weekday < 7; weekday++) {
          const iso = day.toISOString().slice(0, 10);
          const inYear = day.getUTCFullYear() === year && iso <= now;
          const count = counts.get(iso) || 0;
          const level = count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4;
          const cell = element("span", `coding-day level-${level}${inYear ? "" : " outside"}`);
          cell.style.gridColumn = String(column);
          cell.style.gridRow = String(weekday + 2);
          if (inYear) {
            solved += count;
            if (count) active++;
            cell.title = `${date(iso)}: ${count} ${count === 1 ? "problem" : "problems"} solved`;
            if (day.getUTCMonth() !== previousMonth) {
              const month = element("span", "coding-month", day.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }));
              month.style.gridColumn = String(column);
              chart.append(month);
              previousMonth = day.getUTCMonth();
            }
          }
          chart.append(cell);
          day.setUTCDate(day.getUTCDate() + 1);
        }
        column++;
      }
      const description = `${number(solved)} new solves on ${number(active)} active ${active === 1 ? "day" : "days"} in ${year}`;
      byId("activity-summary").textContent = description;
      chart.setAttribute("aria-label", description);
    }
    yearControl.addEventListener("change", draw);
    draw();
    byId("activity").hidden = false;
  }

  function renderProblems() {
    const judge = byId("filter").value;
    const query = byId("search").value.trim().toLowerCase();
    const selected = judge === "all" ? platforms : platforms.filter((p) => p.id === judge);
    const filtered = problems.filter(
      (row) =>
        (judge === "all" || row.platform.id === judge) &&
        [row.title, row.id, ...(row.tags || [])].some((value) => String(value).toLowerCase().includes(query))
    );
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    page = Math.min(page, pages - 1);
    const start = page * pageSize;
    const rows = byId("rows");
    rows.replaceChildren();
    for (const problem of filtered.slice(start, start + pageSize)) {
      const tr = element("tr");
      const name = element("td");
      name.append(link(problem.title, problem.url));
      if (problem.tags?.length) name.append(element("span", "coding-problem-tags", problem.tags.join(" · ")));
      const platform = element("td");
      const badge = element("span", "coding-problem-platform");
      badge.append(dot(problem.platform), document.createTextNode(problem.platform.name));
      platform.append(badge);
      tr.append(
        name,
        platform,
        element("td", "", Number.isInteger(problem.rating) ? number(problem.rating) : "—"),
        element("td", "", problem.solved_at ? date(problem.solved_at) : "—")
      );
      rows.append(tr);
    }
    const reported = selected.reduce((sum, p) => sum + (p.count || 0), 0);
    const listed = selected.reduce((sum, p) => sum + p.problems.length, 0);
    byId("results").textContent = query
      ? `${number(filtered.length)} matching records`
      : `${number(listed)} listed ${listed < reported ? `of ${number(reported)} solved problems` : "problems"}`;
    byId("table-wrap").hidden = !filtered.length;
    byId("empty").hidden = !!filtered.length;
    byId("empty").textContent = query
      ? "No problems match your search."
      : "Individual solved problem records are not available for this platform yet.";
    byId("pagination").hidden = pages <= 1;
    byId("prev").disabled = page === 0;
    byId("next").disabled = page >= pages - 1;
    byId("page").textContent = `${page + 1} / ${pages}`;
  }

  async function init() {
    try {
      const response = await fetch(dashboard.dataset.source);
      if (!response.ok) throw new Error(`Snapshot request failed: ${response.status}`);
      const data = await response.json();
      const mainJudges = new Set(["codeforces", "codechef", "cses", "uva"]);
      platforms = data.platforms.filter((p) => mainJudges.has(p.id) || p.handle || Number.isInteger(p.count));
      problems = platforms.flatMap((p) => p.problems.map((row) => ({ ...row, platform: p })));
      problems.sort((a, b) => (b.solved_at || "").localeCompare(a.solved_at || "") || a.title.localeCompare(b.title));
      overview();
      platformCards();
      activity();
      for (const id of ["filter", "search"]) {
        byId(id).addEventListener(id === "search" ? "input" : "change", () => {
          page = 0;
          renderProblems();
        });
      }
      byId("prev").addEventListener("click", () => {
        page--;
        renderProblems();
      });
      byId("next").addEventListener("click", () => {
        page++;
        renderProblems();
      });
      renderProblems();
      byId("status").hidden = true;
      byId("content").hidden = false;
    } catch (error) {
      console.error(error);
      byId("status").textContent = "Problem-solving data is temporarily unavailable. Please check back later.";
    }
  }
  init();
})();
