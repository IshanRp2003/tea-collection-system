import { useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "@/firebase";
import { toast } from "sonner";
import {
  ArrowDownToLine,
  ArrowRight,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  ClipboardList,
  FileChartColumn,
  Leaf,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  Sprout,
  Sun,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import FadeContent from "@/components/react-bits/FadeContent";
import CountUp from "@/components/react-bits/CountUp";
import Payments from "./features/Payments";
import Approvals from "./features/Approvals";
import AccountLinks from "./features/AccountLinks";
import { Wallet } from "lucide-react";

const navigation = [
  ["Dashboard", LayoutDashboard, "Overview"],
  ["Add Collection", Scale, "Collections"],
  ["Suppliers", Users, "Suppliers"],
  ["Monthly Reports", FileChartColumn, "Monthly reports"],
  ["Individual Supplier Report", ClipboardList, "Supplier reports"],
  ["Payments", Wallet, "Rates & payments"],
  ["Approvals", ShieldCheck, "Correction requests"],
  ["Accounts", Users, "Account access"],
];
const descriptions = {
  Dashboard: "A little clarity for every collection.",
  "Add Collection": "From the field to the factory. Record every delivery.",
  Suppliers: "Good relationships start with well-kept details.",
  "Monthly Reports": "Your factory’s performance, all in one place.",
  "Individual Supplier Report":
    "A clear view of every supplier’s contribution.",
  Payments: "Clear rates. Traceable payments. Confident balances.",
  Approvals: "Review changes before they reach the ledger.",
  Accounts: "Connect the right people to the right workspace.",
};
const number = (value) =>
  Number(value).toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const dateLabel = (date) =>
  date
    ? new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

function AnimatedNumber({ value, decimals = 2 }) {
  return (
    <>
      <span className="sr-only">
        {Number(value).toLocaleString("en-LK", {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })}
      </span>
      <span aria-hidden="true">
        <CountUp
          to={Number(value)}
          decimals={decimals}
          separator=","
          duration={0.7}
          trigger="load"
        />
      </span>
    </>
  );
}

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-icon">
        <Leaf size={24} />
      </span>
      <div>
        TeaCollect<span>FROM LEAF TO LEDGER</span>
      </div>
    </div>
  );
}
export function ThemeButton({ theme, toggleTheme }) {
  return (
    <Button
      variant="outline"
      size="icon"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
      aria-pressed={theme === "dark"}
    >
      {theme === "light" ? <Moon /> : <Sun />}
    </Button>
  );
}
export function Field({ label, id, children, ...props }) {
  return (
    <div className="field">
      <Label htmlFor={id}>{label}</Label>
      {children || <Input id={id} {...props} />}
    </div>
  );
}
function Empty({ title, text, children }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Sprout size={25} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}
function DataTable({ headings, children }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {headings.map((h) => (
            <TableHead key={h}>{h}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  );
}
function Metric({ icon: Icon, label, value, note, loading, accent }) {
  return (
    <Card className={`metric ${accent ? "metric-accent" : ""}`}>
      <CardContent>
        <div className="metric-top">
          <span>{label}</span>
          <span className="metric-icon">
            <Icon size={19} />
          </span>
        </div>
        {loading ? (
          <Skeleton className="h-10 w-36 my-3" />
        ) : (
          <strong>{value}</strong>
        )}
        <p>{note}</p>
      </CardContent>
    </Card>
  );
}

export default function Workspace({ model: m }) {
  const isAdmin = m.role === "admin";
  const availableNavigation = navigation.filter(
    ([key]) => isAdmin || !["Suppliers", "Payments", "Accounts"].includes(key),
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobile, setMobile] = useState(
    () => window.matchMedia("(max-width: 760px)").matches,
  );
  useEffect(() => {
    const query = window.matchMedia("(max-width: 760px)");
    const update = (event) => {
      setMobile(event.matches);
      setMobileOpen(false);
    };
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const [recordSearch, setRecordSearch] = useState("");
  const [recordPage, setRecordPage] = useState(1);
  const [supplierPage, setSupplierPage] = useState(1);
  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const {
    page,
    setPage,
    theme,
    toggleTheme,
    suppliers,
    teaCollections,
    corrections,
    correctionsLoaded,
    suppliersLoaded,
    collectionsLoaded,
    dataError,
    saving,
    exporting,
    todayTotal,
    monthlyTotal,
    today,
    effectiveWeight,
    correctionById,
  } = m;
  const ready = collectionsLoaded && correctionsLoaded && suppliersLoaded;
  const go = (next) => {
    setPage(next);
    setMobileOpen(false);
  };
  const recent = [...teaCollections].sort(
    (a, b) =>
      (b.date || "").localeCompare(a.date || "") ||
      (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0),
  );
  const filteredRecords = recent.filter((r) =>
    `${r.supplierId} ${suppliers.find((s) => s.id === r.supplierId)?.name || ""} ${r.date}`
      .toLowerCase()
      .includes(recordSearch.toLowerCase()),
  );
  const filteredSuppliers = [...suppliers]
    .sort((a, b) => a.id.localeCompare(b.id))
    .filter((s) =>
      `${s.id} ${s.name}`
        .toLowerCase()
        .includes(m.supplierSearch.toLowerCase()),
    );
  const daily = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(`${today}T12:00:00`);
    day.setDate(day.getDate() - 6 + index);
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    return {
      label: day.toLocaleDateString("en-GB", { weekday: "short" }),
      total: teaCollections
        .filter((r) => r.date === key)
        .reduce((sum, r) => sum + effectiveWeight(r), 0),
    };
  });
  const max = Math.max(...daily.map((d) => d.total), 1);
  const logout = async () => {
    try {
      await signOut(auth);
    } catch {
      toast.error("Unable to sign out. Please try again.");
    }
  };
  const exports = (individual = false) => (
    <div className="export-actions">
      <Button
        variant="outline"
        disabled={
          !m.exportReady || !!exporting || (individual && !m.individualSupplier)
        }
        onClick={individual ? m.exportIndividualExcel : m.exportExcel}
      >
        <ArrowDownToLine size={16} />
        {exporting === (individual ? "individualExcel" : "excel")
          ? "Preparing…"
          : "Export Excel"}
      </Button>
      <Button
        variant="outline"
        disabled={
          !m.exportReady || !!exporting || (individual && !m.individualSupplier)
        }
        onClick={individual ? m.exportIndividualPDF : m.exportPDF}
      >
        <ArrowDownToLine size={16} />
        {exporting === (individual ? "individualPDF" : "pdf")
          ? "Preparing…"
          : "Export PDF"}
      </Button>
    </div>
  );
  const collectionTable = (records, compact = false) => (
    <DataTable
      headings={[
        "Collection date",
        "Supplier",
        "Weight (kg)",
        "Status",
        ...(!compact ? ["Action"] : []),
      ]}
    >
      {records.map((r) => {
        const supplier = suppliers.find((s) => s.id === r.supplierId);
        const request = m.requests.rows.find((q) => q.id === r.id);
        const corrected = correctionById.has(r.id);
        const blockedReason = dataError
          ? "Resolve the workspace loading error before requesting a correction."
          : m.requests.error
            ? "Correction requests could not be loaded. Reload to try again."
            : !correctionsLoaded || m.requests.loading
              ? "Loading correction records..."
              : corrected
                ? "This delivery already has its approved correction."
                : request
                  ? request.status === "pending"
                    ? "Awaiting administrator approval. The recorded weight stays in use until approval."
                    : "This delivery's correction request has already been reviewed."
                  : "";
        return (
          <TableRow key={r.id}>
            <TableCell>{dateLabel(r.date)}</TableCell>
            <TableCell>
              <span className="table-name">
                {supplier?.name || "Unknown supplier"}
              </span>
              <span className="table-sub">{r.supplierId}</span>
            </TableCell>
            <TableCell className="numeric">
              {number(effectiveWeight(r))}
            </TableCell>
            <TableCell>
              <Badge
                variant={correctionById.has(r.id) ? "outline" : "secondary"}
              >
                {corrected
                  ? "Corrected"
                  : request?.status === "pending"
                    ? "Pending review"
                    : request?.status === "rejected"
                      ? "Correction rejected"
                      : request?.status === "approved"
                        ? "Approved"
                        : "Recorded"}
              </Badge>
            </TableCell>
            {!compact && (
              <TableCell>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={saving || !!blockedReason}
                  aria-describedby={blockedReason ? `correction-help-${r.id}` : undefined}
                  onClick={() => m.startCorrection(r)}
                >
                  Request correction
                </Button>
                {request && (
                  <Button variant="outline" size="sm" onClick={() => go("Approvals")}>
                    {isAdmin && request.status === "pending" ? "Review correction" : "View requests"}
                  </Button>
                )}
                {blockedReason && (
                  <span className="table-sub" id={`correction-help-${r.id}`}>
                    {blockedReason}
                  </span>
                )}
              </TableCell>
            )}
          </TableRow>
        );
      })}
    </DataTable>
  );

  return (
    <div className="workspace">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      {mobileOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={`sidebar ${mobileOpen ? "is-open" : ""}`}
        inert={mobile && !mobileOpen}
      >
        <div className="sidebar-brand">
          <Brand />
          <Button
            className="mobile-close"
            variant="ghost"
            size="icon"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X />
          </Button>
        </div>
        <div className="workspace-label">
          <span className="factory-dot" /> FACTORY WORKSPACE
        </div>
        <p className="nav-label">WORKSPACE</p>
        <nav aria-label="Main navigation">
          {availableNavigation.map(([key, Icon, label], i) => (
            <Button
              key={key}
              variant="ghost"
              className={`nav-item ${page === key ? "active" : ""} ${i === 3 ? "nav-report" : ""}`}
              aria-current={page === key ? "page" : undefined}
              onClick={() => go(key)}
            >
              <Icon size={19} />
              {label}
              {page === key && <span className="nav-dot" />}
            </Button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <Sprout size={22} />
            <strong>Every leaf counts.</strong>
            <p>Better records. Stronger relationships. A growing future.</p>
          </div>
          <div className="account">
            <span className="avatar">
              {auth.currentUser?.email?.slice(0, 1).toUpperCase() || "A"}
            </span>
            <div>
              <strong>
                {isAdmin ? "Factory administrator" : "Factory staff"}
              </strong>
              <span title={auth.currentUser?.email}>
                {auth.currentUser?.email}
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Sign out"
              onClick={logout}
            >
              <LogOut size={17} />
            </Button>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <Button
              className="mobile-menu"
              variant="ghost"
              size="icon"
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu />
            </Button>
            <span>Workspace</span>
            <ChevronRight size={14} />
            <strong>{navigation.find((n) => n[0] === page)?.[2]}</strong>
          </div>
          <div className="topbar-actions">
            <span className="today-label">
              <CalendarDays size={15} />
              {dateLabel(today)}
            </span>
            <ThemeButton theme={theme} toggleTheme={toggleTheme} />
            <span className="topbar-avatar">A</span>
          </div>
        </header>
        <main id="main-content" className="content" tabIndex={-1}>
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {page === "Dashboard"
                  ? "YOUR FACTORY, AT A GLANCE"
                  : "TEACOLLECT WORKSPACE"}
              </div>
              <h1>
                {page === "Dashboard"
                  ? "Factory overview"
                  : navigation.find((n) => n[0] === page)?.[2]}
              </h1>
              <p>{descriptions[page]}</p>
            </div>
            {page === "Dashboard" && (
              <Button onClick={() => go("Add Collection")}>
                <Plus size={17} />
                New collection
              </Button>
            )}
            {page === "Suppliers" && (
              <Button onClick={() => setShowSupplierForm(true)}>
                <Plus size={17} />
                Add supplier
              </Button>
            )}
          </div>
          {dataError && (
            <div className="error-banner" role="alert">
              <strong>We couldn’t load your workspace.</strong>
              <p>
                {dataError}. Please check your connection and access, then
                reload.
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => window.location.reload()}
              >
                Reload workspace
              </Button>
            </div>
          )}
          <FadeContent key={page} trigger="mount" duration={0.45}>
            {page === "Payments" && isAdmin && (
              <Payments
                suppliers={suppliers}
                records={teaCollections}
                corrections={corrections}
                ready={ready && !dataError}
              />
            )}
            {page === "Approvals" && (
              <Approvals
                requests={m.requests.rows}
                records={teaCollections}
                suppliers={suppliers}
                isAdmin={isAdmin}
                loading={m.requests.loading}
                error={m.requests.error}
              />
            )}
            {page === "Accounts" && isAdmin && (
              <AccountLinks suppliers={suppliers} />
            )}
            {page === "Dashboard" && (
              <>
                <section className="welcome-banner">
                  <div>
                    <Badge variant="outline">
                      <span className="status-dot" /> GROWING TOGETHER
                    </Badge>
                    <h2>
                      A fresh day.
                      <br />A better harvest.
                    </h2>
                    <p>
                      Keep your collections in order and your focus on what
                      matters.
                    </p>
                    <Button
                      variant="secondary"
                      onClick={() => go("Add Collection")}
                    >
                      Record a delivery
                      <ArrowRight size={16} />
                    </Button>
                  </div>
                  <div className="banner-art" aria-hidden="true">
                    <div className="art-orbit orbit-one" />
                    <div className="art-orbit orbit-two" />
                    <Sprout />
                    <span className="art-note">
                      <Leaf size={14} /> ROOTED IN GOOD RECORDS
                    </span>
                  </div>
                </section>
                <section
                  className="metrics-grid"
                  aria-label="Factory statistics"
                >
                  <Metric
                    icon={Scale}
                    label="Today’s collection"
                    loading={!ready}
                    value={
                      <>
                        <AnimatedNumber value={todayTotal} />
                        <small> kg</small>
                      </>
                    }
                    note={`${teaCollections.filter((r) => r.date === today).length} deliveries recorded today`}
                    accent
                  />
                  <Metric
                    icon={TrendingUp}
                    label="This month’s collection"
                    loading={!ready}
                    value={
                      <>
                        <AnimatedNumber value={monthlyTotal} />
                        <small> kg</small>
                      </>
                    }
                    note={new Date(`${today}T12:00:00`).toLocaleDateString(
                      "en-GB",
                      { month: "long", year: "numeric" },
                    )}
                  />
                  <Metric
                    icon={Users}
                    label="Registered suppliers"
                    loading={!suppliersLoaded}
                    value={
                      <AnimatedNumber value={suppliers.length} decimals={0} />
                    }
                    note="Your growing supplier network"
                  />
                </section>
                <section className="dashboard-middle">
                  <Card>
                    <CardHeader className="section-heading">
                      <div>
                        <CardTitle>Collection activity</CardTitle>
                        <CardDescription>
                          Tea received over the last 7 days
                        </CardDescription>
                      </div>
                      <Badge variant="outline">Kilograms</Badge>
                    </CardHeader>
                    <CardContent>
                      {!ready ? (
                        <Skeleton className="h-48 w-full" />
                      ) : (
                        <>
                          <div
                            className="chart"
                            role="img"
                            aria-label={daily
                              .map(
                                (d) =>
                                  `${d.label}: ${number(d.total)} kilograms`,
                              )
                              .join(", ")}
                          >
                            {daily.map((d, i) => (
                              <div className="chart-column" key={i}>
                                <span className="chart-value">
                                  {number(d.total)}
                                </span>
                                <div
                                  className={`chart-bar ${i === 6 ? "current" : ""}`}
                                  style={{
                                    height: `${(d.total / max) * 130 + 3}px`,
                                  }}
                                  title={`${d.label}: ${number(d.total)} kg`}
                                />
                                <span>{d.label}</span>
                              </div>
                            ))}
                          </div>
                          {daily.every((d) => d.total === 0) && (
                            <p className="chart-note">
                              Your next collection will appear here.
                            </p>
                          )}
                        </>
                      )}
                    </CardContent>
                  </Card>
                  <Card className="quick-card">
                    <CardHeader>
                      <CardTitle>Make it a productive day</CardTitle>
                      <CardDescription>
                        Your daily essentials, one click away.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <button onClick={() => go("Add Collection")}>
                        <span className="quick-icon">
                          <Scale />
                        </span>
                        <span>
                          <strong>Record a collection</strong>
                          <small>Log a fresh delivery</small>
                        </span>
                        <ChevronRight />
                      </button>
                      <button
                        onClick={() => go(isAdmin ? "Suppliers" : "Approvals")}
                      >
                        <span className="quick-icon">
                          <Users />
                        </span>
                        <span>
                          <strong>
                            {isAdmin ? "Manage suppliers" : "Track requests"}
                          </strong>
                          <small>Keep your network up to date</small>
                        </span>
                        <ChevronRight />
                      </button>
                      <button onClick={() => go("Monthly Reports")}>
                        <span className="quick-icon">
                          <FileChartColumn />
                        </span>
                        <span>
                          <strong>Explore reports</strong>
                          <small>See the bigger picture</small>
                        </span>
                        <ChevronRight />
                      </button>
                    </CardContent>
                  </Card>
                </section>
                <Card>
                  <CardHeader className="section-heading">
                    <div>
                      <CardTitle>Recent collections</CardTitle>
                      <CardDescription>
                        The latest arrivals at your factory.
                      </CardDescription>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => go("Add Collection")}
                    >
                      View all
                      <ArrowRight size={15} />
                    </Button>
                  </CardHeader>
                  <CardContent className="table-content">
                    {!ready ? (
                      <div className="table-loading">
                        <Skeleton className="h-20 w-full" />
                      </div>
                    ) : recent.length ? (
                      collectionTable(recent.slice(0, 5), true)
                    ) : (
                      <Empty
                        title="Ready for your first delivery"
                        text="Record a collection to start building your factory’s story."
                      >
                        <Button size="sm" onClick={() => go("Add Collection")}>
                          <Plus />
                          New collection
                        </Button>
                      </Empty>
                    )}
                  </CardContent>
                </Card>
              </>
            )}

            {page === "Suppliers" && (
              <Card>
                <CardHeader className="section-heading">
                  <div>
                    <CardTitle>
                      Supplier directory{" "}
                      <Badge variant="secondary">{suppliers.length}</Badge>
                    </CardTitle>
                    <CardDescription>
                      The people behind every harvest.
                    </CardDescription>
                  </div>
                  <div className="search-field">
                    <Search size={17} />
                    <Input
                      aria-label="Search suppliers by ID or name"
                      placeholder="Search by name or supplier ID…"
                      value={m.supplierSearch}
                      onChange={(e) => {
                        m.setSupplierSearch(e.target.value);
                        setSupplierPage(1);
                      }}
                    />
                  </div>
                </CardHeader>
                <CardContent className="table-content">
                  {!suppliersLoaded ? (
                    <div className="table-loading">
                      <Skeleton className="h-32 w-full" />
                    </div>
                  ) : !filteredSuppliers.length ? (
                    <Empty
                      title={
                        m.supplierSearch
                          ? "No matching suppliers"
                          : "Your network starts here"
                      }
                      text={
                        m.supplierSearch
                          ? "Try a different name or supplier ID."
                          : "Add your first supplier to begin recording collections."
                      }
                    />
                  ) : (
                    <DataTable
                      headings={[
                        "Supplier ID",
                        "Supplier name",
                        "Phone number",
                        "Address",
                        "Action",
                      ]}
                    >
                      {filteredSuppliers
                        .slice((supplierPage - 1) * 10, supplierPage * 10)
                        .map((s) => (
                          <TableRow key={s.id}>
                            <TableCell>
                              <Badge variant="outline">{s.id}</Badge>
                            </TableCell>
                            <TableCell>
                              <span className="table-name">{s.name}</span>
                            </TableCell>
                            <TableCell>{s.phone || "—"}</TableCell>
                            <TableCell>{s.address || "—"}</TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => m.startEdit(s)}
                              >
                                Edit details
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                    </DataTable>
                  )}
                  <Pagination
                    total={filteredSuppliers.length}
                    page={supplierPage}
                    setPage={setSupplierPage}
                  />
                </CardContent>
              </Card>
            )}

            {page === "Add Collection" && (
              <>
                <div className="collection-layout">
                  <Card>
                    <CardHeader>
                      <CardTitle>Record a delivery</CardTitle>
                      <CardDescription>
                        Enter the supplier, date, and received weight.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <form className="form-stack" onSubmit={m.addCollection}>
                        <Field
                          label="Find a supplier"
                          id="collection-supplier-search"
                          type="search"
                          placeholder="Search supplier name or ID"
                          value={m.collectionSupplierSearch}
                          onChange={(e) => {
                            m.setCollectionSupplierSearch(e.target.value);
                            m.setSelectedSupplier("");
                          }}
                        />
                        <Field label="Supplier" id="supplier-select">
                          <select
                            id="supplier-select"
                            value={m.selectedSupplier}
                            onChange={(e) =>
                              m.setSelectedSupplier(e.target.value)
                            }
                            required
                          >
                            <option value="">Choose a supplier</option>
                            {m.matchingCollectionSuppliers.map((s) => (
                              <option value={s.id} key={s.id}>
                                {s.id} · {s.name}
                              </option>
                            ))}
                          </select>
                        </Field>
                        {m.normalizedCollectionSearch &&
                          !m.matchingCollectionSuppliers.length && (
                            <p role="status" className="form-hint">
                              No supplier found. Try another name or ID.
                            </p>
                          )}
                        <div className="form-grid">
                          <Field
                            label="Collection date"
                            id="collection-date"
                            type="date"
                            required
                            value={m.collectionDate}
                            onChange={(e) =>
                              m.setCollectionDate(e.target.value)
                            }
                          />
                          <Field
                            label="Net weight (kg)"
                            id="collection-weight"
                            type="number"
                            placeholder="0.00"
                            min="0.01"
                            max="10000"
                            step="0.01"
                            required
                            value={m.weight}
                            onChange={(e) => m.setWeight(e.target.value)}
                          />
                        </div>
                        <div className="form-footer">
                          <span className="form-hint">
                            Check the details before saving.
                          </span>
                          <Button
                            disabled={
                              saving ||
                              !ready ||
                              !suppliers.length ||
                              !!dataError
                            }
                          >
                            <Plus size={16} />
                            {saving ? "Saving delivery…" : "Save collection"}
                          </Button>
                        </div>
                      </form>
                    </CardContent>
                  </Card>
                  <Card className="delivery-note">
                    <CardContent>
                      <span className="note-icon">
                        <Leaf />
                      </span>
                      <h2>
                        Good records.
                        <br />
                        From the very first leaf.
                      </h2>
                      <p>
                        Every delivery is saved securely with its original
                        weight. Corrections keep a clear history, so you can
                        always trace what changed.
                      </p>
                      <div>
                        <ShieldCheck size={17} /> Original records are preserved
                      </div>
                      <div>
                        <CheckCheck size={17} /> Reports include corrected
                        weights
                      </div>
                    </CardContent>
                  </Card>
                </div>
                <Card>
                  <CardHeader className="section-heading">
                    <div>
                      <CardTitle>Collection ledger</CardTitle>
                      <CardDescription>
                        Use Request correction to change a weight. Status updates
                        when an administrator approves or rejects the request.
                      </CardDescription>
                    </div>
                    <div className="search-field">
                      <Search size={17} />
                      <Input
                        aria-label="Search collections"
                        placeholder="Search supplier or date…"
                        value={recordSearch}
                        onChange={(e) => {
                          setRecordSearch(e.target.value);
                          setRecordPage(1);
                        }}
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="table-content">
                    {m.requests.error && (
                      <div className="error-banner" role="alert">
                        <p>
                          Weight corrections are unavailable because correction
                          requests could not be loaded ({m.requests.error.code || "unknown error"}).
                          Check your connection and account access, then reload.
                        </p>
                        <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
                          Reload correction requests
                        </Button>
                      </div>
                    )}
                    {m.requests.loading && <p role="status">Loading correction requests...</p>}
                    {!ready ? (
                      <div className="table-loading">
                        <Skeleton className="h-32 w-full" />
                      </div>
                    ) : !filteredRecords.length ? (
                      <Empty
                        title={
                          recordSearch
                            ? "No collections found"
                            : "No deliveries recorded yet"
                        }
                        text={
                          recordSearch
                            ? "Try a supplier name, ID, or a date in YYYY-MM-DD format."
                            : "Use the form above to record your first collection."
                        }
                      />
                    ) : (
                      collectionTable(
                        filteredRecords.slice(
                          (recordPage - 1) * 10,
                          recordPage * 10,
                        ),
                      )
                    )}
                    <Pagination
                      total={filteredRecords.length}
                      page={recordPage}
                      setPage={setRecordPage}
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>
                      Correction history{" "}
                      <Badge variant="outline">{corrections.length}</Badge>
                    </CardTitle>
                    <CardDescription>
                      A transparent record of weight adjustments.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="table-content">
                    {!correctionsLoaded ? (
                      <div className="table-loading">
                        <Skeleton className="h-20 w-full" />
                      </div>
                    ) : !corrections.length ? (
                      <Empty
                        title="All clear"
                        text="Any weight corrections will be listed here."
                      />
                    ) : (
                      <DataTable
                        headings={[
                          "Date",
                          "Supplier ID",
                          "Original (kg)",
                          "Corrected (kg)",
                          "Reason",
                        ]}
                      >
                        {corrections.map((c) => (
                          <TableRow key={c.id}>
                            <TableCell>
                              {dateLabel(
                                teaCollections.find((r) => r.id === c.id)?.date,
                              )}
                            </TableCell>
                            <TableCell>{c.supplierId}</TableCell>
                            <TableCell>{number(c.originalWeightKg)}</TableCell>
                            <TableCell className="numeric">
                              {number(c.correctedWeightKg)}
                            </TableCell>
                            <TableCell className="reason-cell">
                              {c.reason}
                            </TableCell>
                          </TableRow>
                        ))}
                      </DataTable>
                    )}
                  </CardContent>
                </Card>
              </>
            )}

            {(page === "Monthly Reports" ||
              page === "Individual Supplier Report") && (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle>
                      {page === "Monthly Reports"
                        ? "Factory collection report"
                        : "Supplier collection report"}
                    </CardTitle>
                    <CardDescription>
                      Choose your reporting period. All totals include recorded
                      corrections.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="report-toolbar">
                      {page === "Individual Supplier Report" && (
                        <Field label="Supplier" id="report-supplier">
                          <select
                            id="report-supplier"
                            value={m.selectedReportSupplier}
                            onChange={(e) =>
                              m.setSelectedReportSupplier(e.target.value)
                            }
                          >
                            <option value="">Choose a supplier</option>
                            {[...suppliers]
                              .sort((a, b) => a.id.localeCompare(b.id))
                              .map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.id} · {s.name}
                                </option>
                              ))}
                          </select>
                        </Field>
                      )}
                      <Field
                        label="Reporting month"
                        id="report-month"
                        type="month"
                        value={m.selectedMonth}
                        onChange={(e) => m.setSelectedMonth(e.target.value)}
                      />
                      {exports(page === "Individual Supplier Report")}
                    </div>
                  </CardContent>
                </Card>
                {page === "Monthly Reports" ? (
                  <>
                    <section className="metrics-grid">
                      <Metric
                        icon={Scale}
                        label="Total received"
                        loading={!ready}
                        value={
                          <>
                            <AnimatedNumber value={m.reportTotal} />
                            <small> kg</small>
                          </>
                        }
                        note={`Reporting period: ${m.selectedMonth}`}
                        accent
                      />
                      <Metric
                        icon={ClipboardList}
                        label="Total deliveries"
                        loading={!ready}
                        value={m.monthlyRecords.length}
                        note="Collections in the selected month"
                      />
                      <Metric
                        icon={Users}
                        label="Contributing suppliers"
                        loading={!ready}
                        value={
                          m.supplierReports.filter((s) => s.deliveries > 0)
                            .length
                        }
                        note="Suppliers with at least one delivery"
                      />
                    </section>
                    <Card>
                      <CardHeader>
                        <CardTitle>Supplier breakdown</CardTitle>
                        <CardDescription>
                          Monthly deliveries and final collection weights.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="table-content">
                        {!ready ? (
                          <div className="table-loading">
                            <Skeleton className="h-32 w-full" />
                          </div>
                        ) : !m.supplierReports.length ? (
                          <Empty
                            title="No suppliers to report on"
                            text="Register a supplier and record deliveries to build your monthly report."
                          />
                        ) : (
                          <DataTable
                            headings={[
                              "Supplier ID",
                              "Supplier name",
                              "Deliveries",
                              "Total weight (kg)",
                              "Details",
                            ]}
                          >
                            {m.supplierReports.map((s) => (
                              <TableRow key={s.id}>
                                <TableCell>{s.id}</TableCell>
                                <TableCell className="table-name">
                                  {s.name}
                                </TableCell>
                                <TableCell>{s.deliveries}</TableCell>
                                <TableCell className="numeric">
                                  {number(s.totalKg)}
                                </TableCell>
                                <TableCell>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      m.setSelectedReportSupplier(s.id);
                                      go("Individual Supplier Report");
                                    }}
                                  >
                                    View report
                                    <ArrowRight size={14} />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </DataTable>
                        )}
                      </CardContent>
                    </Card>
                  </>
                ) : !m.individualSupplier ? (
                  <Card>
                    <Empty
                      title="Every supplier has a story"
                      text="Choose a supplier above to see their deliveries and monthly totals."
                    />
                  </Card>
                ) : (
                  <>
                    <section className="metrics-grid">
                      <Metric
                        icon={Users}
                        label="Selected supplier"
                        value={m.individualSupplier.name}
                        note={`Supplier ID: ${m.individualSupplier.id}`}
                      />
                      <Metric
                        icon={Scale}
                        label="Monthly collection"
                        loading={!ready}
                        value={
                          <>
                            <AnimatedNumber value={m.individualTotal} />
                            <small> kg</small>
                          </>
                        }
                        note={`Reporting period: ${m.selectedMonth}`}
                        accent
                      />
                      <Metric
                        icon={ClipboardList}
                        label="Total deliveries"
                        loading={!ready}
                        value={m.individualRecords.length}
                        note="Collections in the selected month"
                      />
                    </section>
                    <Card>
                      <CardHeader>
                        <CardTitle>Delivery details</CardTitle>
                        <CardDescription>
                          Original and final weights, side by side.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="table-content">
                        {!ready ? (
                          <div className="table-loading">
                            <Skeleton className="h-32 w-full" />
                          </div>
                        ) : !m.individualRecords.length ? (
                          <Empty
                            title="No deliveries this month"
                            text="Choose another month to explore this supplier’s records."
                          />
                        ) : (
                          <DataTable
                            headings={[
                              "Date",
                              "Original (kg)",
                              "Final (kg)",
                              "Status",
                            ]}
                          >
                            {m.individualRecords.map((r) => (
                              <TableRow key={r.id}>
                                <TableCell>{dateLabel(r.date)}</TableCell>
                                <TableCell>{number(r.weightKg)}</TableCell>
                                <TableCell className="numeric">
                                  {number(effectiveWeight(r))}
                                </TableCell>
                                <TableCell>
                                  <Badge variant="secondary">
                                    {correctionById.has(r.id)
                                      ? "Corrected"
                                      : "Original"}
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            ))}
                          </DataTable>
                        )}
                      </CardContent>
                    </Card>
                  </>
                )}
              </>
            )}
          </FadeContent>
          <footer className="workspace-footer">
            <span>
              <Leaf size={13} />
              TeaCollect · From leaf to ledger.
            </span>
            <span>
              <ShieldCheck size={13} />
              Factory workspace
            </span>
          </footer>
        </main>
      </div>

      <Dialog
        open={showSupplierForm}
        onOpenChange={(open) => {
          if (!saving) setShowSupplierForm(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a supplier</DialogTitle>
            <DialogDescription>
              Give every grower a place in your network.
            </DialogDescription>
          </DialogHeader>
          <form
            className="form-stack"
            onSubmit={async (e) => {
              const success = await m.addSupplier(e);
              if (success) setShowSupplierForm(false);
            }}
          >
            <Field
              label="Supplier ID"
              id="supplier-id"
              placeholder="e.g. T001"
              value={m.supplierId}
              onChange={(e) => m.setSupplierId(e.target.value)}
              pattern="[A-Za-z0-9_-]+"
              required
            />
            <Field
              label="Full name"
              id="supplier-name"
              placeholder="Supplier’s name"
              value={m.name}
              onChange={(e) => m.setName(e.target.value)}
              required
            />
            <Field
              label="Phone number"
              id="supplier-phone"
              type="tel"
              placeholder="e.g. 077 123 4567"
              value={m.phone}
              onChange={(e) => m.setPhone(e.target.value)}
            />
            <Field
              label="Address"
              id="supplier-address"
              placeholder="Village or postal address"
              value={m.address}
              onChange={(e) => m.setAddress(e.target.value)}
            />
            <div className="dialog-actions">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setShowSupplierForm(false)}
              >
                Cancel
              </Button>
              <Button disabled={saving || !suppliersLoaded || !!dataError}>
                {saving ? "Saving…" : "Add supplier"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!m.editingSupplier}
        onOpenChange={(open) => {
          if (!open && !saving) m.cancelEdit();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit supplier</DialogTitle>
            <DialogDescription>
              Update details for {m.editingSupplier}. The supplier ID stays the
              same.
            </DialogDescription>
          </DialogHeader>
          <form className="form-stack" onSubmit={m.saveEdit}>
            <Field
              label="Full name"
              id="edit-name"
              value={m.editName}
              onChange={(e) => m.setEditName(e.target.value)}
              required
            />
            <Field
              label="Phone number"
              id="edit-phone"
              type="tel"
              value={m.editPhone}
              onChange={(e) => m.setEditPhone(e.target.value)}
            />
            <Field
              label="Address"
              id="edit-address"
              value={m.editAddress}
              onChange={(e) => m.setEditAddress(e.target.value)}
            />
            <div className="dialog-actions">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={m.cancelEdit}
              >
                Cancel
              </Button>
              <Button disabled={saving}>
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!m.editingCollection}
        onOpenChange={(open) => {
          if (!open && !saving) m.cancelCorrection();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request a weight correction</DialogTitle>
            <DialogDescription>
              {m.editingCollection?.supplierId} ·{" "}
              {dateLabel(m.editingCollection?.date)} · Original{" "}
              {number(m.editingCollection?.weightKg || 0)} kg. Each delivery
              allows one request. An administrator must approve it before totals
              change.
            </DialogDescription>
          </DialogHeader>
          <form className="form-stack" onSubmit={m.saveCorrection}>
            <Field
              label="Corrected weight (kg)"
              id="corrected-weight"
              type="number"
              min="0.01"
              max="10000"
              step="0.01"
              value={m.correctedWeight}
              onChange={(e) => m.setCorrectedWeight(e.target.value)}
              required
            />
            <Field label="Reason for correction" id="correction-reason">
              <Textarea
                id="correction-reason"
                placeholder="Explain why the weight needs to change"
                minLength={3}
                maxLength={500}
                value={m.correctionReason}
                onChange={(e) => m.setCorrectionReason(e.target.value)}
                required
              />
            </Field>
            <p className="form-hint">
              Your request stays pending until an administrator approves or
              rejects it. The original delivery remains unchanged.
            </p>
            <div className="dialog-actions">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={m.cancelCorrection}
              >
                Cancel
              </Button>
              <Button disabled={saving}>
                {saving ? "Sending…" : "Submit correction request"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
function Pagination({ total, page, setPage }) {
  if (!total) return null;
  return (
    <div className="pagination">
      <span>
        Showing {(page - 1) * 10 + 1}–{Math.min(page * 10, total)} of {total}
      </span>
      <div>
        <Button
          variant="outline"
          size="sm"
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page * 10 >= total}
          onClick={() => setPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
