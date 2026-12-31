function $() {
  const r = globalThis.Sunrice;
  if (!r)
    throw new Error("[sunrice] This script runs outside the Sunrice admin panel (window.Sunrice is missing).");
  return r;
}
function _(r) {
  const n = $();
  if (n.version !== 3)
    throw new Error(`[sunrice] This plugin was built for admin runtime 3, but the panel runs ${n.version}. Rebuild it with a matching @imajiner/admin-sdk.`);
  for (const [a, t] of Object.entries(r.pages ?? {}))
    n.registerPage(a, t);
  for (const [a, t] of Object.entries(r.lazyPages ?? {}))
    n.registerPageLoader(a, t);
}
function l(r, n = {}) {
  return $().t(r, n);
}
function B(r = "") {
  return $().adminUrl(r);
}
const E = globalThis.Sunrice;
if (!E) throw new Error("[sunrice] This bundle needs the Sunrice admin panel (window.Sunrice is missing).");
const e = E.modules["react/jsx-runtime"], P = globalThis.Sunrice;
if (!P) throw new Error("[sunrice] This bundle needs the Sunrice admin panel (window.Sunrice is missing).");
const S = P.modules["@inertiajs/react"], I = globalThis.Sunrice;
if (!I) throw new Error("[sunrice] This bundle needs the Sunrice admin panel (window.Sunrice is missing).");
const O = I.modules.react, F = globalThis.Sunrice;
if (!F) throw new Error("[sunrice] This bundle needs the Sunrice admin panel (window.Sunrice is missing).");
const s = F.modules["@imajiner/admin-sdk/ui"], C = { to_pick_up: "warning", out: "success", late: "destructive", waiting: "destructive", returned: "secondary", block: "outline" }, T = (r) => r.props.flash?.error ?? "";
function z({ booking: r, locationLabel: n, stages: a, returnConditions: t, canUpdate: i }) {
  const x = B("rental/bookings"), u = `${x}/${r.id}/actions`;
  s.useBreadcrumbs([{ label: l("Rentals") }, { label: l("Bookings"), href: x }, { label: r.title }]);
  const [j, m] = s.useConfirm(), [p, f] = O.useState(null), w = () => j(l("Does the customer have the item?"), () => new Promise((c) => S.router.post(`${u}/picked-up`, {}, {
    preserveScroll: !0,
    onSuccess: (h) => c(T(h) === ""),
    onError: () => c(!1)
  })), { label: l("Mark as picked up") }), v = [
    { key: "picked-up", label: l("Mark as picked up"), run: w, offered: r.pickedUpAt === null && r.returnedAt === null },
    { key: "returned", label: l("Mark as returned"), run: () => f("returned"), offered: r.returnedAt === null },
    { key: "dates", label: l("Change dates"), run: () => f("dates"), offered: r.returnedAt === null }
  ].filter((c) => i && c.offered), d = v.find((c) => c.key === (r.status === "waiting" ? "dates" : v[0].key));
  return /* @__PURE__ */ e.jsxs("div", { className: "rental-booking", children: [
    /* @__PURE__ */ e.jsx(S.Head, { title: r.title }),
    m,
    /* @__PURE__ */ e.jsx(
      s.PageHeader,
      {
        title: r.title,
        back: { href: x, label: l("Back to :resource", { resource: l("Bookings").toLowerCase() }) },
        primary: d && /* @__PURE__ */ e.jsx(s.Button, { onClick: d.run, children: d.label }),
        menu: [
          ...v.filter((c) => c !== d).map((c) => ({ label: c.label, onSelect: c.run })),
          ...r.orderHref ? [{ label: l("Open order"), href: r.orderHref }] : []
        ],
        children: /* @__PURE__ */ e.jsx(s.Badge, { variant: C[r.status], children: l(a[r.status]) })
      }
    ),
    /* @__PURE__ */ e.jsx(s.Card, { children: /* @__PURE__ */ e.jsx(s.CardContent, { children: /* @__PURE__ */ e.jsxs("dl", { className: "rental-facts", children: [
      /* @__PURE__ */ e.jsx(g, { label: l("Order number"), children: /* @__PURE__ */ e.jsx(R, { href: r.orderHref, children: r.order }) }),
      /* @__PURE__ */ e.jsx(g, { label: l("Customer"), children: r.customer }),
      /* @__PURE__ */ e.jsx(g, { label: l("Unit"), children: /* @__PURE__ */ e.jsx(R, { href: r.unitHref, children: r.unit }) }),
      /* @__PURE__ */ e.jsx(g, { label: l("Product"), children: r.item }),
      /* @__PURE__ */ e.jsx(g, { label: n, children: r.location }),
      /* @__PURE__ */ e.jsx(g, { label: l("Pickup day"), children: s.formatDate(r.start) }),
      /* @__PURE__ */ e.jsx(g, { label: l("Return day"), children: s.formatDate(r.end) }),
      /* @__PURE__ */ e.jsx(g, { label: l("Picked up at"), children: r.pickedUpAt && s.formatDateTime(r.pickedUpAt) }),
      /* @__PURE__ */ e.jsx(g, { label: l("Returned at"), children: r.returnedAt && s.formatDateTime(r.returnedAt) }),
      r.condition && /* @__PURE__ */ e.jsx(g, { label: l("Item condition"), children: r.condition === "good" ? l("Good") : l(t[r.condition] ?? r.condition) }),
      r.note && /* @__PURE__ */ e.jsx(g, { label: l("Note"), children: r.note })
    ] }) }) }),
    p === "returned" && /* @__PURE__ */ e.jsx(q, { url: `${u}/returned`, conditions: t, onClose: () => f(null) }),
    p === "dates" && /* @__PURE__ */ e.jsx(Z, { url: `${u}/dates`, booking: r, onClose: () => f(null) })
  ] });
}
function q({ url: r, conditions: n, onClose: a }) {
  const t = S.useForm({ condition: "good", note: "" });
  return /* @__PURE__ */ e.jsxs(H, { title: l("Mark as returned"), description: l("In repair, the unit stays out of bookings until you mark it as good again."), form: t, url: r, onClose: a, children: [
    /* @__PURE__ */ e.jsx(N, { id: "rental-condition", label: l("It came back"), error: t.errors.condition, children: /* @__PURE__ */ e.jsxs(s.Select, { value: t.data.condition, onValueChange: (i) => t.setData("condition", i), children: [
      /* @__PURE__ */ e.jsx(s.SelectTrigger, { id: "rental-condition", "aria-invalid": !!t.errors.condition, children: /* @__PURE__ */ e.jsx(s.SelectValue, {}) }),
      /* @__PURE__ */ e.jsx(s.SelectContent, { children: Object.entries(n).map(([i, x]) => /* @__PURE__ */ e.jsx(s.SelectItem, { value: i, children: l(x) }, i)) })
    ] }) }),
    /* @__PURE__ */ e.jsx(N, { id: "rental-note", label: l("Note (damage, stains, missing parts)"), error: t.errors.note, children: /* @__PURE__ */ e.jsx(
      s.Textarea,
      {
        id: "rental-note",
        maxLength: 500,
        value: t.data.note,
        "aria-invalid": !!t.errors.note,
        onChange: (i) => t.setData("note", i.target.value)
      }
    ) })
  ] });
}
function Z({ url: r, booking: n, onClose: a }) {
  const t = S.useForm({ start: n.start, end: n.end });
  return /* @__PURE__ */ e.jsxs(H, { title: l("Change dates"), description: l("The unit stays the same when it is free on these days. Otherwise the booking gets another free unit."), form: t, url: r, onClose: a, children: [
    /* @__PURE__ */ e.jsx(N, { id: "rental-start", label: l("Pickup day"), error: t.errors.start, children: /* @__PURE__ */ e.jsx(s.DatePicker, { id: "rental-start", required: !0, value: t.data.start, invalid: !!t.errors.start, onChange: (i) => t.setData("start", i ?? "") }) }),
    /* @__PURE__ */ e.jsx(N, { id: "rental-end", label: l("Return day"), error: t.errors.end, children: /* @__PURE__ */ e.jsx(s.DatePicker, { id: "rental-end", required: !0, value: t.data.end, invalid: !!t.errors.end, onChange: (i) => t.setData("end", i ?? "") }) })
  ] });
}
function H({ title: r, description: n, form: a, url: t, onClose: i, children: x }) {
  const [u, j] = O.useState(""), m = (p) => {
    p.preventDefault(), j(""), a.post(t, { preserveScroll: !0, onSuccess: (f) => T(f) === "" ? i() : j(T(f)) });
  };
  return /* @__PURE__ */ e.jsx(s.Dialog, { open: !0, dirty: a.isDirty, onOpenChange: (p) => !p && i(), children: /* @__PURE__ */ e.jsx(s.DialogContent, { children: /* @__PURE__ */ e.jsxs("form", { className: "rental-form", onSubmit: m, children: [
    /* @__PURE__ */ e.jsxs(s.DialogHeader, { children: [
      /* @__PURE__ */ e.jsx(s.DialogTitle, { children: r }),
      /* @__PURE__ */ e.jsx(s.DialogDescription, { children: n })
    ] }),
    x,
    u !== "" && /* @__PURE__ */ e.jsx("p", { role: "alert", className: "rental-error", children: u }),
    /* @__PURE__ */ e.jsxs(s.DialogFooter, { children: [
      /* @__PURE__ */ e.jsx(s.DialogClose, { asChild: !0, children: /* @__PURE__ */ e.jsx(s.Button, { type: "button", variant: "outline", children: l("Cancel") }) }),
      /* @__PURE__ */ e.jsx(s.Button, { type: "submit", disabled: a.processing, children: r })
    ] })
  ] }) }) });
}
function N({ id: r, label: n, error: a, children: t }) {
  return /* @__PURE__ */ e.jsxs("div", { className: "rental-field", children: [
    /* @__PURE__ */ e.jsx(s.Label, { htmlFor: r, children: n }),
    t,
    a && /* @__PURE__ */ e.jsx("p", { role: "alert", className: "rental-error", children: a })
  ] });
}
function g({ label: r, children: n }) {
  return /* @__PURE__ */ e.jsxs("div", { children: [
    /* @__PURE__ */ e.jsx("dt", { children: r }),
    /* @__PURE__ */ e.jsx("dd", { children: n || "—" })
  ] });
}
function R({ href: r, children: n }) {
  return r ? /* @__PURE__ */ e.jsx(S.Link, { href: r, className: "rental-link", children: n }) : /* @__PURE__ */ e.jsx(e.Fragment, { children: n });
}
function b(r, n) {
  const a = /* @__PURE__ */ new Date(`${r}T00:00:00Z`);
  return a.setUTCDate(a.getUTCDate() + n), a.toISOString().slice(0, 10);
}
function k(r, n) {
  return (/* @__PURE__ */ new Date(`${r}T00:00:00Z`)).toLocaleDateString(n, { weekday: "short", timeZone: "UTC" });
}
function G(r, n) {
  const a = [];
  for (const t of n) {
    const i = r.find((m) => t >= m.start && t <= m.end) ?? r.find((m) => t > m.end && t <= m.until), x = i ?? r.find((m) => t > m.until && t < m.free) ?? null, u = x !== null && !i, j = a.at(-1);
    j && x && j.booking === x && j.rest === u ? j.days++ : a.push({ date: t, days: 1, booking: x, rest: u });
  }
  return a;
}
function W(r, n, a) {
  return { row: Math.min(r.row, n.length - 1), day: Math.min(r.day, a.length - 1) };
}
function J(r, n, a, t) {
  const i = a[n.row]?.find((j) => {
    const m = t.indexOf(j.date);
    return n.day >= m && n.day < m + j.days;
  }), x = i ? t.indexOf(i.date) : -1, u = {
    ArrowLeft: { row: n.row, day: x - 1 },
    ArrowRight: { row: n.row, day: x + (i?.days ?? 1) },
    ArrowUp: { row: n.row - 1, day: n.day },
    ArrowDown: { row: n.row + 1, day: n.day },
    Home: { row: n.row, day: -1 },
    End: { row: n.row, day: t.length - 1 }
  }[r];
  return u && u.row >= 0 && u.row < a.length && u.day >= -1 && u.day < t.length ? u : null;
}
const D = (r) => r.kind === "block" ? "block" : r.stage ?? "to_pick_up", U = (r, n) => r === n ? s.formatDate(r) : `${s.formatDate(r)} – ${s.formatDate(n)}`, M = (r) => l("Rest days until :date", { date: s.formatDate(b(r.free, -1)) });
function Q({ branches: r, locationLabel: n, filters: a, dates: t, today: i, total: x, perPage: u, units: j, stages: m, conditions: p }) {
  s.useBreadcrumbs([{ label: l("Rentals") }, { label: l("Calendar") }]);
  const f = B("rental/calendar"), w = (o) => S.router.get(f, { ...a, ...o }, { preserveState: !0, preserveScroll: !0, replace: !0 }), v = { ...Object.fromEntries(Object.entries(m).map(([o, y]) => [o, l(y)])), block: l("Blocked") }, d = Math.max(1, Math.ceil(x / u)), c = (a.page - 1) * u + 1, h = (o) => o < 1 || o > d ? null : `${f}?${new URLSearchParams(Object.entries({ ...a, page: o }).map(([y, V]) => [y, String(V)]))}`;
  return /* @__PURE__ */ e.jsxs("div", { className: "rental-calendar", children: [
    /* @__PURE__ */ e.jsx(S.Head, { title: l("Calendar") }),
    /* @__PURE__ */ e.jsx(s.PageHeader, { title: l("Calendar"), description: l("Each unit's rentals, blocked dates and rest days. Choose a rental to open its order.") }),
    /* @__PURE__ */ e.jsxs(s.Tabs, { value: String(a.days), onValueChange: (o) => w({ days: Number(o) }), activationMode: "manual", className: "rental-body", children: [
      /* @__PURE__ */ e.jsxs("div", { className: "rental-toolbar", children: [
        /* @__PURE__ */ e.jsx(s.Button, { variant: "outline", size: "icon", "aria-label": l("Previous :days days", { days: a.days }), onClick: () => w({ from: b(a.from, -a.days) }), children: /* @__PURE__ */ e.jsx(A, { d: "m15 18-6-6 6-6" }) }),
        /* @__PURE__ */ e.jsx(s.Button, { variant: "outline", onClick: () => w({ from: i }), children: l("Today") }),
        /* @__PURE__ */ e.jsx(s.Button, { variant: "outline", size: "icon", "aria-label": l("Next :days days", { days: a.days }), onClick: () => w({ from: b(a.from, a.days) }), children: /* @__PURE__ */ e.jsx(A, { d: "m9 18 6-6-6-6" }) }),
        /* @__PURE__ */ e.jsx(s.TabsList, { "aria-label": l("Days shown"), children: [7, 14, 28].map((o) => /* @__PURE__ */ e.jsx(s.TabsTrigger, { value: String(o), children: l(":days days", { days: o }) }, o)) }),
        /* @__PURE__ */ e.jsxs(s.Select, { value: String(a.branch), onValueChange: (o) => w({ branch: Number(o), page: 1 }), children: [
          /* @__PURE__ */ e.jsx(s.SelectTrigger, { className: "rental-location", "aria-label": n, children: /* @__PURE__ */ e.jsx(s.SelectValue, {}) }),
          /* @__PURE__ */ e.jsx(s.SelectContent, { children: r.map((o) => /* @__PURE__ */ e.jsx(s.SelectItem, { value: String(o.id), children: o.name }, o.id)) })
        ] }),
        /* @__PURE__ */ e.jsx(s.SearchInput, { value: a.search, onSearch: (o) => w({ search: o, page: 1 }), placeholder: l("Unit code, SKU or size"), "aria-label": l("Search units") })
      ] }),
      /* @__PURE__ */ e.jsx(s.TabsContent, { value: String(a.days), children: /* @__PURE__ */ e.jsxs(s.Card, { className: "rental-card", children: [
        /* @__PURE__ */ e.jsxs("div", { className: "rental-top", children: [
          /* @__PURE__ */ e.jsx("p", { className: "rental-range", "aria-live": "polite", children: U(t[0], t[t.length - 1]) }),
          /* @__PURE__ */ e.jsxs("div", { className: "rental-legend", children: [
            Object.entries(v).map(([o, y]) => /* @__PURE__ */ e.jsx(s.Badge, { variant: C[o], children: y }, o)),
            /* @__PURE__ */ e.jsx("span", { className: "rental-rest", children: l("Rest days") })
          ] })
        ] }),
        j.length === 0 ? /* @__PURE__ */ e.jsx("div", { className: "rental-empty", children: a.search !== "" ? /* @__PURE__ */ e.jsx(s.NothingMatches, { onClear: () => w({ search: "", page: 1 }) }) : l("No units here yet.") }) : /* @__PURE__ */ e.jsxs(e.Fragment, { children: [
          /* @__PURE__ */ e.jsx(X, { units: j, dates: t, today: i, words: v, conditions: p }),
          /* @__PURE__ */ e.jsx(ee, { units: j, words: v, conditions: p })
        ] }),
        x > 0 && /* @__PURE__ */ e.jsx(
          s.ListFooter,
          {
            from: j.length > 0 ? c : null,
            to: j.length > 0 ? c + j.length - 1 : null,
            total: x,
            page: a.page,
            pages: d,
            prevUrl: h(a.page - 1),
            nextUrl: h(a.page + 1)
          }
        )
      ] }) })
    ] })
  ] });
}
function X({ units: r, dates: n, today: a, words: t, conditions: i }) {
  const x = document.documentElement.lang || void 0, u = r.map((d) => G(d.bookings, n)), [j, m] = O.useState({ row: 0, day: -1 }), p = W(j, u, n), f = (d, c) => {
    const h = c ? n.indexOf(c.date) : -1;
    return { "data-stop": `${d}:${h}`, tabIndex: d === p.row && p.day >= h && p.day < h + (c?.days ?? 1) ? 0 : -1 };
  }, w = (d) => {
    const c = d.ctrlKey || d.metaKey || d.altKey || d.shiftKey ? null : J(d.key, p, u, n);
    if (!c) return;
    d.preventDefault(), m(c);
    const h = u[c.row].find((o) => n.indexOf(o.date) <= c.day && c.day < n.indexOf(o.date) + o.days);
    d.currentTarget.querySelector(`[data-stop="${c.row}:${h ? n.indexOf(h.date) : -1}"]`)?.focus();
  }, v = (d) => {
    const [c, h] = (d.target.dataset.stop ?? "").split(":").map(Number), o = u[c]?.find((y) => n.indexOf(y.date) === h);
    h !== void 0 && m((y) => y.row === c && y.day >= h && y.day < h + (o?.days ?? 1) ? y : { row: c, day: h });
  };
  return /* @__PURE__ */ e.jsx("div", { className: "rental-scroll", children: /* @__PURE__ */ e.jsxs("table", { role: "grid", "aria-label": l("Calendar"), className: "rental-grid", onKeyDown: w, onFocus: v, style: { "--rental-days": n.length }, children: [
    /* @__PURE__ */ e.jsx("thead", { children: /* @__PURE__ */ e.jsxs("tr", { children: [
      /* @__PURE__ */ e.jsx("th", { scope: "col", className: "rental-unit", children: l("Unit") }),
      n.map((d) => /* @__PURE__ */ e.jsxs("th", { scope: "col", "aria-current": d === a ? "date" : void 0, children: [
        /* @__PURE__ */ e.jsxs("span", { className: "rental-sr", children: [
          k(d, x),
          ", ",
          s.formatDate(d)
        ] }),
        /* @__PURE__ */ e.jsxs("span", { "aria-hidden": !0, children: [
          k(d, x),
          /* @__PURE__ */ e.jsx("br", {}),
          Number(d.slice(8))
        ] })
      ] }, d))
    ] }) }),
    /* @__PURE__ */ e.jsx("tbody", { children: r.map((d, c) => /* @__PURE__ */ e.jsxs("tr", { children: [
      /* @__PURE__ */ e.jsx("th", { scope: "row", className: "rental-unit", children: /* @__PURE__ */ e.jsx(K, { unit: d, conditions: i, stop: f(c) }) }),
      u[c].map((h) => /* @__PURE__ */ e.jsx(
        "td",
        {
          colSpan: h.days,
          className: d.available ? void 0 : "rental-off",
          ...h.booking ? {} : { ...f(c, h), "aria-label": `${l("Nothing on :date", { date: s.formatDate(h.date) })}, ${d.code}` },
          children: h.booking && /* @__PURE__ */ e.jsx(Y, { unit: d, segment: h, booking: h.booking, words: t, stop: f(c, h) })
        },
        h.date
      ))
    ] }, d.id)) })
  ] }) });
}
function Y({ unit: r, segment: n, booking: a, words: t, stop: i }) {
  if (n.rest) {
    const p = `${M(a)}, ${a.label}, ${r.code}`;
    return /* @__PURE__ */ e.jsx(L, { text: p, children: /* @__PURE__ */ e.jsxs("div", { className: "rental-rest", ...i, children: [
      /* @__PURE__ */ e.jsx("span", { className: "rental-sr", children: p }),
      /* @__PURE__ */ e.jsx("span", { "aria-hidden": !0, children: l("Rest days") })
    ] }) });
  }
  const x = t[D(a)], u = [.../* @__PURE__ */ new Set([a.label, x])].concat(U(a.start, a.end), r.code).join(", "), j = /* @__PURE__ */ e.jsxs(e.Fragment, { children: [
    /* @__PURE__ */ e.jsx("span", { className: "rental-sr", children: u }),
    /* @__PURE__ */ e.jsx("span", { "aria-hidden": !0, children: a.label }),
    a.label !== x && /* @__PURE__ */ e.jsx("span", { "aria-hidden": !0, children: x })
  ] }), m = {
    className: "rental-bar",
    ...i,
    "data-began": a.start < n.date ? "" : void 0,
    "data-goes-on": a.until > b(n.date, n.days - 1) ? "" : void 0
  };
  return /* @__PURE__ */ e.jsx(L, { text: u, children: /* @__PURE__ */ e.jsx(s.Badge, { asChild: !0, variant: C[D(a)], children: a.href ? /* @__PURE__ */ e.jsx(S.Link, { href: a.href, ...m, children: j }) : /* @__PURE__ */ e.jsx("div", { ...m, children: j }) }) });
}
function L({ text: r, children: n }) {
  return /* @__PURE__ */ e.jsxs(s.Tooltip, { children: [
    /* @__PURE__ */ e.jsx(s.TooltipTrigger, { asChild: !0, "aria-describedby": void 0, children: n }),
    /* @__PURE__ */ e.jsx(s.TooltipContent, { children: r })
  ] });
}
function ee({ units: r, words: n, conditions: a }) {
  return /* @__PURE__ */ e.jsx("ul", { className: "rental-list", children: r.map((t) => /* @__PURE__ */ e.jsxs("li", { children: [
    /* @__PURE__ */ e.jsx(K, { unit: t, conditions: a }),
    t.bookings.length === 0 && /* @__PURE__ */ e.jsx("p", { className: "rental-muted", children: l("Nothing on these days.") }),
    t.bookings.length > 0 && /* @__PURE__ */ e.jsx("ul", { children: t.bookings.map((i) => /* @__PURE__ */ e.jsxs("li", { children: [
      /* @__PURE__ */ e.jsxs("div", { children: [
        i.href ? /* @__PURE__ */ e.jsx(S.Link, { href: i.href, className: "rental-link", children: i.label }) : i.label,
        /* @__PURE__ */ e.jsx("p", { className: "rental-muted", children: U(i.start, i.end) }),
        b(i.until, 1) < i.free && /* @__PURE__ */ e.jsx("p", { className: "rental-muted", children: M(i) })
      ] }),
      /* @__PURE__ */ e.jsx(s.Badge, { variant: C[D(i)], children: n[D(i)] })
    ] }, i.id)) })
  ] }, t.id)) });
}
function K({ unit: r, conditions: n, stop: a }) {
  const t = r.condition === "good" ? l("Inactive") : l(n[r.condition] ?? r.condition);
  return /* @__PURE__ */ e.jsxs("div", { className: "rental-name", children: [
    /* @__PURE__ */ e.jsx(S.Link, { href: B(`rental/units/${r.id}/edit`), className: "rental-link", ...a, children: r.code }),
    /* @__PURE__ */ e.jsx("span", { className: "rental-muted", children: [r.product, r.variant].filter(Boolean).join(" · ") }),
    !r.available && /* @__PURE__ */ e.jsx(s.Badge, { variant: r.condition === "repair" ? "warning" : "secondary", children: t })
  ] });
}
function A({ d: r }) {
  return /* @__PURE__ */ e.jsx("svg", { "aria-hidden": !0, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", children: /* @__PURE__ */ e.jsx("path", { d: r }) });
}
_({ pages: { "Rental/Calendar": Q, "Rental/Booking": z } });
