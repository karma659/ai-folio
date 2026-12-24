# Competitive programming dashboard

The `coding` navigation page reads the static JSON snapshot at `assets/data/competitive-programming.json`. The existing site deployment workflow refreshes it from publicly available judge data daily and on deployment. It reuses the last published per-platform count and problem list when a source fails.

The progress chart has two views. Dated solves uses timestamped accepted-problem records, including individually confirmed records for partial manual histories. Recorded totals uses each platform's observed solved count and retains one count per date across deployments, including judges whose public profiles do not expose submission dates. The recorded-total history begins with the first known observation.

Contest ratings are displayed together on a time-based line chart, with the original judge ratings, contest dates, rank, and links to contest pages. The chart retrieves Codeforces, CodeChef, HackerRank (by category), and AtCoder rated-contest histories. Each series retains its last known history if its rating endpoint temporarily fails. StopStalk's separate activity-based score requires complete attempted and accepted submission data; these public histories provide the original contest ratings instead.

Configure public handles in `_data/competitive_profiles.json`. Codeforces, CodeChef and HackerRank are populated. The supported automatic sources are Codeforces, CodeChef, UVa/uHunt, AtCoder Problems, LeetCode and HackerRank (Problem Solving badge). CodeChef/LeetCode may report a complete count with a partial problem list. CSES requires login to see solved statistics and SPOJ blocks anonymous automated requests, so these platforms support manual records.

For any additional judge or private profile, add an entry with `id`, `name`, and optional `handle`, `url`, `solved_count`, `as_of` (YYYY-MM-DD), and `problems`. A problem record has a unique `id`, `title`, and optional `url`, `solved_at`, `rating`, and `tags`. A provided count must be an integer at least as large as the list. Use only verified accepted problems. Set `partial: true` if the recorded count is a confirmed minimum, and optionally use `scope` to describe its source. Manual data can also be the fallback for supported automatic sources. Do not enter passwords, API tokens, or private credentials.

Example manual record (illustrative only):

```json
{
  "id": "cses",
  "name": "CSES",
  "handle": "12345",
  "solved_count": 1,
  "as_of": "2026-01-01",
  "problems": [{ "id": "1068", "title": "Weird Algorithm", "url": "https://cses.fi/problemset/task/1068" }]
}
```

To regenerate the local snapshot, run `python -m pip install requests beautifulsoup4` followed by `python .github/scripts/competitive_stats.py`. The `--previous` option accepts a prior snapshot for stale data fallback. The `--offline` option generates a snapshot using manual records; it is intended for testing.
