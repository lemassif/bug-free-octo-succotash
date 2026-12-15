// Holiday countdown: the next holiday on a gift tag, the ones after it in a List.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const P = (light, dark) => ({ light, dark }), LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const { t, second, hero, pair, chip, box, well, ground, accent, ink, root: base } = system({ ground: P("#FF9A7E", "#33120C"), well: P("#FB8769", "#4A1B12"), ink: P("#240803", "#FFEDE6"), gray: P("#240803B8", "#FFEDE6B3"), accent: P("#240803", "#FF9A7D"), muted: P("#240803B8", "#FFEDE68A") });
const DIM = P("#FF9A7ED1", "#33120CD1");   // second line on the tag

// The motif: a gift tag, a block with its left corners cut, in the accent. Words stand inside it in the ground's color.
const tagPath = (w, h) => { const c = 14 / w, cy = 14 / h, rx = 12 / w, ry = 12 / h;
  return [["M", c, 0], ["L", 1 - rx, 0], ["Q", 1, 0, 1, ry], ["L", 1, 1 - ry], ["Q", 1, 1, 1 - rx, 1], ["L", c, 1], ["L", 0, 1 - cy], ["L", 0, cy], ["Z"]]; };
const tag = (w, h, ...kids) => ZStack({ align: "topLeading", width: w, height: h },
  Path({ d: tagPath(w, h), fill: accent, width: w, height: h }),
  VStack({ align: "leading", spacing: 2, padding: { leading: 18, trailing: 10, vertical: 10 }, width: w, height: h, frameAlign: "topLeading" }, kids));
const gift = () => Icon("gift", { font: 17, style: "fill", color: ground });

// Holidays of a year: federal ones (off: true) and family ones. Months from 0, Sunday is 0.
const nth = (y, m, wd, n) => new Date(y, m, 1 + (wd - new Date(y, m, 1).getDay() + 7) % 7 + (n - 1) * 7);
const last = (y, m, wd) => { const end = new Date(y, m + 1, 0); return new Date(y, m, end.getDate() - (end.getDay() - wd + 7) % 7); };
const easter = y => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
  i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return new Date(y, Math.floor(n / 31) - 1, n % 31 + 1); };
const year = y => [["New Year's Day", new Date(y, 0, 1), 0, 1], ["Martin Luther King Jr. Day", nth(y, 0, 1, 3), "MLK Day"], ["Valentine's Day", new Date(y, 1, 14), "Valentine's"],
  ["Washington's Birthday", nth(y, 1, 1, 3), "Presidents Day"], ["Easter", easter(y)], ["Mother's Day", nth(y, 4, 0, 2)], ["Memorial Day", last(y, 4, 1)], ["Father's Day", nth(y, 5, 0, 3)],
  ["Juneteenth", new Date(y, 5, 19), 0, 1], ["Independence Day", new Date(y, 6, 4), "July 4th", 1], ["Labor Day", nth(y, 8, 1, 1)], ["Columbus Day", nth(y, 9, 1, 2)], ["Halloween", new Date(y, 9, 31)],
  ["Veterans Day", new Date(y, 10, 11), 0, 1], ["Thanksgiving", nth(y, 10, 4, 4)], ["Christmas Eve", new Date(y, 11, 24)], ["Christmas Day", new Date(y, 11, 25), "Christmas", 1], ["New Year's Eve", new Date(y, 11, 31)]];
const upcoming = ctx => { const now = new Date(ctx.now), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), y = today.getFullYear();
  return [...year(y), ...year(y + 1)].filter(h => h[1] >= today).sort((a, b) => a[1] - b[1]).slice(0, 16).map(([name, at, short, fixed]) => ({ name, short: short || name, at, left: Math.round((at - today) / 86400000),
    // A fixed federal date on a Saturday gives the Friday off, one on a Sunday the Monday.
    off: fixed && at.getDay() === 6 ? new Date(at.getFullYear(), at.getMonth(), at.getDate() - 1) : fixed && at.getDay() === 0 ? new Date(at.getFullYear(), at.getMonth(), at.getDate() + 1) : null })); };
const left = h => h.left ? h.left + (h.left > 1 ? " days" : " day") : "Today";
const fmt = (ctx, at, o) => new Intl.DateTimeFormat(ctx.locale, o).format(at);

