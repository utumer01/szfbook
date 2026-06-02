import { useState, useEffect, useMemo, useRef } from "react";
import {
  LayoutDashboard, TrendingUp, Receipt, Repeat, CalendarDays, CheckSquare,
  Users, UserCog, Package, Settings as SettingsIcon, Plus, Pencil, Trash2,
  X, Search, Download, Upload, Wallet, ArrowUpRight, ArrowDownRight, Briefcase
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell
} from "recharts";

/* ----------------------------- constants ----------------------------- */
const STORE_KEY = "bk_data_v2";

const CURRENCIES = {
  PKR: { symbol: "Rs ", label: "Pakistani Rupee" },
  USD: { symbol: "$", label: "US Dollar" },
  EUR: { symbol: "€", label: "Euro" },
  GBP: { symbol: "£", label: "Pound" },
  INR: { symbol: "₹", label: "Indian Rupee" },
  AED: { symbol: "AED ", label: "UAE Dirham" },
};

const EXPENSE_CATEGORIES = [
  "Materials", "Inventory / Stock", "Marketing", "Travel", "Utilities",
  "Rent", "Equipment", "Software", "Logistics", "Food", "Misc",
];

const FREQUENCIES = { monthly: 1, quarterly: 1 / 3, yearly: 1 / 12, weekly: 4.33 };
const TASK_STATUS = ["To Do", "In Progress", "Done"];
const EVENT_STATUS = ["Planned", "Active", "Completed", "Cancelled"];

const seed = {
  settings: { businessName: "My Business", currency: "PKR" },
  clients: [], employees: [], products: [], fixedCosts: [],
  expenses: [], income: [], events: [], tasks: [],
};

/* ----------------------------- helpers ----------------------------- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => new Date().toISOString().slice(0, 10);
const monthKey = (d) => (d || "").slice(0, 7);
const num = (v) => (isFinite(Number(v)) ? Number(v) : 0);

async function loadData() {
  try {
    if (typeof window !== "undefined" && window.storage) {
      const res = await window.storage.get(STORE_KEY);
      if (res && res.value) return { ...seed, ...JSON.parse(res.value) };
    }
  } catch (e) { /* key missing or unavailable */ }
  return null;
}
async function persist(data) {
  try {
    if (typeof window !== "undefined" && window.storage)
      await window.storage.set(STORE_KEY, JSON.stringify(data), false);
  } catch (e) { /* ignore */ }
}

/* ----------------------------- UI atoms ----------------------------- */
function Modal({ title, onClose, children, wide }) {
  return (
    <div className="bk-overlay" onMouseDown={onClose}>
      <div className={"bk-modal" + (wide ? " wide" : "")} onMouseDown={(e) => e.stopPropagation()}>
        <div className="bk-modal-head">
          <h3>{title}</h3>
          <button className="bk-icon-btn" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="bk-modal-body">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, children, half }) {
  return (
    <label className={"bk-field" + (half ? " half" : "")}>
      <span>{label}</span>
      {children}
    </label>
  );
}

/* Generic record editor driven by a fields config */
function RecordModal({ title, fields, record, onSave, onClose, extra }) {
  const [form, setForm] = useState(record);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = () => onSave(form);
  return (
    <Modal title={title} onClose={onClose} wide={!!extra}>
      <div className="bk-form-grid">
        {fields.map((f) => (
          <Field key={f.name} label={f.label} half={f.half}>
            {f.type === "select" ? (
              <select value={form[f.name] ?? ""} onChange={(e) => set(f.name, e.target.value)}>
                <option value="">{f.placeholder || "— select —"}</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            ) : f.type === "textarea" ? (
              <textarea rows={3} value={form[f.name] ?? ""} onChange={(e) => set(f.name, e.target.value)} />
            ) : (
              <input
                type={f.type === "money" || f.type === "number" ? "number" : f.type}
                step={f.type === "money" ? "0.01" : undefined}
                value={form[f.name] ?? ""}
                onChange={(e) => set(f.name, f.type === "money" || f.type === "number" ? e.target.value : e.target.value)}
                placeholder={f.placeholder}
              />
            )}
          </Field>
        ))}
      </div>
      {extra && extra(form, set)}
      <div className="bk-modal-actions">
        <button className="bk-btn ghost" onClick={onClose}>Cancel</button>
        <button className="bk-btn" onClick={save}>Save</button>
      </div>
    </Modal>
  );
}

