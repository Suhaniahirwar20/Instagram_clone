export type Section =
  | "Overview"
  | "Users"
  | "Posts"
  | "Stories"
  | "Comments"
  | "Subscriptions"
  | "Reports"
  | "Scheduled posts"
  | "Audit logs";

export interface OverviewData {
  users: number;
  activeUsers: number;
  posts: number;
  stories: number;
  subscriptions: number;
  activeSubscriptions: number;
  reports: number;
  totalReports?: number;
  totalInteractions?: number;
  engagementRate: number;
  updatedAt?: string;
}

export interface PaginationState {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export const SECTION_ENDPOINTS: Record<Exclude<Section, "Overview">, string> = {
  Users: "/admin/users",
  Posts: "/admin/posts",
  Stories: "/admin/stories",
  Comments: "/admin/comments",
  Subscriptions: "/admin/subscriptions",
  Reports: "/admin/reports",
  "Scheduled posts": "/admin/scheduled-posts",
  "Audit logs": "/admin/audit-logs",
};

export const SECTION_SORT_OPTIONS: Record<Exclude<Section, "Overview">, { value: string; label: string }[]> = {
  Users: [
    { value: "createdAt", label: "Date joined" },
    { value: "updatedAt", label: "Last active" },
    { value: "username", label: "Username" },
    { value: "email", label: "Email" },
  ],
  Posts: [
    { value: "createdAt", label: "Date posted" },
    { value: "likesCount", label: "Likes" },
    { value: "commentsCount", label: "Comments" },
  ],
  Stories: [
    { value: "createdAt", label: "Date created" },
    { value: "expiresAt", label: "Expiry time" },
  ],
  Comments: [{ value: "createdAt", label: "Date posted" }],
  Subscriptions: [
    { value: "createdAt", label: "Date created" },
    { value: "postsUsed", label: "Posts used" },
    { value: "plan", label: "Plan tier" },
  ],
  Reports: [
    { value: "createdAt", label: "Date reported" },
    { value: "status", label: "Status" },
    { value: "targetType", label: "Target type" },
  ],
  "Scheduled posts": [
    { value: "scheduledAt", label: "Scheduled time" },
    { value: "createdAt", label: "Date created" },
  ],
  "Audit logs": [
    { value: "createdAt", label: "Timestamp" },
    { value: "action", label: "Action" },
    { value: "entity", label: "Entity" },
  ],
};