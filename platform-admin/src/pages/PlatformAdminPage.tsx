import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  Activity,
  Building2,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  LoaderCircle,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useNavigate } from "react-router";

import { useAuth } from "../auth/AuthContext";
import { api, getApiErrorMessage } from "../lib/api";
import BrandLogo from "../components/BrandLogo";

type AdminSection =
  | "dashboard"
  | "organizations"
  | "users"
  | "plans"
  | "usage"
  | "audit"
  | "configuration";

interface Organization {
  id: string;
  name: string;
  status: string;
  createdAt: string;
  subscription?: {
    status: string;
    plan?: { id: string; name: string; monthlyPrice: number | string };
  } | null;
  _count?: {
    memberships?: number;
    projects?: number;
    bids?: number;
    bidders?: number;
  };
}

interface AdminUser {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  isActive: boolean;
  platformRole?: string | null;
  createdAt: string;
  memberships?: Array<{
    organization?: { id: string; name: string; status: string };
    role?: string;
  }>;
}

interface SubscriptionPlan {
  id: string;
  name: string;
  description?: string | null;
  monthlyPrice: number | string;
  maxUsers?: number | null;
  maxProjects?: number | null;
  maxBidsPerMonth?: number | null;
  isActive: boolean;
  _count?: { subscriptions?: number };
}

interface Overview {
  totalOrganizations: number;
  totalUsers: number;
  activeUsers: number;
  totalProjects: number;
  totalBids: number;
  activeSubscriptions: number;
  estimatedMonthlyRevenue: number;
  recentOrganizations?: Organization[];
}

interface ApiData<T> {
  data?: T;
}

const menu: Array<{
  id: AdminSection;
  label: string;
  icon: typeof Activity;
}> = [
  { id: "dashboard", label: "Executive Metrics", icon: Activity },
  { id: "organizations", label: "Customer Orgs", icon: Building2 },
  { id: "users", label: "Users & RBAC Roles", icon: Users },
  { id: "plans", label: "Billing & Plans", icon: CreditCard },
  { id: "usage", label: "Platform Usage & SLA", icon: Activity },
  { id: "audit", label: "Compliance Audit Logs", icon: ShieldCheck },
  { id: "configuration", label: "System Configuration", icon: Settings2 },
];

const sectionDescriptions: Record<AdminSection, string> = {
  dashboard: "Cross-tenant operations, platform activity, and subscription health.",
  organizations: "Review customer organizations and manage account status and plans.",
  users: "Review users, organization memberships, and account access.",
  plans: "Manage subscription plan availability and customer assignments.",
  usage: "Monitor platform projects, bids, customers, and subscription usage.",
  audit: "Review security-sensitive activity for customer organizations.",
  configuration: "Review authentication and platform configuration status.",
};

function listData<T>(data: T[] | undefined): T[] {
  return Array.isArray(data) ? data : [];
}

function formatCurrency(value: number | string | null | undefined): string {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not set";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function stateStyle(value: string): string {
  const active = ["ACTIVE", "TRIAL", "TRUE"].includes(value.toUpperCase());
  return active
    ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
    : "bg-slate-100 text-slate-600 ring-slate-200";
}

