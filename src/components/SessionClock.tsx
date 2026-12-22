import { duration, fxWeekend, sessionsAt } from "../lib/sessions";
import { hm, parseHM } from "../lib/date";
import { useData } from "../lib/store";
import { cn } from "../utils/cn";
import { useNow } from "./actions";
import { Card, CardTitle } from "./ui";

const SIZE = 250;
const C = SIZE / 2;

const point = (r: number, minutes: number) => {
  const a = (minutes / 1440) * Math.PI * 2 - Math.PI / 2;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
};

const arc = (r: number, start: number, length: number) => {
  const [x1, y1] = point(r, start);
  const [x2, y2] = point(r, start + length);
  return `M${x1} ${y1} A${r} ${r} 0 ${length > 720 ? 1 : 0} 1 ${x2} ${y2}`;
};

/** A 24-hour dial of the FX sessions on your own clock. */
export function SessionClock({ i }: { i?: number }) {
  const { settings } = useData();
  const now = new Date(useNow(20_000));
  const sessions = sessionsAt(now);
  const minutes = now.getHours() * 60 + now.getMinutes();
  const weekend = fxWeekend(now);
  const open = sessions.filter((s) => s.open).sort((a, b) => a.closesIn! - b.closesIn!);
  const upcoming = [...sessions].filter((s) => !s.open).sort((a, b) => a.opensIn! - b.opensIn!)[0];
  const mine = parseHM(settings.sessionStart);
  const mineLength = (parseHM(settings.sessionEnd) - mine + 1440) % 1440;
  const overlap = open.some((s) => s.id === "lon") && open.some((s) => s.id === "ny");
  const [hx, hy] = point(112, minutes);

  return (
    <Card i={i}>
      <CardTitle
        aside={
          <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", overlap ? "btn-glow" : "bg-surface-2 text-muted")}>
            {weekend ? "Weekend" : overlap ? "⚡ London × NY overlap" : `${open.length} open`}
          </span>
        }
      >
        Market clock
      </CardTitle>
      <div className="@container mt-2">
      <div className="flex flex-col items-center gap-3 @lg:flex-row">
        <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
          <svg width={SIZE} height={SIZE} role="img" aria-label={open.length ? `${open.map((s) => s.city).join(" and ")} open` : "All sessions closed"}>
            {Array.from({ length: 24 }, (_, h) => {
              const [x1, y1] = point(h % 6 === 0 ? 106 : 110, h * 60);
              const [x2, y2] = point(115, h * 60);
              return <line key={h} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--ink)" strokeOpacity={h % 6 === 0 ? 0.5 : 0.18} strokeWidth="1.5" />;
            })}
            {[0, 6, 12, 18].map((h) => {
              const [x, y] = point(122, h * 60);
              return (
                <text key={h} x={x} y={y + 3} textAnchor="middle" fontSize="9" fill="var(--muted)">
                  {String(h).padStart(2, "0")}
                </text>
              );
            })}
            {/* your trading window */}
            <path d={arc(103, mine, mineLength)} fill="none" stroke="var(--ink)" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="1.5 5" strokeLinecap="round" />
            {sessions.map((s, idx) => {
              const r = 93 - idx * 13;
              return (
                <g key={s.id}>
                  <circle cx={C} cy={C} r={r} fill="none" stroke={s.color} strokeOpacity="0.1" strokeWidth="9" />
                  <path
                    d={arc(r, s.start, s.length)}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeOpacity={s.open ? 1 : 0.38}
                    style={s.open ? { filter: `drop-shadow(0 0 6px ${s.color})` } : undefined}
                  />
                </g>
              );
            })}
            <line x1={C} y1={C} x2={hx} y2={hy} stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.85" />
            <circle cx={hx} cy={hy} r="4.5" fill="var(--ink)" />
            <circle cx={C} cy={C} r="42" fill="var(--surface-solid)" />
          </svg>
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="font-display text-lg font-extrabold leading-none tabular-nums">{hm(minutes)}</p>
              <p className="mx-auto mt-1 max-w-[76px] text-[10px] leading-tight text-muted">
                {weekend ? "FX closed" : open[0] ? `${open[0].city} closes ${duration(open[0].closesIn!)}` : upcoming ? `${upcoming.city} in ${duration(upcoming.opensIn!)}` : ""}
              </p>
            </div>
          </div>
        </div>
        <ul className="w-full space-y-1.5">
          {sessions.map((s) => (
            <li key={s.id} className={cn("flex items-center gap-2.5 rounded-2xl px-3 py-2", s.open ? "bg-surface-2" : "opacity-60")}>
              <span className="relative grid h-2.5 w-2.5 place-items-center">
                {s.open && <span className="animate-ping-soft absolute h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />}
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
              </span>
              <span className="text-sm font-semibold">{s.city}</span>
              <span className="ml-auto text-xs tabular-nums text-muted">
                {hm(s.start)}–{hm(s.start + s.length)}
              </span>
            </li>
          ))}
          <li className="px-3 text-[11px] text-muted">Dotted arc: your window. Times are local, daylight saving included.</li>
        </ul>
      </div>
      </div>
    </Card>
  );
}
