"""Build a public, static snapshot of unique accepted online-judge problems."""

import argparse
import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote, unquote, urljoin

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
CONFIG = ROOT / "_data/competitive_profiles.json"
OUTPUT = ROOT / "assets/data/competitive-programming.json"
SESSION = requests.Session()
SESSION.headers.update({"User-Agent": "CompetitiveProgrammingPortfolio/1.0"})
PROFILE_URLS = {
    "codeforces": "https://codeforces.com/profile/{}",
    "codechef": "https://www.codechef.com/users/{}",
    "cses": "https://cses.fi/problemset/user/{}/",
    "uva": "https://uhunt.onlinejudge.org/id/{}",
    "leetcode": "https://leetcode.com/u/{}/",
    "geeksforgeeks": "https://www.geeksforgeeks.org/profile/{}",
    "atcoder": "https://atcoder.jp/users/{}",
    "spoj": "https://www.spoj.com/users/{}/",
    "hackerrank": "https://www.hackerrank.com/profile/{}",
}


def get(url, **kwargs):
    response = SESSION.get(url, timeout=30, **kwargs)
    response.raise_for_status()
    return response


def timestamp(seconds):
    return datetime.fromtimestamp(int(seconds), timezone.utc).strftime("%Y-%m-%d")


def today():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def problem(key, title, url=None, solved_at=None, **extra):
    return {"id": str(key), "title": title, "url": url, "solved_at": solved_at, **extra}


def unique(rows):
    """Keep one row per judge problem ID, using its earliest known acceptance."""
    result = {}
    for row in rows:
        key = row["id"]
        date = row.get("solved_at")
        if key not in result or (date and (not result[key].get("solved_at") or date < result[key]["solved_at"])):
            result[key] = row
    return sorted(result.values(), key=lambda row: (row.get("solved_at") or "", row["id"]), reverse=True)


def contest_rating(key, name, date, rating, rank, url):
    return {"id": str(key), "name": name, "date": date, "rating": float(rating), "rank": int(rank) if rank is not None and str(rank).isdigit() else None, "url": url}


def rating_series(name, points):
    return {"name": name, "points": sorted(points, key=lambda row: (row["date"], row["id"]))}


def codeforces_rating_series(entries):
    return [rating_series("Codeforces", [
        contest_rating(row["contestId"], row["contestName"], timestamp(row["ratingUpdateTimeSeconds"]),
                       row["newRating"], row["rank"], f"https://codeforces.com/contest/{row['contestId']}")
        for row in entries
    ])]


def codechef_rating_series(entries):
    return [rating_series("CodeChef", [
        contest_rating(row["code"], row["name"], row["end_date"][:10], row["rating"],
                       row["rank"], f"https://www.codechef.com/{row['code']}")
        for row in entries if row.get("rating") is not None
    ])]


def hackerrank_rating_series(categories):
    return [
        rating_series(f"HackerRank · {category['category']}", [
            contest_rating(row["contest_slug"], row["contest_name"], row["date"][:10], row["rating"],
                           row["rank"], f"https://www.hackerrank.com/{row['contest_slug']}")
            for row in category["events"] if row.get("rating") is not None
        ])
        for category in categories
    ]


def atcoder_rating_series(entries):
    return [rating_series("AtCoder", [
        contest_rating(row["ContestScreenName"], row["ContestName"], row["EndTime"][:10], row["NewRating"],
                       row["Place"], f"https://atcoder.jp/contests/{row['ContestScreenName'].split('.')[0]}")
        for row in entries if row["IsRated"]
    ])]


