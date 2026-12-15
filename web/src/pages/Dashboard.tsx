import * as React from "react";
import i18next from "i18next";
import {AppWindow, Building2, CalendarDays, CalendarRange, KeyRound, Plug, UserPlus, Users} from "lucide-react";
import {Link, useNavigate} from "react-router-dom";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {Card, CardContent, CardHeader, CardTitle} from "@/components/ui/card";
import {ActivityHeatmap} from "@/components/common/ActivityHeatmap";
import {Loading} from "@/components/common/Loading";
import {PageHeader} from "@/components/crud/PageHeader";
import {useAccount} from "@/hooks/use-account";
import * as DashboardBackend from "@/backend/DashboardBackend";
import {cn} from "@/lib/utils";
import * as Setting from "@/lib/setting";

/**
 * The eight `--chart-*` hues of the theme, which are redefined for dark mode, so
 * a series keeps its identity while the palette brightens. More series than hues
 * simply wrap around.
 */
const CHART_COLORS = Array.from({length: 8}, (_, i) => `hsl(var(--chart-${i + 1}))`);

function buildDateArray(): string[] {
  const arr: string[] = [];
  const now = new Date();
  for (let i = 30; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    arr.push(`${d.getMonth() + 1}-${d.getDate()}`);
  }
  return arr;
}

const DATE_ARRAY = buildDateArray();

interface Series {
  key: string;
  name: string;
  data: number[];
  to: string;
  /** hidden by default, like the antd legend defaults */
  hidden?: boolean;
}

interface StatCardProps {
  title: string;
  value: number;
  icon: React.ReactNode;
  to: string;
  variant?: "total" | "growth" | "default";
}

function StatCard({title, value, icon, to, variant = "default"}: StatCardProps) {
  const featured = variant === "total";
  return (
    <Link to={to} className="group min-w-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
      <Card className={cn(
        "h-full transition-[border-color,box-shadow] group-hover:shadow-md",
        featured ? "border-primary bg-primary text-primary-foreground" : "group-hover:border-primary/40",
      )}>
        <CardContent className="flex h-full flex-col justify-between gap-2 p-3 sm:p-4 xl:px-5">
          <div className="flex items-center justify-between gap-1 sm:gap-2">
            <span className={cn("text-xs font-medium sm:text-sm", featured ? "text-primary-foreground" : "text-muted-foreground")}>
              {title}
            </span>
            <span
              aria-hidden
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-lg sm:size-8 [&_svg]:size-4 sm:[&_svg]:size-[18px]",
                featured && "bg-primary-foreground/15",
                variant === "growth" && "bg-primary/10 text-primary dark:text-chart-3",
                variant === "default" && "bg-chart-2/10 text-teal-700 dark:text-teal-300",
              )}
            >
              {icon}
            </span>
          </div>
          <span className="text-2xl font-semibold tabular-nums tracking-tight [overflow-wrap:anywhere] xl:text-3xl">
            {value.toLocaleString(i18next.language)}
          </span>
        </CardContent>
      </Card>
    </Link>
  );
}

/**
 * The organization the dashboard counts. A global admin looking at "All" asks for
 * every organization (an empty owner), which `getRequestOrganization` cannot
 * express — it falls back to the admin's own organization. Port of
 * `getOrganizationName()` in web/src/basic/Dashboard.js.
 */
function getDashboardOrganization(account: any): string {
  if (!Setting.isAdminUser(account) && Setting.isLocalAdminUser(account)) {
    return account.owner;
  }
  const stored = Setting.getOrganization();
  return stored === "All" ? "" : stored || "";
}

