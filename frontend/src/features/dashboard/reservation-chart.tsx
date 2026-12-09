import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type DailyReservation = { date: string; count: number };

function shortDay(date: string) {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

export default function ReservationChart({
  days,
}: {
  days: DailyReservation[];
}) {
  const data = days.map((day) => ({ ...day, label: shortDay(day.date) }));
  return (
    <>
      <div className="h-56 min-w-0 overflow-hidden" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart
            data={data}
            margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            accessibilityLayer={false}
          >
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              interval={0}
              tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
            />
            <YAxis
              allowDecimals={false}
              width={32}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
            />
            <Tooltip cursor={{ fill: "var(--color-accent)" }} />
            <Bar
              dataKey="count"
              name="Reservas"
              fill="var(--color-primary)"
              radius={[4, 4, 0, 0]}
              maxBarSize={42}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="border-border border-t pt-3 text-sm">
        <summary className="text-primary w-fit cursor-pointer rounded-sm font-medium">
          Ver contagens por dia
        </summary>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
          {data.map((day) => (
            <div
              className="flex items-center justify-between gap-2"
              key={day.date}
            >
              <dt className="text-muted-foreground">
                <time dateTime={day.date}>{day.label}</time>
              </dt>
              <dd className="font-semibold">{day.count}</dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );
}
