// Two trail signs: live conditions at Annapurna Base Camp and on the sailfish grounds off Stuart, Florida.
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
const NAVY = P("#0E1E2E", "#07111C"), STONE = P("#4A5A6A", "#3A4856"), SEA = P("#0A6EBD", "#085A9C"), INK = "#FFFFFF", SOFT = "#FFFFFFC7", AMBER = "#FFC46B", SNOW = "#9FB4C7", FOAM = "#5FB8F0";
const { t, second, round, box, root: base } = system({ ground: NAVY, well: "#FFFFFF14", ink: INK, gray: SOFT, accent: AMBER, muted: "#FFFFFF99" });

// The places. Base camp at 4,130 m; the sea about 8 miles off Stuart, the sailfish grounds.
const ABC_URL = "https://api.open-meteo.com/v1/forecast?latitude=28.53&longitude=83.88&elevation=4130&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FKathmandu&forecast_days=7";
const WIND_URL = "https://api.open-meteo.com/v1/forecast?latitude=27.17&longitude=-80.0&current=wind_speed_10m,wind_direction_10m&daily=wind_speed_10m_max&timezone=America%2FNew_York&forecast_days=7";
const SEA_URL = "https://marine-api.open-meteo.com/v1/marine?latitude=27.17&longitude=-80.0&current=wave_height,sea_surface_temperature&daily=wave_height_max&timezone=America%2FNew_York&forecast_days=7";
// The trek, Nayapul to base camp: stops and their altitude in meters.
const STOPS = [["Nayapul", 1070], ["Ghandruk", 1940], ["Chhomrong", 2170], ["Bamboo", 2310], ["Deurali", 3230], ["MBC", 3700], ["ABC", 4130]];

const word = c => (c === 0 ? "Clear" : c === 1 ? "Mostly clear" : c === 2 ? "Partly cloudy" : c === 3 ? "Overcast" : c <= 48 ? "Fog" : c <= 57 ? "Drizzle" : c <= 67 ? "Rain" : c <= 77 ? "Snow" : c <= 82 ? "Showers" : c <= 86 ? "Snow showers" : "Thunderstorm");
const DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const units = ctx => { const f = ctx.units.temperature === "fahrenheit", us = ctx.units.system === "us", metric = ctx.units.system === "metric";
  const num = v => new Intl.NumberFormat(ctx.locale, { maximumFractionDigits: 0 }).format(v);
  return { deg: c => (c == null ? "–" : Math.round(f ? c * 9 / 5 + 32 : c) + "°"), temp: c => (c == null ? "–" : Math.round(f ? c * 9 / 5 + 32 : c) + (f ? "°F" : "°C")),
    wind: (kmh, d) => (kmh == null ? "–" : (d == null ? "" : DIRS[Math.round(d / 45) % 8] + " ") + (metric ? Math.round(kmh) + " km/h" : Math.round(kmh / 1.609) + " mph")),
    waves: m => (m == null ? "–" : us ? (m * 3.281).toFixed(1).replace(/\.0$/, "") + " ft" : m.toFixed(1) + " m"),
    alt: m => (us ? num(Math.round(m * 3.281 / 10) * 10) + " ft" : num(m) + " m"), up: m => (us ? m * 3.281 : m) }; };