def codeforces(handle):
    def api(method, **params):
        payload = get(f"https://codeforces.com/api/{method}", params=params).json()
        if payload.get("status") != "OK":
            raise ValueError(payload.get("comment", "Codeforces API failed"))
        return payload["result"]

    rows = []
    start = 1
    while True:
        submissions = api("user.status", handle=handle, **{"from": start, "count": 1000})
        for submission in submissions:
            task = submission["problem"]
            if submission.get("verdict") != "OK":
                continue
            contest = task.get("contestId")
            index = task["index"]
            key = f"{contest}:{index}" if contest else f"{task.get('problemsetName', '')}:{task['name']}:{index}"
            url = None
            if contest:
                section = "gym" if contest >= 100000 else "contest"
                url = f"https://codeforces.com/{section}/{contest}/problem/{index}"
            rows.append(problem(key, task["name"], url, timestamp(submission["creationTimeSeconds"]), rating=task.get("rating"), tags=task.get("tags", [])))
        time.sleep(2.1)  # Codeforces permits one API request every two seconds.
        if len(submissions) < 1000:
            break
        start += len(submissions)
    rows = unique(rows)
    result = {"count": len(rows), "problems": rows, "history": True}
    try:
        user = api("user.info", handles=handle)[0]
        result.update(rating=user.get("rating"), max_rating=user.get("maxRating"), rank=user.get("rank"))
    except (requests.RequestException, ValueError, KeyError, IndexError) as error:
        print(f"Codeforces rating unavailable: {error}")
    time.sleep(2.1)
    try:
        result["rating_series"] = codeforces_rating_series(api("user.rating", handle=handle))
    except (requests.RequestException, ValueError, TypeError, KeyError) as error:
        print(f"Codeforces contest history unavailable: {error}")
    return result


def codechef(handle):
    html = get(PROFILE_URLS["codechef"].format(quote(handle))).text
    soup = BeautifulSoup(html, "html.parser")
    section = soup.select_one(".problems-solved")
    if section is None:
        raise ValueError("CodeChef solved-problem section unavailable")
    count = re.search(r"Total Problems Solved\s*:\s*([\d,]+)", section.get_text(" ", strip=True), re.I)
    if count is None:
        raise ValueError("CodeChef solved-problem count unavailable")
    rows = []
    for link in section.select('a[href*="/problems/"]'):
        match = re.search(r"/problems/([\w-]+)", link["href"])
        if match:
            key = match.group(1)
            rows.append(problem(key, link.get_text(strip=True) or key, f"https://www.codechef.com/problems/{key}"))
    # Current CodeChef profiles often list contest problem titles without URLs.
    if not rows:
        for group in section.select("div.content"):
            heading = group.find("h5")
            context = heading.get_text(" ", strip=True) if heading else ""
            for label in group.select("p span[style]"):
                title = label.get_text(" ", strip=True)
                if title:
                    rows.append(problem(title.casefold(), title, tags=[context] if context else []))
    result = {"count": int(count.group(1).replace(",", "")), "problems": unique(rows), "history": False}
    rating = soup.select_one(".rating-number")
    if rating and rating.get_text(strip=True).isdigit():
        result["rating"] = int(rating.get_text(strip=True))
    try:
        match = re.search(r"\b(?:var|let|const)\s+all_rating\s*=\s*(\[.*?\])\s*;", html, re.S)
        if match:
            result["rating_series"] = codechef_rating_series(json.loads(match.group(1)))
    except (ValueError, TypeError, KeyError) as error:
        print(f"CodeChef contest history unavailable: {error}")
    return result


def uva(handle):
    base = "https://uhunt.onlinejudge.org/api"
    uid = int(handle) if handle.isdigit() else int(get(f"{base}/uname2uid/{quote(handle)}").json())
    if uid <= 0:
        raise ValueError("UVa username not found")
    user = get(f"{base}/subs-user/{uid}").json()
    catalog = {row[0]: (row[1], row[2]) for row in get(f"{base}/p").json()}
    rows = []
    for submission in user["subs"]:
        if submission[2] != 90:
            continue
        pid = submission[1]
        number, title = catalog.get(pid, (None, f"Problem {pid}"))
        url = f"https://onlinejudge.org/external/{number // 100}/{number}.pdf" if number else None
        rows.append(problem(pid, f"{number} · {title}" if number else title, url, timestamp(submission[4])))
    rows = unique(rows)
    return {"count": len(rows), "problems": rows, "history": True, "url": PROFILE_URLS["uva"].format(uid)}


def uva_author_url(user_id):
    return f"https://onlinejudge.org/index.php?option=com_onlinejudge&Itemid=20&page=show_authorstats&userid={int(user_id)}"


