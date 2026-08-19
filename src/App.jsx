import React, { useState, useEffect, useCallback, createContext, useContext } from "react";
import {
  Home, ShoppingCart, Users, Menu as MenuIcon, Plus, Bell, X, ChevronLeft,
  Package, Warehouse, Truck, Wallet, FileCheck2, Receipt, BarChart3,
  FileText, Settings as SettingsIcon, CloudUpload, Search, Trash2, Edit3,
  Send, Download, Upload, CheckCircle2, Clock, AlertTriangle,
  Lock, Fingerprint, RefreshCw, Github, Save, Palette, Check
} from "lucide-react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, BarChart, Bar, CartesianGrid
} from "recharts";
import { storage } from "./storage.js";

/* ============================== UTILITIES ============================== */

const STORAGE_KEY = "kamfirouz-data-v3";

const faDigits = ["۰","۱","۲","۳","۴","۵","۶","۷","۸","۹"];
function toFa(input) {
  return String(input).replace(/[0-9]/g, (d) => faDigits[+d]);
}
function formatNum(n) {
  const num = Math.round(Number(n) || 0);
  return toFa(num.toLocaleString("en-US"));
}
function formatToman(n) {
  return formatNum(n) + " تومان";
}

function gregorianToJalali(gy, gm, gd) {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let jy;
  if (gy <= 1600) { jy = 0; gy -= 621; } else { jy = 979; gy -= 1600; }
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    365 * gy +
    parseInt((gy2 + 3) / 4) -
    parseInt((gy2 + 99) / 100) +
    parseInt((gy2 + 399) / 400) -
    80 + gd + g_d_m[gm - 1];
  jy += 33 * parseInt(days / 12053);
  days %= 12053;
  jy += 4 * parseInt(days / 1461);
  days %= 1461;
  if (days > 365) { jy += parseInt((days - 1) / 365); days = (days - 1) % 365; }
  let jm, jd;
  if (days < 186) { jm = 1 + parseInt(days / 31); jd = 1 + (days % 31); }
  else { jm = 7 + parseInt((days - 186) / 30); jd = 1 + ((days - 186) % 30); }
  return [jy, jm, jd];
}
const jalaliMonths = ["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"];
const weekDaysFa = ["یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه","شنبه"];

function jalaliFromDate(d = new Date()) {
  const [jy, jm, jd] = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return { jy, jm, jd };
}
function jalaliString(d = new Date(), withWeekday = false) {
  const { jy, jm, jd } = jalaliFromDate(d);
  const base = `${toFa(jd)} ${jalaliMonths[jm - 1]} ${toFa(jy)}`;
  if (!withWeekday) return base;
  return `${weekDaysFa[d.getDay()]} ${base}`;
}
function isoDate(d = new Date()) { return d.toISOString().slice(0, 10); }
function shortJalaliFromIso(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const { jy, jm, jd } = jalaliFromDate(d);
  return `${toFa(jd)} ${jalaliMonths[jm - 1]} ${toFa(jy)}`;
}
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

function jdiv(a, b) { return Math.trunc(a / b); }
function jalaliToGregorian(j_y, j_m, j_d) {
  let jy = j_y - 979, jm = j_m - 1, jd = j_d - 1;
  let j_day_no = 365 * jy + jdiv(jy, 33) * 8 + jdiv((jy % 33) + 3, 4);
  for (let i = 0; i < jm; ++i) j_day_no += i < 6 ? 31 : 30;
  j_day_no += jd;
  let g_day_no = j_day_no + 79;
  let gy = 1600 + 400 * jdiv(g_day_no, 146097);
  g_day_no = g_day_no % 146097;
  let leap = true;
  if (g_day_no >= 36525) {
    g_day_no--;
    gy += 100 * jdiv(g_day_no, 36524);
    g_day_no = g_day_no % 36524;
    if (g_day_no >= 365) g_day_no++; else leap = false;
  }
  gy += 4 * jdiv(g_day_no, 1461);
  g_day_no %= 1461;
  if (g_day_no >= 366) {
    leap = false; g_day_no--;
    gy += jdiv(g_day_no, 365);
    g_day_no = g_day_no % 365;
  }
  const g_days_in_month = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 0;
  while (gm < 12 && g_day_no >= g_days_in_month[gm]) { g_day_no -= g_days_in_month[gm]; gm++; }
  const gd = g_day_no + 1;
  return [gy, gm + 1, gd];
}
function jalaliMonthLength(jy, jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  const [gy, gm, gd] = jalaliToGregorian(jy, 12, 30);
  const back = gregorianToJalali(gy, gm, gd);
  return back[1] === 12 && back[2] === 30 ? 30 : 29;
}
function isoFromJalali(jy, jm, jd) {
  const [gy, gm, gd] = jalaliToGregorian(jy, jm, jd);
  const pad = (n) => String(n).padStart(2, "0");
  return `${gy}-${pad(gm)}-${pad(gd)}`;
}

/* ============================== THEMES ============================== */
/* Only standard, pre-built Tailwind classes are used anywhere in this app
   (no bg-[#hex], no color/opacity slashes, no arbitrary values) so styling
   renders reliably in every environment. */

const THEMES = {
  emerald: {
    key: "emerald", label: "زمرد و طلایی", swatch: "bg-emerald-600", dark: false,
    app: "bg-stone-100 text-emerald-950",
    headerBg: "bg-stone-100",
    card: "bg-white border border-stone-200",
    cardSoft: "bg-emerald-50 border border-emerald-100",
    input: "bg-white border border-stone-300 text-emerald-950 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100",
    iconBtn: "bg-white border border-stone-200",
    primaryBtn: "bg-emerald-700 text-white",
    goldBtn: "bg-amber-500 text-white",
    ghostBtn: "bg-emerald-50 text-emerald-800 border border-emerald-200",
    dangerBtn: "bg-red-50 text-red-600 border border-red-200",
    nav: "bg-white border border-stone-200",
    navActive: "text-emerald-700",
    navInactive: "text-stone-400",
    fab: "bg-emerald-700",
    drawerHeader: "bg-emerald-800 text-white",
    drawerBg: "bg-white",
    drawerItem: "hover:bg-emerald-50 text-emerald-950",
    drawerIconChip: "bg-emerald-50 text-emerald-700",
    sheetBg: "bg-stone-50",
    primaryText: "text-emerald-700",
    accentText: "text-amber-600",
    mutedText: "text-stone-500",
    divider: "border-stone-200",
    neu: { bg: "#EDEAE2", shadowDark: "rgba(120,113,108,0.35)", shadowLight: "rgba(255,255,255,0.85)", press: "#047857", pressText: "#ffffff" },
  },
  sky: {
    key: "sky", label: "اقیانوسی", swatch: "bg-sky-600", dark: false,
    app: "bg-sky-50 text-sky-950",
    headerBg: "bg-sky-50",
    card: "bg-white border border-sky-100",
    cardSoft: "bg-sky-50 border border-sky-100",
    input: "bg-white border border-sky-200 text-sky-950 focus:border-sky-600 focus:ring-2 focus:ring-sky-100",
    iconBtn: "bg-white border border-sky-100",
    primaryBtn: "bg-sky-700 text-white",
    goldBtn: "bg-amber-500 text-white",
    ghostBtn: "bg-sky-50 text-sky-800 border border-sky-200",
    dangerBtn: "bg-red-50 text-red-600 border border-red-200",
    nav: "bg-white border border-sky-100",
    navActive: "text-sky-700",
    navInactive: "text-sky-300",
    fab: "bg-sky-700",
    drawerHeader: "bg-sky-800 text-white",
    drawerBg: "bg-white",
    drawerItem: "hover:bg-sky-50 text-sky-950",
    drawerIconChip: "bg-sky-50 text-sky-700",
    sheetBg: "bg-sky-50",
    primaryText: "text-sky-700",
    accentText: "text-amber-600",
    mutedText: "text-sky-400",
    divider: "border-sky-100",
    neu: { bg: "#E1EFFA", shadowDark: "rgba(3,105,161,0.28)", shadowLight: "rgba(255,255,255,0.9)", press: "#0369a1", pressText: "#ffffff" },
  },
  indigo: {
    key: "indigo", label: "یاقوت سلطنتی", swatch: "bg-indigo-600", dark: false,
    app: "bg-indigo-50 text-indigo-950",
    headerBg: "bg-indigo-50",
    card: "bg-white border border-indigo-100",
    cardSoft: "bg-indigo-50 border border-indigo-100",
    input: "bg-white border border-indigo-200 text-indigo-950 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100",
    iconBtn: "bg-white border border-indigo-100",
    primaryBtn: "bg-indigo-700 text-white",
    goldBtn: "bg-amber-500 text-white",
    ghostBtn: "bg-indigo-50 text-indigo-800 border border-indigo-200",
    dangerBtn: "bg-red-50 text-red-600 border border-red-200",
    nav: "bg-white border border-indigo-100",
    navActive: "text-indigo-700",
    navInactive: "text-indigo-300",
    fab: "bg-indigo-700",
    drawerHeader: "bg-indigo-800 text-white",
    drawerBg: "bg-white",
    drawerItem: "hover:bg-indigo-50 text-indigo-950",
    drawerIconChip: "bg-indigo-50 text-indigo-700",
    sheetBg: "bg-indigo-50",
    primaryText: "text-indigo-700",
    accentText: "text-amber-600",
    mutedText: "text-indigo-400",
    divider: "border-indigo-100",
    neu: { bg: "#E4E5F9", shadowDark: "rgba(67,56,202,0.28)", shadowLight: "rgba(255,255,255,0.9)", press: "#4338ca", pressText: "#ffffff" },
  },
  night: {
    key: "night", label: "حالت شب", swatch: "bg-slate-800", dark: true,
    app: "bg-slate-950 text-slate-100",
    headerBg: "bg-slate-950",
    card: "bg-slate-900 border border-slate-800",
    cardSoft: "bg-slate-800 border border-slate-700",
    input: "bg-slate-800 border border-slate-700 text-slate-100 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-900",
    iconBtn: "bg-slate-900 border border-slate-800",
    primaryBtn: "bg-emerald-600 text-white",
    goldBtn: "bg-amber-500 text-slate-900",
    ghostBtn: "bg-slate-800 text-emerald-400 border border-slate-700",
    dangerBtn: "bg-red-950 text-red-400 border border-red-900",
    nav: "bg-slate-900 border border-slate-800",
    navActive: "text-emerald-400",
    navInactive: "text-slate-600",
    fab: "bg-emerald-600",
    drawerHeader: "bg-slate-800 text-white",
    drawerBg: "bg-slate-900",
    drawerItem: "hover:bg-slate-800 text-slate-100",
    drawerIconChip: "bg-slate-800 text-emerald-400",
    sheetBg: "bg-slate-900",
    primaryText: "text-emerald-400",
    accentText: "text-amber-400",
    mutedText: "text-slate-500",
    divider: "border-slate-800",
    neu: { bg: "#1B222B", shadowDark: "rgba(0,0,0,0.55)", shadowLight: "rgba(255,255,255,0.05)", press: "#059669", pressText: "#ffffff" },
  },
};
const THEME_LIST = Object.values(THEMES);

function badgeClass(th, kind) {
  if (th.dark) {
    if (kind === "green") return "bg-emerald-950 text-emerald-400";
    if (kind === "amber") return "bg-amber-950 text-amber-400";
    return "bg-red-950 text-red-400";
  }
  if (kind === "green") return "bg-emerald-50 text-emerald-700";
  if (kind === "amber") return "bg-amber-50 text-amber-700";
  return "bg-red-50 text-red-500";
}

const ThemeContext = createContext(THEMES.emerald);
function useTheme() { return useContext(ThemeContext); }

/* ============================== SEED DATA ============================== */