function DataTable({ columns, rows, onEdit, onDelete, empty }) {
  if (!rows.length)
    return <div className="bk-empty">{empty || "Nothing here yet — add your first record."}</div>;
  return (
    <div className="bk-table-wrap">
      <table className="bk-table">
        <thead>
          <tr>
            {columns.map((c) => <th key={c.key} className={c.num ? "num" : ""}>{c.label}</th>)}
            <th className="actions"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              {columns.map((c) => (
                <td key={c.key} className={c.num ? "num mono" : ""}>
                  {c.render ? c.render(r) : r[c.key]}
                </td>
              ))}
              <td className="actions">
                {onEdit && <button className="bk-icon-btn" onClick={() => onEdit(r)}><Pencil size={15} /></button>}
                {onDelete && <button className="bk-icon-btn danger" onClick={() => onDelete(r)}><Trash2 size={15} /></button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PageHead({ title, subtitle, onAdd, addLabel, search, setSearch }) {
  return (
    <div className="bk-pagehead">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="bk-pagehead-tools">
        {setSearch && (
          <div className="bk-search">
            <Search size={15} />
            <input placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        )}
        {onAdd && <button className="bk-btn" onClick={onAdd}><Plus size={16} /> {addLabel}</button>}
      </div>
    </div>
  );
}

/* ----------------------------- main app ----------------------------- */
const NAV = [
  { section: "Overview", items: [["dashboard", "Dashboard", LayoutDashboard]] },
  { section: "Money", items: [
    ["income", "Income", TrendingUp],
    ["expenses", "Expenses", Receipt],
    ["fixed", "Fixed Costs", Repeat],
  ]},
  { section: "Operations", items: [
    ["events", "Events / Jobs", CalendarDays],
    ["tasks", "Work Board", CheckSquare],
  ]},
  { section: "People & Catalog", items: [
    ["clients", "Clients", Users],
    ["employees", "Employees", UserCog],
    ["products", "Products", Package],
  ]},
  { section: "", items: [["settings", "Settings", SettingsIcon]] },
];

export default function App() {
  const [data, setData] = useState(seed);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [editing, setEditing] = useState(null); // {key, record} or null

  useEffect(() => {
    let alive = true;
    loadData().then((d) => { if (alive) { if (d) setData(d); setLoaded(true); } });
    return () => { alive = false; };
  }, []);

  useEffect(() => { if (loaded) persist(data); }, [data, loaded]);

  const cur = data.settings.currency;
  const fmt = (n) => {
    const sym = CURRENCIES[cur]?.symbol ?? "";
    return sym + num(n).toLocaleString(undefined, { maximumFractionDigits: 2 });
  };

  const upsert = (key, item) => setData((d) => {
    const list = d[key] || [];
    const exists = list.some((x) => x.id === item.id);
    return { ...d, [key]: exists ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item] };
  });
  const remove = (key, id) => setData((d) => ({ ...d, [key]: d[key].filter((x) => x.id !== id) }));

  const clientName = (id) => data.clients.find((c) => c.id === id)?.name || "—";
  const empName = (id) => data.employees.find((e) => e.id === id)?.name || "Unassigned";
  const eventName = (id) => data.events.find((e) => e.id === id)?.name || "—";

  const askDelete = (key, item, label) => {
    if (confirm(`Delete ${label || "this record"}? This can't be undone.`)) remove(key, item.id);
  };

  if (!loaded)
    return <div className="bk-loading">Loading your books…</div>;

  return (
    <div className="bk-root">
      <Styles />
      <aside className="bk-sidebar">
        <div className="bk-brand">
          <div className="bk-brand-mark"><Wallet size={18} /></div>
          <div>
            <div className="bk-brand-name">{data.settings.businessName || "My Business"}</div>
            <div className="bk-brand-sub">Ledger</div>
          </div>
        </div>
        <nav>
          {NAV.map((grp, i) => (
            <div className="bk-navgrp" key={i}>
              {grp.section && <div className="bk-navlabel">{grp.section}</div>}
              {grp.items.map(([id, label, Icon]) => (
                <button key={id} className={"bk-navitem" + (tab === id ? " active" : "")} onClick={() => setTab(id)}>
                  <Icon size={17} /> <span>{label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <main className="bk-main">
        {tab === "dashboard" && <Dashboard data={data} fmt={fmt} go={setTab} />}
        {tab === "income" && <IncomeView {...{ data, fmt, upsert, askDelete, clientName, setEditing }} />}
        {tab === "expenses" && <ExpensesView {...{ data, fmt, upsert, askDelete, setEditing }} />}
        {tab === "fixed" && <FixedView {...{ data, fmt, upsert, askDelete, setEditing }} />}
        {tab === "events" && <EventsView {...{ data, fmt, upsert, askDelete, clientName, setEditing }} />}
        {tab === "tasks" && <TasksView {...{ data, upsert, askDelete, empName, eventName, setEditing }} />}
        {tab === "clients" && <ClientsView {...{ data, upsert, askDelete, fmt, setEditing }} />}
        {tab === "employees" && <EmployeesView {...{ data, upsert, askDelete, fmt, setEditing }} />}
        {tab === "products" && <ProductsView {...{ data, fmt, upsert, askDelete, setEditing }} />}
        {tab === "settings" && <SettingsView {...{ data, setData }} />}
      </main>

      {editing && (
        <EditorRouter
          editing={editing}
          data={data}
          onClose={() => setEditing(null)}
          onSave={(rec) => { upsert(editing.key, rec); setEditing(null); }}
        />
      )}
    </div>
  );
}

/* ----------------------------- dashboard ----------------------------- */
function metric(label, value, icon, tone) {
  return { label, value, icon, tone };
}

function Dashboard({ data, fmt, go }) {
  const stats = useMemo(() => {
    const incomeTotal = data.income.reduce((s, x) => s + num(x.amount), 0);
    const eventRevenue = data.events.reduce((s, e) => s + num(e.revenue), 0);
    const eventCosts = data.events.reduce(
      (s, e) => s + (e.costs || []).reduce((a, c) => a + num(c.amount), 0), 0);
    const expenseTotal = data.expenses.reduce((s, x) => s + num(x.amount), 0);
    const revenue = incomeTotal + eventRevenue;
    const expenses = expenseTotal + eventCosts;
    const payroll = data.employees.reduce((s, e) => s + num(e.salary), 0);
    const fixedMonthly = data.fixedCosts.reduce(
      (s, f) => s + num(f.amount) * (FREQUENCIES[f.frequency] || 1), 0);
    return {
      revenue, expenses, net: revenue - expenses,
      overhead: payroll + fixedMonthly, payroll, fixedMonthly,
      openTasks: data.tasks.filter((t) => t.status !== "Done").length,
      activeEvents: data.events.filter((e) => e.status === "Active" || e.status === "Planned").length,
    };
  }, [data]);

  const series = useMemo(() => {
    const buckets = {};
    const monthsBack = 6;
    const base = new Date();
    for (let i = monthsBack - 1; i >= 0; i--) {
      const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
      const k = d.toISOString().slice(0, 7);
      buckets[k] = { month: d.toLocaleString(undefined, { month: "short" }), income: 0, expense: 0 };
    }
    const add = (k, field, v) => { if (buckets[k]) buckets[k][field] += num(v); };
    data.income.forEach((x) => add(monthKey(x.date), "income", x.amount));
    data.expenses.forEach((x) => add(monthKey(x.date), "expense", x.amount));
    data.events.forEach((e) => {
      add(monthKey(e.date), "income", e.revenue);
      (e.costs || []).forEach((c) => add(monthKey(e.date), "expense", c.amount));
    });
    return Object.values(buckets);
  }, [data]);

  const cards = [
    metric("Total Revenue", fmt(stats.revenue), <ArrowUpRight size={18} />, "pos"),
    metric("Total Expenses", fmt(stats.expenses), <ArrowDownRight size={18} />, "neg"),
    metric("Net Profit", fmt(stats.net), <Wallet size={18} />, stats.net >= 0 ? "pos" : "neg"),
    metric("Monthly Overhead", fmt(stats.overhead), <Repeat size={18} />, "neutral"),
  ];

  const mini = [
    ["Clients", data.clients.length, "clients"],
    ["Employees", data.employees.length, "employees"],
    ["Active Events / Jobs", stats.activeEvents, "events"],
    ["Open Tasks", stats.openTasks, "tasks"],
    ["Products", data.products.length, "products"],
    ["Monthly Payroll", fmt(stats.payroll), "employees"],
  ];

  return (
    <>
      <PageHead title="Dashboard" subtitle="A snapshot of where your business stands." />
      <div className="bk-cards">
        {cards.map((c, i) => (
          <div className={"bk-card stat " + c.tone} key={i}>
            <div className="bk-card-top"><span>{c.label}</span><span className="bk-card-icon">{c.icon}</span></div>
            <div className="bk-card-value mono">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="bk-card chart-card">
        <div className="bk-card-top"><span>Income vs Expenses — last 6 months</span></div>
        <div style={{ width: "100%", height: 280 }}>
          <ResponsiveContainer>
            <BarChart data={series} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e3d9c7" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#6f6757" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#6f6757" }} axisLine={false} tickLine={false}
                width={60} tickFormatter={(v) => (v >= 1000 ? (v / 1000) + "k" : v)} />
              <Tooltip formatter={(v) => fmt(v)} contentStyle={{ borderRadius: 10, border: "1px solid #e0d6c4", fontFamily: "Hanken Grotesk" }} />
              <Bar dataKey="income" name="Income" radius={[4, 4, 0, 0]} fill="#3f6f4f" />
              <Bar dataKey="expense" name="Expense" radius={[4, 4, 0, 0]} fill="#9e3b30" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bk-mini-grid">
        {mini.map(([label, val, target], i) => (
          <button className="bk-mini" key={i} onClick={() => go(target)}>
            <div className="bk-mini-val mono">{val}</div>
            <div className="bk-mini-label">{label}</div>
          </button>
        ))}
      </div>
    </>
  );
}

/* ----------------------------- money views ----------------------------- */
function useSearch(rows, keys) {
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter((r) => keys.some((k) => String(r[k] ?? "").toLowerCase().includes(q)));
  }, [rows, search, keys]);
  return { search, setSearch, filtered };
}

function IncomeView({ data, fmt, askDelete, clientName, setEditing }) {
  const rows = [...data.income].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const { search, setSearch, filtered } = useSearch(rows, ["description"]);
  const total = filtered.reduce((s, x) => s + num(x.amount), 0);
  return (
    <>
      <PageHead title="Income" subtitle={`Recorded sales & payments — total ${fmt(total)}`}
        onAdd={() => setEditing({ key: "income", record: { id: uid(), date: today(), clientId: "", description: "", amount: "" } })}
        addLabel="Add income" search={search} setSearch={setSearch} />
      <DataTable
        columns={[
          { key: "date", label: "Date" },
          { key: "description", label: "Description" },
          { key: "client", label: "Client", render: (r) => clientName(r.clientId) },
          { key: "amount", label: "Amount", num: true, render: (r) => fmt(r.amount) },
        ]}
        rows={filtered}
        onEdit={(r) => setEditing({ key: "income", record: r })}
        onDelete={(r) => askDelete("income", r, "this income record")}
        empty="No income recorded yet."
      />
    </>
  );
}

function ExpensesView({ data, fmt, askDelete, setEditing }) {
  const rows = [...data.expenses].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const { search, setSearch, filtered } = useSearch(rows, ["description", "category"]);
  const total = filtered.reduce((s, x) => s + num(x.amount), 0);
  return (
    <>
      <PageHead title="Expenses" subtitle={`Variable spending — total ${fmt(total)}`}
        onAdd={() => setEditing({ key: "expenses", record: { id: uid(), date: today(), category: "", description: "", amount: "" } })}
        addLabel="Add expense" search={search} setSearch={setSearch} />
      <DataTable
        columns={[
          { key: "date", label: "Date" },
          { key: "category", label: "Category", render: (r) => <span className="bk-tag">{r.category || "—"}</span> },
          { key: "description", label: "Description" },
          { key: "amount", label: "Amount", num: true, render: (r) => fmt(r.amount) },
        ]}
        rows={filtered}
        onEdit={(r) => setEditing({ key: "expenses", record: r })}
        onDelete={(r) => askDelete("expenses", r, "this expense")}
        empty="No expenses recorded yet."
      />
    </>
  );
}

function FixedView({ data, fmt, askDelete, setEditing }) {
  const rows = data.fixedCosts;
  const monthly = rows.reduce((s, f) => s + num(f.amount) * (FREQUENCIES[f.frequency] || 1), 0);
  return (
    <>
      <PageHead title="Fixed Costs" subtitle={`Recurring overhead — ≈ ${fmt(monthly)} / month`}
        onAdd={() => setEditing({ key: "fixedCosts", record: { id: uid(), name: "", amount: "", frequency: "monthly" } })}
        addLabel="Add fixed cost" />
      <DataTable
        columns={[
          { key: "name", label: "Name" },
          { key: "frequency", label: "Frequency", render: (r) => <span className="bk-tag">{r.frequency}</span> },
          { key: "amount", label: "Amount", num: true, render: (r) => fmt(r.amount) },
          { key: "perMonth", label: "≈ / month", num: true, render: (r) => fmt(num(r.amount) * (FREQUENCIES[r.frequency] || 1)) },
        ]}
        rows={rows}
        onEdit={(r) => setEditing({ key: "fixedCosts", record: r })}
        onDelete={(r) => askDelete("fixedCosts", r, r.name)}
        empty="No fixed costs yet (rent, subscriptions, etc.)."
      />
    </>
  );
}

/* ----------------------------- events ----------------------------- */
function EventsView({ data, fmt, askDelete, clientName, setEditing }) {
  const rows = [...data.events].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const { search, setSearch, filtered } = useSearch(rows, ["name"]);
  const costOf = (e) => (e.costs || []).reduce((s, c) => s + num(c.amount), 0);
  return (
    <>
      <PageHead title="Events / Jobs" subtitle="Track revenue, costs and profit per event or job."
        onAdd={() => setEditing({ key: "events", record: { id: uid(), name: "", clientId: "", date: today(), status: "Planned", revenue: "", costs: [] } })}
        addLabel="Add event" search={search} setSearch={setSearch} />
      <DataTable
        columns={[
          { key: "name", label: "Event / Job" },
          { key: "client", label: "Client", render: (r) => clientName(r.clientId) },
          { key: "date", label: "Date" },
          { key: "status", label: "Status", render: (r) => <span className={"bk-status s-" + r.status}>{r.status}</span> },
          { key: "revenue", label: "Revenue", num: true, render: (r) => fmt(r.revenue) },
          { key: "cost", label: "Cost", num: true, render: (r) => fmt(costOf(r)) },
          { key: "profit", label: "Profit", num: true, render: (r) => {
              const p = num(r.revenue) - costOf(r);
              return <span className={p >= 0 ? "pos-text" : "neg-text"}>{fmt(p)}</span>;
            } },
        ]}
        rows={filtered}
        onEdit={(r) => setEditing({ key: "events", record: r })}
        onDelete={(r) => askDelete("events", r, r.name)}
        empty="No events or jobs yet."
      />
    </>
  );
}

/* ----------------------------- tasks (work board) ----------------------------- */
function TasksView({ data, upsert, askDelete, empName, eventName, setEditing }) {
  const move = (task, status) => upsert("tasks", { ...task, status });
  return (
    <>
      <PageHead title="Work Board" subtitle="Plan and track work across your team."
        onAdd={() => setEditing({ key: "tasks", record: { id: uid(), title: "", employeeId: "", eventId: "", status: "To Do", due: "" } })}
        addLabel="Add task" />
      <div className="bk-board">
        {TASK_STATUS.map((col) => {
          const items = data.tasks.filter((t) => t.status === col);
          return (
            <div className="bk-col" key={col}>
              <div className="bk-col-head"><span>{col}</span><span className="bk-count">{items.length}</span></div>
              <div className="bk-col-body">
                {items.length === 0 && <div className="bk-col-empty">—</div>}
                {items.map((t) => (
                  <div className="bk-tcard" key={t.id}>
                    <div className="bk-tcard-title">{t.title || "Untitled"}</div>
                    <div className="bk-tcard-meta">
                      <span><Briefcase size={12} /> {eventName(t.eventId)}</span>
                      <span><UserCog size={12} /> {empName(t.employeeId)}</span>
                    </div>
                    {t.due && <div className="bk-tcard-due">Due {t.due}</div>}
                    <div className="bk-tcard-actions">
                      <select value={t.status} onChange={(e) => move(t, e.target.value)}>
                        {TASK_STATUS.map((s) => <option key={s}>{s}</option>)}
                      </select>
                      <button className="bk-icon-btn" onClick={() => setEditing({ key: "tasks", record: t })}><Pencil size={14} /></button>
                      <button className="bk-icon-btn danger" onClick={() => askDelete("tasks", t, t.title)}><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

/* ----------------------------- people & catalog ----------------------------- */
function ClientsView({ data, askDelete, setEditing }) {
  const { search, setSearch, filtered } = useSearch(data.clients, ["name", "contact", "email"]);
  const billed = (id) =>
    data.income.filter((i) => i.clientId === id).reduce((s, x) => s + num(x.amount), 0) +
    data.events.filter((e) => e.clientId === id).reduce((s, e) => s + num(e.revenue), 0);
  return (
    <>
      <PageHead title="Clients" subtitle="Your customers and the revenue tied to them."
        onAdd={() => setEditing({ key: "clients", record: { id: uid(), name: "", contact: "", email: "", notes: "" } })}
        addLabel="Add client" search={search} setSearch={setSearch} />
      <DataTable
        columns={[
          { key: "name", label: "Name" },
          { key: "contact", label: "Phone" },
          { key: "email", label: "Email" },
          { key: "notes", label: "Notes" },
        ]}
        rows={filtered}
        onEdit={(r) => setEditing({ key: "clients", record: r })}
        onDelete={(r) => askDelete("clients", r, r.name)}
        empty="No clients added yet."
      />
    </>
  );
}

function EmployeesView({ data, fmt, askDelete, setEditing }) {
  const { search, setSearch, filtered } = useSearch(data.employees, ["name", "role"]);
  const payroll = filtered.reduce((s, e) => s + num(e.salary), 0);
  return (
    <>
      <PageHead title="Employees" subtitle={`Your team — monthly payroll ${fmt(payroll)}`}
        onAdd={() => setEditing({ key: "employees", record: { id: uid(), name: "", role: "", salary: "", contact: "" } })}
        addLabel="Add employee" search={search} setSearch={setSearch} />
      <DataTable
        columns={[
          { key: "name", label: "Name" },
          { key: "role", label: "Role" },
          { key: "contact", label: "Contact" },
          { key: "salary", label: "Monthly salary", num: true, render: (r) => fmt(r.salary) },
        ]}
        rows={filtered}
        onEdit={(r) => setEditing({ key: "employees", record: r })}
        onDelete={(r) => askDelete("employees", r, r.name)}
        empty="No employees added yet."
      />
    </>
  );
}

function ProductsView({ data, fmt, askDelete, setEditing }) {
  const { search, setSearch, filtered } = useSearch(data.products, ["name"]);
  return (
    <>
      <PageHead title="Products & Services" subtitle="Your price list, with cost and margin per item."
        onAdd={() => setEditing({ key: "products", record: { id: uid(), name: "", price: "", cost: "" } })}
        addLabel="Add product" search={search} setSearch={setSearch} />
      <DataTable
        columns={[
          { key: "name", label: "Item" },
          { key: "cost", label: "Unit cost", num: true, render: (r) => fmt(r.cost) },
          { key: "price", label: "Sale price", num: true, render: (r) => fmt(r.price) },
          { key: "margin", label: "Margin", num: true, render: (r) => {
              const m = num(r.price) - num(r.cost);
              const pct = num(r.price) ? Math.round((m / num(r.price)) * 100) : 0;
              return <span className={m >= 0 ? "pos-text" : "neg-text"}>{fmt(m)} ({pct}%)</span>;
            } },
        ]}
        rows={filtered}
        onEdit={(r) => setEditing({ key: "products", record: r })}
        onDelete={(r) => askDelete("products", r, r.name)}
        empty="No products or services yet."
      />
    </>
  );
}

/* ----------------------------- settings ----------------------------- */
function SettingsView({ data, setData }) {
  const fileRef = useRef(null);
  const setS = (k, v) => setData((d) => ({ ...d, settings: { ...d.settings, [k]: v } }));

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "bookkeeping-backup.json"; a.click();
    URL.revokeObjectURL(url);
  };
  const importData = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (confirm("Replace all current data with this backup?")) setData({ ...seed, ...parsed });
      } catch { alert("That file couldn't be read as a valid backup."); }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <>
      <PageHead title="Settings" subtitle="Business details and data backup." />
      <div className="bk-card pad">
        <div className="bk-form-grid">
          <Field label="Business name">
            <input value={data.settings.businessName} onChange={(e) => setS("businessName", e.target.value)} />
          </Field>
          <Field label="Currency">
            <select value={data.settings.currency} onChange={(e) => setS("currency", e.target.value)}>
              {Object.entries(CURRENCIES).map(([k, v]) => (
                <option key={k} value={k}>{k} — {v.label}</option>
              ))}
            </select>
          </Field>
        </div>
      </div>

      <div className="bk-card pad">
        <h3 className="bk-sub">Backup & restore</h3>
        <p className="bk-note">Your data is saved automatically in this app. Export a copy to keep it safe, or restore from a previous backup.</p>
        <div className="bk-row-btns">
          <button className="bk-btn" onClick={exportData}><Download size={16} /> Export backup</button>
          <button className="bk-btn ghost" onClick={() => fileRef.current?.click()}><Upload size={16} /> Import backup</button>
          <input ref={fileRef} type="file" accept="application/json" style={{ display: "none" }} onChange={importData} />
        </div>
      </div>
    </>
  );
}

/* ----------------------------- editor router ----------------------------- */
function EditorRouter({ editing, data, onClose, onSave }) {
  const { key, record } = editing;
  const clientOpts = data.clients.map((c) => ({ value: c.id, label: c.name }));
  const empOpts = data.employees.map((e) => ({ value: e.id, label: e.name }));
  const eventOpts = data.events.map((e) => ({ value: e.id, label: e.name }));
  const isNew = !data[key].some((x) => x.id === record.id);
  const t = (base) => (isNew ? "Add " : "Edit ") + base;

  const configs = {
    income: {
      title: t("income"),
      fields: [
        { name: "date", label: "Date", type: "date", half: true },
        { name: "amount", label: "Amount", type: "money", half: true },
        { name: "clientId", label: "Client", type: "select", options: clientOpts },
        { name: "description", label: "Description", type: "text" },
      ],
    },
    expenses: {
      title: t("expense"),
      fields: [
        { name: "date", label: "Date", type: "date", half: true },
        { name: "amount", label: "Amount", type: "money", half: true },
        { name: "category", label: "Category", type: "select", options: EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c })) },
        { name: "description", label: "Description", type: "text" },
      ],
    },
    fixedCosts: {
      title: t("fixed cost"),
      fields: [
        { name: "name", label: "Name", type: "text" },
        { name: "amount", label: "Amount", type: "money", half: true },
        { name: "frequency", label: "Frequency", type: "select", half: true, placeholder: "monthly",
          options: Object.keys(FREQUENCIES).map((f) => ({ value: f, label: f })) },
      ],
    },
    clients: {
      title: t("client"),
      fields: [
        { name: "name", label: "Name", type: "text" },
        { name: "contact", label: "Phone", type: "text", half: true },
        { name: "email", label: "Email", type: "text", half: true },
        { name: "notes", label: "Notes", type: "textarea" },
      ],
    },
    employees: {
      title: t("employee"),
      fields: [
        { name: "name", label: "Name", type: "text", half: true },
        { name: "role", label: "Role", type: "text", half: true },
        { name: "salary", label: "Monthly salary", type: "money", half: true },
        { name: "contact", label: "Contact", type: "text", half: true },
      ],
    },
    products: {
      title: t("product / service"),
      fields: [
        { name: "name", label: "Item name", type: "text" },
        { name: "cost", label: "Unit cost", type: "money", half: true },
        { name: "price", label: "Sale price", type: "money", half: true },
      ],
    },
    tasks: {
      title: t("task"),
      fields: [
        { name: "title", label: "Task", type: "text" },
        { name: "employeeId", label: "Assign to", type: "select", half: true, options: empOpts },
        { name: "eventId", label: "Event / Job", type: "select", half: true, options: eventOpts },
        { name: "status", label: "Status", type: "select", half: true, options: TASK_STATUS.map((s) => ({ value: s, label: s })) },
        { name: "due", label: "Due date", type: "date", half: true },
      ],
    },
  };

  // Events need a custom nested cost-items editor
  if (key === "events") {
    return (
      <RecordModal
        title={t("event / job")}
        onClose={onClose}
        onSave={onSave}
        record={record}
        fields={[
          { name: "name", label: "Event / Job name", type: "text" },
          { name: "clientId", label: "Client", type: "select", half: true, options: clientOpts },
          { name: "date", label: "Date", type: "date", half: true },
          { name: "status", label: "Status", type: "select", half: true, options: EVENT_STATUS.map((s) => ({ value: s, label: s })) },
          { name: "revenue", label: "Revenue / quoted price", type: "money", half: true },
        ]}
        extra={(form, set) => {
          const costs = form.costs || [];
          const total = costs.reduce((s, c) => s + num(c.amount), 0);
          const profit = num(form.revenue) - total;
          const update = (id, patch) => set("costs", costs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
          const addCost = () => set("costs", [...costs, { id: uid(), desc: "", amount: "" }]);
          const delCost = (id) => set("costs", costs.filter((c) => c.id !== id));
          return (
            <div className="bk-costs">
              <div className="bk-costs-head">
                <span>Cost breakdown</span>
                <button className="bk-btn sm" onClick={addCost}><Plus size={14} /> Add line</button>
              </div>
              {costs.length === 0 && <div className="bk-col-empty">No cost lines yet.</div>}
              {costs.map((c) => (
                <div className="bk-cost-row" key={c.id}>
                  <input placeholder="What for?" value={c.desc} onChange={(e) => update(c.id, { desc: e.target.value })} />
                  <input type="number" step="0.01" placeholder="0" value={c.amount} onChange={(e) => update(c.id, { amount: e.target.value })} />
                  <button className="bk-icon-btn danger" onClick={() => delCost(c.id)}><Trash2 size={14} /></button>
                </div>
              ))}
              <div className="bk-costs-foot">
                <span>Total cost <b className="mono">{total.toLocaleString()}</b></span>
                <span className={profit >= 0 ? "pos-text" : "neg-text"}>Profit <b className="mono">{profit.toLocaleString()}</b></span>
              </div>
            </div>
          );
        }}
      />
    );
  }

  const cfg = configs[key];
  if (!cfg) return null;
  return <RecordModal title={cfg.title} fields={cfg.fields} record={record} onSave={onSave} onClose={onClose} />;
}

/* ----------------------------- styles ----------------------------- */
function Styles() {
  return (
    <style>{`
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Hanken+Grotesk:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');

:root{
  --ink:#1c2435; --ink-soft:#283149; --paper:#f3ede1; --card:#fbf8f1;
  --line:#e3d9c7; --line-soft:#ece3d2; --brass:#a9772a; --brass-deep:#8a5e16;
  --green:#3f6f4f; --red:#9e3b30; --muted:#6f6757; --text:#26221b;
}
*{box-sizing:border-box;}
.bk-root{display:flex; min-height:100vh; background:var(--paper);
  font-family:'Hanken Grotesk',sans-serif; color:var(--text);
  background-image:radial-gradient(#e8dfcd 0.6px, transparent 0.6px); background-size:22px 22px;}
.bk-loading{display:flex;align-items:center;justify-content:center;min-height:100vh;
  font-family:'Fraunces',serif;font-size:20px;color:var(--muted);background:#f3ede1;}
.mono{font-family:'IBM Plex Mono',monospace; font-feature-settings:"tnum";}
h1{font-family:'Fraunces',serif;font-weight:600;}

/* sidebar */
.bk-sidebar{width:248px;flex-shrink:0;background:var(--ink);color:#dcd5c6;
  padding:22px 14px;position:sticky;top:0;height:100vh;overflow-y:auto;}
.bk-brand{display:flex;align-items:center;gap:11px;padding:4px 8px 20px;}
.bk-brand-mark{width:38px;height:38px;border-radius:10px;background:var(--brass);
  display:flex;align-items:center;justify-content:center;color:#1c2435;}
.bk-brand-name{font-family:'Fraunces',serif;font-size:16px;color:#f6f1e6;font-weight:600;line-height:1.1;
  max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.bk-brand-sub{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#8c8674;margin-top:2px;}
.bk-navgrp{margin-bottom:14px;}
.bk-navlabel{font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;color:#7d7763;padding:8px 10px 6px;}
.bk-navitem{display:flex;align-items:center;gap:11px;width:100%;border:0;background:transparent;
  color:#cfc8b8;padding:9px 11px;border-radius:9px;cursor:pointer;font-size:14px;font-family:inherit;
  text-align:left;transition:all .15s;}
.bk-navitem:hover{background:var(--ink-soft);color:#fff;}
.bk-navitem.active{background:var(--brass);color:#1c2435;font-weight:600;}

/* main */
.bk-main{flex:1;padding:30px 38px 60px;max-width:1180px;}
.bk-pagehead{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:22px;flex-wrap:wrap;}
.bk-pagehead h1{font-size:30px;letter-spacing:-.01em;margin:0;}
.bk-pagehead p{margin:5px 0 0;color:var(--muted);font-size:14px;}
.bk-pagehead-tools{display:flex;align-items:center;gap:10px;}

.bk-btn{display:inline-flex;align-items:center;gap:7px;background:var(--ink);color:#f6f1e6;
  border:0;border-radius:9px;padding:10px 15px;font-size:14px;font-family:inherit;font-weight:600;
  cursor:pointer;transition:transform .12s,background .15s;}
.bk-btn:hover{background:var(--ink-soft);transform:translateY(-1px);}
.bk-btn.ghost{background:transparent;color:var(--ink);border:1.5px solid var(--line);}
.bk-btn.ghost:hover{background:#fff;}
.bk-btn.sm{padding:6px 11px;font-size:13px;}
.bk-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;
  border:0;background:transparent;border-radius:8px;color:var(--muted);cursor:pointer;transition:all .15s;}
.bk-icon-btn:hover{background:var(--line-soft);color:var(--ink);}
.bk-icon-btn.danger:hover{background:#f3dcd8;color:var(--red);}

.bk-search{display:flex;align-items:center;gap:7px;background:#fff;border:1.5px solid var(--line);
  border-radius:9px;padding:0 11px;color:var(--muted);}
.bk-search input{border:0;outline:0;background:transparent;padding:9px 0;font-family:inherit;font-size:14px;width:150px;color:var(--text);}

/* cards */
.bk-cards{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:18px;}
.bk-card{background:var(--card);border:1px solid var(--line);border-radius:14px;
  box-shadow:0 1px 0 rgba(0,0,0,.02),0 8px 24px -18px rgba(40,30,10,.35);}
.bk-card.pad{padding:22px;margin-bottom:16px;}
.bk-card.stat{padding:17px 18px;}
.bk-card-top{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:var(--muted);font-weight:600;}
.bk-card-icon{color:var(--brass);}
.bk-card.stat.pos .bk-card-icon{color:var(--green);}
.bk-card.stat.neg .bk-card-icon{color:var(--red);}
.bk-card-value{font-size:26px;font-weight:600;margin-top:12px;letter-spacing:-.01em;color:var(--ink);}
.bk-card.stat.neg .bk-card-value{color:var(--red);}
.chart-card{padding:18px 18px 8px;margin-bottom:18px;}

.bk-mini-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:12px;}
.bk-mini{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:15px;
  text-align:left;cursor:pointer;transition:transform .12s,border-color .15s;font-family:inherit;}
.bk-mini:hover{transform:translateY(-2px);border-color:var(--brass);}
.bk-mini-val{font-size:21px;font-weight:600;color:var(--ink);}
.bk-mini-label{font-size:12px;color:var(--muted);margin-top:3px;}

/* table */
.bk-table-wrap{background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden;
  box-shadow:0 8px 24px -20px rgba(40,30,10,.35);}
.bk-table{width:100%;border-collapse:collapse;font-size:14px;}
.bk-table th{text-align:left;font-weight:600;color:var(--muted);font-size:11.5px;letter-spacing:.06em;
  text-transform:uppercase;padding:13px 16px;background:#f1e9d9;border-bottom:1px solid var(--line);}
.bk-table th.num,.bk-table td.num{text-align:right;}
.bk-table th.actions{width:80px;}
.bk-table td{padding:12px 16px;border-bottom:1px solid var(--line-soft);color:var(--text);}
.bk-table tr:last-child td{border-bottom:0;}
.bk-table tbody tr:hover{background:#f7f0e2;}
.bk-table td.actions{text-align:right;white-space:nowrap;}
.bk-empty{background:var(--card);border:1px dashed var(--line);border-radius:14px;padding:46px;
  text-align:center;color:var(--muted);font-size:14px;}

.bk-tag{display:inline-block;background:#efe6d3;color:var(--brass-deep);padding:3px 9px;border-radius:20px;
  font-size:12px;font-weight:600;}
.bk-status{display:inline-block;padding:3px 10px;border-radius:20px;font-size:12px;font-weight:600;}
.s-Planned{background:#e7ecf5;color:#3a4a6b;}
.s-Active{background:#e3f0e6;color:var(--green);}
.s-Completed{background:#efe6d3;color:var(--brass-deep);}
.s-Cancelled{background:#f1e2e0;color:var(--red);}
.pos-text{color:var(--green);font-weight:600;}
.neg-text{color:var(--red);font-weight:600;}

/* board */
.bk-board{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;}
.bk-col{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;min-height:200px;}
.bk-col-head{display:flex;justify-content:space-between;align-items:center;font-weight:600;color:var(--ink);
  padding:2px 4px 12px;font-size:14px;}
.bk-count{background:var(--line-soft);color:var(--muted);border-radius:20px;padding:1px 9px;font-size:12px;}
.bk-col-body{display:flex;flex-direction:column;gap:10px;}
.bk-col-empty{color:var(--muted);font-size:13px;text-align:center;padding:14px;}
.bk-tcard{background:#fff;border:1px solid var(--line);border-radius:11px;padding:12px;}
.bk-tcard-title{font-weight:600;font-size:14px;margin-bottom:7px;color:var(--ink);}
.bk-tcard-meta{display:flex;flex-direction:column;gap:4px;color:var(--muted);font-size:12px;}
.bk-tcard-meta span{display:flex;align-items:center;gap:5px;}
.bk-tcard-due{font-size:12px;color:var(--brass-deep);margin-top:6px;font-weight:600;}
.bk-tcard-actions{display:flex;align-items:center;gap:5px;margin-top:10px;}
.bk-tcard-actions select{flex:1;}

/* forms / selects / inputs */
input,select,textarea{font-family:'Hanken Grotesk',sans-serif;font-size:14px;color:var(--text);
  border:1.5px solid var(--line);border-radius:9px;padding:9px 11px;background:#fff;width:100%;outline:none;}
input:focus,select:focus,textarea:focus{border-color:var(--brass);box-shadow:0 0 0 3px rgba(169,119,42,.12);}
select{cursor:pointer;}
.bk-tcard-actions select{padding:6px 8px;font-size:13px;}

/* modal */
.bk-overlay{position:fixed;inset:0;background:rgba(28,36,53,.45);backdrop-filter:blur(2px);
  display:flex;align-items:flex-start;justify-content:center;padding:6vh 16px;z-index:50;}
.bk-modal{background:var(--card);border-radius:16px;width:100%;max-width:440px;
  box-shadow:0 30px 70px -25px rgba(20,15,5,.6);animation:pop .18s ease;}
.bk-modal.wide{max-width:560px;}
@keyframes pop{from{opacity:0;transform:translateY(10px) scale(.98);}to{opacity:1;transform:none;}}
.bk-modal-head{display:flex;justify-content:space-between;align-items:center;padding:18px 20px;
  border-bottom:1px solid var(--line);}
.bk-modal-head h3{margin:0;font-family:'Fraunces',serif;font-size:19px;font-weight:600;color:var(--ink);}
.bk-modal-body{padding:20px;}
.bk-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:13px;}
.bk-field{display:flex;flex-direction:column;gap:6px;grid-column:span 2;}
.bk-field.half{grid-column:span 1;}
.bk-field span{font-size:12.5px;font-weight:600;color:var(--muted);}
.bk-modal-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:20px;}

/* event costs */
.bk-costs{margin-top:16px;border-top:1px solid var(--line);padding-top:14px;}
.bk-costs-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;
  font-weight:600;font-size:13px;color:var(--ink);}
.bk-cost-row{display:grid;grid-template-columns:1fr 120px 34px;gap:8px;margin-bottom:8px;align-items:center;}
.bk-costs-foot{display:flex;justify-content:space-between;margin-top:10px;font-size:13px;color:var(--muted);}
.bk-costs-foot b{color:var(--ink);margin-left:5px;}

.bk-sub{font-family:'Fraunces',serif;font-size:17px;margin:0 0 6px;color:var(--ink);}
.bk-note{font-size:13.5px;color:var(--muted);margin:0 0 16px;line-height:1.5;}
.bk-row-btns{display:flex;gap:10px;flex-wrap:wrap;}

@media(max-width:1000px){
  .bk-cards{grid-template-columns:repeat(2,1fr);}
  .bk-mini-grid{grid-template-columns:repeat(3,1fr);}
  .bk-board{grid-template-columns:1fr;}
}
@media(max-width:680px){
  .bk-sidebar{display:none;}
  .bk-main{padding:20px 16px 50px;}
  .bk-cards{grid-template-columns:1fr;}
  .bk-mini-grid{grid-template-columns:repeat(2,1fr);}
  .bk-form-grid{grid-template-columns:1fr;}
  .bk-field,.bk-field.half{grid-column:span 1;}
}
    `}</style>
  );
}