def uva_author_stats(handle, url, known_problems):
    soup = BeautifulSoup(get(url).content, "html.parser")
    user = next(
        (heading for heading in soup.select(".contentheading") if heading.get_text(" ", strip=True).casefold().endswith(f"({handle.casefold()})")),
        None,
    )
    if user is None:
        raise ValueError("UVa author page does not match the configured handle")

    solved_label = soup.find("td", string=re.compile(r"^\s*PROBLEMS SOLVED\s*$", re.I))
    if solved_label is None:
        raise ValueError("UVa author statistics are unavailable")
    labels = solved_label.find_parent("tr")
    values = labels.find_previous_sibling("tr")
    if values is None:
        raise ValueError("UVa author statistics totals are unavailable")
    stats = dict(zip(
        (cell.get_text(" ", strip=True).upper() for cell in labels.find_all("td", recursive=False)),
        (int(cell.get_text(strip=True).replace(",", "")) for cell in values.find_all("td", recursive=False)[:3]),
    ))
    count = stats["PROBLEMS SOLVED"]
    known_titles = {row["url"]: row["title"] for row in known_problems if row.get("url")}
    rows = []
    if count:
        header = next(
            tr for tr in soup.find_all("tr")
            if [cell.get_text(strip=True) for cell in tr.find_all("th", recursive=False)]
            == ["Problem", "Ranking", "Submission", "Date", "Run time"]
        )
        for tr in header.find_parent("table").select("tr.sectiontableentry1, tr.sectiontableentry2"):
            cells = tr.find_all("td", recursive=False)
            task = cells[0].find("a", href=True)
            number = int(task.get_text(strip=True))
            accepted = datetime.strptime(cells[3].get_text(strip=True), "%Y-%m-%d %H:%M:%S").date().isoformat()
            problem_url = f"https://onlinejudge.org/external/{number // 100}/{number}.pdf"
            title = known_titles.get(problem_url)
            if not title:
                title = f"Problem {number}"
                try:
                    page = BeautifulSoup(get(urljoin(url, task["href"])).content, "html.parser")
                    heading = page.find("h3", string=re.compile(rf"^\s*{number}\s*-"))
                    if heading:
                        title = f"{number} · {heading.get_text(' ', strip=True).split('-', 1)[1].strip()}"
                except requests.RequestException as error:
                    print(f"UVa problem {number} title unavailable: {error}")
            rows.append(problem(number, title, problem_url, accepted))
    rows = unique(rows)
    if len(rows) != count:
        raise ValueError("UVa author page solved records do not match the reported total")
    return {
        "count": count,
        "problems": rows,
        "history": True,
        "scope": f"{stats['SUBMISSIONS']:,} submissions · {stats['PROBLEMS TRIED']:,} problems tried",
    }


def atcoder(handle):
    base = "https://kenkoooo.com/atcoder"
    catalog = {row["id"]: row for row in get(f"{base}/resources/problems.json").json()}
    rows = []
    cursor = 0
    while True:
        batch = get(f"{base}/atcoder-api/v3/user/submissions", params={"user": handle, "from_second": cursor}).json()
        if not batch:
            break
        for submission in batch:
            if submission["result"] != "AC":
                continue
            key = submission["problem_id"]
            title = catalog.get(key, {}).get("title") or key
            rows.append(problem(key, title, f"https://atcoder.jp/contests/{submission['contest_id']}/tasks/{key}", timestamp(submission["epoch_second"])))
        last_second = max(row["epoch_second"] for row in batch)
        if last_second <= cursor:
            raise ValueError("AtCoder submission pagination did not advance")
        if len(batch) < 500:
            break
        cursor = last_second  # Include the boundary second to avoid dropping submissions.
        time.sleep(1)
    rows = unique(rows)
    result = {"count": len(rows), "problems": rows, "history": True}
    try:
        url = f"https://atcoder.jp/users/{quote(handle)}/history/json"
        series = atcoder_rating_series(get(url).json())
        result["rating_series"] = series
        if series[0]["points"]:
            points = series[0]["points"]
            result.update(rating=int(points[-1]["rating"]), max_rating=int(max(p["rating"] for p in points)))
    except (requests.RequestException, ValueError, TypeError, KeyError) as error:
        print(f"AtCoder contest history unavailable: {error}")
    return result


