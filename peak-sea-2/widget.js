// Annapurna Base Camp conditions on a trail sign, beside a photo of a sailfish leaping. A tap on the photo opens sailfish clips.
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
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const P = (light, dark) => ({ light, dark }), LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const NAVY = P("#0E1E2E", "#07111C"), STONE = P("#4A5A6A", "#3A4856"), INK = "#FFFFFF", SOFT = "#FFFFFFC7", AMBER = "#FFC46B", SNOW = "#9FB4C7", SCRIM = "#0E1E2ED9";
const { t, second, round, box, root: base } = system({ ground: NAVY, well: "#FFFFFF14", ink: INK, gray: SOFT, accent: AMBER, muted: "#FFFFFF99" });

// Base camp at 4,130 m.
const ABC_URL = "https://api.open-meteo.com/v1/forecast?latitude=28.53&longitude=83.88&elevation=4130&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FKathmandu&forecast_days=7";
// A sailfish leaping clear of the sea (Wikimedia Commons, "Hooked Sailfish.jpg"). A tap opens sailfish clips on YouTube.
const LEAP = "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d1/Hooked_Sailfish.jpg/330px-Hooked_Sailfish.jpg";
const CLIPS = "https://www.youtube.com/results?search_query=sailfish+jumping";
// The trek, Nayapul to base camp: stops and their altitude in meters.
const STOPS = [["Nayapul", 1070], ["Ghandruk", 1940], ["Chhomrong", 2170], ["Bamboo", 2310], ["Deurali", 3230], ["MBC", 3700], ["ABC", 4130]];

const word = c => (c == null ? "–" : c === 0 ? "Clear" : c === 1 ? "Mostly clear" : c === 2 ? "Partly cloudy" : c === 3 ? "Overcast" : c <= 48 ? "Fog" : c <= 57 ? "Drizzle" : c <= 67 ? "Rain" : c <= 77 ? "Snow" : c <= 82 ? "Showers" : c <= 86 ? "Snow showers" : "Thunderstorm");
const units = ctx => { const f = ctx.units.temperature === "fahrenheit", us = ctx.units.system === "us", metric = ctx.units.system === "metric";
  const num = v => new Intl.NumberFormat(ctx.locale, { maximumFractionDigits: 0 }).format(v);
  return { deg: c => (c == null ? "–" : Math.round(f ? c * 9 / 5 + 32 : c) + "°"), temp: c => (c == null ? "–" : Math.round(f ? c * 9 / 5 + 32 : c) + (f ? "°F" : "°C")),
    wind: kmh => (kmh == null ? "–" : metric ? Math.round(kmh) + " km/h" : Math.round(kmh / 1.609) + " mph"),
    alt: m => (us ? num(Math.round(m * 3.281 / 10) * 10) + " ft" : num(m) + " m"), up: m => (us ? m * 3.281 : m) }; };