function seedData() {
  return {
    settings: {
      businessName: "",
      ownerName: "",
      mobile: "",
      address: "",
      card1: "",
      card2: "",
      iban: "",
      footer: "با تشکر از خرید شما",
      currency: "تومان",
      pin: "1234",
      theme: "emerald",
      smsTemplate:
        "سلام.\nصورت‌حساب مشتری\nکسب‌وکار: {Business}\nمشتری: {Name}\nاز تاریخ: {StartDate}\nتا تاریخ: {EndDate}\nجمع خرید: {Purchase}\nجمع پرداخت: {Payments}\nمانده: {Balance}\nلطفاً مبلغ را به کارت زیر واریز کنید:\n{Card1}\nبا تشکر.",
      github: { token: "", owner: "", repo: "", path: "kamfirouz-data.json", lastSync: null },
    },
    products: [],
    customers: [],
    sales: [],
    purchases: [],
    payments: [],
    checks: [],
    expenses: [],
    counters: { invoice: 1000 },
  };
}

/* ============================== STORAGE ============================== */

async function loadData() {
  try {
    const res = await storage.get(STORAGE_KEY);
    return res && res.value ? JSON.parse(res.value) : null;
  } catch (e) { return null; }
}
async function saveData(data) {
  try { await storage.set(STORAGE_KEY, JSON.stringify(data)); return true; }
  catch (e) { console.error("save failed", e); return false; }
}

/* ============================== SMALL UI PIECES ============================== */

function Card({ children, className = "", onClick }) {
  const th = useTheme();
  return (
    <div onClick={onClick} className={`rounded-2xl shadow-sm ${th.card} ${className}`}>
      {children}
    </div>
  );
}

function TopBar({ title, sub, onMenu, onPalette }) {
  const th = useTheme();
  return (
    <div className={`sticky top-0 z-30 px-4 pt-4 pb-3 ${th.headerBg}`}>
      <div className="flex items-center justify-between">
        <button onClick={onPalette} className="k-neu-btn w-10 h-10 rounded-2xl flex items-center justify-center">
          <Palette size={18} className={th.primaryText} />
        </button>
        <div className="text-center">
          <div className="text-lg font-bold leading-tight">{title}</div>
          {sub && <div className={`text-xs mt-0.5 ${th.mutedText}`}>{sub}</div>}
        </div>
        <button onClick={onMenu} className="k-neu-btn w-10 h-10 rounded-2xl flex items-center justify-center">
          <MenuIcon size={18} className={th.primaryText} />
        </button>
      </div>
    </div>
  );
}

function ScreenHeader({ title, onBack, right }) {
  const th = useTheme();
  return (
    <div className={`sticky top-0 z-30 px-4 pt-4 pb-3 flex items-center justify-between ${th.headerBg}`}>
      <button onClick={onBack} className="k-neu-btn w-10 h-10 rounded-2xl flex items-center justify-center">
        <ChevronLeft size={20} className={`${th.primaryText} rotate-180`} />
      </button>
      <div className="text-base font-bold">{title}</div>
      <div className="w-10 h-10 flex items-center justify-center">{right}</div>
    </div>
  );
}

function Field({ label, children }) {
  const th = useTheme();
  return (
    <label className="block mb-3">
      <span className={`block text-xs font-semibold mb-1.5 ${th.mutedText}`}>{label}</span>
      {children}
    </label>
  );
}

function Input(props) {
  const th = useTheme();
  return <input {...props} className={`w-full rounded-2xl px-3.5 py-2.5 text-base outline-none transition ${th.input} ${props.className || ""}`} />;
}
function Select(props) {
  const th = useTheme();
  return <select {...props} className={`w-full rounded-2xl px-3.5 py-2.5 text-base outline-none transition ${th.input} ${props.className || ""}`} />;
}
function TextArea(props) {
  const th = useTheme();
  return <textarea {...props} className={`w-full rounded-2xl px-3.5 py-2.5 text-base outline-none transition ${th.input} ${props.className || ""}`} />;
}

/* Jalali (Persian/Shamsi) date picker — replaces native <input type="date">
   which always shows the Gregorian calendar regardless of locale.
   value/onChange work with plain Gregorian ISO strings ("YYYY-MM-DD")
   so the rest of the app's date logic (sorting, ranges) stays unchanged. */
function JalaliDateInput({ value, onChange }) {
  const th = useTheme();
  const d = value ? new Date(value) : new Date();
  const { jy, jm, jd } = jalaliFromDate(isNaN(d) ? new Date() : d);
  const nowJy = jalaliFromDate(new Date()).jy;
  const years = [];
  for (let y = nowJy + 2; y >= nowJy - 8; y--) years.push(y);
  const dayCount = jalaliMonthLength(jy, jm);
  const days = Array.from({ length: dayCount }, (_, i) => i + 1);

  function update(newJy, newJm, newJd) {
    const maxDay = jalaliMonthLength(newJy, newJm);
    const safeDay = Math.min(newJd, maxDay);
    onChange(isoFromJalali(newJy, newJm, safeDay));
  }

  return (
    <div className="grid grid-cols-3 gap-2">
      <select className={`w-full rounded-2xl px-2 py-2.5 text-sm outline-none transition ${th.input}`}
        value={jd} onChange={(e) => update(jy, jm, Number(e.target.value))}>
        {days.map((day) => <option key={day} value={day}>{toFa(day)}</option>)}
      </select>
      <select className={`w-full rounded-2xl px-2 py-2.5 text-sm outline-none transition ${th.input}`}
        value={jm} onChange={(e) => update(jy, Number(e.target.value), jd)}>
        {jalaliMonths.map((name, i) => <option key={i} value={i + 1}>{name}</option>)}
      </select>
      <select className={`w-full rounded-2xl px-2 py-2.5 text-sm outline-none transition ${th.input}`}
        value={jy} onChange={(e) => update(Number(e.target.value), jm, jd)}>
        {years.map((y) => <option key={y} value={y}>{toFa(y)}</option>)}
      </select>
    </div>
  );
}

function Btn({ children, onClick, variant = "primary", className = "", type = "button", disabled }) {
  const th = useTheme();
  const styles = {
    primary: th.primaryBtn,
    gold: th.goldBtn,
    ghost: th.ghostBtn,
    danger: th.dangerBtn,
  };
  return (
    <button type={type} disabled={disabled} onClick={onClick}
      className={`rounded-2xl px-4 py-2.5 text-sm font-bold active:scale-95 transition disabled:opacity-40 shadow-sm ${styles[variant]} ${className}`}>
      {children}
    </button>
  );
}

function Sheet({ open, onClose, title, children }) {
  const th = useTheme();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-black bg-opacity-40" onClick={onClose} />
      <div className={`k-sheet relative w-full max-w-md rounded-t-3xl max-h-[88vh] overflow-y-auto pb-6 ${th.sheetBg}`}>
        <div className={`sticky top-0 px-4 pt-3 pb-3 flex items-center justify-between border-b z-10 ${th.sheetBg} ${th.divider}`}>
          <div className="w-8" />
          <div className="text-sm font-bold mt-2">{title}</div>
          <button onClick={onClose} className={`w-8 h-8 rounded-full flex items-center justify-center ${th.cardSoft}`}>
            <X size={16} />
          </button>
        </div>
        <div className="px-4 pt-4">{children}</div>
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, text }) {
  const th = useTheme();
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center opacity-80">
      <div className={`w-14 h-14 rounded-full flex items-center justify-center mb-3 ${th.cardSoft}`}>
        <Icon size={22} className={th.mutedText} />
      </div>
      <div className={`text-sm ${th.mutedText}`}>{text}</div>
    </div>
  );
}

function Toast({ message }) {
  const th = useTheme();
  if (!message) return null;
  return (
    <div className={`k-toast fixed bottom-24 left-1/2 -translate-x-1/2 z-[60] text-white text-sm font-semibold px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 ${th.primaryBtn}`}>
      <CheckCircle2 size={15} /> {message}
    </div>
  );
}

function SearchBox({ value, onChange, placeholder }) {
  const th = useTheme();
  return (
    <div className="relative">
      <Search size={15} className={`absolute right-3.5 top-1/2 -translate-y-1/2 ${th.mutedText}`} />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pr-10" />
    </div>
  );
}

function StatCard({ label, value, icon: Icon, tone, onClick }) {
  const th = useTheme();
  const bg = tone === "gold" ? th.goldBtn : th.primaryBtn;
  return (
    <Card className="p-3.5" onClick={onClick}>
      <div className={`w-8 h-8 rounded-xl flex items-center justify-center mb-2 ${bg}`}>
        <Icon size={14} />
      </div>
      <div className={`text-xs font-semibold mb-0.5 ${th.mutedText}`}>{label}</div>
      <div className="text-sm font-extrabold">{value}</div>
    </Card>
  );
}

/* Progressive one-field-at-a-time form: the current field is shown, and once
   the person fills it and moves on, it's replaced by the next one — instead
   of a long form with every field visible at once. Fields can declare
   `skipIf(values)` to be skipped depending on earlier answers (e.g. package
   weight only applies when the unit is "bag"), and `optional: true` to allow
   skipping without a value. */
function visibleStepIndex(fields, values, fromIndex, dir) {
  let i = fromIndex;
  while (i >= 0 && i < fields.length && fields[i].skipIf && fields[i].skipIf(values)) i += dir;
  return i;
}

function StepWizard({ fields, initialValues, onSubmit, submitLabel = "ثبت" }) {
  const th = useTheme();
  const [values, setValues] = useState(() => {
    const base = { ...(initialValues || {}) };
    fields.forEach((f) => { if (f.default !== undefined && (base[f.key] === undefined || base[f.key] === "")) base[f.key] = f.default; });
    return base;
  });
  const [step, setStep] = useState(() => visibleStepIndex(fields, values, 0, 1));

  const field = fields[step];
  const visibleCount = fields.filter((f) => !f.skipIf || !f.skipIf(values)).length;
  const visiblePos = fields.slice(0, step + 1).filter((f) => !f.skipIf || !f.skipIf(values)).length;
  const isLast = visibleStepIndex(fields, values, step + 1, 1) >= fields.length;

  function setVal(v) { setValues({ ...values, [field.key]: v }); }

  function goNext() {
    if (field.required && !field.optional && !String(values[field.key] ?? "").trim()) return;
    if (isLast) { onSubmit(values); return; }
    setStep(visibleStepIndex(fields, values, step + 1, 1));
  }
  function goBack() {
    if (step === 0) return;
    setStep(visibleStepIndex(fields, values, step - 1, -1));
  }

  if (!field) return null;

  return (
    <div>
      <div className="flex items-center gap-1.5 mb-4 justify-center">
        {fields.map((f, i) => {
          if (f.skipIf && f.skipIf(values)) return null;
          const done = i < step;
          const current = i === step;
          return (
            <div key={f.key} className={`h-1.5 rounded-full transition-all ${current ? "w-6 " + (th.dark ? "bg-emerald-400" : "bg-emerald-600") : done ? "w-1.5 " + (th.dark ? "bg-emerald-700" : "bg-emerald-300") : "w-1.5 " + th.cardSoft}`} />
          );
        })}
      </div>
      <div className={`text-xs font-bold mb-2 text-center ${th.mutedText}`}>مرحله {toFa(visiblePos)} از {toFa(visibleCount)}</div>

      <Field label={field.label}>
        {field.type === "select" ? (
          <Select autoFocus value={values[field.key] ?? field.default ?? ""} onChange={(e) => setVal(e.target.value)}>
            {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        ) : (
          <Input autoFocus type={field.type || "text"} placeholder={field.placeholder}
            value={values[field.key] ?? ""}
            onChange={(e) => setVal(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); goNext(); } }} />
        )}
      </Field>

      <div className="flex gap-2 mt-3">
        {step > 0 && <Btn variant="ghost" onClick={goBack} className="flex-1">قبلی</Btn>}
        {field.optional && !isLast && <Btn variant="ghost" onClick={() => setStep(visibleStepIndex(fields, values, step + 1, 1))} className="flex-1">رد کردن</Btn>}
        <Btn onClick={goNext} className="flex-1">{isLast ? submitLabel : "بعدی"}</Btn>
      </div>
    </div>
  );
}