def leetcode(handle):
    query = """query portfolio($username: String!) {
      matchedUser(username: $username) { submitStatsGlobal { acSubmissionNum { difficulty count } } }
      recentAcSubmissionList(username: $username, limit: 20) { title titleSlug timestamp }
      userContestRankingHistory(username: $username) { attended rating ranking contest { title startTime } }
    }"""
    response = SESSION.post("https://leetcode.com/graphql/", json={"query": query, "variables": {"username": handle}}, headers={"Referer": PROFILE_URLS["leetcode"].format(quote(handle))}, timeout=30)
    response.raise_for_status()
    data = response.json()["data"]
    count = next(row["count"] for row in data["matchedUser"]["submitStatsGlobal"]["acSubmissionNum"] if row["difficulty"] == "All")
    rows = [problem(row["titleSlug"], row["title"], f"https://leetcode.com/problems/{row['titleSlug']}/", timestamp(row["timestamp"])) for row in (data.get("recentAcSubmissionList") or [])]
    result = {"count": count, "problems": unique(rows), "history": False}
    try:
        entries = data.get("userContestRankingHistory")
        if entries is not None:
            points = []
            for row in entries:
                if not row["attended"] or row.get("rating") is None:
                    continue
                contest = row["contest"]
                name = contest["title"]
                start = contest["startTime"]
                slug = re.sub(r"[^a-z0-9]+", "-", name.casefold()).strip("-")
                url = f"https://leetcode.com/contest/{slug}/" if re.fullmatch(r"(biweekly|weekly)-contest-\d+", slug) else None
                points.append(contest_rating(start, name, timestamp(start), row["rating"], row["ranking"], url))
            series = rating_series("LeetCode", points)
            result["rating_series"] = [series]
            if points:
                ordered = series["points"]
                result.update(rating=round(ordered[-1]["rating"]), max_rating=round(max(p["rating"] for p in ordered)))
    except (ValueError, TypeError, KeyError) as error:
        print(f"LeetCode contest history unavailable: {error}")
    return result


def geeksforgeeks(handle):
    headers = {"Origin": "https://www.geeksforgeeks.org", "Referer": PROFILE_URLS["geeksforgeeks"].format(quote(handle))}
    profile = get(
        "https://authapi.geeksforgeeks.org/api-get/user-profile-info/",
        params={"handle": handle, "article_count": "false", "redirect": "true"},
        headers=headers,
    ).json()["data"]
    response = SESSION.post(
        "https://practiceapi.geeksforgeeks.org/api/v1/user/problems/submissions/",
        json={"handle": handle, "requestType": "", "year": "", "month": ""},
        headers=headers,
        timeout=30,
    )
    response.raise_for_status()
    submissions = response.json()
    if submissions["status"] != "success":
        raise ValueError("GeeksforGeeks solved problems are unavailable")
    rows = unique([
        problem(key, entry["pname"], f"https://www.geeksforgeeks.org/problems/{quote(entry['slug'])}",
                (entry.get("user_subtime") or "")[:10] or None, tags=[difficulty])
        for difficulty, solved in submissions["result"].items()
        for key, entry in solved.items()
    ])
    count = max(int(profile["total_problems_solved"]), int(submissions["count"]), len(rows))
    result = {"count": count, "problems": rows, "history": len(rows) == count and all(row["solved_at"] for row in rows)}
    if profile.get("score") is not None:
        result["scope"] = f"Coding score {int(profile['score']):,}"
    return result


def hackerrank(handle):
    soup = BeautifulSoup(get(PROFILE_URLS["hackerrank"].format(quote(handle))).text, "html.parser")
    initial = soup.select_one("script#initialData")
    if not initial or not initial.string:
        raise ValueError("HackerRank profile data unavailable")
    data = json.loads(unquote(initial.string.strip()))
    profiles = data["community"]["viewProfiles"]
    badges = profiles[handle]["badges"]
    badge = next(row for row in badges if row["badge_type"] == "problem-solving")
    result = {"count": badge["solved"], "problems": [], "history": False, "scope": "Problem Solving badge"}
    try:
        url = f"https://www.hackerrank.com/rest/hackers/{quote(handle)}/rating_histories_elo"
        result["rating_series"] = hackerrank_rating_series(get(url).json()["models"])
    except (requests.RequestException, ValueError, TypeError, KeyError) as error:
        print(f"HackerRank contest history unavailable: {error}")
    return result