widget = {
  layout: 2,
  initialState: { abc: null, sea: null, at: 0 },
  refreshMinutes: 60,
  async load(ctx) {
    const get = async (name, url) => { const r = await fetch(url); if (!r.ok) throw new Error("HTTP " + r.status + " for " + name + ": " + (await r.text()).slice(0, 200)); return r.json(); };
    const [a, s, m] = await Promise.all([get("base camp", ABC_URL), get("Stuart wind", WIND_URL), get("Stuart sea", SEA_URL)]);
    if (!a.current || !m.current) throw new Error("No current conditions in the reply");
    ctx.state.abc = { temp: a.current.temperature_2m, code: a.current.weather_code, wind: a.current.wind_speed_10m ?? null,
      days: (a.daily?.time ?? []).map((d, i) => ({ d, hi: a.daily.temperature_2m_max?.[i] ?? null, lo: a.daily.temperature_2m_min?.[i] ?? null })) };
    ctx.state.sea = { water: m.current.sea_surface_temperature ?? null, wave: m.current.wave_height ?? null, wind: s.current?.wind_speed_10m ?? null, dir: s.current?.wind_direction_10m ?? null,
      days: (m.daily?.time ?? []).map((d, i) => ({ d, wave: m.daily.wave_height_max?.[i] ?? null, wind: s.daily?.wind_speed_10m_max?.[i] ?? null })) };
    ctx.state.at = ctx.now;
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"] },
  timeline(ctx) { return midnights(ctx.now); },   // "Today" in the rows moves on at midnight
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, xl = f === "extraLarge", u = units(ctx), a = ctx.state.abc, s = ctx.state.sea;
    const root = { ...base, padding: 0, spacing: 0, align: "leading" }, wait = "Waiting for data";
    // The motif: a flat trail sign. Its place, the value, an icon of what it is about, then its lines.
    const sign = (fill, name, value, icon, iconFill, lines, o = {}) => f === "small"
      ? VStack({ align: "leading", spacing: 2, padding: { horizontal: 12, vertical: 8 }, background: fill, cornerRadius: "concentric", ...FULL, frameAlign: "leading" },
          t(name.replace(" BC", ""), 15, "regular", { color: SOFT }), HStack({ spacing: 6, ...LEFT }, t(value, 20, "bold", { contentTransition: "numericText", accentable: true, ...LEFT }), Icon(icon, { font: 17, style: "duotone", color: INK, fill: iconFill })))
      : VStack({ align: "leading", spacing: 2, padding: 12, background: fill, cornerRadius: "concentric", ...FULL, frameAlign: "topLeading", ...o },
          t(name, 15, "semibold", { color: SOFT, padding: { trailing: o.room ? 24 : 0 } }),
          HStack({ spacing: 6, ...LEFT }, t(value, 28, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.7, ...LEFT }), Icon(icon, { font: 28, style: "duotone", color: INK, fill: iconFill })),
          Spacer({ minLength: 0 }), VStack({ align: "leading", spacing: 6 }, lines.map(l => t(l, 15, "regular", { color: SOFT }))));
    const today = a?.days.find(d => dayOf(d.d) === dayOf(ctx.now, "Asia/Kathmandu"));
    const mountain = sign(STONE, "Annapurna BC", u.temp(a?.temp), "mountains", SNOW, a ? [word(a.code), "H " + u.deg(today?.hi) + "  L " + u.deg(today?.lo)] : [wait, " "]);
    const ocean = sign(SEA, "Stuart sea", u.temp(s?.water), "fish", FOAM, s ? ["Waves " + u.waves(s.wave), "Wind " + u.wind(s.wind)] : [wait, " "], { room: true });
    const again = round("arrow-clockwise", "Refresh", "refresh", {}, { color: SOFT, frameAlign: "topTrailing" });
    const pairOf = h => HStack({ spacing: 8, height: h, maxWidth: "infinity" }, mountain, ZStack({ align: "topTrailing", ...FULL }, ocean, again));
    if (f === "small") return VStack({ ...root, spacing: 8 }, mountain, ocean);
    if (f === "medium") return VStack(root, pairOf(H - 32));
    // Large: the signs, then the next days at both places. extraLarge adds the trek's climb to base camp.
    const top = 130, trail = xl ? 166 : 0, room = H - 32 - top - 16 - trail - 32, n = Math.min(7, Math.floor(room / 34)), rh = room / n;
    const first = dayOf(ctx.now, ctx.timeZone), days = (s?.days ?? []).filter(d => dayOf(d.d) >= first);
    const label = d => (dayOf(d.d) === first ? "Today" : sayDay(dayOf(d.d), ctx.locale, { weekday: "short" }));
    const row = d => { const m = a?.days.find(x => x.d === d.d);
      return HStack({ spacing: 12, height: rh, maxWidth: "infinity", padding: { horizontal: 4 } }, t(label(d), 15, "semibold", { width: 52, frameAlign: "leading" }),
        HStack({ spacing: 4 }, second("ABC", 15), t(m ? u.deg(m.hi) + "/" + u.deg(m.lo) : "–", 15, "semibold", { monospacedDigit: true })), Spacer({ minLength: 0 }),
        HStack({ spacing: 4 }, second("Sea", 15), t(u.waves(d.wave), 15, "semibold", { monospacedDigit: true, width: 56, frameAlign: "trailing" }))); };
    const max = u.up(4500), climb = box({ spacing: 8, height: trail - 16, maxWidth: "infinity", margin: { top: 16 } },
      HStack({ ...LEFT }, t("The trek to base camp", 15, "semibold", LEFT), second(u.alt(4130 - 1070) + " up", 15)),
      Chart({ type: "area", data: STOPS.map(([x, y]) => ({ x, y: u.up(y) })), color: AMBER, fill: { from: 0.35, to: 0 }, lineWidth: 3, smooth: true, xAxis: false, yAxis: false, domain: [0, max], mark: { at: -1, dot: 8 }, height: 66, label: "Climb from Nayapul to base camp" }),
      HStack({ ...LEFT }, second("Nayapul " + u.alt(1070), 13), Spacer({ minLength: 0 }), second("Base camp " + u.alt(4130), 13)));
    const list = days.length ? List({ id: "days", spacing: 0 }, Header({ height: 32, padding: { leading: 4 } }, t("Next days", 17, "semibold", LEFT)), days.map(row))
      : VStack({ ...FULL, frameAlign: "leading", padding: { top: 16, leading: 4 } }, second("The forecast comes with the first update", 15));
    return VStack(root, pairOf(top), xl ? climb : null, Spacer({ height: 16 }), list);
  },
  lockScreen: {
    circular: ctx => VStack({ spacing: 0 }, Icon("mountains", { font: 17, label: "Annapurna base camp" }), Text(units(ctx).deg(ctx.state.abc?.temp), { font: 20, weight: "bold", lineLimit: 1, minScale: 0.6 })),
    rectangular: ctx => { const u = units(ctx), a = ctx.state.abc, s = ctx.state.sea; return VStack({ align: "leading", spacing: 0, ...LEFT },
      Text("Annapurna BC " + u.temp(a?.temp), { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }), Text("Stuart sea " + u.temp(s?.water), { font: 15, lineLimit: 1, minScale: 0.6 }),
      Text("Waves " + u.waves(s?.wave), { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => { const u = units(ctx); return Text("ABC " + u.temp(ctx.state.abc?.temp) + " · Sea " + u.temp(ctx.state.sea?.water), { lineLimit: 1, minScale: 0.6 }); },
  },
};
