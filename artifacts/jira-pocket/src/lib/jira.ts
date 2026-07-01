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
    customfield_10384?: string | null;
    duedate?: string | null;
  };
};

export function getIssueUrl(key: string) {
  return `https://bpmproject.atlassian.net/browse/${key}`;
}