export default function PlatformAdminPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [section, setSection] = useState<AdminSection>("dashboard");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [planForm, setPlanForm] = useState({
    name: "",
    description: "",
    monthlyPrice: "",
    maxUsers: "",
    maxProjects: "",
    maxBidsPerMonth: "",
  });

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [overviewResponse, organizationsResponse, usersResponse, plansResponse] =
        await Promise.all([
          api.get<ApiData<Overview>>("/platform-admin/overview"),
          api.get<ApiData<Organization[]>>("/platform-admin/organizations"),
          api.get<ApiData<AdminUser[]>>("/platform-admin/users"),
          api.get<ApiData<SubscriptionPlan[]>>(
            "/platform-admin/subscription-plans",
          ),
        ]);
      if (!overviewResponse.data.data) {
        throw new Error("The platform overview response was empty.");
      }
      setOverview(overviewResponse.data.data);
      setOrganizations(listData(organizationsResponse.data.data));
      setUsers(listData(usersResponse.data.data));
      setPlans(listData(plansResponse.data.data));
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          "Unable to load platform administration data.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const normalizedSearch = search.trim().toLowerCase();
  const filteredOrganizations = useMemo(
    () =>
      organizations.filter((organization) =>
        `${organization.name} ${organization.status} ${organization.subscription?.plan?.name ?? ""}`
          .toLowerCase()
          .includes(normalizedSearch),
      ),
    [organizations, normalizedSearch],
  );
  const filteredUsers = useMemo(
    () =>
      users.filter((item) =>
        `${item.firstName ?? ""} ${item.lastName ?? ""} ${item.email} ${item.platformRole ?? ""}`
          .toLowerCase()
          .includes(normalizedSearch),
      ),
    [users, normalizedSearch],
  );

  async function updateOrganizationStatus(
    organization: Organization,
    status: "ACTIVE" | "SUSPENDED",
  ) {
    setWorkingId(organization.id);
    setError("");
    setNotice("");
    try {
      const response = await api.patch<ApiData<Organization>>(
        `/platform-admin/organizations/${encodeURIComponent(organization.id)}/status`,
        { status },
      );
      if (!response.data.data) throw new Error("The server returned no organization.");
      setOrganizations((current) =>
        current.map((item) =>
          item.id === organization.id ? { ...item, ...response.data.data } : item,
        ),
      );
      setNotice(`${organization.name} is now ${status.toLowerCase()}.`);
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, "Unable to update organization status."),
      );
    } finally {
      setWorkingId("");
    }
  }

  async function updateUserStatus(item: AdminUser) {
    setWorkingId(item.id);
    setError("");
    setNotice("");
    try {
      const nextStatus = !item.isActive;
      const response = await api.patch<ApiData<AdminUser>>(
        `/platform-admin/users/${encodeURIComponent(item.id)}/status`,
        { isActive: nextStatus },
      );
      if (!response.data.data) throw new Error("The server returned no user.");
      setUsers((current) =>
        current.map((currentUser) =>
          currentUser.id === item.id
            ? { ...currentUser, ...response.data.data }
            : currentUser,
        ),
      );
      setNotice(
        `${item.email} ${nextStatus ? "activated" : "deactivated"}.`,
      );
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to update user status."));
    } finally {
      setWorkingId("");
    }
  }

  async function assignPlan(organizationId: string, planId: string) {
    if (!planId) return;
    setWorkingId(organizationId);
    setError("");
    setNotice("");
    try {
      await api.put(
        `/platform-admin/organizations/${encodeURIComponent(organizationId)}/subscription`,
        { planId, status: "ACTIVE" },
      );
      setNotice("Subscription assigned successfully.");
      await loadAdminData();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to assign subscription."));
    } finally {
      setWorkingId("");
    }
  }

  async function createPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorkingId("new-plan");
    setError("");
    setNotice("");
    try {
      const price = Number(planForm.monthlyPrice);
      if (!Number.isFinite(price) || price < 0) {
        throw new Error("Enter a valid non-negative monthly price.");
      }
      const optionalNumber = (value: string) =>
        value.trim() ? Number(value) : undefined;
      const limits = {
        maxUsers: optionalNumber(planForm.maxUsers),
        maxProjects: optionalNumber(planForm.maxProjects),
        maxBidsPerMonth: optionalNumber(planForm.maxBidsPerMonth),
      };
      if (
        Object.values(limits).some(
          (limit) =>
            limit !== undefined &&
            (!Number.isInteger(limit) || limit < 1),
        )
      ) {
        throw new Error("Plan limits must be positive whole numbers.");
      }
      const response = await api.post<ApiData<SubscriptionPlan>>(
        "/platform-admin/subscription-plans",
        {
          name: planForm.name.trim(),
          description: planForm.description.trim() || undefined,
          monthlyPrice: price,
          ...limits,
        },
      );
      if (!response.data.data) throw new Error("The server returned no plan.");
      setPlans((current) => [...current, response.data.data!]);
      setShowPlanForm(false);
      setPlanForm({
        name: "",
        description: "",
        monthlyPrice: "",
        maxUsers: "",
        maxProjects: "",
        maxBidsPerMonth: "",
      });
      setNotice("Subscription plan created.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to create subscription plan."));
    } finally {
      setWorkingId("");
    }
  }

  async function togglePlan(plan: SubscriptionPlan) {
    setWorkingId(plan.id);
    setError("");
    setNotice("");
    try {
      const response = await api.patch<ApiData<SubscriptionPlan>>(
        `/platform-admin/subscription-plans/${encodeURIComponent(plan.id)}`,
        { isActive: !plan.isActive },
      );
      if (!response.data.data) throw new Error("The server returned no plan.");
      setPlans((current) =>
        current.map((item) =>
          item.id === plan.id ? { ...item, ...response.data.data } : item,
        ),
      );
      setNotice(`${plan.name} plan ${plan.isActive ? "deactivated" : "activated"}.`);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to update plan status."));
    } finally {
      setWorkingId("");
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="workspace-surface min-h-screen text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950 text-white">
        <div className="mx-auto flex min-h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center">
            <BrandLogo subtitle="Platform administration" inverse compact />
          </div>
          <div className="flex items-center gap-3">
            <a
              href={
                import.meta.env.VITE_PUBLIC_SITE_URL ??
                "http://localhost:5173"
              }
              className="hidden rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white md:inline-flex"
            >
              Main website
            </a>
            <span className="hidden max-w-56 truncate text-sm text-slate-300 sm:block">
              {user?.email}
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500/20 text-xs font-bold text-blue-200">
              {(user?.firstName?.[0] ?? user?.email?.[0] ?? "A").toUpperCase()}
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800"
            >
              <LogOut size={15} />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1600px]">
        {sidebarOpen && (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-x-0 bottom-0 top-16 z-20 bg-slate-950/40 lg:hidden"
          />
        )}
        <aside
          className={`fixed inset-y-16 left-0 z-20 flex w-[260px] flex-col border-r border-slate-200 bg-white transition-transform lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:translate-x-0 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="border-b border-slate-100 px-5 py-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
              Platform workspace
            </p>
            <div className="mt-3 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-100 text-sm font-bold text-violet-700">
                AD
              </span>
              <span>
                <span className="block text-sm font-semibold">Platform Admin</span>
                <span className="block text-xs text-slate-500">System operator</span>
              </span>
            </div>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
              Administration
            </p>
            {menu.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => {
                    setSection(item.id);
                    setSearch("");
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition ${
                    section === item.id
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon size={18} />
                  {item.label}
                </button>
              );
            })}
          </nav>
          <div className="border-t border-slate-100 p-4">
            <button
              type="button"
              onClick={() => setSection("organizations")}
              className="flex w-full items-center justify-between rounded-xl bg-blue-50 p-3 text-left"
            >
              <span>
                <span className="block text-xs font-semibold text-blue-900">
                  Customer accounts
                </span>
                <span className="mt-1 block text-xs text-blue-700">
                  {overview?.totalOrganizations ?? "—"} organizations
                </span>
              </span>
              <ChevronRight size={16} className="text-blue-700" />
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <div className="sticky top-16 z-10 flex min-h-[68px] items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-800">
                BidFlow SaaS Global Operations
              </p>
              <p className="text-xs text-slate-500">
                Cross-tenant infrastructure, subscriptions &amp; compliance
              </p>
            </div>
            {(section === "organizations" || section === "users") && (
              <div className="relative w-36 sm:w-64">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search..."
                  aria-label="Search platform records"
                  className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => void loadAdminData()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw size={15} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>

          <div className="mx-auto max-w-[1320px] px-4 py-7 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-blue-700">
                  <ShieldCheck size={15} />
                  Platform operations
                </p>
                <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  {menu.find((item) => item.id === section)?.label}
                </h1>
                <p className="mt-2 text-sm text-slate-500">
                  {sectionDescriptions[section]}
                </p>
              </div>
              {section === "plans" && (
                <button
                  type="button"
                  onClick={() => setShowPlanForm((current) => !current)}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  {showPlanForm ? <X size={17} /> : <Plus size={17} />}
                  {showPlanForm ? "Cancel" : "Create plan"}
                </button>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => void loadAdminData()}
                  className="inline-flex items-center gap-2 font-semibold"
                >
                  <RefreshCw size={15} /> Retry
                </button>
              </div>
            )}
            {notice && (
              <div
                role="status"
                className="mb-5 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              >
                <span className="flex items-center gap-2">
                  <CheckCircle2 size={17} /> {notice}
                </span>
                <button type="button" onClick={() => setNotice("")} aria-label="Dismiss">
                  <X size={16} />
                </button>
              </div>
            )}

            {loading ? (
              <div className="flex min-h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white">
                <span className="flex items-center gap-3 text-sm font-medium text-slate-600">
                  <LoaderCircle size={20} className="animate-spin text-blue-600" />
                  Loading platform data…
                </span>
              </div>
            ) : (
              <>
                {section === "dashboard" && overview && (
                  <AdminDashboard
                    overview={overview}
                    organizations={organizations.slice(0, 5)}
                    onSection={setSection}
                  />
                )}
                {section === "organizations" && (
                  <OrganizationsTable
                    organizations={filteredOrganizations}
                    plans={plans}
                    workingId={workingId}
                    onStatus={updateOrganizationStatus}
                    onAssign={assignPlan}
                  />
                )}
                {section === "users" && (
                  <UsersTable
                    users={filteredUsers}
                    workingId={workingId}
                    onToggle={updateUserStatus}
                  />
                )}
                {section === "plans" && (
                  <>
                    {showPlanForm && (
                      <PlanForm
                        form={planForm}
                        working={workingId === "new-plan"}
                        onChange={setPlanForm}
                        onSubmit={(event) => void createPlan(event)}
                      />
                    )}
                    <PlansGrid
                      plans={plans}
                      organizations={organizations}
                      workingId={workingId}
                      onToggle={togglePlan}
                      onAssign={assignPlan}
                    />
                  </>
                )}
                {section === "usage" && overview && (
                  <UsagePanel overview={overview} />
                )}
                {section === "audit" && (
                  <UnavailablePanel
                    title="Platform-wide audit view is not available"
                    description="The current API has no platform-wide audit endpoint. Organization owners and admins can review organization-scoped logs from their Fabricator workspace."
                    icon={ShieldCheck}
                  />
                )}
                {section === "configuration" && (
                  <UnavailablePanel
                    title="System configuration is managed outside this API"
                    description="The current backend does not expose configuration controls for email delivery, authentication policy, or maintenance mode. These controls are intentionally read-only here."
                    icon={Settings2}
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function AdminDashboard({
  overview,
  organizations,
  onSection,
}: {
  overview: Overview;
  organizations: Organization[];
  onSection: (section: AdminSection) => void;
}) {
  const metrics = [
    { label: "Customer Orgs", value: overview.totalOrganizations, note: `${overview.activeSubscriptions} active subscriptions`, icon: Building2, color: "blue" },
    { label: "Active Users", value: overview.activeUsers, note: `${overview.totalUsers} total registered users`, icon: Users, color: "violet" },
    { label: "Monthly Revenue", value: formatCurrency(overview.estimatedMonthlyRevenue), note: "Estimated active and trial subscriptions", icon: CreditCard, color: "emerald" },
    { label: "Projects & Bids", value: `${overview.totalProjects} / ${overview.totalBids}`, note: "Across all customer organizations", icon: Activity, color: "amber" },
  ] as const;
  const colors = {
    blue: "bg-blue-50 text-blue-700",
    violet: "bg-violet-50 text-violet-700",
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
  };
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <article key={metric.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-500">{metric.label}</p>
                  <p className="mt-2 font-display text-3xl font-bold">{metric.value}</p>
                  <p className="mt-2 text-xs text-slate-500">{metric.note}</p>
                </div>
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${colors[metric.color]}`}>
                  <Icon size={21} />
                </span>
              </div>
            </article>
          );
        })}
      </div>
      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.8fr)]">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="font-display font-bold">Recent customer organizations</h2>
            <button
              type="button"
              onClick={() => onSection("organizations")}
              className="text-sm font-semibold text-blue-700 hover:text-blue-900"
            >
              View all
            </button>
          </div>
          {organizations.length ? (
            <div className="divide-y divide-slate-100">
              {organizations.map((organization) => (
                <div key={organization.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                      <Building2 size={18} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{organization.name}</span>
                      <span className="mt-1 block text-xs text-slate-500">
                        {organization._count?.projects ?? 0} projects · {organization._count?.memberships ?? 0} members
                      </span>
                    </span>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${stateStyle(organization.status)}`}>
                    {organization.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-5 py-10 text-center text-sm text-slate-500">No organizations found.</div>
          )}
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-display font-bold">Operational overview</h2>
          <p className="mt-1 text-xs text-slate-500">Live platform totals</p>
          <div className="mt-4 space-y-3">
            {[
              { label: "Organizations", value: overview.totalOrganizations },
              { label: "Registered users", value: overview.totalUsers },
              { label: "Projects created", value: overview.totalProjects },
              { label: "Bids recorded", value: overview.totalBids },
              { label: "Active subscriptions", value: overview.activeSubscriptions },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5">
                <span className="text-sm text-slate-600">{item.label}</span>
                <span className="font-semibold text-slate-900">{item.value}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function OrganizationsTable({
  organizations,
  plans,
  workingId,
  onStatus,
  onAssign,
}: {
  organizations: Organization[];
  plans: SubscriptionPlan[];
  workingId: string;
  onStatus: (organization: Organization, status: "ACTIVE" | "SUSPENDED") => void;
  onAssign: (organizationId: string, planId: string) => void;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="font-display font-bold">Customer Organizations</h2>
          <p className="mt-1 text-xs text-slate-500">{organizations.length} accounts</p>
        </div>
      </div>
      {organizations.length ? (
        <div className="divide-y divide-slate-100">
          {organizations.map((organization) => (
            <article key={organization.id} className="flex flex-col gap-4 px-5 py-5 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                  <Building2 size={18} />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-slate-800">{organization.name}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Joined {formatDate(organization.createdAt)} · {organization._count?.memberships ?? 0} users · {organization._count?.projects ?? 0} projects · {organization._count?.bids ?? 0} bids
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Plan: {organization.subscription?.plan?.name ?? "No plan assigned"}
                    {organization.subscription?.plan?.monthlyPrice != null
                      ? ` · ${formatCurrency(organization.subscription.plan.monthlyPrice)}/mo`
                      : ""}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${stateStyle(organization.status)}`}>
                  {organization.status}
                </span>
                <select
                  aria-label={`Assign plan to ${organization.name}`}
                  defaultValue=""
                  onChange={(event) => {
                    if (event.target.value) onAssign(organization.id, event.target.value);
                  }}
                  disabled={workingId === organization.id}
                  className="max-w-44 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                >
                  <option value="">Assign plan…</option>
                  {plans.filter((plan) => plan.isActive).map((plan) => (
                    <option key={plan.id} value={plan.id}>{plan.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={workingId === organization.id}
                  onClick={() =>
                    onStatus(
                      organization,
                      organization.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                    )
                  }
                  className={`rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-60 ${
                    organization.status === "ACTIVE"
                      ? "border-red-200 text-red-700 hover:bg-red-50"
                      : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                  }`}
                >
                  {workingId === organization.id
                    ? "Saving…"
                    : organization.status === "ACTIVE"
                      ? "Suspend"
                      : "Activate"}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="px-5 py-12 text-center text-sm text-slate-500">
          No organizations match your search.
        </div>
      )}
    </section>
  );
}

function UsersTable({
  users,
  workingId,
  onToggle,
}: {
  users: AdminUser[];
  workingId: string;
  onToggle: (user: AdminUser) => void;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="font-display font-bold">Users &amp; RBAC Roles</h2>
        <p className="mt-1 text-xs text-slate-500">{users.length} accounts</p>
      </div>
      {users.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Platform role</th>
                <th className="px-4 py-3 font-semibold">Organizations</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-4">
                    <p className="font-semibold text-slate-800">
                      {[item.firstName, item.lastName].filter(Boolean).join(" ") || item.email}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{item.email}</p>
                  </td>
                  <td className="px-4 py-4 text-slate-600">
                    {item.platformRole || "User"}
                  </td>
                  <td className="max-w-xs px-4 py-4 text-xs leading-5 text-slate-500">
                    {item.memberships?.length
                      ? item.memberships.map((membership) => membership.organization?.name).filter(Boolean).join(", ")
                      : "No organization membership"}
                  </td>
                  <td className="px-4 py-4">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${stateStyle(String(item.isActive))}`}>
                      {item.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button
                      type="button"
                      disabled={workingId === item.id}
                      onClick={() => onToggle(item)}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      {workingId === item.id ? "Saving…" : item.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="px-5 py-12 text-center text-sm text-slate-500">
          No users match your search.
        </div>
      )}
    </section>
  );
}

function PlanForm({
  form,
  working,
  onChange,
  onSubmit,
}: {
  form: {
    name: string;
    description: string;
    monthlyPrice: string;
    maxUsers: string;
    maxProjects: string;
    maxBidsPerMonth: string;
  };
  working: boolean;
  onChange: (value: typeof form) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const update = (key: keyof typeof form, value: string) =>
    onChange({ ...form, [key]: value });
  return (
    <form onSubmit={onSubmit} className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-display font-bold">Create subscription plan</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm font-semibold text-slate-700">
          Plan name *
          <input required value={form.name} onChange={(event) => update("name", event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
        </label>
        <label className="text-sm font-semibold text-slate-700">
          Monthly price *
          <input required type="number" min="0" step="0.01" value={form.monthlyPrice} onChange={(event) => update("monthlyPrice", event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
        </label>
        <label className="text-sm font-semibold text-slate-700">
          Maximum users
          <input type="number" min="1" value={form.maxUsers} onChange={(event) => update("maxUsers", event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
        </label>
        <label className="text-sm font-semibold text-slate-700">
          Maximum projects
          <input type="number" min="1" value={form.maxProjects} onChange={(event) => update("maxProjects", event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
        </label>
        <label className="text-sm font-semibold text-slate-700">
          Maximum bids per month
          <input type="number" min="1" value={form.maxBidsPerMonth} onChange={(event) => update("maxBidsPerMonth", event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
        </label>
        <label className="text-sm font-semibold text-slate-700 sm:col-span-2 lg:col-span-1">
          Description
          <input value={form.description} onChange={(event) => update("description", event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
        </label>
      </div>
      <div className="mt-4 flex justify-end">
        <button type="submit" disabled={working} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
          {working ? "Creating…" : "Create plan"}
        </button>
      </div>
    </form>
  );
}

function PlansGrid({
  plans,
  organizations,
  workingId,
  onToggle,
  onAssign,
}: {
  plans: SubscriptionPlan[];
  organizations: Organization[];
  workingId: string;
  onToggle: (plan: SubscriptionPlan) => void;
  onAssign: (organizationId: string, planId: string) => void;
}) {
  return (
    <>
      {plans.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => (
            <article key={plan.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{plan.name}</h2>
                  <p className="mt-1 text-sm text-slate-500">{plan.description || "Subscription plan"}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${stateStyle(String(plan.isActive))}`}>
                  {plan.isActive ? "Available" : "Inactive"}
                </span>
              </div>
              <p className="mt-5 font-display text-3xl font-bold">
                {formatCurrency(plan.monthlyPrice)}
                <span className="ml-1 text-sm font-medium text-slate-500">/ month</span>
              </p>
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
                <p>{plan.maxUsers ?? "Unlimited"} seats</p>
                <p>{plan.maxProjects ?? "Unlimited"} projects</p>
                <p>{plan.maxBidsPerMonth ?? "Unlimited"} bids per month</p>
                <p>{plan._count?.subscriptions ?? 0} active subscription assignments</p>
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  disabled={workingId === plan.id}
                  onClick={() => onToggle(plan)}
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  {workingId === plan.id ? "Saving…" : plan.isActive ? "Deactivate" : "Activate"}
                </button>
              </div>
              {organizations.length > 0 && plan.isActive && (
                <label className="mt-4 block text-xs font-semibold text-slate-500">
                  Assign this plan
                  <select
                    defaultValue=""
                    disabled={workingId.startsWith("org-")}
                    onChange={(event) => {
                      if (event.target.value) onAssign(event.target.value, plan.id);
                    }}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-700"
                  >
                    <option value="">Choose organization…</option>
                    {organizations.map((organization) => (
                      <option key={organization.id} value={organization.id}>{organization.name}</option>
                    ))}
                  </select>
                </label>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          No subscription plans configured yet.
        </div>
      )}
    </>
  );
}

function UsagePanel({ overview }: { overview: Overview }) {
  const cards = [
    { label: "Customer organizations", value: overview.totalOrganizations, max: Math.max(overview.totalOrganizations, 1), color: "bg-blue-500" },
    { label: "Active users", value: overview.activeUsers, max: Math.max(overview.totalUsers, 1), color: "bg-violet-500" },
    { label: "Projects", value: overview.totalProjects, max: Math.max(overview.totalProjects, 1), color: "bg-emerald-500" },
    { label: "Bids", value: overview.totalBids, max: Math.max(overview.totalBids, 1), color: "bg-amber-500" },
  ] as const;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {cards.map((item) => (
        <article key={item.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-800">{item.label}</h2>
            <span className="font-display text-2xl font-bold">{item.value}</span>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full rounded-full ${item.color}`} style={{ width: `${Math.min(100, (item.value / item.max) * 100)}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-500">Live total across the platform</p>
        </article>
      ))}
      <div className="flex gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-sm text-blue-900 lg:col-span-2">
        <Activity size={18} className="mt-0.5 shrink-0 text-blue-700" />
        <p>
          The current overview API provides account, project, bid, and subscription counts. Uptime, storage consumption, and historical usage metrics are not exposed by the backend.
        </p>
      </div>
    </div>
  );
}

function UnavailablePanel({
  title,
  description,
  icon: Icon,
}: {
  title: string;
  description: string;
  icon: typeof ShieldCheck;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
        <Icon size={22} />
      </span>
      <h2 className="mt-4 font-display text-lg font-bold">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{description}</p>
    </section>
  );
}
