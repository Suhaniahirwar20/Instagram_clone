"use client";

import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Shield,
  SlidersHorizontal,
} from "lucide-react";
import { useLocale } from "next-intl";
import { PaginationState, Section, SECTION_SORT_OPTIONS } from "./types";

interface Props {
  section: Exclude<Section, "Overview">;
  rows: any[];
  statusCounts?: Record<string, number>;
  loading: boolean;
  errorMsg: string;
  pagination: PaginationState;
  query: string;
  statusFilter: string;
  extraFilter: string;
  thirdFilter: string;
  fourthFilter: string;
  startDate: string;
  endDate: string;
  sortBy: string;
  sortDir: "asc" | "desc";
  onQueryChange: (val: string) => void;
  onStatusChange: (val: string) => void;
  onExtraChange: (val: string) => void;
  onThirdChange: (val: string) => void;
  onFourthChange: (val: string) => void;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  onSortByChange: (val: string) => void;
  onToggleSortDir: () => void;
  onPageChange: (page: number) => void;
  onResetFilters: () => void;
  onOpenModal: (mode: "create" | "edit" | "delete", row?: any) => void;
  t: {
    (key: string, values?: Record<string, string | number>): string;
    has?: (key: string) => boolean;
  };
}

const formatDate = (value?: string, locale: string = "en") => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const getInitials = (name?: string) => {
  if (!name) return "U";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
};

const getStatusBadgeClasses = (status: string) => {
  const key = status.toLowerCase().replaceAll(" ", "-");
  switch (key) {
    case "suspended":
    case "hidden":
    case "pending":
    case "reported":
      return {
        pill: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
        dot: "bg-amber-500",
      };
    case "banned":
    case "dismissed":
    case "cancelled":
    case "expired":
    case "failed":
      return {
        pill: "bg-[#ff3040]/10 text-[#ff3040]",
        dot: "bg-[#ff3040]",
      };
    case "followers-only":
    case "scheduled":
    case "resolved":
      return {
        pill: "bg-[#0095f6]/10 text-[#0095f6]",
        dot: "bg-[#0095f6]",
      };
    case "reviewed":
    case "pro":
    case "business":
    case "update":
      return {
        pill: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
        dot: "bg-purple-500",
      };
    default:
      return {
        pill: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        dot: "bg-emerald-500",
      };
  }
};

const controlClass =
  "h-8 px-2.5 rounded-lg border border-ig-border bg-ig-bg text-ig-text text-[11px] outline-none focus:border-[#0095f6] transition-colors";

