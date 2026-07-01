const CLOUD_ID = "1f9d6e41-cc9a-435f-8028-e85a57e97752";
const BASE_URL = `https://api.atlassian.com/ex/jira/${CLOUD_ID}/rest/api/3`;

function authHeader() {
  const email = process.env.ATLASSIAN_EMAIL;
  const token = process.env.ATLASSIAN_API_TOKEN;
  if (!email || !token) throw new Error("ATLASSIAN_EMAIL or ATLASSIAN_API_TOKEN not configured");
  return `Basic ${Buffer.from(`${email}:${token}`).toString("base64")}`;
}

export type JiraIssue = {
  id: string;
  key: string;
  fields: {
    summary: string;
    description: string | null;
    status: { name: string; statusCategory: { key: string; colorName: string } };
    issuetype: { name: string; iconUrl: string };
    priority: { name: string; id: string } | null;
    assignee: { accountId: string; displayName: string; avatarUrls: { "32x32": string } } | null;
    reporter?: { accountId: string; displayName: string } | null;
    created: string;
    updated: string;
    labels: string[];
    customfield_10371?: string | null;
    customfield_10372?: string | null;
    customfield_10383?: string | null;
    customfield_10376?: number | null;
    customfield_10452?: string | null;
    customfield_10453?: number | null;
    customfield_10454?: number | null;
    customfield_10377?: string | null;
    customfield_10381?: string | null;
    customfield_10382?: string | null;
    customfield_10384?: string | null;
    duedate?: string | null;
  };
};

const DEFAULT_SEARCH_FIELDS = [
  "summary","description","status","issuetype","priority","assignee",
  "created","updated","labels","duedate",
] as const;

function adfToText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const n = node as { type?: string; text?: string; content?: unknown[] };
  if (n.text) return n.text;
  if (Array.isArray(n.content)) return n.content.map(adfToText).join(" ").trim();
  return "";
}

export async function searchIssues(jql: string, maxResults = 100, fields: readonly string[] = DEFAULT_SEARCH_FIELDS): Promise<JiraIssue[]> {
  const res = await fetch(`${BASE_URL}/search/jql`, {
    method: "POST",
    headers: { Authorization: authHeader(), Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ jql, maxResults, fields }),
  });
  if (!res.ok) { const text = await res.text(); console.error("Jira search error", res.status, text); throw new Error(`Jira search failed (${res.status})`); }
  const data = (await res.json()) as { issues?: JiraIssue[] };
  return (data.issues ?? []).map((issue) => {
    const desc = issue.fields.description;
    if (desc && typeof desc === "object") issue.fields.description = adfToText(desc);
    return issue;
  });
}

export function getIssueUrl(key: string) { return `https://bpmproject.atlassian.net/browse/${key}`; }

export async function searchOpenIssuesWithSuggestions(): Promise<JiraIssue[]> {
  return searchIssues(`project = CMV AND status = Open ORDER BY updated DESC`, 100, [
    ...DEFAULT_SEARCH_FIELDS,
    "customfield_10371","customfield_10372","customfield_10383","customfield_10376",
    "customfield_10452","customfield_10453","customfield_10377","customfield_10381",
    "customfield_10382","customfield_10384",
  ]);
}

export type JiraComment = { id: string; author: { accountId: string; displayName: string; avatarUrls?: { "32x32"?: string } } | null; body: unknown; bodyText?: string; created: string; updated: string };

export async function fetchIssueComments(key: string): Promise<JiraComment[]> {
  const res = await fetch(`${BASE_URL}/issue/${key}/comment?orderBy=-created&maxResults=20`, {
    headers: { Authorization: authHeader(), Accept: "application/json" },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { comments?: JiraComment[] };
  return (data.comments ?? []).map((c) => ({ ...c, bodyText: adfToText(c.body) }));
}

export async function fetchIssueDetail(key: string) {
  const res = await fetch(`${BASE_URL}/issue/${key}?expand=changelog&fields=summary,status,issuetype,assignee,reporter,updated,priority,description`, {
    headers: { Authorization: authHeader(), Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Jira issue fetch failed (${res.status})`);
  const data = (await res.json()) as any;
  const comments = await fetchIssueComments(key);
  return {
    id: data.id, key: data.key, summary: data.fields.summary,
    status: data.fields.status?.name ?? "", issuetype: data.fields.issuetype?.name ?? "",
    assignee: data.fields.assignee, reporter: data.fields.reporter,
    updated: data.fields.updated, priority: data.fields.priority?.name ?? null,
    descriptionText: adfToText(data.fields.description),
    histories: ((data.changelog?.histories ?? []) as any[]).sort((a: any, b: any) => new Date(b.created).getTime() - new Date(a.created).getTime()),
    comments,
  };
}