widget = {
  layout: 2,
  initialState: { abc: null, at: 0 },
  refreshMinutes: 60,
  async load(ctx) {
    const r = await fetch(ABC_URL);
    if (!r.ok) throw new Error("HTTP " + r.status + " for base camp: " + (await r.text()).slice(0, 200));
    const a = await r.json();
    if (!a.current) throw new Error("No current conditions in the reply");
    ctx.state.abc = { temp: a.current.temperature_2m, code: a.current.weather_code, wind: a.current.wind_speed_10m ?? null,
      days: (a.daily?.time ?? []).map((d, i) => ({ d, hi: a.daily.temperature_2m_max?.[i] ?? null, lo: a.daily.temperature_2m_min?.[i] ?? null, code: a.daily.weather_code?.[i] ?? null })) };
    ctx.state.at = ctx.now;
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"] },
  timeline(ctx) { return midnights(ctx.now); },   // "Today" in the rows moves on at midnight
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, xl = f === "extraLarge", u = units(ctx), a = ctx.state.abc;
    const root = { ...base, padding: 0, spacing: 0, align: "leading" }, small = f === "small";
    const today = a?.days.find(d => dayOf(d.d) === dayOf(ctx.now, "Asia/Kathmandu"));
    // The trail sign: the place, the temperature and a mountain, then the sky and today's range.
    const lines = a ? [word(a.code), "H " + u.deg(today?.hi) + "  L " + u.deg(today?.lo)] : ["Waiting for data", " "];
    const mountain = small
      ? VStack({ align: "leading", spacing: 2, padding: { horizontal: 12, vertical: 8 }, background: STONE, cornerRadius: "concentric", ...FULL, frameAlign: "leading" },
          t("Annapurna", 15, "regular", { color: SOFT }), HStack({ spacing: 6, ...LEFT }, t(u.temp(a?.temp), 20, "bold", { contentTransition: "numericText", accentable: true, ...LEFT }), Icon("mountains", { font: 17, style: "duotone", color: INK, fill: SNOW })))
      : VStack({ align: "leading", spacing: 2, padding: 12, background: STONE, cornerRadius: "concentric", ...FULL, frameAlign: "topLeading" },
          t("Annapurna BC", 15, "semibold", { color: SOFT }),
          HStack({ spacing: 6, ...LEFT }, t(u.temp(a?.temp), 28, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.7, ...LEFT }), Icon("mountains", { font: 28, style: "duotone", color: INK, fill: SNOW })),
          Spacer({ minLength: 0 }), VStack({ align: "leading", spacing: 6 }, lines.map(l => t(l, 15, "regular", { color: SOFT }))));
    // The photo: a sailfish in mid-leap. Its words sit on a dark plate in its corner; the whole photo is a Link to clips.
    const leap = (w, h) => ZStack({ align: "bottomLeading", width: w, height: h, clip: "concentric", cornerRadius: "concentric" },
      Image(LEAP, { mode: "fill", media: true, width: w, height: h, label: "A sailfish leaping out of the sea" }),
      Link(CLIPS, HStack({ spacing: 4, height: 32, padding: { horizontal: 10 }, background: SCRIM, cornerRadius: 10, margin: 6 },
        Icon("play", { font: 13, style: "fill", color: INK }), t(small ? "Sailfish" : "Sailfish clips", 13, "semibold"))));
    if (small) return VStack({ ...root, spacing: 8 }, mountain, leap(W - 32, (H - 40) / 2));
    const half = (W - 40) / 2, again = round("arrow-clockwise", "Refresh", "refresh", {}, { color: INK, background: SCRIM, clip: "circle" });
    const pairOf = h => HStack({ spacing: 8, height: h, maxWidth: "infinity" }, ZStack({ width: half, height: h }, mountain), ZStack({ align: "topTrailing", width: half, height: h }, leap(half, h), again));
    if (f === "medium") return VStack(root, pairOf(H - 32));
    // Large: the sign and the photo, then base camp's next days. extraLarge adds the trek's climb to base camp.
    const top = 130, trail = xl ? 166 : 0, room = H - 32 - top - 16 - trail - 32, n = Math.min(7, Math.floor(room / 34)), rh = room / n;
    const first = dayOf(ctx.now, ctx.timeZone), days = (a?.days ?? []).filter(d => dayOf(d.d) >= first);
    const label = d => (dayOf(d.d) === first ? "Today" : sayDay(dayOf(d.d), ctx.locale, { weekday: "short" }));
    const row = d => HStack({ spacing: 12, height: rh, maxWidth: "infinity", padding: { horizontal: 4 } }, t(label(d), 15, "semibold", { width: 52, frameAlign: "leading" }),
      second(word(d.code), 15, LEFT), t(u.deg(d.hi) + " / " + u.deg(d.lo), 15, "semibold", { monospacedDigit: true }));
    const climb = box({ spacing: 8, height: trail - 16, maxWidth: "infinity", margin: { top: 16 } },
      HStack({ ...LEFT }, t("The trek to base camp", 15, "semibold", LEFT), second(u.alt(4130 - 1070) + " up", 15)),
      Chart({ type: "area", data: STOPS.map(([x, y]) => ({ x, y: u.up(y) })), color: AMBER, fill: { from: 0.35, to: 0 }, lineWidth: 3, smooth: true, xAxis: false, yAxis: false, domain: [0, u.up(4500)], mark: { at: -1, dot: 8 }, height: 66, label: "Climb from Nayapul to base camp" }),
      HStack({ ...LEFT }, second("Nayapul " + u.alt(1070), 13), Spacer({ minLength: 0 }), second("Base camp " + u.alt(4130), 13)));
    const list = days.length ? List({ id: "days", spacing: 0 }, Header({ height: 32, padding: { leading: 4 } }, t("Base camp, next days", 17, "semibold", LEFT)), days.map(row))
      : VStack({ ...FULL, frameAlign: "leading", padding: { top: 16, leading: 4 } }, second("The forecast comes with the first update", 15));
    return VStack(root, pairOf(top), xl ? climb : null, Spacer({ height: 16 }), list);
  },
  lockScreen: {
    circular: ctx => VStack({ spacing: 0 }, Icon("mountains", { font: 17, label: "Annapurna base camp" }), Text(units(ctx).deg(ctx.state.abc?.temp), { font: 20, weight: "bold", lineLimit: 1, minScale: 0.6 })),
    rectangular: ctx => { const u = units(ctx), a = ctx.state.abc, d = a?.days.find(x => dayOf(x.d) === dayOf(ctx.now, "Asia/Kathmandu")); return VStack({ align: "leading", spacing: 0, ...LEFT },
      Text("Annapurna BC", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }), Text(u.temp(a?.temp) + ", " + word(a?.code), { font: 15, lineLimit: 1, minScale: 0.6 }),
      Text("H " + u.deg(d?.hi) + "  L " + u.deg(d?.lo), { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => Text("Annapurna BC " + units(ctx).temp(ctx.state.abc?.temp), { lineLimit: 1, minScale: 0.6 }),
  },
};
