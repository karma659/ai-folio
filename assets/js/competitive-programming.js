(() => {
  const dashboard = document.getElementById("coding-dashboard");
  if (!dashboard) return;

  const byId = (id) => document.getElementById(`coding-${id}`);
  const number = (value) => new Intl.NumberFormat("en-US").format(value);
  const date = (value) =>
    new Date(`${value.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const colors = {
    codeforces: "#55b6eb",
    codechef: "#e05656",
    uva: "#ed8796",
    leetcode: "#e6c05a",
    geeksforgeeks: "#78c8c7",
    atcoder: "#8cd2b1",
    spoj: "#78c8c7",
    hackerrank: "#64d58f",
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

  function dot(platform, color = colors[platform.id] || "#8da4b3") {
    const node = element("span", "coding-dot");
    node.style.setProperty("--judge-color", color);
    node.setAttribute("aria-hidden", "true");
    return node;
  }

  function link(text, href) {
    if (!href || !/^https:\/\//i.test(href)) return element("span", "", text);
    const node = element("a", "", text);
    node.href = href;
    return node;
  }

  const countLabel = (count, partial) => `${partial ? "≥" : ""}${number(count)}`;

  function overview() {
    const reported = platforms.filter((p) => Number.isInteger(p.count));
    const total = reported.reduce((sum, p) => sum + p.count, 0);
    const positive = reported.filter((p) => p.count > 0).sort((a, b) => b.count - a.count);
    const partial = reported.some((p) => p.partial);
    byId("total").textContent = reported.length ? countLabel(total, partial) : "—";
    byId("coverage").textContent = `Totals from ${reported.length} of ${platforms.length} platforms${partial ? " · includes verified minimums" : ""}`;
    const segments = byId("segments");
    segments.setAttribute(
      "aria-label",
      positive.map((p) => `${p.name}: ${countLabel(p.count, p.partial)} solved`).join(", ") || "No reported solves"
    );
    for (const p of positive) {
      const segment = element("span", "coding-segment");
      segment.style.setProperty("--judge-color", colors[p.id] || "#8da4b3");
      segment.style.flex = String(p.count);
      segment.title = `${p.name}: ${countLabel(p.count, p.partial)}`;
      segments.append(segment);
      const item = element("li");
      item.append(dot(p), element("span", "", `${p.name} · ${countLabel(p.count, p.partial)}`));
      byId("legend").append(item);
    }
    const updates = reported
      .map((p) => p.updated_at)
      .filter(Boolean)
      .sort();
    byId("updated").textContent = updates.length ? `Latest recorded update ${date(updates.at(-1))}` : "Awaiting judge data";
  }

  function populatePlatformFilter() {
    for (const p of platforms) {
      const option = element("option", "", p.name);
      option.value = p.id;
      byId("filter").append(option);
    }
  }

  function codeChefFormats(entry) {
    const groups = [
      {
        name: "Long Challenge",
        color: colors.codechef,
        code: /^(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\d{2}/i,
        title: /\blong (challenge|one|two)\b/i,
      },
      { name: "Cook-Off", color: "#f19e57", code: /^COOK/i, title: /\bcook[- ]?off\b/i },
      { name: "Lunchtime", color: "#c681d9", code: /^LTIME/i, title: /\blunchtime\b/i },
      { name: "Starters", color: "#55b6eb", code: /^START/i, title: /\bstarters\b/i },
    ].map((group) => ({ ...group, platform: entry.platform, points: [] }));
    const other = { name: "Other contests", color: "#8da4b3", platform: entry.platform, points: [] };
    for (const point of entry.points) {
      const group = groups.find((group) => group.code.test(point.id) || group.title.test(point.name)) || other;
      group.points.push(point);
    }
    return [...groups, other]
      .filter((group) => group.points.length)
      .map((group) => ({ ...group, name: `CodeChef · ${group.name}` }));
  }

  function contestRatings() {
    const platformSeries = platforms.flatMap((platform) =>
      (platform.rating_series || [])
        .filter((entry) => entry.points.length)
        .map((entry) => ({ ...entry, platform, color: colors[platform.id] || "#8da4b3" }))
    );
    byId("rating-empty").hidden = !!platformSeries.length;
    byId("ratings-content").hidden = !platformSeries.length;
    if (!platformSeries.length) return;
    const codeChef = platformSeries.find((entry) => entry.platform.id === "codechef");
    const formats = codeChef ? codeChefFormats(codeChef) : [];
    const allSeries = platformSeries.flatMap((entry) => (entry.platform.id === "codechef" && formats.length ? formats : [entry]));
    const view = byId("rating-view");
    const container = byId("rating-chart");
    byId("rating-view-control").hidden = !formats.length;
    let series = allSeries;
    let chart;

    function renderView() {
      const byFormat = view.value === "codechef" && formats.length > 0;
      series = byFormat ? formats : allSeries;
      const contestCount = series.reduce((sum, entry) => sum + entry.points.length, 0);
      byId("ratings-summary").textContent = byFormat
        ? `${number(contestCount)} CodeChef contests across ${number(series.length)} formats`
        : `${number(contestCount)} rated contests across ${number(series.length)} rating series`;
      container.setAttribute("aria-label", byFormat ? "CodeChef contest ratings by format" : "Contest rating history by judge and contest format");

      const cards = byId("rating-legend");
      cards.replaceChildren();
      for (const entry of series) {
        const card = element("div", "coding-rating-card");
        const heading = element("span", "coding-rating-card-name");
        heading.append(dot(entry.platform, entry.color), document.createTextNode(entry.name));
        const latest = entry.points.at(-1);
        const peak = Math.max(...entry.points.map((point) => point.rating));
        card.append(
          heading,
          element("strong", "", number(latest.rating)),
          element(
            "span",
            "coding-note",
            `Peak ${number(peak)} · ${number(entry.points.length)} ${entry.points.length === 1 ? "contest" : "contests"}`
          )
        );
        cards.append(card);
      }

      if (chart) chart.setOption(options(), true);
    }

    function options() {
      const style = getComputedStyle(container);
      const foreground = style.color;
      const border = style.getPropertyValue("--coding-border").trim();
      return {
        useUTC: true,
        animation: false,
        textStyle: { color: foreground, fontFamily: style.fontFamily },
        legend: { type: "scroll", top: 0, textStyle: { color: foreground } },
        grid: { left: 52, right: 18, top: 48, bottom: 63 },
        tooltip: {
          trigger: "item",
          renderMode: "richText",
          formatter: ({ data, seriesName }) => {
            const point = data.contest;
            const ratingLabel = seriesName.startsWith("CodeChef ·") ? "Overall CodeChef rating" : "Rating";
            return `${seriesName}\n${point.name}\n${date(point.date)} · ${ratingLabel} ${number(point.rating)}${
              point.rank !== null ? ` · Rank ${number(point.rank)}` : ""
            }`;
          },
        },
        xAxis: {
          type: "time",
          axisLabel: { color: foreground, hideOverlap: true },
          axisLine: { lineStyle: { color: border } },
          splitLine: { show: false },
        },
        yAxis: {
          type: "value",
          scale: true,
          name: "Rating",
          nameTextStyle: { color: foreground },
          axisLabel: { color: foreground },
          splitLine: { lineStyle: { color: border } },
        },
        dataZoom: [
          { type: "inside", xAxisIndex: 0, zoomOnMouseWheel: "ctrl", moveOnMouseMove: true },
          { type: "slider", xAxisIndex: 0, height: 22, bottom: 5, borderColor: border, textStyle: { color: foreground } },
        ],
        series: series.map((entry) => ({
          name: entry.name,
          type: "line",
          symbol: "circle",
          symbolSize: 7,
          showSymbol: true,
          lineStyle: { width: 2.5, color: entry.color },
          itemStyle: { color: entry.color },
          data: entry.points.map((point) => ({ value: [Date.parse(point.date), point.rating], contest: { ...point, series: entry.name } })),
        })),
      };
    }

    renderView();
    view.addEventListener("change", renderView);
    try {
      if (!window.echarts) throw new Error("Rating chart library unavailable");
      chart = window.echarts.init(container);
      chart.setOption(options());
      new ResizeObserver(() => chart.resize()).observe(container);
      new MutationObserver(() => chart.setOption(options())).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
      });
    } catch (error) {
      console.warn(error);
      chart?.dispose();
      chart = undefined;
      container.hidden = true;
      byId("rating-chart-error").hidden = false;
    }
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
      tr.append(name, platform, element("td", "", Number.isInteger(problem.rating) ? number(problem.rating) : "—"));
      rows.append(tr);
    }
    const reported = selected.reduce((sum, p) => sum + (p.count || 0), 0);
    const listed = selected.reduce((sum, p) => sum + p.problems.length, 0);
    const partial = selected.some((p) => p.partial);
    byId("results").textContent = query
      ? `${number(filtered.length)} matching records`
      : `${number(listed)} listed ${listed < reported || partial ? `of ${countLabel(reported, partial)} solved problems` : "problems"}`;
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
      const mainJudges = new Set(["codechef", "uva", "leetcode"]);
      platforms = data.platforms.filter((p) => mainJudges.has(p.id) || p.handle || Number.isInteger(p.count));
      problems = platforms.flatMap((p) => p.problems.map((row) => ({ ...row, platform: p })));
      problems.sort((a, b) => (b.solved_at || "").localeCompare(a.solved_at || "") || a.title.localeCompare(b.title));
      overview();
      populatePlatformFilter();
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
      contestRatings();
    } catch (error) {
      console.error(error);
      byId("status").textContent = "Problem-solving data is temporarily unavailable. Please check back later.";
    }
  }
  init();
})();