widget = {
  layout: 2,
  initialState: {}, refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },   // the count goes down at midnight, with no code that runs then
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, xl = f === "extraLarge", list = upcoming(ctx), next = list[0], rest = list.slice(1), num = { monospacedDigit: true };
    const short = h => fmt(ctx, h.at, { month: "short", day: "numeric" });
    const dayOff = h => fmt(ctx, h.at, { weekday: "long" }) + (h.off ? " · off " + fmt(ctx, h.off, { weekday: "short" }) : "");
    const days = h => t(left(h), 28, "bold", { color: ground, minScale: 0.7, contentTransition: "numericText", accentable: true });
    const root = { ...base, spacing: 0, align: "leading", padding: 0 };
    const dates = (title, font, rows) => List({ id: "holidays", spacing: 0 }, Header({ height: 32, padding: { leading: f === "medium" ? 0 : 4 } }, t(title, font, "semibold", LEFT)), rows);
    const stamp = (text, font, o) => chip(text, font, { color: ink, background: well, padding: 0, ...o });
    if (f === "small")   // 1 tag a page: the name and the days left
      return VStack(root, dates("Holidays", 15, list.map(h => tag(W - 32, H - 64, t(h.short, 15, "semibold", { color: ground, lineLimit: 2, ...LEFT }), Spacer({ minLength: 0 }), days(h)))));
    if (f === "medium")   // the next one on the tag, the ones after it in a List with pages
      return HStack({ ...root, spacing: 14, align: "top" },
        tag(128, H - 32, HStack({ spacing: 4, ...LEFT }, t(short(next), 15, "semibold", { color: DIM, ...LEFT }), gift()), Spacer(), t(next.short, 15, "semibold", { color: ground, lineLimit: 2, ...LEFT }), days(next)),
        dates("Then", 15, rest.map(h => HStack({ spacing: 10, height: (H - 64) / 2, frameAlign: "bottom" }, stamp(short(h).replace(" ", "\n"), 13, { width: 46, height: 42, lineLimit: 2, lineGap: 0, textAlign: "center" }), pair(h.short, left(h), 13, num)))));
    // Large and extraLarge: the tag with the date, the days as the hero, then whole rows. extraLarge adds the next 52 weeks as dots.
    const top = 108, dots = (W - 56) * 4 / 13, weeks = xl ? 50 + dots + 8 : 0, room = H - 32 - top - weeks - 32, rh = room / Math.min(7, Math.floor(room / 36));
    const row = h => HStack({ spacing: 12, height: rh, frameAlign: "bottom", padding: { trailing: 4 } }, stamp(short(h), 15, { width: 76, height: 30 }), t(h.short, 15, "semibold", LEFT), t(h.left, 15, "semibold", num));
    const marks = Array.from({ length: 52 }, (_, i) => (list.some(h => Math.floor(h.left / 7) === i) ? 1 : 0));
    return VStack(root,
      HStack({ spacing: 16, height: top, frameAlign: "top" },
        tag(110, 96, HStack({ spacing: 4, ...LEFT }, t(fmt(ctx, next.at, { month: "short" }), 15, "semibold", { color: DIM, ...LEFT }), gift()), Spacer(), t(next.at.getDate(), 34, "bold", { color: ground })),
        VStack({ align: "leading", spacing: 6, ...LEFT }, hero(next.short, left(next)), second(dayOff(next)))),
      xl ? box({ spacing: 8, height: weeks - 8, maxWidth: "infinity", margin: { bottom: 8 } }, second("The next 52 weeks"), Dots({ data: marks, columns: 13, gap: 0.6, color: accent, empty: { color: ink, opacity: 0.2 }, height: dots, width: W - 56, label: "Weeks with a holiday" })) : null,
      dates("Then, in days", 17, rest.map(row)));
  },
  lockScreen: {
    circular: ctx => { const n = upcoming(ctx)[0]; return VStack({ spacing: 0 }, Icon("gift", { font: 17, style: "fill", label: n.short }), Text(n.left ? String(n.left) : "Today", { font: 20, weight: "bold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const n = upcoming(ctx)[0]; return VStack({ align: "leading", spacing: 0, ...LEFT },
      Text(n.short, { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }), Text(left(n), { font: 15, lineLimit: 1, minScale: 0.6 }), Text(fmt(ctx, n.at, { weekday: "short", month: "short", day: "numeric" }), { font: 15, color: "secondary", lineLimit: 1 })); },
    inline: ctx => { const n = upcoming(ctx)[0]; return Text(n.short + ": " + left(n), { lineLimit: 1, minScale: 0.6 }); },
  },
};
