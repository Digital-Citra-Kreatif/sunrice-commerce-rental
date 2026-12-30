function S() {
  const n = globalThis.Sunrice;
  if (!n)
    throw new Error("[sunrice] This script runs outside the Sunrice admin panel (window.Sunrice is missing).");
  return n;
}
function k(n) {
  const s = S();
  if (s.version !== 3)
    throw new Error(`[sunrice] This plugin was built for admin runtime 3, but the panel runs ${s.version}. Rebuild it with a matching @imajiner/admin-sdk.`);
  for (const [a, r] of Object.entries(n.pages ?? {}))
    s.registerPage(a, r);
  for (const [a, r] of Object.entries(n.lazyPages ?? {}))
    s.registerPageLoader(a, r);
}
function c(n, s = {}) {
  return S().t(n, s);
}
function U(n = "") {
  return S().adminUrl(n);
}
const R = globalThis.Sunrice;
if (!R) throw new Error("[sunrice] This bundle needs the Sunrice admin panel (window.Sunrice is missing).");
const e = R.modules["react/jsx-runtime"], $ = globalThis.Sunrice;
if (!$) throw new Error("[sunrice] This bundle needs the Sunrice admin panel (window.Sunrice is missing).");
const x = $.modules["@inertiajs/react"], B = globalThis.Sunrice;
if (!B) throw new Error("[sunrice] This bundle needs the Sunrice admin panel (window.Sunrice is missing).");
const t = B.modules["@imajiner/admin-sdk/ui"];
function p(n, s) {
  const a = /* @__PURE__ */ new Date(`${n}T00:00:00Z`);
  return a.setUTCDate(a.getUTCDate() + s), a.toISOString().slice(0, 10);
}
function C(n, s) {
  return (/* @__PURE__ */ new Date(`${n}T00:00:00Z`)).toLocaleDateString(s, { weekday: "short", timeZone: "UTC" });
}
function I(n, s) {
  const a = [];
  for (const r of s) {
    const u = n.find((h) => r >= h.start && r <= h.end) ?? n.find((h) => r > h.end && r <= h.until), l = u ?? n.find((h) => r > h.until && r < h.free) ?? null, d = l !== null && !u, o = a.at(-1);
    o && l && o.booking === l && o.rest === d ? o.days++ : a.push({ date: r, days: 1, booking: l, rest: d });
  }
  return a;
}
const f = { to_pick_up: "warning", out: "success", late: "destructive", waiting: "destructive", returned: "secondary", block: "outline" }, g = (n) => n.kind === "block" ? "block" : n.stage ?? "to_pick_up", N = (n, s) => n === s ? t.formatDate(n) : `${t.formatDate(n)} – ${t.formatDate(s)}`, E = (n) => c("Rest days until :date", { date: t.formatDate(p(n.free, -1)) });
function V({ branches: n, locationLabel: s, filters: a, dates: r, today: u, total: l, perPage: d, units: o, stages: h }) {
  t.useBreadcrumbs([{ label: c("Rentals") }, { label: c("Calendar") }]);
  const w = U("rental/calendar"), m = (i) => x.router.get(w, { ...a, ...i }, { preserveState: !0, preserveScroll: !0, replace: !0 }), v = { ...Object.fromEntries(Object.entries(h).map(([i, j]) => [i, c(j)])), block: c("Blocked") }, y = Math.max(1, Math.ceil(l / d)), b = (a.page - 1) * d + 1, T = (i) => i < 1 || i > y ? null : `${w}?${new URLSearchParams(Object.entries({ ...a, page: i }).map(([j, O]) => [j, String(O)]))}`;
  return /* @__PURE__ */ e.jsxs("div", { className: "rental-calendar", children: [
    /* @__PURE__ */ e.jsx(x.Head, { title: c("Calendar") }),
    /* @__PURE__ */ e.jsx(t.PageHeader, { title: c("Calendar"), description: c("Each unit's rentals, blocked dates and rest days. Choose a rental to open its order.") }),
    /* @__PURE__ */ e.jsxs(t.Tabs, { value: String(a.days), onValueChange: (i) => m({ days: Number(i) }), activationMode: "manual", className: "rental-body", children: [
      /* @__PURE__ */ e.jsxs("div", { className: "rental-toolbar", children: [
        /* @__PURE__ */ e.jsx(t.Button, { variant: "outline", size: "icon", "aria-label": c("Previous :days days", { days: a.days }), onClick: () => m({ from: p(a.from, -a.days) }), children: /* @__PURE__ */ e.jsx(D, { d: "m15 18-6-6 6-6" }) }),
        /* @__PURE__ */ e.jsx(t.Button, { variant: "outline", onClick: () => m({ from: u }), children: c("Today") }),
        /* @__PURE__ */ e.jsx(t.Button, { variant: "outline", size: "icon", "aria-label": c("Next :days days", { days: a.days }), onClick: () => m({ from: p(a.from, a.days) }), children: /* @__PURE__ */ e.jsx(D, { d: "m9 18 6-6-6-6" }) }),
        /* @__PURE__ */ e.jsx(t.TabsList, { "aria-label": c("Days shown"), children: [7, 14, 28].map((i) => /* @__PURE__ */ e.jsx(t.TabsTrigger, { value: String(i), children: c(":days days", { days: i }) }, i)) }),
        /* @__PURE__ */ e.jsxs(t.Select, { value: String(a.branch), onValueChange: (i) => m({ branch: Number(i), page: 1 }), children: [
          /* @__PURE__ */ e.jsx(t.SelectTrigger, { className: "rental-location", "aria-label": s, children: /* @__PURE__ */ e.jsx(t.SelectValue, {}) }),
          /* @__PURE__ */ e.jsx(t.SelectContent, { children: n.map((i) => /* @__PURE__ */ e.jsx(t.SelectItem, { value: String(i.id), children: i.name }, i.id)) })
        ] }),
        /* @__PURE__ */ e.jsx(t.SearchInput, { value: a.search, onSearch: (i) => m({ search: i, page: 1 }), placeholder: c("Unit code, SKU or size"), "aria-label": c("Search units") })
      ] }),
      /* @__PURE__ */ e.jsx(t.TabsContent, { value: String(a.days), children: /* @__PURE__ */ e.jsxs(t.Card, { className: "rental-card", children: [
        /* @__PURE__ */ e.jsxs("div", { className: "rental-top", children: [
          /* @__PURE__ */ e.jsx("p", { className: "rental-range", "aria-live": "polite", children: N(r[0], r[r.length - 1]) }),
          /* @__PURE__ */ e.jsxs("div", { className: "rental-legend", children: [
            Object.entries(v).map(([i, j]) => /* @__PURE__ */ e.jsx(t.Badge, { variant: f[i], children: j }, i)),
            /* @__PURE__ */ e.jsx("span", { className: "rental-rest", children: c("Rest days") })
          ] })
        ] }),
        o.length === 0 ? /* @__PURE__ */ e.jsx("div", { className: "rental-empty", children: a.search !== "" ? /* @__PURE__ */ e.jsx(t.NothingMatches, { onClear: () => m({ search: "", page: 1 }) }) : c("No units here yet.") }) : /* @__PURE__ */ e.jsxs(e.Fragment, { children: [
          /* @__PURE__ */ e.jsx(_, { units: o, dates: r, today: u, words: v }),
          /* @__PURE__ */ e.jsx(z, { units: o, words: v })
        ] }),
        l > 0 && /* @__PURE__ */ e.jsx(
          t.ListFooter,
          {
            from: o.length > 0 ? b : null,
            to: o.length > 0 ? b + o.length - 1 : null,
            total: l,
            page: a.page,
            pages: y,
            prevUrl: T(a.page - 1),
            nextUrl: T(a.page + 1)
          }
        )
      ] }) })
    ] })
  ] });
}
function _({ units: n, dates: s, today: a, words: r }) {
  const u = document.documentElement.lang || void 0;
  return /* @__PURE__ */ e.jsx("div", { className: "rental-scroll", children: /* @__PURE__ */ e.jsxs("table", { className: "rental-grid", style: { "--rental-days": s.length }, children: [
    /* @__PURE__ */ e.jsx("thead", { children: /* @__PURE__ */ e.jsxs("tr", { children: [
      /* @__PURE__ */ e.jsx("th", { scope: "col", className: "rental-unit", children: c("Unit") }),
      s.map((l) => /* @__PURE__ */ e.jsxs("th", { scope: "col", "aria-current": l === a ? "date" : void 0, children: [
        /* @__PURE__ */ e.jsxs("span", { className: "rental-sr", children: [
          C(l, u),
          ", ",
          t.formatDate(l)
        ] }),
        /* @__PURE__ */ e.jsxs("span", { "aria-hidden": !0, children: [
          C(l, u),
          /* @__PURE__ */ e.jsx("br", {}),
          Number(l.slice(8))
        ] })
      ] }, l))
    ] }) }),
    /* @__PURE__ */ e.jsx("tbody", { children: n.map((l) => /* @__PURE__ */ e.jsxs("tr", { children: [
      /* @__PURE__ */ e.jsx("th", { scope: "row", className: "rental-unit", children: /* @__PURE__ */ e.jsx(L, { unit: l }) }),
      I(l.bookings, s).map((d) => /* @__PURE__ */ e.jsx("td", { colSpan: d.days, className: l.available ? void 0 : "rental-off", children: d.booking && /* @__PURE__ */ e.jsx(P, { unit: l, segment: d, booking: d.booking, words: r }) }, d.date))
    ] }, l.id)) })
  ] }) });
}
function P({ unit: n, segment: s, booking: a, words: r }) {
  if (s.rest) {
    const h = `${E(a)}, ${a.label}`;
    return /* @__PURE__ */ e.jsxs("div", { className: "rental-rest", title: h, children: [
      /* @__PURE__ */ e.jsx("span", { className: "rental-sr", children: h }),
      /* @__PURE__ */ e.jsx("span", { "aria-hidden": !0, children: c("Rest days") })
    ] });
  }
  const u = r[g(a)], l = [.../* @__PURE__ */ new Set([a.label, u])].concat(N(a.start, a.end), n.code).join(", "), d = /* @__PURE__ */ e.jsxs(e.Fragment, { children: [
    /* @__PURE__ */ e.jsx("span", { className: "rental-sr", children: l }),
    /* @__PURE__ */ e.jsx("span", { "aria-hidden": !0, children: a.label }),
    a.label !== u && /* @__PURE__ */ e.jsx("span", { "aria-hidden": !0, children: u })
  ] }), o = {
    className: "rental-bar",
    title: l,
    "data-began": a.start < s.date ? "" : void 0,
    "data-goes-on": a.until > p(s.date, s.days - 1) ? "" : void 0
  };
  return /* @__PURE__ */ e.jsx(t.Badge, { asChild: !0, variant: f[g(a)], children: a.href ? /* @__PURE__ */ e.jsx(x.Link, { href: a.href, ...o, children: d }) : /* @__PURE__ */ e.jsx("div", { ...o, children: d }) });
}
function z({ units: n, words: s }) {
  return /* @__PURE__ */ e.jsx("ul", { className: "rental-list", children: n.map((a) => /* @__PURE__ */ e.jsxs("li", { children: [
    /* @__PURE__ */ e.jsx(L, { unit: a }),
    a.bookings.length === 0 && /* @__PURE__ */ e.jsx("p", { className: "rental-muted", children: c("Nothing on these days.") }),
    a.bookings.length > 0 && /* @__PURE__ */ e.jsx("ul", { children: a.bookings.map((r) => /* @__PURE__ */ e.jsxs("li", { children: [
      /* @__PURE__ */ e.jsxs("div", { children: [
        r.href ? /* @__PURE__ */ e.jsx(x.Link, { href: r.href, className: "rental-link", children: r.label }) : r.label,
        /* @__PURE__ */ e.jsx("p", { className: "rental-muted", children: N(r.start, r.end) }),
        p(r.until, 1) < r.free && /* @__PURE__ */ e.jsx("p", { className: "rental-muted", children: E(r) })
      ] }),
      /* @__PURE__ */ e.jsx(t.Badge, { variant: f[g(r)], children: s[g(r)] })
    ] }, r.id)) })
  ] }, a.id)) });
}
function L({ unit: n }) {
  const s = n.condition === "good" ? c("Inactive") : { repair: c("Needs repair"), retired: c("Retired") }[n.condition] ?? n.condition;
  return /* @__PURE__ */ e.jsxs("div", { className: "rental-name", children: [
    /* @__PURE__ */ e.jsx(x.Link, { href: U(`rental/units/${n.id}/edit`), className: "rental-link", children: n.code }),
    /* @__PURE__ */ e.jsx("span", { className: "rental-muted", children: [n.product, n.variant].filter(Boolean).join(" · ") }),
    !n.available && /* @__PURE__ */ e.jsx(t.Badge, { variant: n.condition === "repair" ? "warning" : "secondary", children: s })
  ] });
}
function D({ d: n }) {
  return /* @__PURE__ */ e.jsx("svg", { "aria-hidden": !0, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", children: /* @__PURE__ */ e.jsx("path", { d: n }) });
}
k({ pages: { "Rental/Calendar": V } });