def manual(profile):
    rows = unique(profile.get("problems", []))
    count = profile.get("solved_count")
    if count is None and rows:
        count = len(rows)
    if count is None:
        return None
    if isinstance(count, bool) or not isinstance(count, int) or count < len(rows):
        raise ValueError(f"Invalid manual count for {profile['name']}")
    partial = bool(profile.get("partial"))
    has_history = not partial and len(rows) == count and all(row.get("solved_at") for row in rows)
    return {
        "count": count, "problems": rows, "history": has_history, "partial": partial,
        "scope": profile.get("scope"), "status": "manual", "updated_at": profile.get("as_of")
    }


ADAPTERS = {"codeforces": codeforces, "codechef": codechef, "uva": uva, "atcoder": atcoder, "leetcode": leetcode, "geeksforgeeks": geeksforgeeks, "hackerrank": hackerrank}


def snapshot(profile, previous, offline=False):
    judge = profile["id"]
    handle = str(profile.get("handle") or "").strip()
    url_template = PROFILE_URLS.get(judge)
    author_id = profile.get("user_id") if judge == "uva" else None
    author_url = uva_author_url(author_id) if author_id is not None else None
    url = profile.get("url") or author_url or (url_template.format(quote(handle)) if handle and url_template and (judge not in {"uva", "cses"} or handle.isdigit()) else None)
    base = {"id": judge, "name": profile["name"], "handle": handle, "url": url, "count": None, "problems": [], "history": False}
    fallback = manual(profile)
    if not handle:
        return {**base, **(fallback or {"status": "unconfigured"})}
    if judge not in ADAPTERS:
        return {**base, **(fallback or {"status": "manual_required"})}
    if offline:
        return {**base, **(fallback or {"status": "unavailable"})}
    try:
        if author_url:
            known = profile.get("problems", [])
            if previous and previous.get("handle") == handle:
                known = [*previous.get("problems", []), *known]
            data = uva_author_stats(handle, author_url, known)
        else:
            data = ADAPTERS[judge](handle)
        if data["count"] < len(data["problems"]):
            raise ValueError("Problem list exceeds total")
        if "rating_series" not in data and previous and previous.get("handle") == handle and "rating_series" in previous:
            data["rating_series"] = previous["rating_series"]
        return {**base, **data, "status": "fresh", "updated_at": today()}
    except (requests.RequestException, ValueError, TypeError, KeyError, IndexError, StopIteration) as error:
        print(f"{profile['name']} sync failed: {error}")
        if previous and previous.get("handle") == handle and previous.get("count") is not None:
            return {**base, **previous, "url": author_url or previous.get("url"), "name": profile["name"], "status": "stale"}
        if fallback:
            return {**base, **fallback}
        return {**base, "status": "unavailable"}


def read_previous(path):
    if path and path.is_file():
        try:
            return {row["id"]: row for row in json.loads(path.read_text())["platforms"]}
        except (ValueError, TypeError, KeyError) as error:
            print(f"Ignoring invalid previous snapshot {path}: {error}")
    return {}


def record_count_history(current, previous):
    """Remember one observed solved total per UTC day without inventing history."""
    counts = {}
    if previous and previous.get("handle") == current.get("handle"):
        for point in previous.get("count_history", []):
            counts[point["date"]] = point["count"]
        if previous.get("count") is not None and previous.get("updated_at"):
            counts[previous["updated_at"][:10]] = previous["count"]
    if current.get("status") == "manual" and not current.get("updated_at"):
        same_count = previous and previous.get("handle") == current.get("handle") and previous.get("count") == current["count"]
        current["updated_at"] = (previous.get("updated_at") if same_count else None) or today()
    if current.get("count") is not None and current.get("updated_at"):
        counts[current["updated_at"][:10]] = current["count"]
    return {**current, "count_history": [{"date": day, "count": count} for day, count in sorted(counts.items())]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--previous", type=Path)
    parser.add_argument("--offline", action="store_true", help="Build using explicitly configured manual records only.")
    args = parser.parse_args()
    previous = read_previous(OUTPUT)
    for judge, candidate in read_previous(args.previous).items():
        existing = previous.get(judge, {})
        if (candidate.get("updated_at") or "") >= (existing.get("updated_at") or ""):
            previous[judge] = candidate
    profiles = json.loads(CONFIG.read_text())
    data = {"platforms": []}
    for profile in profiles:
        last = previous.get(profile["id"])
        current = snapshot(profile, last, args.offline)
        data["platforms"].append(record_count_history(current, last))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
