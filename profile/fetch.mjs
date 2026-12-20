import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const CONFIG_PATH = resolve(__dirname, 'config.json');
const OUTPUT_PATH = resolve(__dirname, 'data', 'github.json');

const QUERY = `
query ProfileData($login: String!) {
  user(login: $login) {
    login
    name
    followers {
      totalCount
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
            weekday
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: UPDATED_AT, direction: DESC }) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

function computeStreaks(days) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let longest = { count: 0, start: null, end: null, dates: [] };
  let run = [];

  for (const day of sorted) {
    if (day.count > 0) {
      run.push(day.date);
      if (run.length > longest.count) {
        longest = {
          count: run.length,
          start: run[0],
          end: run[run.length - 1],
          dates: [...run],
        };
      }
    } else {
      run = [];
    }
  }

  // Current streak: walk backwards from the last day (allow today to be 0 if yesterday had activity)
  let current = { count: 0, start: null, end: null, dates: [] };
  let endIdx = sorted.length - 1;
  if (endIdx >= 0 && sorted[endIdx].count === 0) {
    endIdx -= 1;
  }
  const currentDates = [];
  for (let i = endIdx; i >= 0; i -= 1) {
    if (sorted[i].count > 0) {
      currentDates.push(sorted[i].date);
    } else {
      break;
    }
  }
  if (currentDates.length > 0) {
    currentDates.reverse();
    current = {
      count: currentDates.length,
      start: currentDates[0],
      end: currentDates[currentDates.length - 1],
      dates: currentDates,
    };
  }

  return { current, longest };
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('GITHUB_TOKEN is not set — skipping live GitHub GraphQL fetch. Existing data (or sample fallback) will be used.');
    process.exit(0);
  }

  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  const username = config.username;
  if (!username) {
    throw new Error('Missing "username" in profile/config.json');
  }

  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${username}-profile-cards`,
    },
    body: JSON.stringify({ query: QUERY, variables: { login: username } }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub GraphQL request failed (${response.status}): ${body}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }

  const user = payload.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found.`);
  }

  const cc = user.contributionsCollection;
  const repoNodes = user.repositories.nodes ?? [];

  let stars = 0;
  const langBytes = new Map();
  const langColors = new Map();

  for (const repo of repoNodes) {
    stars += repo.stargazerCount ?? 0;
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name || !edge.size) continue;
      langBytes.set(name, (langBytes.get(name) ?? 0) + edge.size);
      if (edge.node.color && !langColors.has(name)) {
        langColors.set(name, edge.node.color);
      }
    }
  }

  const totalLangBytes = [...langBytes.values()].reduce((a, b) => a + b, 0);
  const languages = [...langBytes.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, bytes]) => ({
      name,
      bytes,
      color: langColors.get(name) ?? null,
      percentage: totalLangBytes > 0 ? Number(((bytes / totalLangBytes) * 100).toFixed(2)) : 0,
    }));

  const weeks = (cc.contributionCalendar.weeks ?? []).map((week) =>
    (week.contributionDays ?? []).map((day) => ({
      date: day.date,
      count: day.contributionCount,
      level: LEVEL_MAP[day.contributionLevel] ?? 0,
      weekday: day.weekday,
    })),
  );

  const flatDays = weeks.flat();
  const streaks = computeStreaks(flatDays);

  const data = {
    isSample: false,
    fetchedAt: new Date().toISOString(),
    username: user.login,
    stats: {
      commits: (cc.totalCommitContributions ?? 0) + (cc.restrictedContributionsCount ?? 0),
      prs: user.pullRequests?.totalCount ?? cc.totalPullRequestContributions ?? 0,
      issues: user.issues?.totalCount ?? cc.totalIssueContributions ?? 0,
      stars,
      repos: user.repositories.totalCount ?? repoNodes.length,
      followers: user.followers?.totalCount ?? 0,
    },
    languages,
    calendar: {
      total: cc.contributionCalendar.totalContributions ?? 0,
      weeks,
      streaks,
    },
  };

  await mkdir(resolve(ROOT, 'profile', 'data'), { recursive: true });
  await writeFile(OUTPUT_PATH, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data for ${user.login} to profile/data/github.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