/* ============================== APP SHELL ============================== */

const MENU_ITEMS = [
  { key: "dashboard", label: "داشبورد", icon: Home },
  { key: "sales", label: "فروش", icon: ShoppingCart },
  { key: "purchases", label: "خرید", icon: Truck },
  { key: "products", label: "محصولات", icon: Package },
  { key: "inventory", label: "موجودی انبار", icon: Warehouse },
  { key: "customers", label: "مشتریان", icon: Users },
  { key: "checks", label: "چک‌ها", icon: FileCheck2 },
  { key: "expenses", label: "هزینه‌ها", icon: Receipt },
  { key: "reports", label: "گزارش‌ها", icon: BarChart3 },
  { key: "statement", label: "صورت‌حساب مشتری", icon: FileText },
  { key: "settings", label: "تنظیمات", icon: SettingsIcon },
  { key: "backup", label: "پشتیبان‌گیری و همگام‌سازی", icon: CloudUpload },
];

export default function App() {
  const [ready, setReady] = useState(false);
  const [data, setData] = useState(null);
  const [screen, setScreen] = useState("dashboard");
  const [drawer, setDrawer] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [locked, setLocked] = useState(true);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);
  const [activeCustomer, setActiveCustomer] = useState(null);
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);

  useEffect(() => {
    (async () => {
      let d = await loadData();
      if (!d) { d = seedData(); await saveData(d); }
      if (!d.settings.theme) d.settings.theme = "emerald";
      setData(d);
      setReady(true);
    })();
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  const persist = useCallback((next) => { setData(next); saveData(next); }, []);

  function showToast(msg) { setToast(msg); setTimeout(() => setToast(""), 1800); }
  function go(key) { setScreen(key); setDrawer(false); }
  function setTheme(key) {
    if (!data) return;
    persist({ ...data, settings: { ...data.settings, theme: key } });
  }

  if (!ready || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-100">
        <div className="flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-full border-4 border-emerald-200 border-t-emerald-600 k-spin" />
          <div className="text-emerald-900 text-sm font-bold">در حال بارگذاری کامفیروز…</div>
        </div>
      </div>
    );
  }

  const th = THEMES[data.settings.theme] || THEMES.emerald;

  if (locked) {
    return (
      <ThemeContext.Provider value={th}>
        <GlobalStyle />
        <LockScreen
          pinInput={pinInput} setPinInput={setPinInput} pinError={pinError}
          onSubmit={(val) => {
            if (val === data.settings.pin) { setLocked(false); setPinInput(""); setPinError(false); }
            else { setPinError(true); setPinInput(""); setTimeout(() => setPinError(false), 500); }
          }}
        />
      </ThemeContext.Provider>
    );
  }

  return (
    <ThemeContext.Provider value={th}>
      <GlobalStyle />
      <div dir="rtl" className={`min-h-screen ${th.app}`} style={{ fontFamily: "'Vazirmatn', sans-serif", "--neu-bg": th.neu.bg, "--neu-shadow-dark": th.neu.shadowDark, "--neu-shadow-light": th.neu.shadowLight, "--neu-press": th.neu.press, "--neu-press-text": th.neu.pressText }}>
        <FontLoader />
        <div className="max-w-md mx-auto min-h-screen relative pb-24">
          <OfflineBadge online={online} />
          {screen === "dashboard" && <Dashboard data={data} onMenu={() => setDrawer(true)} onPalette={() => setPaletteOpen(true)} go={go} />}
          {screen === "sales" && <SalesScreen data={data} persist={persist} showToast={showToast} onBack={() => go("dashboard")} />}
          {screen === "purchases" && <PurchasesScreen data={data} persist={persist} showToast={showToast} onBack={() => go("dashboard")} />}
          {screen === "products" && <ProductsScreen data={data} persist={persist} showToast={showToast} onBack={() => go("dashboard")} />}
          {screen === "inventory" && <InventoryScreen data={data} onBack={() => go("dashboard")} />}
          {screen === "customers" && <CustomersScreen data={data} persist={persist} showToast={showToast} onBack={() => go("dashboard")}
            onOpenCustomer={(c) => { setActiveCustomer(c); go("customerDetail"); }} />}
          {screen === "customerDetail" && activeCustomer && (
            <CustomerDetail data={data} persist={persist} showToast={showToast} customer={activeCustomer}
              onBack={() => go("customers")} onOpenStatement={() => go("statement")} />
          )}
          {screen === "checks" && <ChecksScreen data={data} persist={persist} showToast={showToast} onBack={() => go("dashboard")} />}
          {screen === "expenses" && <ExpensesScreen data={data} persist={persist} showToast={showToast} onBack={() => go("dashboard")} />}
          {screen === "reports" && <ReportsScreen data={data} onBack={() => go("dashboard")} />}
          {screen === "statement" && <StatementScreen data={data} initialCustomer={activeCustomer} onBack={() => go("dashboard")} />}
          {screen === "settings" && <SettingsScreen data={data} persist={persist} showToast={showToast} onBack={() => go("dashboard")} onPalette={() => setPaletteOpen(true)} />}
          {screen === "backup" && <BackupScreen data={data} persist={persist} showToast={showToast} onBack={() => go("dashboard")} />}

          <BottomNav screen={screen} go={go} />
          <DrawerMenu open={drawer} onClose={() => setDrawer(false)} go={go} businessName={data.settings.businessName} />
          <ThemePicker open={paletteOpen} onClose={() => setPaletteOpen(false)} current={data.settings.theme} onPick={(k) => { setTheme(k); setPaletteOpen(false); }} />
          <Toast message={toast} />
        </div>
      </div>
    </ThemeContext.Provider>
  );
}

