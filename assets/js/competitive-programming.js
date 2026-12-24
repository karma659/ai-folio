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
    geeksforgeeks: "#78c8c7",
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

  const countLabel = (count, partial) => `${partial ? "≥" : ""}${number(count)}`;
  const hasDatedSolves = (p) => p.problems.some((row) => row.solved_at);
  const sourceLabel = (p, partial) => `${p.name}${partial ? " (partial)" : ""}`;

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

  function platformCards() {
    for (const p of platforms) {
      const card = element("article", "coding-platform");
      const top = element("div", "coding-platform-top");
      const name = element("h3", "coding-platform-name");
      name.append(dot(p), document.createTextNode(p.name));
      top.append(name, element("span", `coding-platform-status ${p.status}`, statuses[p.status] || ""));
      const count = element("p", "coding-platform-number", Number.isInteger(p.count) ? countLabel(p.count, p.partial) : "—");
      count.setAttribute("aria-label", `${Number.isInteger(p.count) ? countLabel(p.count, p.partial) : "Unknown"} problems solved`);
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

  function contestRatings() {
    const series = platforms.flatMap((platform) =>
      (platform.rating_series || [])
        .filter((entry) => entry.points.length)
        .map((entry) => ({ ...entry, platform, color: colors[platform.id] || "#8da4b3" }))
    );
    const records = series
      .flatMap((entry) => entry.points.map((point) => ({ ...point, series: entry.name })))
      .sort((a, b) => b.date.localeCompare(a.date));
    byId("rating-empty").hidden = !!records.length;
    byId("ratings-content").hidden = !records.length;
    if (!records.length) return;
    byId("ratings-summary").textContent = `${number(records.length)} rated contests across ${number(series.length)} rating series`;

    for (const entry of series) {
      const card = element("div", "coding-rating-card");
      const heading = element("span", "coding-rating-card-name");
      heading.append(dot(entry.platform), document.createTextNode(entry.name));
      const latest = entry.points.at(-1);
      const peak = Math.max(...entry.points.map((point) => point.rating));
      card.append(
        heading,
        element("strong", "", number(latest.rating)),
        element("span", "coding-note", `Peak ${number(peak)} · ${number(entry.points.length)} ${entry.points.length === 1 ? "contest" : "contests"}`)
      );
      byId("rating-legend").append(card);
    }

    function showContest(point) {
      const selection = byId("rating-selection");
      selection.replaceChildren(element("strong", "", `${point.series} · `), link(point.name, point.url));
      selection.append(
        element(
          "p",
          "coding-muted",
          `${date(point.date)} · Rating ${number(point.rating)}${point.rank !== null ? ` · Rank ${number(point.rank)}` : ""}`
        )
      );
    }

    for (const point of records) {
      const row = element("tr");
      const contest = element("td");
      contest.append(link(point.name, point.url));
      row.append(
        contest,
        element("td", "", point.series),
        element("td", "", number(point.rating)),
        element("td", "", point.rank !== null ? number(point.rank) : "—"),
        element("td", "", date(point.date))
      );
      byId("rating-rows").append(row);
    }
    showContest(records[0]);

    const container = byId("rating-chart");
    try {
      if (!window.echarts) throw new Error("Rating chart library unavailable");
      const chart = window.echarts.init(container);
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
              return `${seriesName}\n${point.name}\n${date(point.date)} · Rating ${number(point.rating)}${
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
      chart.setOption(options());
      chart.on("click", "series", (event) => showContest(event.data.contest));
      new ResizeObserver(() => chart.resize()).observe(container);
      new MutationObserver(() => chart.setOption(options())).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
      });
    } catch (error) {
      console.warn(error);
      container.hidden = true;
      byId("rating-chart-note").hidden = true;
      byId("rating-chart-error").hidden = false;
      document.querySelector(".coding-rating-history").open = true;
    }
  }

  function trend() {
    const day = 86400000;
    const metric = byId("trend-metric");
    const judge = byId("trend-platform");
    const range = byId("trend-range");
    const canvas = byId("trend-chart");
    const context = canvas.getContext("2d");
    const plot = byId("trend-plot");
    let points = [];
    let active = -1;
    let xPositions = [];
    let partialTotal = false;

    function datedSolves(selected) {
      const sources = selected.filter(hasDatedSolves);
      const daily = new Map();
      for (const p of sources) {
        for (const row of p.problems) {
          if (!row.solved_at) continue;
          const time = Date.parse(row.solved_at);
          daily.set(time, (daily.get(time) || 0) + 1);
        }
      }
      let count = 0;
      const values = [...daily].sort(([a], [b]) => a - b).map(([time, solved]) => ({ time, count: (count += solved) }));
      if (values.length) values.unshift({ time: values[0].time - day, count: 0 });
      return { sources, values };
    }

    function recordedTotals(selected) {
      const sources = selected.filter((p) => Number.isInteger(p.count) && p.updated_at);
      const observations = new Map();
      for (const p of sources) {
        const history = p.count_history || [];
        const latest = { date: p.updated_at.slice(0, 10), count: p.count };
        for (const row of [...history, latest]) {
          const time = Date.parse(row.date);
          if (!observations.has(time)) observations.set(time, new Map());
          observations.get(time).set(p.id, row.count);
        }
      }
      const known = new Map();
      const values = [];
      for (const [time, updates] of [...observations].sort(([a], [b]) => a - b)) {
        for (const [id, count] of updates) known.set(id, count);
        if (known.size === sources.length) values.push({ time, count: [...known.values()].reduce((sum, count) => sum + count, 0) });
      }
      return { sources, values };
    }

    function showReading(index) {
      const point = points[index];
      if (!point) return;
      const difference = point.count - points[0].count;
      byId("trend-value").textContent = countLabel(point.count, partialTotal);
      const change = byId("trend-change");
      change.textContent = points.length > 1 ? `${difference >= 0 ? "+" : "−"}${number(Math.abs(difference))} in range` : "";
      change.classList.toggle("negative", difference < 0);
      byId("trend-date").textContent = date(new Date(point.time).toISOString());
    }

    function draw() {
      if (!points.length || plot.hidden) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const scale = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      const style = getComputedStyle(canvas);
      const green = style.getPropertyValue("--coding-green").trim();
      const grid = style.getPropertyValue("--coding-border").trim();
      const left = 42;
      const right = width - 13;
      const top = 15;
      const bottom = height - 28;
      const start = points[0].time;
      const end = points.at(-1).time;
      const maximum = Math.max(1, ...points.map((p) => p.count));
      const step = Math.max(1, Math.ceil(maximum / 4));
      const upper = step * 4;
      const x = (time) => (end === start ? (left + right) / 2 : left + ((time - start) / (end - start)) * (right - left));
      const y = (value) => bottom - (value / upper) * (bottom - top);
      xPositions = points.map((p) => x(p.time));
      context.font = "11px system-ui, sans-serif";
      context.textAlign = "right";
      context.textBaseline = "middle";
      for (let tick = 0; tick <= 4; tick++) {
        const value = tick * step;
        context.strokeStyle = grid;
        context.beginPath();
        context.moveTo(left, y(value));
        context.lineTo(right, y(value));
        context.stroke();
        context.fillStyle = style.color;
        context.globalAlpha = 0.7;
        context.fillText(number(value), left - 7, y(value));
        context.globalAlpha = 1;
      }
      context.textAlign = "center";
      for (let i = 0, ticks = end === start ? 1 : width > 520 ? 5 : 3; i < ticks; i++) {
        const time = ticks === 1 ? start : start + ((end - start) * i) / (ticks - 1);
        const label = new Date(time).toLocaleDateString("en-US", {
          month: "short",
          year: "2-digit",
          ...(end - start < day * 90 ? { day: "numeric" } : {}),
          timeZone: "UTC",
        });
        const position = Math.max(left, Math.min(right, x(time)));
        context.fillStyle = style.color;
        context.globalAlpha = 0.7;
        context.textAlign = i === 0 && ticks > 1 ? "left" : i === ticks - 1 && ticks > 1 ? "right" : "center";
        context.fillText(label, position, bottom + 15);
        context.globalAlpha = 1;
      }

      if (points.length > 1) {
        context.beginPath();
        context.moveTo(xPositions[0], y(points[0].count));
        for (let i = 1; i < points.length; i++) {
          context.lineTo(xPositions[i], y(points[i - 1].count));
          context.lineTo(xPositions[i], y(points[i].count));
        }
        context.strokeStyle = green;
        context.lineWidth = 2;
        context.stroke();
        context.lineTo(xPositions.at(-1), bottom);
        context.lineTo(xPositions[0], bottom);
        context.closePath();
        const gradient = context.createLinearGradient(0, top, 0, bottom);
        gradient.addColorStop(0, green);
        gradient.addColorStop(1, "transparent");
        context.fillStyle = gradient;
        context.globalAlpha = 0.2;
        context.fill();
        context.globalAlpha = 1;
      }
      const index = active >= 0 ? active : points.length - 1;
      const position = xPositions[index];
      if (active >= 0 && points.length > 1) {
        context.strokeStyle = grid;
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(position, top);
        context.lineTo(position, bottom);
        context.stroke();
      }
      context.fillStyle = green;
      context.beginPath();
      context.arc(position, y(points[index].count), 4, 0, Math.PI * 2);
      context.fill();
      showReading(index);
    }

    function update() {
      const selected = judge.value === "all" ? platforms : platforms.filter((p) => p.id === judge.value);
      const historical = metric.value === "solves";
      const { sources, values } = historical ? datedSolves(selected) : recordedTotals(selected);
      partialTotal = !historical && sources.some((p) => p.partial);
      points = values;
      if (range.value !== "all" && values.length) {
        const cutoff = values.at(-1).time - Number(range.value) * day;
        points = values.filter((p) => p.time >= cutoff);
        const earlier = values.findLast((p) => p.time < cutoff);
        if (earlier) points.unshift({ time: cutoff, count: earlier.count });
      }
      active = -1;
      plot.hidden = !points.length;
      byId("trend-empty").hidden = !!points.length;
      byId("trend-empty").textContent = "No history is available for this selection yet.";
      byId("trend-description").textContent = historical
        ? "Cumulative distinct problems accepted over time"
        : "Solved counts observed during daily refreshes";
      const names = sources.map((p) => sourceLabel(p, historical ? !p.history : p.partial)).join(", ");
      byId("trend-source").textContent = historical
        ? sources.length
          ? `Dated acceptances from ${names}. Partial histories include confirmed records only. Other platforms appear in recorded totals when their solved counts are available.`
          : "This platform has no dated acceptance records yet. Try recorded totals."
        : sources.length
          ? `Recorded totals from ${names}. The trend starts when each included platform has an observed count; latest known totals are carried forward between updates.`
          : "Awaiting a reported solved count.";
      if (!historical && points.length === 1) byId("trend-source").textContent += " The line will grow as new daily observations arrive.";
      if (partialTotal) byId("trend-source").textContent += " These counts include verified minimums.";
      canvas.setAttribute(
        "aria-label",
        points.length
          ? `${countLabel(points.at(-1).count, partialTotal)} solved. ${
              byId("trend-description").textContent
            }. Use left and right arrow keys to explore observations.`
          : "No observations"
      );
      draw();
    }

    for (const p of platforms) {
      const option = element("option", "", p.name);
      option.value = p.id;
      judge.append(option);
    }
    if (!datedSolves(platforms).values.length) metric.value = "totals";
    for (const control of [metric, judge, range]) control.addEventListener("change", update);
    canvas.addEventListener("pointermove", (event) => {
      if (!points.length) return;
      const position = event.clientX - canvas.getBoundingClientRect().left;
      active = xPositions.reduce((best, x, i) => (Math.abs(x - position) < Math.abs(xPositions[best] - position) ? i : best), 0);
      draw();
    });
    canvas.addEventListener("pointerleave", () => {
      active = -1;
      draw();
    });
    canvas.addEventListener("keydown", (event) => {
      if (!points.length || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const index = active < 0 ? points.length - 1 : active;
      active = Math.min(points.length - 1, Math.max(0, index + (event.key === "ArrowLeft" ? -1 : 1)));
      draw();
    });
    new ResizeObserver(draw).observe(canvas);
    new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    update();
  }

  function activity() {
    const sources = platforms.filter(hasDatedSolves);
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
    byId("activity-source").textContent = `Dated acceptances from ${sources.map((p) => sourceLabel(p, !p.history)).join(", ")}.`;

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
      const mainJudges = new Set(["codechef", "cses", "uva", "leetcode"]);
      platforms = data.platforms.filter((p) => mainJudges.has(p.id) || p.handle || Number.isInteger(p.count));
      problems = platforms.flatMap((p) => p.problems.map((row) => ({ ...row, platform: p })));
      problems.sort((a, b) => (b.solved_at || "").localeCompare(a.solved_at || "") || a.title.localeCompare(b.title));
      overview();
      platformCards();
      trend();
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
      contestRatings();
    } catch (error) {
      console.error(error);
      byId("status").textContent = "Problem-solving data is temporarily unavailable. Please check back later.";
    }
  }
  init();
})();
