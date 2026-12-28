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
  let platforms = [];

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

  const countLabel = (count, partial) => `${partial ? "≥" : ""}${number(count)}`;

  function overview() {
    const reported = platforms.filter((p) => Number.isInteger(p.count));
    const total = reported.reduce((sum, p) => sum + p.count, 0);
    const positive = reported.filter((p) => p.count > 0).sort((a, b) => b.count - a.count);
    const partial = reported.some((p) => p.partial);
    byId("total").textContent = reported.length ? countLabel(total, partial) : "—";
    const coverage = byId("coverage");
    coverage.hidden = reported.length === platforms.length && !partial;
    coverage.textContent = `${reported.length} of ${platforms.length} judges reported${partial ? " · includes verified minimums" : ""}`;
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
    byId("updated").textContent = updates.length ? `Updated ${date(updates.at(-1))}` : "Awaiting judge data";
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
    return [...groups, other].filter((group) => group.points.length).map((group) => ({ ...group, name: `CodeChef · ${group.name}` }));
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
    const chartEnd = Date.UTC(2024, 0, 1) - 1;
    const series = platformSeries
      .filter((entry) => entry.platform.id !== "hackerrank")
      .flatMap((entry) => (entry === codeChef && formats.length ? formats : [entry]))
      .map((entry) => ({ ...entry, points: entry.points.filter((point) => Date.parse(point.date) <= chartEnd) }))
      .filter((entry) => entry.points.length);
    const container = byId("rating-chart");
    const legend = byId("chart-legend");
    let chart;

    for (const entry of platformSeries) {
      const card = element("div", "coding-rating-card");
      const heading = element("span", "coding-rating-card-name");
      heading.append(dot(entry.platform, entry.color), document.createTextNode(entry.platform.name));
      const latest = entry.points.at(-1);
      const peak = Math.max(...entry.points.map((point) => point.rating));
      const details = element("div", "coding-note coding-card-details");
      details.append(
        element("span", "", `Peak ${number(peak)}`),
        element("span", "", `${number(entry.points.length)} ${entry.points.length === 1 ? "contest" : "contests"}`)
      );
      card.append(heading, element("strong", "", number(latest.rating)), details);
      byId("rating-cards").append(card);
    }

    if (!series.length) {
      container.hidden = true;
      byId("rating-empty").hidden = false;
      return;
    }

    const contestCount = series.reduce((sum, entry) => sum + entry.points.length, 0);
    byId("ratings-summary").textContent = `${number(contestCount)} rated contests plotted`;
    for (const entry of series) {
      const button = element("button", "coding-series-key");
      button.type = "button";
      button.setAttribute("aria-pressed", "true");
      button.setAttribute("aria-label", entry.name);
      const prefix = "CodeChef · ";
      const label = element("span");
      if (entry.name.startsWith(prefix)) label.append(element("span", "coding-series-prefix", prefix));
      label.append(document.createTextNode(entry.name.replace(prefix, "")));
      button.append(dot(entry.platform, entry.color), label);
      button.addEventListener("click", () => {
        const selected = button.getAttribute("aria-pressed") === "true";
        chart.dispatchAction({ type: "legendToggleSelect", name: entry.name });
        button.setAttribute("aria-pressed", String(!selected));
      });
      legend.append(button);
    }

    function options() {
      const style = getComputedStyle(container);
      const foreground = style.color;
      const border = style.getPropertyValue("--coding-border").trim();
      return {
        useUTC: true,
        animation: false,
        textStyle: { color: foreground, fontFamily: style.fontFamily },
        legend: { show: false, data: series.map((entry) => entry.name) },
        grid: { left: 45, right: 12, top: 8, bottom: 47 },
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
          max: chartEnd,
          axisLabel: { color: foreground, hideOverlap: true },
          axisLine: { lineStyle: { color: border } },
          splitLine: { show: false },
        },
        yAxis: {
          type: "value",
          scale: true,
          splitNumber: 5,
          axisLabel: { color: foreground },
          splitLine: { lineStyle: { color: border } },
        },
        dataZoom: [
          { type: "inside", xAxisIndex: 0, zoomOnMouseWheel: "ctrl", moveOnMouseMove: true },
          { type: "slider", xAxisIndex: 0, height: 16, bottom: 3, borderColor: border, textStyle: { color: foreground } },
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
      legend.hidden = true;
      byId("rating-chart-error").hidden = false;
    }
  }

  function problemsByTopic() {
    const links = new Map();
    const judges = platforms.filter(({ id }) => id !== "geeksforgeeks");
    function addLinks(platform, problems) {
      for (const { id, title, url, topic } of problems) {
        if (title && /^https:\/\//i.test(url)) links.set(`${platform}:${id}`, { id, title, url, topic, platform });
      }
    }
    for (const { id, problems } of judges) addLinks(id, problems || []);
    if (!links.size && !judges.some(({ id, handle }) => handle && (id === "codechef" || id === "leetcode"))) return;

    const toggle = byId("problems-toggle");
    const section = byId("problems");
    const topicList = byId("topic-list");
    toggle.hidden = false;
    let started = false;

    toggle.addEventListener("click", async () => {
      section.hidden = !section.hidden;
      toggle.setAttribute("aria-expanded", String(!section.hidden));
      if (section.hidden || started) return;
      started = true;

      let catalog = {};
      try {
        const response = await fetch(dashboard.dataset.topics);
        if (!response.ok) throw new Error(`Topic catalog request failed: ${response.status}`);
        catalog = await response.json();
      } catch (error) {
        console.warn(error);
      }

      for (const { id, handle } of judges) {
        const verified = catalog?.verified?.[id];
        if (verified?.handle === handle && Array.isArray(verified?.problems)) addLinks(id, verified.problems);
      }
      if (!links.size) {
        byId("problem-status").textContent = "No linked problems are available.";
        return;
      }

      const other = "Other topics";
      const groups = new Map();
      for (const { id, platform, title, url, topic: verifiedTopic } of links.values()) {
        const topic = verifiedTopic || catalog?.[platform]?.[id] || other;
        const prefix = `${id} · `;
        const name = title.startsWith(prefix) ? title.slice(prefix.length) : title;
        if (!groups.has(topic)) groups.set(topic, []);
        groups.get(topic).push({ name, url });
      }

      const topics = Array.from(groups.keys())
        .filter((topic) => topic !== other)
        .sort();
      if (groups.has(other)) topics.push(other);
      for (const topic of topics) {
        const group = element("div", "coding-topic");
        const list = element("ul");
        for (const { name, url } of groups.get(topic).sort((a, b) => a.name.localeCompare(b.name))) {
          const item = element("li");
          const link = element("a", "", name);
          link.href = url;
          item.append(link);
          list.append(item);
        }
        group.append(element("h3", "", topic), list);
        topicList.append(group);
      }
      byId("problem-status").hidden = true;
    });
  }

  async function init() {
    try {
      const response = await fetch(dashboard.dataset.source);
      if (!response.ok) throw new Error(`Snapshot request failed: ${response.status}`);
      const data = await response.json();
      const mainJudges = new Set(["codechef", "uva", "leetcode"]);
      platforms = data.platforms.filter((p) => mainJudges.has(p.id) || p.handle || Number.isInteger(p.count));
      overview();
      byId("status").hidden = true;
      byId("content").hidden = false;
      contestRatings();
      problemsByTopic();
    } catch (error) {
      console.error(error);
      byId("status").textContent = "Problem-solving data is temporarily unavailable. Please check back later.";
    }
  }
  init();
})();