function GlobalStyle() {
  useEffect(() => {
    let meta = document.querySelector('meta[name="viewport"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "viewport";
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover");
  }, []);
  return (
    <style>{`
      @keyframes k-slideup { from { transform: translateY(24px); opacity: 0.5; } to { transform: translateY(0); opacity: 1; } }
      @keyframes k-fadein { from { opacity: 0; } to { opacity: 1; } }
      @keyframes k-shake { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
      @keyframes k-spin { to { transform: rotate(360deg); } }
      .k-sheet { animation: k-slideup 0.22s ease-out; }
      .k-toast { animation: k-fadein 0.2s ease-out; }
      .k-shake { animation: k-shake 0.4s; }
      .k-spin { animation: k-spin 0.8s linear infinite; }
      html { touch-action: manipulation; -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
      * { -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
      input, select, textarea { font-size: 16px !important; }

      /* Neumorphic raised elements — soft embossed look, colored fill on press */
      .k-neu-panel {
        background: var(--neu-bg);
        box-shadow: 6px 6px 14px var(--neu-shadow-dark), -6px -6px 14px var(--neu-shadow-light);
      }
      .k-neu-btn {
        background: var(--neu-bg);
        box-shadow: 4px 4px 10px var(--neu-shadow-dark), -4px -4px 10px var(--neu-shadow-light);
        transition: box-shadow .15s ease, background .15s ease, transform .1s ease;
      }
      .k-neu-btn svg { transition: color .15s ease; }
      .k-neu-btn:active {
        box-shadow: inset 3px 3px 7px var(--neu-shadow-dark), inset -3px -3px 7px var(--neu-shadow-light);
        background: var(--neu-press);
        color: var(--neu-press-text);
        transform: scale(0.95);
      }
      .k-neu-btn:active svg { color: var(--neu-press-text) !important; }
      .k-neu-btn:active .k-neu-label { color: var(--neu-press-text) !important; }
    `}</style>
  );
}

function FontLoader() {
  useEffect(() => {
    if (document.getElementById("vazir-font")) return;
    const link = document.createElement("link");
    link.id = "vazir-font";
    link.rel = "stylesheet";
    link.href = "https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css";
    document.head.appendChild(link);
  }, []);
  return null;
}

function OfflineBadge({ online }) {
  if (online) return null;
  return (
    <div className="absolute top-0 left-0 right-0 z-40 bg-amber-600 text-white text-xs font-bold text-center py-1">
      حالت آفلاین — تغییرات به‌صورت محلی ذخیره می‌شود
    </div>
  );
}

/* ============================== THEME PICKER ============================== */

function ThemePicker({ open, onClose, current, onPick }) {
  return (
    <Sheet open={open} onClose={onClose} title="انتخاب تم برنامه">
      <div className="grid grid-cols-2 gap-3 pb-2">
        {THEME_LIST.map((t) => {
          const active = current === t.key;
          return (
            <button key={t.key} onClick={() => onPick(t.key)}
              className={`rounded-2xl p-3 flex flex-col items-center gap-2 border-2 ${active ? "border-emerald-500" : "border-transparent"} ${t.card}`}>
              <div className={`w-12 h-12 rounded-2xl ${t.swatch} flex items-center justify-center`}>
                {active && <Check size={20} className="text-white" />}
              </div>
              <span className="text-xs font-bold">{t.label}</span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/* ============================== LOCK SCREEN ============================== */

function LockScreen({ pinInput, setPinInput, onSubmit, pinError }) {
  function press(d) {
    if (pinInput.length >= 4) return;
    const next = pinInput + d;
    setPinInput(next);
  }
  useEffect(() => {
    if (pinInput.length === 4) { const v = pinInput; setTimeout(() => onSubmit(v), 120); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinInput]);

  return (
    <div dir="rtl" className="min-h-screen bg-gradient-to-b from-emerald-900 to-emerald-950 flex flex-col items-center justify-center text-white px-8"
      style={{
        fontFamily: "'Vazirmatn', sans-serif",
        "--neu-bg": "#123626", "--neu-shadow-dark": "rgba(0,0,0,0.55)", "--neu-shadow-light": "rgba(255,255,255,0.06)",
        "--neu-press": "#d97706", "--neu-press-text": "#1c1917",
      }}>
      <FontLoader />
      <div className="w-20 h-20 rounded-full bg-amber-500 flex items-center justify-center mb-4 shadow-xl">
        <span className="text-3xl">🌾</span>
      </div>
      <div className="text-lg font-bold mb-1">کامفیروز بنی اسدی</div>
      <div className="text-xs text-emerald-200 mb-8">برنج اصیل ایرانی</div>
      <div className={`flex gap-3 mb-8 ${pinError ? "k-shake" : ""}`}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`w-3.5 h-3.5 rounded-full border-2 ${i < pinInput.length ? "bg-amber-400 border-amber-400" : "border-emerald-700"}`} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-4 w-full max-w-[260px]">
        {["۱","۲","۳","۴","۵","۶","۷","۸","۹"].map((d, i) => (
          <button key={i} onClick={() => press(String(i + 1))}
            className="k-neu-btn w-16 h-16 rounded-full text-xl font-bold">
            {d}
          </button>
        ))}
        <button className="w-16 h-16 rounded-full flex items-center justify-center">
          <Fingerprint size={22} className="text-emerald-400" />
        </button>
        <button onClick={() => press("0")} className="k-neu-btn w-16 h-16 rounded-full text-xl font-bold">۰</button>
        <button onClick={() => setPinInput(pinInput.slice(0, -1))} className="w-16 h-16 rounded-full flex items-center justify-center text-xs text-emerald-300 font-bold">پاک</button>
      </div>
      <div className="text-xs text-emerald-400 mt-8 flex items-center gap-1"><Lock size={12} /> کد پیش‌فرض: ۱۲۳۴</div>
    </div>
  );
}

/* ============================== BOTTOM NAV / DRAWER ============================== */

function BottomNav({ screen, go }) {
  const th = useTheme();
  const items = [
    { key: "dashboard", label: "داشبورد", icon: Home },
    { key: "customers", label: "مشتریان", icon: Users },
    { key: "__plus__", label: "", icon: Plus },
    { key: "sales", label: "فروش", icon: ShoppingCart },
    { key: "products", label: "محصولات", icon: Package },
  ];
  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 max-w-md mx-auto">
      <div className="k-neu-panel mx-3 mb-3 rounded-3xl px-2 py-2 flex items-center justify-between">
        {items.map((it) => {
          if (it.key === "__plus__") {
            return (
              <button key="plus" onClick={() => go("sales")}
                className={`w-14 h-14 -mt-8 rounded-full shadow-lg flex items-center justify-center active:scale-90 transition ${th.fab}`}>
                <Plus size={24} className="text-white" />
              </button>
            );
          }
          const Icon = it.icon;
          const active = screen === it.key;
          return (
            <button key={it.key} onClick={() => go(it.key)} className="flex flex-col items-center gap-1 w-14 py-1">
              <span className={`k-neu-btn w-9 h-9 rounded-2xl flex items-center justify-center`}>
                <Icon size={17} className={active ? th.navActive : th.navInactive} strokeWidth={active ? 2.4 : 2} />
              </span>
              <span className={`k-neu-label text-[10px] font-bold ${active ? th.navActive : th.navInactive}`}>{it.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DrawerMenu({ open, onClose, go, businessName }) {
  const th = useTheme();
  return (
    <div className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`}>
      <div onClick={onClose} className={`absolute inset-0 bg-black transition-opacity ${open ? "opacity-40" : "opacity-0"}`} />
      <div className={`absolute top-0 bottom-0 right-0 w-4/5 max-w-xs shadow-2xl transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"} overflow-y-auto ${th.drawerBg}`}>
        <div className={`p-5 ${th.drawerHeader}`}>
          <div className="w-11 h-11 rounded-2xl bg-amber-400 flex items-center justify-center mb-2 text-xl">🌾</div>
          <div className="font-bold text-base">{businessName}</div>
          <div className="text-xs opacity-80 mt-0.5">مدیریت فروش و حسابداری برنج</div>
        </div>
        <div className="p-3">
          {MENU_ITEMS.map((it) => {
            const Icon = it.icon;
            return (
              <button key={it.key} onClick={() => go(it.key)}
                className={`w-full flex items-center gap-3 px-3 py-3 rounded-2xl active:scale-[0.98] transition text-right ${th.drawerItem}`}>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${th.drawerIconChip}`}>
                  <Icon size={16} />
                </div>
                <span className="text-sm font-semibold">{it.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ============================== DASHBOARD ============================== */

function computeCustomerBalance(data, customerId) {
  const sales = data.sales.filter((s) => s.customerId === customerId);
  const payments = data.payments.filter((p) => p.customerId === customerId);
  const totalSales = sales.reduce((a, s) => a + s.total, 0);
  const totalCollectedAtSale = sales.reduce((a, s) => a + (s.payments.cash + s.payments.card + s.payments.transfer + s.payments.check), 0);
  const totalPayments = payments.reduce((a, p) => a + p.amount, 0);
  return totalSales - totalCollectedAtSale - totalPayments;
}

function Dashboard({ data, onMenu, onPalette, go }) {
  const th = useTheme();
  const todayIso = isoDate();
  const salesToday = data.sales.filter((s) => s.date === todayIso);
  const salesMonth = data.sales.filter((s) => s.date.startsWith(new Date().getFullYear() + "-" + String(new Date().getMonth() + 1).padStart(2, "0")));
  const todayTotal = salesToday.reduce((a, s) => a + s.total, 0);

  const profitFor = (sales) => sales.reduce((acc, s) => {
    const cost = s.items.reduce((a, it) => {
      const p = data.products.find((pp) => pp.id === it.productId);
      const qty = it.qty || it.weight || 0;
      return a + (p ? p.purchasePrice * qty : 0);
    }, 0);
    return acc + (s.total - cost);
  }, 0);
  const todayProfit = profitFor(salesToday);

  const totalDebt = data.customers.reduce((a, c) => a + Math.max(0, computeCustomerBalance(data, c.id)), 0);
  const upcomingChecks = data.checks.filter((c) => c.status === "pending").length;
  const lowStock = data.products.filter((p) => p.stock <= p.minAlert);

  const last7 = Array.from({ length: 7 }).map((_, i) => {
    const dt = new Date(); dt.setDate(dt.getDate() - (6 - i));
    const iso = isoDate(dt);
    const total = data.sales.filter((s) => s.date === iso).reduce((a, s) => a + s.total, 0);
    return { name: weekDaysFa[dt.getDay()], value: total };
  });

  const recent = [...data.sales].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3);
  const lineColor = th.dark ? "#34D399" : "#0f766e";
  const dotColor = th.dark ? "#FBBF24" : "#d97706";

  return (
    <div>
      <TopBar title="کامفیروز بنی اسدی" sub={jalaliString(new Date(), true)} onMenu={onMenu} onPalette={onPalette} />
      <div className="px-4 space-y-4">
        <Card className="p-4 flex items-center gap-3">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl ${th.cardSoft}`}>🌾</div>
          <div>
            <div className="text-sm font-bold">خوش آمدید</div>
            <div className={`text-xs ${th.mutedText}`}>امروز {jalaliString(new Date())}</div>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <StatCard label="فروش امروز" value={formatToman(todayTotal)} icon={ShoppingCart} tone="green" />
          <StatCard label="سود امروز" value={formatToman(todayProfit)} icon={Wallet} tone="gold" />
          <StatCard label="موجودی کالا" value={formatNum(data.products.reduce((a, p) => a + p.stock, 0)) + " واحد"} icon={Warehouse} tone="green" />
          <StatCard label="بدهی مشتریان" value={formatToman(totalDebt)} icon={Users} tone="gold" onClick={() => go("customers")} />
        </div>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-bold">نمودار فروش هفته</div>
            <BarChart3 size={15} className={th.mutedText} />
          </div>
          <div style={{ width: "100%", height: 140 }}>
            <ResponsiveContainer>
              <LineChart data={last7}>
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: th.dark ? "#94a3b8" : "#78716c" }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => formatToman(v)} contentStyle={{ borderRadius: 12, fontSize: 11, direction: "rtl" }} />
                <Line type="monotone" dataKey="value" stroke={lineColor} strokeWidth={2.5} dot={{ r: 3, fill: dotColor }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Card className="p-3.5" onClick={() => go("checks")}>
            <div className="flex items-center gap-2 mb-1">
              <FileCheck2 size={14} className={th.accentText} />
              <span className={`text-xs font-bold ${th.mutedText}`}>چک‌های سررسید</span>
            </div>
            <div className="text-sm font-extrabold">{formatNum(upcomingChecks)}</div>
          </Card>
          <Card className="p-3.5" onClick={() => go("products")}>
            <div className="flex items-center gap-2 mb-1">
              <AlertTriangle size={14} className="text-red-400" />
              <span className={`text-xs font-bold ${th.mutedText}`}>هشدار موجودی کم</span>
            </div>
            <div className="text-sm font-extrabold">{formatNum(lowStock.length)} کالا</div>
          </Card>
        </div>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-bold">فروش‌های اخیر</span>
            <button onClick={() => go("sales")} className={`text-xs font-bold ${th.primaryText}`}>همه</button>
          </div>
          {recent.length === 0 && <EmptyState icon={ShoppingCart} text="هنوز فروشی ثبت نشده است" />}
          <div className="space-y-2.5">
            {recent.map((s) => {
              const cust = data.customers.find((c) => c.id === s.customerId);
              return (
                <div key={s.id} className={`flex items-center justify-between border-b last:border-0 pb-2.5 last:pb-0 ${th.divider}`}>
                  <div>
                    <div className="text-sm font-bold">فاکتور شماره {toFa(s.invoiceNo)}</div>
                    <div className={`text-xs ${th.mutedText}`}>مشتری: {cust?.name || "متفرقه"} — {shortJalaliFromIso(s.date)}</div>
                  </div>
                  <div className={`text-sm font-extrabold ${th.primaryText}`}>{formatToman(s.total)}</div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ============================== PRODUCTS ============================== */

function ProductsScreen({ data, persist, showToast, onBack }) {
  const th = useTheme();
  const [sheet, setSheet] = useState(false);
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState("");
  const emptyProduct = () => ({ name: "", riceType: "", packageWeight: "", unit: "bag", purchasePrice: "", sellingPrice: "", stock: "", minAlert: "", barcode: "" });
  const [form, setForm] = useState(emptyProduct());

  function openNew() { setEditing(null); setForm(emptyProduct()); setSheet(true); }
  function openEdit(p) { setEditing(p.id); setForm(p); setSheet(true); }

  function saveClean(raw) {
    const clean = { ...raw, packageWeight: Number(raw.packageWeight) || 0, purchasePrice: Number(raw.purchasePrice) || 0, sellingPrice: Number(raw.sellingPrice) || 0, stock: Number(raw.stock) || 0, minAlert: Number(raw.minAlert) || 0 };
    let next;
    if (editing) next = { ...data, products: data.products.map((p) => (p.id === editing ? { ...p, ...clean } : p)) };
    else next = { ...data, products: [...data.products, { id: uid(), ...clean }] };
    persist(next); setSheet(false);
    showToast(editing ? "محصول بروزرسانی شد" : "محصول اضافه شد");
  }

  function save() {
    if (!form.name || !form.sellingPrice) { showToast("نام و قیمت فروش الزامی است"); return; }
    saveClean(form);
  }
  function remove(id) { persist({ ...data, products: data.products.filter((p) => p.id !== id) }); showToast("محصول حذف شد"); }

  const filtered = data.products.filter((p) => p.name.includes(q) || p.riceType.includes(q));

  const newProductFields = [
    { key: "name", label: "نام محصول", required: true },
    { key: "riceType", label: "نوع برنج", placeholder: "طارم، هاشمی، دم‌سیاه…", required: true },
    { key: "unit", label: "واحد فروش", type: "select", default: "bag",
      options: [{ value: "bag", label: "کیسه‌ای (بسته‌بندی)" }, { value: "kg", label: "فله (وزنی/کیلو)" }] },
    { key: "packageWeight", label: "وزن بسته (کیلوگرم)", type: "number", skipIf: (v) => v.unit === "kg" },
    { key: "purchasePrice", label: "قیمت خرید (تومان)", type: "number", required: true },
    { key: "sellingPrice", label: "قیمت فروش (تومان)", type: "number", required: true },
    { key: "stock", label: "موجودی اولیه", type: "number" },
    { key: "minAlert", label: "حداقل موجودی هشدار", type: "number" },
    { key: "barcode", label: "بارکد / کد کالا", optional: true },
  ];

  return (
    <div>
      <ScreenHeader title="محصولات" onBack={onBack} right={
        <button onClick={openNew} className={`w-9 h-9 rounded-xl flex items-center justify-center ${th.primaryBtn}`}><Plus size={16} /></button>
      } />
      <div className="px-4">
        <SearchBox value={q} onChange={setQ} placeholder="جستجوی نام یا نوع برنج…" />
        <div className="space-y-3 mt-3">
          {filtered.length === 0 && <EmptyState icon={Package} text="محصولی یافت نشد" />}
          {filtered.map((p) => (
            <Card key={p.id} className="p-3.5">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="text-sm font-bold">{p.name}</div>
                  <div className={`text-xs mt-0.5 ${th.mutedText}`}>{p.riceType} · {p.unit === "bag" ? `${toFa(p.packageWeight)} کیلویی` : "فله (کیلویی)"}</div>
                  <div className="flex items-center gap-3 mt-2">
                    <span className={`text-xs font-bold ${th.primaryText}`}>{formatToman(p.sellingPrice)}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${p.stock <= p.minAlert ? badgeClass(th, "red") : badgeClass(th, "green")}`}>
                      موجودی: {formatNum(p.stock)} {p.unit === "bag" ? "کیسه" : "کیلو"}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <button onClick={() => openEdit(p)} className={`w-8 h-8 rounded-xl flex items-center justify-center ${th.cardSoft}`}><Edit3 size={13} className={th.primaryText} /></button>
                  <button onClick={() => remove(p.id)} className={`w-8 h-8 rounded-xl flex items-center justify-center ${badgeClass(th, "red")}`}><Trash2 size={13} /></button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title={editing ? "ویرایش محصول" : "محصول جدید"}>
        {!editing ? (
          <StepWizard key={sheet ? "open" : "closed"} fields={newProductFields} initialValues={form} onSubmit={saveClean} submitLabel="افزودن محصول" />
        ) : (
          <>
            <Field label="نام محصول"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="نوع برنج"><Input value={form.riceType} onChange={(e) => setForm({ ...form, riceType: e.target.value })} placeholder="طارم، هاشمی، دم‌سیاه…" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="واحد">
                <Select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                  <option value="bag">کیسه‌ای (بسته‌بندی)</option>
                  <option value="kg">فله (وزنی/کیلو)</option>
                </Select>
              </Field>
              <Field label="وزن بسته (کیلوگرم)"><Input type="number" value={form.packageWeight} onChange={(e) => setForm({ ...form, packageWeight: e.target.value })} disabled={form.unit === "kg"} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="قیمت خرید (تومان)"><Input type="number" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} /></Field>
              <Field label="قیمت فروش (تومان)"><Input type="number" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="موجودی فعلی"><Input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></Field>
              <Field label="حداقل موجودی هشدار"><Input type="number" value={form.minAlert} onChange={(e) => setForm({ ...form, minAlert: e.target.value })} /></Field>
            </div>
            <Field label="بارکد / کد کالا"><Input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} /></Field>
            <Btn onClick={save} className="w-full mt-2">ذخیره تغییرات</Btn>
          </>
        )}
      </Sheet>
    </div>
  );
}

/* ============================== INVENTORY ============================== */

function InventoryScreen({ data, onBack }) {
  const th = useTheme();
  const totalValue = data.products.reduce((a, p) => a + p.stock * p.purchasePrice, 0);
  return (
    <div>
      <ScreenHeader title="موجودی انبار" onBack={onBack} />
      <div className="px-4 space-y-3">
        <Card className="p-4 flex items-center justify-between">
          <div>
            <div className={`text-xs font-semibold ${th.mutedText}`}>ارزش کل موجودی انبار</div>
            <div className={`text-base font-extrabold mt-1 ${th.primaryText}`}>{formatToman(totalValue)}</div>
          </div>
          <Warehouse size={26} className={th.accentText} />
        </Card>
        {data.products.map((p) => {
          const pct = Math.min(100, Math.round((p.stock / Math.max(p.minAlert * 4, 1)) * 100));
          const low = p.stock <= p.minAlert;
          return (
            <Card key={p.id} className="p-3.5">
              <div className="flex items-center justify-between mb-2">
                <div className="text-sm font-bold">{p.name}</div>
                <div className={`text-sm font-extrabold ${low ? "text-red-500" : th.primaryText}`}>{formatNum(p.stock)} {p.unit === "bag" ? "کیسه" : "کیلو"}</div>
              </div>
              <div className={`h-2 rounded-full overflow-hidden ${th.cardSoft}`}>
                <div className={`h-full rounded-full ${low ? "bg-red-400" : "bg-emerald-500"}`} style={{ width: pct + "%" }} />
              </div>
              {low && <div className="text-[10px] text-red-500 font-bold mt-1.5 flex items-center gap-1"><AlertTriangle size={11} /> موجودی زیر حد هشدار ({formatNum(p.minAlert)})</div>}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* ============================== SALES ============================== */

function SalesScreen({ data, persist, showToast, onBack }) {
  const th = useTheme();
  const [sheet, setSheet] = useState(false);
  const [customerId, setCustomerId] = useState(data.customers[0]?.id || "");
  const [newCustomerMode, setNewCustomerMode] = useState(false);
  const [newCustName, setNewCustName] = useState("");
  const [newCustMobile, setNewCustMobile] = useState("");
  const [items, setItems] = useState([]);
  const [productId, setProductId] = useState(data.products[0]?.id || "");
  const [qty, setQty] = useState("");
  const [weight, setWeight] = useState("");
  const [pay, setPay] = useState({ cash: "", card: "", transfer: "", check: "", credit: "" });

  const total = items.reduce((a, it) => a + it.lineTotal, 0);
  const paidSum = Object.values(pay).reduce((a, v) => a + (Number(v) || 0), 0);

  function addItem() {
    const p = data.products.find((pp) => pp.id === productId);
    if (!p) return;
    const isBag = p.unit === "bag";
    const q = isBag ? Number(qty) : Number(weight);
    if (!q || q <= 0) { showToast("مقدار را وارد کنید"); return; }
    const lineTotal = p.sellingPrice * q;
    setItems([...items, { productId: p.id, name: p.name, qty: isBag ? q : 0, weight: isBag ? 0 : q, unitPrice: p.sellingPrice, lineTotal }]);
    setQty(""); setWeight("");
  }
  function removeItem(i) { setItems(items.filter((_, idx) => idx !== i)); }
  function resetForm() { setItems([]); setPay({ cash: "", card: "", transfer: "", check: "", credit: "" }); setNewCustomerMode(false); setNewCustName(""); setNewCustMobile(""); }

  function submitSale() {
    if (items.length === 0) { showToast("حداقل یک قلم کالا اضافه کنید"); return; }
    let custId = customerId;
    let nextCustomers = data.customers;
    if (newCustomerMode) {
      if (!newCustName) { showToast("نام مشتری را وارد کنید"); return; }
      const nc = { id: uid(), name: newCustName, mobile: newCustMobile, address: "", nid: "", notes: "" };
      nextCustomers = [...data.customers, nc];
      custId = nc.id;
    }
    const remaining = total - (Number(pay.cash) || 0) - (Number(pay.card) || 0) - (Number(pay.transfer) || 0) - (Number(pay.check) || 0);
    const credit = Math.max(0, remaining);
    const sale = {
      id: uid(), invoiceNo: data.counters.invoice, customerId: custId, date: isoDate(), items, total,
      payments: { cash: Number(pay.cash) || 0, card: Number(pay.card) || 0, transfer: Number(pay.transfer) || 0, check: Number(pay.check) || 0, credit },
    };
    const nextProducts = data.products.map((p) => {
      const soldItem = items.find((it) => it.productId === p.id);
      if (!soldItem) return p;
      const q = soldItem.qty || soldItem.weight || 0;
      return { ...p, stock: Math.max(0, p.stock - q) };
    });
    persist({ ...data, customers: nextCustomers, products: nextProducts, sales: [...data.sales, sale], counters: { ...data.counters, invoice: data.counters.invoice + 1 } });
    resetForm(); setSheet(false);
    showToast("فاکتور فروش ثبت شد");
  }

  const sortedSales = [...data.sales].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <div>
      <ScreenHeader title="فروش" onBack={onBack} right={
        <button onClick={() => setSheet(true)} className={`w-9 h-9 rounded-xl flex items-center justify-center ${th.primaryBtn}`}><Plus size={16} /></button>
      } />
      <div className="px-4 space-y-3">
        {sortedSales.length === 0 && <EmptyState icon={ShoppingCart} text="هنوز فروشی ثبت نشده — با دکمه + شروع کنید" />}
        {sortedSales.map((s) => {
          const cust = data.customers.find((c) => c.id === s.customerId);
          return (
            <Card key={s.id} className="p-3.5">
              <div className="flex items-center justify-between mb-1.5">
                <div className="text-sm font-bold">فاکتور {toFa(s.invoiceNo)}</div>
                <div className={`text-xs ${th.mutedText}`}>{shortJalaliFromIso(s.date)}</div>
              </div>
              <div className={`text-xs mb-2 ${th.mutedText}`}>مشتری: {cust?.name || "متفرقه"}</div>
              <div className={`text-xs mb-2 ${th.mutedText}`}>{s.items.map((it) => it.name).join("، ")}</div>
              <div className="flex items-center justify-between">
                <span className={`text-sm font-extrabold ${th.primaryText}`}>{formatToman(s.total)}</span>
                {s.payments.credit > 0 && <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badgeClass(th, "amber")}`}>نسیه: {formatToman(s.payments.credit)}</span>}
              </div>
            </Card>
          );
        })}
      </div>

      <Sheet open={sheet} onClose={() => { setSheet(false); resetForm(); }} title="ثبت فروش">
        <Field label="مشتری">
          {!newCustomerMode ? (
            <div className="flex gap-2">
              <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                {data.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
              <button onClick={() => setNewCustomerMode(true)} className={`px-3 rounded-2xl text-xs font-bold whitespace-nowrap ${th.ghostBtn}`}>مشتری جدید</button>
            </div>
          ) : (
            <div className="space-y-2">
              <Input placeholder="نام مشتری جدید" value={newCustName} onChange={(e) => setNewCustName(e.target.value)} />
              <Input placeholder="شماره موبایل" value={newCustMobile} onChange={(e) => setNewCustMobile(e.target.value)} />
              <button onClick={() => setNewCustomerMode(false)} className={`text-xs font-bold ${th.mutedText}`}>← انتخاب از لیست مشتریان</button>
            </div>
          )}
        </Field>

        <div className={`rounded-2xl p-3 mb-3 ${th.cardSoft}`}>
          <div className="text-xs font-bold mb-2">افزودن کالا</div>
          <Select value={productId} onChange={(e) => setProductId(e.target.value)} className="mb-2">
            {data.products.map((p) => <option key={p.id} value={p.id}>{p.name} — {formatToman(p.sellingPrice)}</option>)}
          </Select>
          {data.products.find((p) => p.id === productId)?.unit === "bag" ? (
            <Input type="number" placeholder="تعداد کیسه" value={qty} onChange={(e) => setQty(e.target.value)} />
          ) : (
            <Input type="number" placeholder="وزن به کیلوگرم" value={weight} onChange={(e) => setWeight(e.target.value)} />
          )}
          <Btn variant="ghost" onClick={addItem} className="w-full mt-2">افزودن به فاکتور</Btn>
        </div>

        {items.length > 0 && (
          <div className="space-y-2 mb-3">
            {items.map((it, i) => (
              <div key={i} className={`flex items-center justify-between rounded-xl px-3 py-2 ${th.cardSoft}`}>
                <div className="text-xs">{it.name} × {formatNum(it.qty || it.weight)}{it.qty ? " کیسه" : " کیلو"}</div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold ${th.primaryText}`}>{formatToman(it.lineTotal)}</span>
                  <button onClick={() => removeItem(i)}><Trash2 size={13} className="text-red-400" /></button>
                </div>
              </div>
            ))}
            <div className="flex justify-between px-1 pt-1 font-extrabold text-sm">
              <span>جمع کل</span><span className={th.primaryText}>{formatToman(total)}</span>
            </div>
          </div>
        )}

        <div className="text-xs font-bold mb-2">نحوه پرداخت (ترکیبی)</div>
        <div className="grid grid-cols-2 gap-2 mb-2">
          <Input type="number" placeholder="نقدی" value={pay.cash} onChange={(e) => setPay({ ...pay, cash: e.target.value })} />
          <Input type="number" placeholder="کارت" value={pay.card} onChange={(e) => setPay({ ...pay, card: e.target.value })} />
          <Input type="number" placeholder="حواله بانکی" value={pay.transfer} onChange={(e) => setPay({ ...pay, transfer: e.target.value })} />
          <Input type="number" placeholder="چک" value={pay.check} onChange={(e) => setPay({ ...pay, check: e.target.value })} />
        </div>
        <div className={`text-xs mb-3 ${th.mutedText}`}>
          مانده به‌صورت نسیه ثبت می‌شود: <span className={`font-bold ${th.accentText}`}>{formatToman(Math.max(0, total - paidSum))}</span>
        </div>

        <Btn onClick={submitSale} className="w-full">ثبت فاکتور</Btn>
      </Sheet>
    </div>
  );
}

/* ============================== PURCHASES ============================== */

function PurchasesScreen({ data, persist, showToast, onBack }) {
  const th = useTheme();
  const [sheet, setSheet] = useState(false);
  const [supplier, setSupplier] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [productId, setProductId] = useState(data.products[0]?.id || "");
  const [qty, setQty] = useState("");
  const [weight, setWeight] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [items, setItems] = useState([]);
  const [transportCost, setTransportCost] = useState("");
  const [otherCost, setOtherCost] = useState("");

  function addItem() {
    const p = data.products.find((pp) => pp.id === productId);
    if (!p) return;
    const isBag = p.unit === "bag";
    const q = isBag ? Number(qty) : Number(weight);
    const price = Number(unitPrice) || p.purchasePrice;
    if (!q || q <= 0) { showToast("مقدار را وارد کنید"); return; }
    setItems([...items, { productId: p.id, name: p.name, qty: isBag ? q : 0, weight: isBag ? 0 : q, unitPrice: price, lineTotal: price * q }]);
    setQty(""); setWeight(""); setUnitPrice("");
  }
  function removeItem(i) { setItems(items.filter((_, idx) => idx !== i)); }
  const itemsTotal = items.reduce((a, it) => a + it.lineTotal, 0);
  const grandTotal = itemsTotal + (Number(transportCost) || 0) + (Number(otherCost) || 0);
  function reset() { setSupplier(""); setInvoiceNo(""); setItems([]); setTransportCost(""); setOtherCost(""); }

  function submit() {
    if (!supplier || items.length === 0) { showToast("تامین‌کننده و کالا را مشخص کنید"); return; }
    const purchase = { id: uid(), supplier, invoiceNo: invoiceNo || "-", date: isoDate(), items, transportCost: Number(transportCost) || 0, otherCost: Number(otherCost) || 0, total: grandTotal };
    const nextProducts = data.products.map((p) => {
      const boughtItem = items.find((it) => it.productId === p.id);
      if (!boughtItem) return p;
      const q = boughtItem.qty || boughtItem.weight || 0;
      return { ...p, stock: p.stock + q };
    });
    persist({ ...data, purchases: [...data.purchases, purchase], products: nextProducts });
    reset(); setSheet(false);
    showToast("خرید ثبت و موجودی بروزرسانی شد");
  }

  const sorted = [...data.purchases].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <div>
      <ScreenHeader title="خرید" onBack={onBack} right={
        <button onClick={() => setSheet(true)} className={`w-9 h-9 rounded-xl flex items-center justify-center ${th.primaryBtn}`}><Plus size={16} /></button>
      } />
      <div className="px-4 space-y-3">
        {sorted.length === 0 && <EmptyState icon={Truck} text="هنوز خریدی ثبت نشده است" />}
        {sorted.map((p) => (
          <Card key={p.id} className="p-3.5">
            <div className="flex items-center justify-between mb-1.5">
              <div className="text-sm font-bold">{p.supplier}</div>
              <div className={`text-xs ${th.mutedText}`}>{shortJalaliFromIso(p.date)}</div>
            </div>
            <div className={`text-xs mb-2 ${th.mutedText}`}>فاکتور: {p.invoiceNo} · {p.items.map((it) => it.name).join("، ")}</div>
            <div className={`text-sm font-extrabold ${th.primaryText}`}>{formatToman(p.total)}</div>
          </Card>
        ))}
      </div>

      <Sheet open={sheet} onClose={() => { setSheet(false); reset(); }} title="ثبت خرید">
        <Field label="تامین‌کننده"><Input value={supplier} onChange={(e) => setSupplier(e.target.value)} /></Field>
        <Field label="شماره فاکتور"><Input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} /></Field>
        <div className={`rounded-2xl p-3 mb-3 ${th.cardSoft}`}>
          <div className="text-xs font-bold mb-2">افزودن کالا</div>
          <Select value={productId} onChange={(e) => setProductId(e.target.value)} className="mb-2">
            {data.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-2">
            {data.products.find((p) => p.id === productId)?.unit === "bag" ? (
              <Input type="number" placeholder="تعداد کیسه" value={qty} onChange={(e) => setQty(e.target.value)} />
            ) : (
              <Input type="number" placeholder="وزن (کیلوگرم)" value={weight} onChange={(e) => setWeight(e.target.value)} />
            )}
            <Input type="number" placeholder="قیمت خرید واحد" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} />
          </div>
          <Btn variant="ghost" onClick={addItem} className="w-full mt-2">افزودن به فاکتور خرید</Btn>
        </div>
        {items.length > 0 && (
          <div className="space-y-2 mb-3">
            {items.map((it, i) => (
              <div key={i} className={`flex items-center justify-between rounded-xl px-3 py-2 ${th.cardSoft}`}>
                <div className="text-xs">{it.name} × {formatNum(it.qty || it.weight)}</div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold">{formatToman(it.lineTotal)}</span>
                  <button onClick={() => removeItem(i)}><Trash2 size={13} className="text-red-400" /></button>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="هزینه حمل"><Input type="number" value={transportCost} onChange={(e) => setTransportCost(e.target.value)} /></Field>
          <Field label="سایر هزینه‌ها"><Input type="number" value={otherCost} onChange={(e) => setOtherCost(e.target.value)} /></Field>
        </div>
        <div className="flex justify-between px-1 pt-1 pb-3 font-extrabold text-sm">
          <span>جمع کل خرید</span><span className={th.primaryText}>{formatToman(grandTotal)}</span>
        </div>
        <Btn onClick={submit} className="w-full">ثبت خرید</Btn>
      </Sheet>
    </div>
  );
}

/* ============================== CUSTOMERS ============================== */

function CustomersScreen({ data, persist, showToast, onBack, onOpenCustomer }) {
  const th = useTheme();
  const [sheet, setSheet] = useState(false);
  const [q, setQ] = useState("");

  function submit(values) {
    if (!values.name) { showToast("نام مشتری الزامی است"); return; }
    persist({ ...data, customers: [...data.customers, { id: uid(), name: values.name, mobile: values.mobile || "", address: values.address || "", nid: values.nid || "", notes: values.notes || "" }] });
    setSheet(false);
    showToast("مشتری اضافه شد");
  }

  const newCustomerFields = [
    { key: "name", label: "نام مشتری", required: true },
    { key: "mobile", label: "شماره موبایل", required: true },
    { key: "address", label: "آدرس", optional: true },
    { key: "nid", label: "کد ملی", optional: true },
    { key: "notes", label: "یادداشت", optional: true },
  ];

  const filtered = data.customers.filter((c) => c.name.includes(q) || c.mobile.includes(q));

  return (
    <div>
      <ScreenHeader title="مشتریان" onBack={onBack} right={
        <button onClick={() => setSheet(true)} className={`w-9 h-9 rounded-xl flex items-center justify-center ${th.primaryBtn}`}><Plus size={16} /></button>
      } />
      <div className="px-4">
        <SearchBox value={q} onChange={setQ} placeholder="نام یا موبایل مشتری…" />
        <div className="space-y-2.5 mt-3">
          {filtered.length === 0 && <EmptyState icon={Users} text="مشتری‌ای یافت نشد" />}
          {filtered.map((c) => {
            const bal = computeCustomerBalance(data, c.id);
            return (
              <Card key={c.id} className="p-3.5 flex items-center justify-between" onClick={() => onOpenCustomer(c)}>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-sm ${th.cardSoft} ${th.primaryText}`}>{c.name[0]}</div>
                  <div>
                    <div className="text-sm font-bold">{c.name}</div>
                    <div className={`text-xs ${th.mutedText}`}>{toFa(c.mobile)}</div>
                  </div>
                </div>
                <div className={`text-sm font-extrabold ${bal > 0 ? th.accentText : th.primaryText}`}>
                  {bal > 0 ? formatToman(bal) : "تسویه"}
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="مشتری جدید">
        <StepWizard key={sheet ? "open" : "closed"} fields={newCustomerFields} onSubmit={submit} submitLabel="افزودن مشتری" />
      </Sheet>
    </div>
  );
}

function CustomerDetail({ data, persist, showToast, customer, onBack, onOpenStatement }) {
  const th = useTheme();
  const [paySheet, setPaySheet] = useState(false);
  const [amount, setAmount] = useState("");
  const [ptype, setPtype] = useState("نقدی");

  const sales = data.sales.filter((s) => s.customerId === customer.id);
  const payments = data.payments.filter((p) => p.customerId === customer.id);
  const checks = data.checks.filter((c) => c.customerId === customer.id);
  const balance = computeCustomerBalance(data, customer.id);
  const totalBought = sales.reduce((a, s) => a + s.total, 0);
  const totalPaid = sales.reduce((a, s) => a + s.payments.cash + s.payments.card + s.payments.transfer + s.payments.check, 0) + payments.reduce((a, p) => a + p.amount, 0);

  const ledger = [
    ...sales.map((s) => ({ type: "خرید", date: s.date, amount: s.total, ref: `فاکتور ${toFa(s.invoiceNo)}`, dir: "debit" })),
    ...payments.map((p) => ({ type: "پرداخت", date: p.date, amount: p.amount, ref: p.note || p.type, dir: "credit" })),
    ...checks.map((c) => ({ type: "چک", date: c.dueDate, amount: c.amount, ref: `${c.bank} #${c.number}`, dir: "credit" })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1));

  function submitPayment() {
    if (!amount || Number(amount) <= 0) { showToast("مبلغ را وارد کنید"); return; }
    const p = { id: uid(), customerId: customer.id, amount: Number(amount), type: ptype, date: isoDate(), note: "" };
    persist({ ...data, payments: [...data.payments, p] });
    setAmount(""); setPaySheet(false);
    showToast("پرداخت ثبت شد");
  }

  return (
    <div>
      <ScreenHeader title={customer.name} onBack={onBack} />
      <div className="px-4 space-y-3">
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="text-sm font-bold">{customer.name}</div>
              <div className={`text-xs ${th.mutedText}`}>{toFa(customer.mobile)}</div>
            </div>
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold ${th.cardSoft} ${th.primaryText}`}>{customer.name[0]}</div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className={`rounded-xl p-2.5 text-center ${th.cardSoft}`}>
              <div className={`text-[10px] font-semibold ${th.mutedText}`}>جمع خرید</div>
              <div className="text-xs font-extrabold">{formatToman(totalBought)}</div>
            </div>
            <div className={`rounded-xl p-2.5 text-center ${th.cardSoft}`}>
              <div className={`text-[10px] font-semibold ${th.mutedText}`}>جمع پرداخت</div>
              <div className="text-xs font-extrabold">{formatToman(totalPaid)}</div>
            </div>
          </div>
          <div className={`mt-2 rounded-xl p-2.5 text-center ${badgeClass(th, "amber")}`}>
            <div className="text-[10px] font-semibold">مانده بدهی</div>
            <div className="text-sm font-extrabold">{formatToman(Math.max(0, balance))}</div>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Btn onClick={() => setPaySheet(true)}>ثبت پرداخت</Btn>
          <Btn variant="gold" onClick={onOpenStatement}>صورت‌حساب و ارسال</Btn>
        </div>

        <Card className="p-4">
          <div className="text-sm font-bold mb-3">دفتر حساب مشتری</div>
          {ledger.length === 0 && <EmptyState icon={FileText} text="تراکنشی ثبت نشده است" />}
          <div className="space-y-2.5">
            {ledger.map((l, i) => (
              <div key={i} className={`flex items-center justify-between border-b last:border-0 pb-2.5 last:pb-0 ${th.divider}`}>
                <div>
                  <div className="text-xs font-bold">{l.type} <span className={`font-normal ${th.mutedText}`}>— {l.ref}</span></div>
                  <div className={`text-[10px] ${th.mutedText}`}>{shortJalaliFromIso(l.date)}</div>
                </div>
                <div className={`text-xs font-extrabold ${l.dir === "debit" ? th.accentText : th.primaryText}`}>
                  {l.dir === "debit" ? "+ " : "- "}{formatToman(l.amount)}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Sheet open={paySheet} onClose={() => setPaySheet(false)} title="ثبت پرداخت مشتری">
        <Field label="مبلغ (تومان)"><Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="نوع پرداخت">
          <Select value={ptype} onChange={(e) => setPtype(e.target.value)}>
            <option>نقدی</option><option>کارت</option><option>حواله بانکی</option><option>چک</option>
          </Select>
        </Field>
        <Btn onClick={submitPayment} className="w-full mt-1">ثبت پرداخت</Btn>
      </Sheet>
    </div>
  );
}

/* ============================== CHECKS ============================== */

function ChecksScreen({ data, persist, showToast, onBack }) {
  const th = useTheme();
  const [sheet, setSheet] = useState(false);
  const [form, setForm] = useState({ customerId: data.customers[0]?.id || "", bank: "", number: "", amount: "", dueDate: isoDate() });

  function submit() {
    if (!form.bank || !form.amount) { showToast("اطلاعات چک را کامل کنید"); return; }
    const check = { id: uid(), customerId: form.customerId, bank: form.bank, number: form.number, amount: Number(form.amount), dueDate: form.dueDate, status: "pending" };
    persist({ ...data, checks: [...data.checks, check] });
    setForm({ customerId: data.customers[0]?.id || "", bank: "", number: "", amount: "", dueDate: isoDate() });
    setSheet(false);
    showToast("چک ثبت شد");
  }
  function setStatus(id, status) { persist({ ...data, checks: data.checks.map((c) => (c.id === id ? { ...c, status } : c)) }); }

  const todayIso = isoDate();
  const sorted = [...data.checks].sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1));
  const statusMeta = {
    pending: { label: "در انتظار", cls: badgeClass(th, "amber"), icon: Clock },
    paid: { label: "پاس شده", cls: badgeClass(th, "green"), icon: CheckCircle2 },
    returned: { label: "برگشتی", cls: badgeClass(th, "red"), icon: AlertTriangle },
  };

  return (
    <div>
      <ScreenHeader title="مدیریت چک‌ها" onBack={onBack} right={
        <button onClick={() => setSheet(true)} className={`w-9 h-9 rounded-xl flex items-center justify-center ${th.primaryBtn}`}><Plus size={16} /></button>
      } />
      <div className="px-4 space-y-3">
        {sorted.length === 0 && <EmptyState icon={FileCheck2} text="چکی ثبت نشده است" />}
        {sorted.map((c) => {
          const cust = data.customers.find((x) => x.id === c.customerId);
          const meta = statusMeta[c.status];
          const overdue = c.status === "pending" && c.dueDate < todayIso;
          return (
            <Card key={c.id} className="p-3.5">
              <div className="flex items-center justify-between mb-1.5">
                <div className="text-sm font-bold">{c.bank} — #{toFa(c.number)}</div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${overdue ? badgeClass(th, "red") : meta.cls}`}>
                  {overdue ? "سررسید گذشته" : meta.label}
                </span>
              </div>
              <div className={`text-xs mb-2 ${th.mutedText}`}>مشتری: {cust?.name || "-"} · سررسید: {shortJalaliFromIso(c.dueDate)}</div>
              <div className="flex items-center justify-between">
                <span className={`text-sm font-extrabold ${th.primaryText}`}>{formatToman(c.amount)}</span>
                {c.status === "pending" && (
                  <div className="flex gap-1.5">
                    <button onClick={() => setStatus(c.id, "paid")} className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${badgeClass(th, "green")}`}>پاس شد</button>
                    <button onClick={() => setStatus(c.id, "returned")} className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${badgeClass(th, "red")}`}>برگشت</button>
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="ثبت چک دریافتی">
        <Field label="مشتری">
          <Select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
            {data.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="بانک"><Input value={form.bank} onChange={(e) => setForm({ ...form, bank: e.target.value })} /></Field>
          <Field label="شماره چک"><Input value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} /></Field>
        </div>
        <Field label="مبلغ"><Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
        <Field label="تاریخ سررسید"><JalaliDateInput value={form.dueDate} onChange={(iso) => setForm({ ...form, dueDate: iso })} /></Field>
        <Btn onClick={submit} className="w-full mt-1">ثبت چک</Btn>
      </Sheet>
    </div>
  );
}

/* ============================== EXPENSES ============================== */

const EXPENSE_CATEGORIES = ["حمل و نقل", "سوخت", "بسته‌بندی", "نیروی کار", "مالیات", "تعمیر و نگهداری", "متفرقه"];

function ExpensesScreen({ data, persist, showToast, onBack }) {
  const th = useTheme();
  const [sheet, setSheet] = useState(false);
  const [form, setForm] = useState({ category: EXPENSE_CATEGORIES[0], amount: "", note: "", date: isoDate() });

  function submit() {
    if (!form.amount) { showToast("مبلغ را وارد کنید"); return; }
    const exp = { id: uid(), ...form, amount: Number(form.amount) };
    persist({ ...data, expenses: [...data.expenses, exp] });
    setForm({ category: EXPENSE_CATEGORIES[0], amount: "", note: "", date: isoDate() });
    setSheet(false);
    showToast("هزینه ثبت شد");
  }

  const sorted = [...data.expenses].sort((a, b) => (a.date < b.date ? 1 : -1));
  const total = data.expenses.reduce((a, e) => a + e.amount, 0);

  return (
    <div>
      <ScreenHeader title="هزینه‌ها" onBack={onBack} right={
        <button onClick={() => setSheet(true)} className={`w-9 h-9 rounded-xl flex items-center justify-center ${th.primaryBtn}`}><Plus size={16} /></button>
      } />
      <div className="px-4 space-y-3">
        <Card className="p-4 flex items-center justify-between">
          <div>
            <div className={`text-xs font-semibold ${th.mutedText}`}>جمع کل هزینه‌ها</div>
            <div className="text-sm font-extrabold text-red-500 mt-1">{formatToman(total)}</div>
          </div>
          <Receipt size={24} className={th.accentText} />
        </Card>
        {sorted.length === 0 && <EmptyState icon={Receipt} text="هزینه‌ای ثبت نشده است" />}
        {sorted.map((e) => (
          <Card key={e.id} className="p-3.5 flex items-center justify-between">
            <div>
              <div className="text-sm font-bold">{e.category}</div>
              <div className={`text-xs ${th.mutedText}`}>{e.note || "-"} · {shortJalaliFromIso(e.date)}</div>
            </div>
            <div className="text-sm font-extrabold text-red-500">{formatToman(e.amount)}</div>
          </Card>
        ))}
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="ثبت هزینه">
        <Field label="دسته‌بندی">
          <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="مبلغ (تومان)"><Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
        <Field label="توضیحات"><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
        <Field label="تاریخ"><JalaliDateInput value={form.date} onChange={(iso) => setForm({ ...form, date: iso })} /></Field>
        <Btn onClick={submit} className="w-full mt-1">ثبت هزینه</Btn>
      </Sheet>
    </div>
  );
}

/* ============================== REPORTS ============================== */

function ReportsScreen({ data, onBack }) {
  const th = useTheme();
  const totalSales = data.sales.reduce((a, s) => a + s.total, 0);
  const totalCost = data.sales.reduce((acc, s) => acc + s.items.reduce((a, it) => {
    const p = data.products.find((pp) => pp.id === it.productId);
    const q = it.qty || it.weight || 0;
    return a + (p ? p.purchasePrice * q : 0);
  }, 0), 0);
  const totalProfit = totalSales - totalCost;
  const totalExpenses = data.expenses.reduce((a, e) => a + e.amount, 0);
  const totalPurchases = data.purchases.reduce((a, p) => a + p.total, 0);

  const productSales = {};
  data.sales.forEach((s) => s.items.forEach((it) => {
    const q = it.qty || it.weight || 0;
    productSales[it.name] = (productSales[it.name] || 0) + q * it.unitPrice;
  }));
  const topProducts = Object.entries(productSales).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([name, value]) => ({ name: name.length > 10 ? name.slice(0, 10) + "…" : name, value }));

  const customerSales = {};
  data.sales.forEach((s) => { customerSales[s.customerId] = (customerSales[s.customerId] || 0) + s.total; });
  const topCustomers = Object.entries(customerSales).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([id, value]) => ({ name: data.customers.find((c) => c.id === id)?.name || "-", value }));

  const barColor = th.dark ? "#34D399" : "#0f766e";

  return (
    <div>
      <ScreenHeader title="گزارش‌ها" onBack={onBack} />
      <div className="px-4 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="جمع فروش کل" value={formatToman(totalSales)} icon={ShoppingCart} tone="green" />
          <StatCard label="سود کل" value={formatToman(totalProfit)} icon={Wallet} tone="gold" />
          <StatCard label="جمع خرید کل" value={formatToman(totalPurchases)} icon={Truck} tone="green" />
          <StatCard label="جمع هزینه‌ها" value={formatToman(totalExpenses)} icon={Receipt} tone="gold" />
        </div>

        <Card className="p-4">
          <div className="text-sm font-bold mb-2">پرفروش‌ترین برنج‌ها</div>
          <div style={{ width: "100%", height: 160 }}>
            <ResponsiveContainer>
              <BarChart data={topProducts} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={th.dark ? "#334155" : "#e7e5e4"} />
                <XAxis type="number" tick={{ fontSize: 9, fill: th.dark ? "#94a3b8" : "#78716c" }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: th.dark ? "#cbd5e1" : "#57534e" }} axisLine={false} tickLine={false} width={70} />
                <Tooltip formatter={(v) => formatToman(v)} contentStyle={{ borderRadius: 12, fontSize: 11, direction: "rtl" }} />
                <Bar dataKey="value" fill={barColor} radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-sm font-bold mb-3">مشتریان برتر</div>
          {topCustomers.length === 0 && <EmptyState icon={Users} text="داده‌ای موجود نیست" />}
          <div className="space-y-2.5">
            {topCustomers.map((c, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center ${th.cardSoft} ${th.primaryText}`}>{toFa(i + 1)}</span>
                  <span className="text-xs font-semibold">{c.name}</span>
                </div>
                <span className={`text-xs font-bold ${th.primaryText}`}>{formatToman(c.value)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ============================== STATEMENT ============================== */

function StatementScreen({ data, initialCustomer, onBack }) {
  const th = useTheme();
  const [customerId, setCustomerId] = useState(initialCustomer?.id || data.customers[0]?.id || "");
  const [start, setStart] = useState(isoDate(new Date(new Date().setDate(new Date().getDate() - 30))));
  const [end, setEnd] = useState(isoDate());
  const [preview, setPreview] = useState(false);

  const customer = data.customers.find((c) => c.id === customerId);
  const inRange = (d) => d >= start && d <= end;

  const sales = data.sales.filter((s) => s.customerId === customerId && inRange(s.date));
  const payments = data.payments.filter((p) => p.customerId === customerId && inRange(p.date));
  const checks = data.checks.filter((c) => c.customerId === customerId && inRange(c.dueDate));

  const totalPurchase = sales.reduce((a, s) => a + s.total, 0);
  const totalPayments = sales.reduce((a, s) => a + s.payments.cash + s.payments.card + s.payments.transfer + s.payments.check, 0) + payments.reduce((a, p) => a + p.amount, 0);
  const openingBalance = data.sales.filter((s) => s.customerId === customerId && s.date < start).reduce((a, s) => a + s.payments.credit, 0)
    - data.payments.filter((p) => p.customerId === customerId && p.date < start).reduce((a, p) => a + p.amount, 0);
  const currentBalance = openingBalance + totalPurchase - totalPayments;

  function smsBody() {
    const tpl = data.settings.smsTemplate;
    return tpl
      .replace("{Business}", data.settings.businessName)
      .replace("{Name}", customer?.name || "")
      .replace("{StartDate}", shortJalaliFromIso(start))
      .replace("{EndDate}", shortJalaliFromIso(end))
      .replace("{Purchase}", formatToman(totalPurchase))
      .replace("{Payments}", formatToman(totalPayments))
      .replace("{Balance}", formatToman(Math.max(0, currentBalance)))
      .replace("{Card1}", data.settings.card1);
  }
  function sendSms() {
    const body = encodeURIComponent(smsBody());
    const mobile = customer?.mobile || "";
    window.location.href = `sms:${mobile}?body=${body}`;
  }

  return (
    <div>
      <ScreenHeader title="صورت‌حساب مشتری" onBack={onBack} />
      <div className="px-4 space-y-3">
        <Card className="p-4">
          <Field label="انتخاب مشتری">
            <Select value={customerId} onChange={(e) => { setCustomerId(e.target.value); setPreview(false); }}>
              {data.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="از تاریخ"><JalaliDateInput value={start} onChange={setStart} /></Field>
          <Field label="تا تاریخ"><JalaliDateInput value={end} onChange={setEnd} /></Field>
          <Btn onClick={() => setPreview(true)} className="w-full mt-1">پیش‌نمایش صورت‌حساب</Btn>
        </Card>

        {preview && customer && (
          <Card className="p-4">
            <div className={`text-center border-b pb-3 mb-3 ${th.divider}`}>
              <div className="text-base font-extrabold">{data.settings.businessName}</div>
              <div className={`text-xs mt-0.5 ${th.mutedText}`}>صورت‌حساب دوره‌ای مشتری</div>
            </div>
            <div className="text-xs space-y-1.5 mb-3">
              <div className="flex justify-between"><span className={th.mutedText}>مشتری</span><span className="font-bold">{customer.name}</span></div>
              <div className="flex justify-between"><span className={th.mutedText}>موبایل</span><span className="font-bold">{toFa(customer.mobile)}</span></div>
              <div className="flex justify-between"><span className={th.mutedText}>بازه</span><span className="font-bold">{shortJalaliFromIso(start)} تا {shortJalaliFromIso(end)}</span></div>
            </div>
            <div className={`space-y-1.5 text-xs border-t pt-3 ${th.divider}`}>
              <div className="flex justify-between"><span className={th.mutedText}>مانده اول دوره</span><span className="font-bold">{formatToman(Math.max(0, openingBalance))}</span></div>
              <div className="flex justify-between"><span className={th.mutedText}>جمع خرید دوره</span><span className={`font-bold ${th.accentText}`}>{formatToman(totalPurchase)}</span></div>
              <div className="flex justify-between"><span className={th.mutedText}>جمع پرداخت دوره</span><span className={`font-bold ${th.primaryText}`}>{formatToman(totalPayments)}</span></div>
              {checks.length > 0 && <div className="flex justify-between"><span className={th.mutedText}>چک‌های دوره</span><span className="font-bold">{formatNum(checks.length)} فقره</span></div>}
            </div>
            <div className={`rounded-2xl p-3 mt-3 flex justify-between items-center ${badgeClass(th, "amber")}`}>
              <span className="text-xs font-bold">مانده نهایی بدهکار</span>
              <span className="text-sm font-extrabold">{formatToman(Math.max(0, currentBalance))}</span>
            </div>
            <div className={`text-[10px] mt-3 text-center ${th.mutedText}`}>
              شماره کارت جهت واریز: {toFa(data.settings.card1)}<br />
              {data.settings.footer}
            </div>
            <Btn onClick={sendSms} className="w-full mt-4 flex items-center justify-center gap-2">
              <Send size={14} /> ارسال با پیامک گوشی
            </Btn>
          </Card>
        )}
      </div>
    </div>
  );
}

/* ============================== SETTINGS ============================== */

function SettingsScreen({ data, persist, showToast, onBack, onPalette }) {
  const th = useTheme();
  const [form, setForm] = useState(data.settings);

  function save() { persist({ ...data, settings: { ...form, theme: data.settings.theme } }); showToast("تنظیمات ذخیره شد"); }

  return (
    <div>
      <ScreenHeader title="تنظیمات" onBack={onBack} />
      <div className="px-4 space-y-3 pb-4">
        <Card className="p-4 flex items-center justify-between" onClick={onPalette}>
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${th.cardSoft}`}><Palette size={16} className={th.primaryText} /></div>
            <div>
              <div className="text-sm font-bold">تم برنامه</div>
              <div className={`text-xs ${th.mutedText}`}>{THEMES[data.settings.theme]?.label}</div>
            </div>
          </div>
          <div className={`w-7 h-7 rounded-full ${THEMES[data.settings.theme]?.swatch}`} />
        </Card>

        <Card className="p-4">
          <div className="text-sm font-bold mb-3">اطلاعات کسب‌وکار</div>
          <Field label="نام کسب‌وکار"><Input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} /></Field>
          <Field label="نام مالک"><Input value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} /></Field>
          <Field label="موبایل"><Input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></Field>
          <Field label="آدرس"><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
        </Card>

        <Card className="p-4">
          <div className="text-sm font-bold mb-3">اطلاعات پرداخت</div>
          <Field label="شماره کارت ۱"><Input value={form.card1} onChange={(e) => setForm({ ...form, card1: e.target.value })} /></Field>
          <Field label="شماره کارت ۲"><Input value={form.card2} onChange={(e) => setForm({ ...form, card2: e.target.value })} /></Field>
          <Field label="شماره شبا"><Input value={form.iban} onChange={(e) => setForm({ ...form, iban: e.target.value })} /></Field>
        </Card>

        <Card className="p-4">
          <div className="text-sm font-bold mb-3">قالب پیامک صورت‌حساب</div>
          <TextArea value={form.smsTemplate} onChange={(e) => setForm({ ...form, smsTemplate: e.target.value })} style={{ minHeight: 140 }} />
          <div className={`text-[10px] mt-2 ${th.mutedText}`}>متغیرها: {"{Business} {Name} {StartDate} {EndDate} {Purchase} {Payments} {Balance} {Card1}"}</div>
        </Card>

        <Card className="p-4">
          <div className="text-sm font-bold mb-3">امنیت</div>
          <Field label="کد پین (۴ رقم)"><Input maxLength={4} value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\D/g, "") })} /></Field>
        </Card>

        <Btn onClick={save} className="w-full flex items-center justify-center gap-2"><Save size={15} /> ذخیره تنظیمات</Btn>
      </div>
    </div>
  );
}

/* ============================== BACKUP & SYNC ============================== */

function BackupScreen({ data, persist, showToast, onBack }) {
  const th = useTheme();
  const [gh, setGh] = useState(data.settings.github);
  const [syncing, setSyncing] = useState(false);
  const [importText, setImportText] = useState("");

  function exportJson() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `kamfirouz-backup-${isoDate()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    showToast("فایل پشتیبان دانلود شد");
  }

  function importJson() {
    try {
      const parsed = JSON.parse(importText);
      if (!parsed.products || !parsed.customers) throw new Error("invalid");
      persist(parsed);
      showToast("بازیابی با موفقیت انجام شد");
      setImportText("");
    } catch (e) { showToast("فایل نامعتبر است"); }
  }

  async function syncGithub() {
    if (!gh.token || !gh.owner || !gh.repo) { showToast("توکن، مالک و مخزن گیت‌هاب را وارد کنید"); return; }
    setSyncing(true);
    try {
      const apiBase = `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${gh.path}`;
      let sha;
      try {
        const getRes = await fetch(apiBase, { headers: { Authorization: `token ${gh.token}` } });
        if (getRes.ok) { const j = await getRes.json(); sha = j.sha; }
      } catch (_) {}
      const content = btoa(unescape(encodeURIComponent(JSON.stringify(data, null, 2))));
      const putRes = await fetch(apiBase, {
        method: "PUT",
        headers: { Authorization: `token ${gh.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ message: `sync ${new Date().toISOString()}`, content, sha }),
      });
      if (!putRes.ok) throw new Error("sync failed");
      persist({ ...data, settings: { ...data.settings, github: { ...gh, lastSync: new Date().toISOString() } } });
      showToast("همگام‌سازی با گیت‌هاب موفق بود");
    } catch (e) { showToast("همگام‌سازی ناموفق بود — بعداً دوباره تلاش می‌شود"); }
    finally { setSyncing(false); }
  }

  return (
    <div>
      <ScreenHeader title="پشتیبان‌گیری و همگام‌سازی" onBack={onBack} />
      <div className="px-4 space-y-3 pb-4">
        <Card className="p-4">
          <div className={`text-sm font-bold mb-1 flex items-center gap-2 ${th.primaryText}`}><Download size={14} /> پشتیبان محلی (JSON)</div>
          <div className={`text-xs mb-3 ${th.mutedText}`}>همه اطلاعات کسب‌وکار به‌صورت یک فایل JSON ذخیره می‌شود.</div>
          <Btn onClick={exportJson} className="w-full flex items-center justify-center gap-2"><Download size={14} /> دانلود پشتیبان</Btn>
        </Card>

        <Card className="p-4">
          <div className={`text-sm font-bold mb-1 flex items-center gap-2 ${th.primaryText}`}><Upload size={14} /> بازیابی از فایل</div>
          <div className={`text-xs mb-2 ${th.mutedText}`}>محتوای فایل JSON پشتیبان را اینجا جای‌گذاری کنید.</div>
          <TextArea value={importText} onChange={(e) => setImportText(e.target.value)} placeholder="{ ... }" style={{ minHeight: 100 }} />
          <Btn variant="ghost" onClick={importJson} className="w-full mt-2">بازیابی اطلاعات</Btn>
        </Card>

        <Card className="p-4">
          <div className={`text-sm font-bold mb-1 flex items-center gap-2 ${th.primaryText}`}><Github size={14} /> همگام‌سازی با گیت‌هاب</div>
          <div className={`text-xs mb-3 ${th.mutedText}`}>داده‌ها در یک مخزن خصوصی گیت‌هاب به‌صورت JSON ذخیره می‌شوند.</div>
          <Field label="Personal Access Token"><Input type="password" value={gh.token} onChange={(e) => setGh({ ...gh, token: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="مالک مخزن (owner)"><Input value={gh.owner} onChange={(e) => setGh({ ...gh, owner: e.target.value })} /></Field>
            <Field label="نام مخزن (repo)"><Input value={gh.repo} onChange={(e) => setGh({ ...gh, repo: e.target.value })} /></Field>
          </div>
          <Field label="مسیر فایل"><Input value={gh.path} onChange={(e) => setGh({ ...gh, path: e.target.value })} /></Field>
          {gh.lastSync && <div className={`text-[10px] mb-2 ${th.mutedText}`}>آخرین همگام‌سازی: {new Date(gh.lastSync).toLocaleString("fa-IR")}</div>}
          <Btn onClick={syncGithub} disabled={syncing} className="w-full flex items-center justify-center gap-2">
            <RefreshCw size={14} className={syncing ? "k-spin" : ""} /> {syncing ? "در حال همگام‌سازی…" : "همگام‌سازی اکنون"}
          </Btn>
        </Card>
      </div>
    </div>
  );
}