export default function Dashboard() {
  const {account} = useAccount();
  const navigate = useNavigate();
  const [data, setData] = React.useState<any>(null);
  const [mfaData, setMfaData] = React.useState<any>(null);
  const [heatmapData, setHeatmapData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  // a regular user has no dashboard; antd sends them to the first page their
  // organization leaves them
  const isConsoleAdmin = Setting.isLocalAdminUser(account);

  const load = React.useCallback(() => {
    if (!account || !Setting.isLocalAdminUser(account)) {
      return;
    }
    const org = getDashboardOrganization(account);
    setLoading(true);

    const apply = (settled: PromiseSettledResult<any>, setter: (value: any) => void) => {
      if (settled.status === "rejected") {
        Setting.showMessage("error", settled.reason?.message ?? String(settled.reason));
        return;
      }
      if (settled.value?.status === "ok") {
        setter(settled.value.data);
      } else if (settled.value?.msg) {
        Setting.showMessage("error", settled.value.msg);
      }
    };

    // allSettled so one failing endpoint still leaves the other cards rendered
    Promise.allSettled([
      DashboardBackend.getDashboard(org),
      DashboardBackend.getDashboardMfa(org),
      DashboardBackend.getDashboardHeatmap(org),
    ])
      .then(([dash, mfa, heatmap]) => {
        apply(dash, setData);
        apply(mfa, setMfaData);
        apply(heatmap, setHeatmapData);
      })
      .finally(() => setLoading(false));
  }, [account]);

  React.useEffect(() => {
    if (!account || isConsoleAdmin) {
      load();
      return;
    }
    const navItems = account.organization?.userNavItems;
    const isAllEnabled = !Array.isArray(navItems) || navItems.includes("all");
    if (isAllEnabled || navItems.includes("/apps")) {
      navigate("/apps", {replace: true});
    } else if (navItems.includes("/shortcuts")) {
      navigate("/shortcuts", {replace: true});
    } else {
      navigate("/account", {replace: true});
    }
  }, [account, isConsoleAdmin, load, navigate]);

  React.useEffect(() => {
    window.addEventListener("storageOrganizationChanged", load);
    return () => window.removeEventListener("storageOrganizationChanged", load);
  }, [load]);

  if (loading && !data) {
    return <Loading />;
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-muted-foreground">{i18next.t("general:No data")}</div>
    );
  }

  const series: Series[] = [
    {key: "userCounts", name: i18next.t("general:Users"), data: data.userCounts, to: "/users"},
    {key: "applicationCounts", name: i18next.t("general:Applications"), data: data.applicationCounts, to: "/applications"},
    {key: "organizationCounts", name: i18next.t("general:Organizations"), data: data.organizationCounts, to: "/organizations"},
    {key: "roleCounts", name: i18next.t("general:Roles"), data: data.roleCounts, to: "/roles"},
    {key: "permissionCounts", name: i18next.t("general:Permissions"), data: data.permissionCounts, to: "/permissions"},
    {key: "groupCounts", name: i18next.t("general:Groups"), data: data.groupCounts, to: "/groups"},
    {key: "resourceCounts", name: i18next.t("general:Resources"), data: data.resourceCounts, to: "/resources"},
    {key: "certCounts", name: i18next.t("general:Certs"), data: data.certCounts, to: "/certs"},
    {key: "modelCounts", name: i18next.t("general:Models"), data: data.modelCounts, to: "/models", hidden: true},
    {key: "adapterCounts", name: i18next.t("general:Adapters"), data: data.adapterCounts, to: "/adapters", hidden: true},
    {key: "enforcerCounts", name: i18next.t("general:Enforcers"), data: data.enforcerCounts, to: "/enforcers", hidden: true},
  ].filter((s) => Array.isArray(s.data));

  const chartData = DATE_ARRAY.map((date, index) => {
    const row: Record<string, any> = {date};
    series.forEach((s) => {
      row[s.key] = s.data[index];
    });
    return row;
  });

  const at = (key: string, index: number) => (Array.isArray(data[key]) ? data[key][index] ?? 0 : 0);
  const userCounts: number[] = data.userCounts ?? Array(31).fill(0);

  const mfaRate = mfaData && mfaData.total > 0 ? (mfaData.enabled / mfaData.total) * 100 : 0;

  return (
    <div className="space-y-5">
      <PageHeader title={i18next.t("general:Dashboard")} />

      {/* Key metrics */}
      <div id="statistic" className="grid auto-rows-fr grid-cols-2 gap-3 lg:grid-cols-4 xl:gap-4">
        <StatCard title={i18next.t("home:Total users")} value={userCounts[30] ?? 0} icon={<Users />} to="/users" variant="total" />
        <StatCard
          title={i18next.t("home:New users today")}
          value={Math.max(0, (userCounts[30] ?? 0) - (userCounts[29] ?? 0))}
          icon={<UserPlus />}
          to="/users"
          variant="growth"
        />
        <StatCard
          title={i18next.t("home:New users / 7 days")}
          value={Math.max(0, (userCounts[30] ?? 0) - (userCounts[23] ?? 0))}
          icon={<CalendarDays />}
          to="/users"
          variant="growth"
        />
        <StatCard
          title={i18next.t("home:New users / 30 days")}
          value={Math.max(0, (userCounts[30] ?? 0) - (userCounts[0] ?? 0))}
          icon={<CalendarRange />}
          to="/users"
          variant="growth"
        />
        <StatCard title={i18next.t("general:Organizations")} value={at("organizationCounts", 30)} icon={<Building2 />} to="/organizations" />
        <StatCard title={i18next.t("general:Tokens")} value={at("tokenCounts", 30)} icon={<KeyRound />} to="/tokens" />
        <StatCard title={i18next.t("general:Applications")} value={at("applicationCounts", 30)} icon={<AppWindow />} to="/applications" />
        <StatCard title={i18next.t("application:Providers")} value={at("providerCounts", 30)} icon={<Plug />} to="/providers" />
      </div>

      {/* 30-day trend + MFA coverage */}
      <div className="grid gap-4 xl:grid-cols-[7fr_5fr] [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{i18next.t("home:Past 30 days")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{top: 8, right: 16, bottom: 8, left: 0}}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="date" tick={{fontSize: 11}} className="fill-muted-foreground" />
                  <YAxis tick={{fontSize: 11}} className="fill-muted-foreground" width={44} allowDecimals={false} />
                  <RechartsTooltip
                    contentStyle={{
                      background: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{fontSize: 12}} />
                  {series
                    .filter((s) => !s.hidden)
                    .map((s, index) => (
                      <Line
                        key={s.key}
                        type="monotone"
                        dataKey={s.key}
                        name={s.name}
                        dot={false}
                        strokeWidth={2}
                        stroke={CHART_COLORS[index % CHART_COLORS.length]}
                      />
                    ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{i18next.t("user:MFA accounts")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex h-[200px] items-center justify-center gap-10 xl:h-[320px]">
              {mfaData ? (
                <>
                  <MfaRing percent={mfaRate} />
                  <div className="space-y-4 text-sm">
                    <div>
                      <div className="text-2xl font-semibold text-primary">{mfaData.enabled}</div>
                      <div className="text-muted-foreground">{i18next.t("general:Enabled")}</div>
                    </div>
                    <div>
                      <div className="text-2xl font-semibold text-muted-foreground">{mfaData.disabled}</div>
                      <div className="text-muted-foreground">{i18next.t("general:Disable")}</div>
                    </div>
                  </div>
                </>
              ) : (
                <span className="text-sm text-muted-foreground">{i18next.t("general:No data")}</span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sign-in heatmap */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{i18next.t("application:Signin")}</CardTitle>
        </CardHeader>
        <CardContent>
          {heatmapData?.data ? (
            <ActivityHeatmap
              className="scrollbar-thin"
              data={heatmapData.data}
              maxCount={heatmapData.maxCount}
              dateRange={heatmapData.dateRange}
            />
          ) : (
            <div className="flex h-[180px] items-center justify-center text-muted-foreground">
              {i18next.t("general:None")}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/** the circular MFA-adoption gauge, drawn as a plain SVG ring */
function MfaRing({percent}: {percent: number}) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.min(Math.max(percent, 0), 100) / 100);

  return (
    <div className="relative h-[130px] w-[130px]">
      <svg viewBox="0 0 130 130" className="h-full w-full -rotate-90">
        <circle cx="65" cy="65" r={radius} className="fill-none stroke-muted" strokeWidth="10" />
        <circle
          cx="65"
          cy="65"
          r={radius}
          className="fill-none stroke-primary transition-[stroke-dashoffset]"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold text-primary">{percent.toFixed(2)}%</span>
        <span className="text-xs text-muted-foreground">MFA</span>
      </div>
    </div>
  );
}