export default function AdminDataTable({
  section,
  rows,
  statusCounts,
  loading,
  errorMsg,
  pagination,
  query,
  statusFilter,
  extraFilter,
  thirdFilter,
  fourthFilter,
  startDate,
  endDate,
  sortBy,
  sortDir,
  onQueryChange,
  onStatusChange,
  onExtraChange,
  onThirdChange,
  onFourthChange,
  onStartDateChange,
  onEndDateChange,
  onSortByChange,
  onToggleSortDir,
  onPageChange,
  onResetFilters,
  onOpenModal,
  t,
}: Props) {
  const locale = useLocale();
  const translateLabel = (label: string) =>
    t.has ? (t.has(label) ? t(label) : label) : t(label);

  const canCreate = section === "Users" || section === "Subscriptions";
  const canEdit = [
    "Users",
    "Posts",
    "Stories",
    "Comments",
    "Subscriptions",
    "Reports",
  ].includes(section);

  const canDelete = !["Audit logs", "Subscriptions"].includes(section);

  return (
    <>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-medium text-ig-muted">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {t("Manage your community")}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ig-text mt-1.5 mb-1">
            {t(section)}
          </h1>
          <p className="text-xs text-ig-muted">
            {section === "Audit logs"
              ? t("auditLogsDescription")
              : t("manageSectionDescription", { section: t(section) })}
          </p>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            type="button"
            onClick={onResetFilters}
            className="h-9 px-3 rounded-lg border border-ig-border bg-ig-surface hover:bg-ig-hover text-ig-text text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <SlidersHorizontal size={14} className="text-ig-muted" />
            {t("Reset filters")}
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={() => onOpenModal("create", null)}
              className="h-9 px-3.5 rounded-lg bg-[#0095f6] hover:bg-[#1877f2] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus size={15} />
              {section === "Users" ? t("Add user") : t("Subscriptions")}
            </button>
          )}
        </div>
      </div>

      {section === "Scheduled posts" && statusCounts && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          {[
            {
              key: "scheduled",
              label: "Scheduled",
              color: "text-[#0095f6] bg-[#0095f6]/10",
            },
            {
              key: "published",
              label: "Published",
              color: "text-emerald-600 bg-emerald-500/10",
            },
            {
              key: "cancelled",
              label: "Cancelled",
              color: "text-amber-600 bg-amber-500/10",
            },
            {
              key: "failed",
              label: "Failed",
              color: "text-[#ff3040] bg-[#ff3040]/10",
            },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() =>
                onStatusChange(statusFilter === item.key ? "" : item.key)
              }
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                statusFilter === item.key
                  ? "border-[#0095f6] bg-ig-surface"
                  : "border-ig-border bg-ig-surface hover:bg-ig-hover"
              }`}
            >
              <span className="text-[11px] font-medium text-ig-muted">
                {t(item.label)}
              </span>
              <div className="flex items-center justify-between mt-1">
                <b className="text-lg font-bold text-ig-text">
                  {statusCounts[item.key] ?? 0}
                </b>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${item.color}`}
                >
                  {t(item.label)}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Table Card */}
      <div className="bg-ig-surface border border-ig-border rounded-xl overflow-hidden">
        {/* Toolbar & Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 border-b border-ig-border">
          <div className="flex items-center gap-2 w-full sm:w-64 h-8 px-2.5 rounded-lg border border-ig-border bg-ig-bg focus-within:border-[#0095f6] transition-colors">
            <Search size={15} className="text-ig-muted shrink-0" />
            <input
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder={t("Search by keyword")}
              className="w-full bg-transparent text-xs text-ig-text placeholder:text-ig-muted outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => onStartDateChange(e.target.value)}
              aria-label={t("Start date")}
              className={controlClass}
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              aria-label={t("End date")}
              className={controlClass}
            />

            {section === "Users" && (
              <>
                <select
                  value={statusFilter}
                  onChange={(e) => onStatusChange(e.target.value)}
                  className={controlClass}
                >
                  <option value="">{t("All status")}</option>
                  <option value="active">{t("Active")}</option>
                  <option value="suspended">{t("Suspended")}</option>
                </select>
                <select
                  value={extraFilter}
                  onChange={(e) => onExtraChange(e.target.value)}
                  className={controlClass}
                >
                  <option value="">{t("All verification")}</option>
                  <option value="verified">{t("Verified")}</option>
                  <option value="unverified">{t("Unverified")}</option>
                </select>
                <select
                  value={thirdFilter}
                  onChange={(e) => onThirdChange(e.target.value)}
                  className={controlClass}
                >
                  <option value="">{t("All plans")}</option>
                  <option value="free">{t("Free")}</option>
                  <option value="bronze">{t("Bronze")}</option>
                  <option value="silver">{t("Silver")}</option>
                  <option value="gold">{t("Gold")}</option>
                </select>
                <select
                  value={fourthFilter}
                  onChange={(e) => onFourthChange(e.target.value)}
                  className={controlClass}
                >
                  <option value="">{t("Activity (All)")}</option>
                  <option value="active_30d">{t("Active (30d)")}</option>
                  <option value="inactive_30d">{t("Inactive (30d+)")}</option>
                </select>
              </>
            )}

            {section === "Posts" && (
              <>
                <select
                  value={statusFilter}
                  onChange={(e) => onStatusChange(e.target.value)}
                  className={controlClass}
                >
                  <option value="">{t("All status")}</option>
                  <option value="active">{t("Active")}</option>
                  <option value="deleted">{t("Hidden")}</option>
                </select>
                <select
                  value={extraFilter}
                  onChange={(e) => onExtraChange(e.target.value)}
                  className={controlClass}
                >
                  <option value="">{t("All visibility")}</option>
                  <option value="public">{t("Public")}</option>
                  <option value="followers">{t("Followers Only")}</option>
                  <option value="private">{t("Private")}</option>
                </select>
              </>
            )}

            {section === "Stories" && (
              <>
                <select
                  value={statusFilter}
                  onChange={(e) => onStatusChange(e.target.value)}
                  className={controlClass}
                >
                  <option value="">{t("All status")}</option>
                  <option value="active">{t("Active")}</option>
                  <option value="expired">{t("Expired")}</option>
                  <option value="deleted">{t("Hidden")}</option>
                </select>
                <select
                  value={extraFilter}
                  onChange={(e) => onExtraChange(e.target.value)}
                  className={controlClass}
                >
                  <option value="">{t("All visibility")}</option>
                  <option value="public">{t("Public")}</option>
                  <option value="followers">{t("Followers Only")}</option>
                  <option value="closeFriends">{t("Close Friends")}</option>
                </select>
              </>
            )}

            {section === "Comments" && (
              <select
                value={statusFilter}
                onChange={(e) => onStatusChange(e.target.value)}
                className={controlClass}
              >
                <option value="">{t("All status")}</option>
                <option value="visible">{t("Visible")}</option>
                <option value="reported">{t("Reported")}</option>
                <option value="deleted">{t("Hidden")}</option>
              </select>
            )}

            {section === "Subscriptions" && (
              <>
                <select
                  value={statusFilter}
                  onChange={(e) => onStatusChange(e.target.value)}
                  className={controlClass}
                >
                  <option value="">{t("All status")}</option>
                  <option value="active">{t("Active")}</option>
                  <option value="cancelled">{t("Cancelled")}</option>
                  <option value="expired">{t("Expired")}</option>
                </select>
                <select
                  value={extraFilter}
                  onChange={(e) => onExtraChange(e.target.value)}
                  className={controlClass}
                >
                  <option value="">{t("All plans")}</option>
                  <option value="free">{t("Free")}</option>
                  <option value="bronze">{t("Bronze")}</option>
                  <option value="silver">{t("Silver")}</option>
                  <option value="gold">{t("Gold")}</option>
                </select>
              </>
            )}

            {section === "Reports" && (
              <>
                <select
                  value={statusFilter}
                  onChange={(e) => onStatusChange(e.target.value)}
                  className={controlClass}
                >
                  <option value="">{t("All status")}</option>
                  <option value="pending">{t("pending")}</option>
                  <option value="reviewed">{t("reviewed")}</option>
                  <option value="resolved">{t("resolved")}</option>
                  <option value="dismissed">{t("dismissed")}</option>
                </select>
                <select
                  value={extraFilter}
                  onChange={(e) => onExtraChange(e.target.value)}
                  className={controlClass}
                >
                  <option value="">{t("All target types")}</option>
                  <option value="post">{t("Post")}</option>
                  <option value="story">{t("Story")}</option>
                  <option value="comment">{t("Comment")}</option>
                  <option value="user">{t("User")}</option>
                </select>
              </>
            )}

            {section === "Scheduled posts" && (
              <select
                value={statusFilter}
                onChange={(e) => onStatusChange(e.target.value)}
                className={controlClass}
              >
                <option value="">{t("All status")}</option>
                <option value="scheduled">{t("Scheduled")}</option>
                <option value="published">{t("Published")}</option>
                <option value="cancelled">{t("Cancelled")}</option>
                <option value="failed">{t("Failed")}</option>
              </select>
            )}

            {section === "Audit logs" && (
              <>
                <select
                  value={statusFilter}
                  onChange={(e) => onStatusChange(e.target.value)}
                  className={controlClass}
                >
                  <option value="">{t("All actions")}</option>
                  <option value="CREATE">{t("CREATE")}</option>
                  <option value="UPDATE">{t("UPDATE")}</option>
                  <option value="DELETE">{t("DELETE")}</option>
                </select>
                <select
                  value={extraFilter}
                  onChange={(e) => onExtraChange(e.target.value)}
                  className={controlClass}
                >
                  <option value="">{t("All entities")}</option>
                  <option value="User">{t("User")}</option>
                  <option value="Post">{t("Post")}</option>
                  <option value="Story">{t("Story")}</option>
                  <option value="Comment">{t("Comment")}</option>
                  <option value="Subscription">{t("Subscription")}</option>
                  <option value="Report">{t("Report")}</option>
                  <option value="ScheduledPost">{t("ScheduledPost")}</option>
                </select>
              </>
            )}

            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value)}
              aria-label={t("Sort field")}
              className={controlClass}
            >
              {SECTION_SORT_OPTIONS[section].map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {translateLabel(opt.label)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Error Banner */}
        {errorMsg && (
          <div className="mx-4 mt-3 px-3 py-2.5 rounded-lg bg-[#ff3040]/10 border border-[#ff3040]/30 text-[#ff3040] text-xs font-medium">
            {errorMsg}
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="h-9 bg-ig-bg border-b border-ig-border text-[10px] font-semibold uppercase tracking-wider text-ig-muted">
                <th className="pl-4 pr-3 min-w-[210px]">{t("NAME")}</th>
                <th className="px-3 min-w-[220px]">{t("DETAILS")}</th>
                <th className="px-3 min-w-[120px]">{t("Status")}</th>
                <th
                  onClick={onToggleSortDir}
                  className="px-3 min-w-[125px] cursor-pointer select-none hover:text-ig-text transition-colors"
                >
                  {t("DATE ADDED")} {sortDir === "desc" ? "↓" : "↑"}
                </th>
                {section !== "Audit logs" && (
                  <th className="pl-3 pr-4 min-w-[100px]">{t("Actions")}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-ig-border text-xs">
              {!loading &&
                rows.map((row) => {
                  const title =
                    section === "Users"
                      ? row.fullName || row.username
                      : section === "Posts"
                        ? row.caption || t("Untitled post")
                        : section === "Stories"
                          ? `@${row.user?.username || "user"}`
                          : section === "Comments"
                            ? row.text
                            : section === "Subscriptions"
                              ? row.userId?.fullName ||
                                row.userId?.username ||
                                "—"
                              : section === "Reports"
                                ? row.reason
                                : section === "Scheduled posts"
                                  ? row.caption || t("Untitled post")
                                  : `${translateLabel(row.action || "Unknown")} · ${translateLabel(row.entity || "Unknown")}`;

                  const subtitle =
                    section === "Users"
                      ? `${row.email} · @${row.username}${
                          row.subscription?.plan
                            ? ` · ${row.subscription.plan.toUpperCase()}`
                            : ""
                        }`
                      : section === "Posts"
                        ? `@${row.user?.username || "user"} · ${
                            row.likesCount || 0
                          } ${t("likes")} · ${row.commentsCount || 0} ${t("comments")}`
                        : section === "Stories"
                          ? `${row.privacy} · ${row.media?.length || 0} ${t("slides")}`
                          : section === "Comments"
                            ? `@${row.user?.username || "user"}`
                            : section === "Subscriptions"
                              ? `${String(row.plan || "free").toUpperCase()} · ${
                                  row.postsUsed || 0
                                } ${t("posts")}`
                              : section === "Reports"
                                ? `${translateLabel(row.targetType)} · @${
                                    row.reporter?.username || "user"
                                  }${
                                    row.target?.isDeleted
                                      ? ` · ${t("Hidden")}`
                                      : row.target?.isSuspended
                                        ? ` · ${t("Suspended")}`
                                        : ""
                                  }`
                                : section === "Scheduled posts"
                                  ? `@${row.user?.username || "user"} · ${t(
                                      "scheduledAtLabel",
                                      {
                                        date: formatDate(
                                          row.scheduledAt,
                                          locale,
                                        ),
                                      },
                                    )}${
                                      row.publishedAt
                                        ? ` · ${t("Published")} ${formatDate(row.publishedAt, locale)}`
                                        : row.lastError
                                          ? ` · ${translateLabel("Error")}: ${row.lastError}`
                                          : ""
                                    }`
                                  : `${row.adminId?.email || "admin"} · ${row.targetId}`;

                  const statusText =
                    section === "Users"
                      ? row.isSuspended
                        ? "Suspended"
                        : "Active"
                      : section === "Posts"
                        ? row.isDeleted
                          ? "Hidden"
                          : row.visibility === "public"
                            ? "Public"
                            : "Followers Only"
                        : section === "Stories"
                          ? row.isDeleted
                            ? "Hidden"
                            : new Date(row.expiresAt) > new Date()
                              ? "Active"
                              : "Expired"
                          : section === "Comments"
                            ? row.isDeleted
                              ? "Hidden"
                              : row.isReported
                                ? "Reported"
                                : "Visible"
                            : section === "Subscriptions"
                              ? row.status || "active"
                              : section === "Reports"
                                ? row.status || "pending"
                                : section === "Scheduled posts"
                                  ? row.status || "scheduled"
                                  : row.action || "Logged";

                  const badge = getStatusBadgeClasses(String(statusText));

                  return (
                    <tr
                      key={row._id}
                      onClick={() => {
                        if (section === "Reports") onOpenModal("edit", row);
                      }}
                      className={`h-15 hover:bg-ig-hover/60 transition-colors ${
                        section === "Reports" ? "cursor-pointer" : ""
                      }`}
                    >
                      <td className="pl-4 pr-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] text-white text-[10px] font-bold grid place-items-center shrink-0">
                            {getInitials(title)}
                          </span>
                          <div className="grid gap-0.5 max-w-[200px]">
                            <b className="text-xs font-semibold text-ig-text truncate flex items-center gap-1">
                              <span className="truncate">{title}</span>
                              {section === "Users" && row.isVerified && (
                                <BadgeCheck
                                  size={14}
                                  className="text-white shrink-0"
                                  fill="#0095f6"
                                />
                              )}
                            </b>
                            {row.role && (
                              <small className="text-[10px] text-ig-muted">
                                {row.role}
                              </small>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-ig-muted max-w-[280px] truncate">
                        {subtitle}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${badge.pill}`}
                        >
                          <i
                            className={`w-1.5 h-1.5 rounded-full ${badge.dot}`}
                          />
                          {translateLabel(String(statusText))}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-[11px] text-ig-muted">
                        {formatDate(row.createdAt, locale)}
                      </td>
                      {section !== "Audit logs" && (
                        <td
                          onClick={(e) => e.stopPropagation()}
                          className="pl-3 pr-4 py-3"
                        >
                          <div className="flex items-center gap-1">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => onOpenModal("edit", row)}
                                title={
                                  section === "Reports"
                                    ? t("View details")
                                    : t("Edit")
                                }
                                className="w-7 h-7 rounded-md text-ig-muted hover:text-ig-text hover:bg-ig-hover grid place-items-center text-sm transition-colors cursor-pointer"
                              >
                                {section === "Reports" ? "👁" : "✎"}
                              </button>
                            )}
                            {(section === "Scheduled posts"
                              ? row.status === "scheduled"
                              : canDelete) && (
                              <button
                                type="button"
                                onClick={() => onOpenModal("delete", row)}
                                title={
                                  section === "Scheduled posts"
                                    ? translateLabel("Cancel scheduled post")
                                    : t("Delete")
                                }
                                className="w-7 h-7 rounded-md text-ig-muted hover:text-[#ff3040] hover:bg-[#ff3040]/10 grid place-items-center text-sm transition-colors cursor-pointer"
                              >
                                ⌫
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
            </tbody>
          </table>

          {loading && (
            <div className="h-44 flex items-center justify-center text-xs font-semibold text-ig-muted">
              {t("Loading…")}
            </div>
          )}

          {!loading && rows.length === 0 && (
            <div className="h-44 flex flex-col items-center justify-center gap-2 text-ig-muted">
              <Search size={22} />
              <b className="text-xs font-semibold text-ig-text">
                {t("No matching records")}
              </b>
              <span className="text-[11px]">{t("adjustSearchFilters")}</span>
            </div>
          )}
        </div>

        {/* Pagination */}
        <div className="h-12 px-4 border-t border-ig-border flex items-center justify-between text-[11px] text-ig-muted">
          <span>
            {t("Showing")}{" "}
            <b className="font-semibold text-ig-text">
              {pagination.total
                ? (pagination.page - 1) * pagination.limit + 1
                : 0}
              –{Math.min(pagination.page * pagination.limit, pagination.total)}
            </b>{" "}
            {t("of")}{" "}
            <b className="font-semibold text-ig-text">{pagination.total}</b>{" "}
            {t("results")}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
              disabled={pagination.page <= 1}
              className="w-7 h-7 rounded-md border border-ig-border grid place-items-center text-ig-text hover:bg-ig-hover disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ChevronLeft size={15} />
            </button>
            <span className="min-w-7 h-7 px-2 rounded-md border border-ig-border bg-ig-bg grid place-items-center font-semibold text-ig-text">
              {pagination.page}
            </span>
            <button
              type="button"
              onClick={() => onPageChange(pagination.page + 1)}
              disabled={pagination.page >= pagination.pages}
              className="w-7 h-7 rounded-md border border-ig-border grid place-items-center text-ig-text hover:bg-ig-hover disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Audit Log Footer Note */}
      <div className="flex items-center gap-2 mt-3 text-[11px] text-ig-muted">
        <Shield size={14} />
        <span>{t("Admin actions are recorded in the audit log")}</span>
      </div>
    </>
  );
}
