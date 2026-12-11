import { useEffect, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";

const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const pad = (n) => String(n).padStart(2, "0");

function parse(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ""));
  return match ? { year: match[1], month: match[2], day: match[3] } : { year: "", month: "", day: "" };
}

/**
 * Selector compacto de fecha de nacimiento (día / mes / año).
 * Valor en formato YYYY-MM-DD; solo ofrece años que cumplen la edad mínima.
 */
export function BirthDateSelect({ value, onChange, minAge = 18, maxYears = 85, disabled }) {
  const [parts, setParts] = useState(() => parse(value));

  useEffect(() => {
    const parsed = parse(value);
    if (parsed.year && parsed.month && parsed.day) {
      setParts(parsed);
    } else if (!value) {
      setParts((prev) => (prev.year && prev.month && prev.day ? { year: "", month: "", day: "" } : prev));
    }
  }, [value]);

  const { year, month, day } = parts;
  const lastYear = new Date().getFullYear() - minAge;
  const years = Array.from({ length: maxYears }, (_, i) => String(lastYear - i));
  const daysInMonth = year && month ? new Date(Number(year), Number(month), 0).getDate() : 31;
  const days = Array.from({ length: daysInMonth }, (_, i) => pad(i + 1));

  const update = (next) => {
    const merged = { ...parts, ...next };
    if (merged.year && merged.month && merged.day) {
      const max = new Date(Number(merged.year), Number(merged.month), 0).getDate();
      if (Number(merged.day) > max) merged.day = pad(max);
    }
    setParts(merged);
    if (merged.year && merged.month && merged.day) {
      onChange?.(`${merged.year}-${merged.month}-${merged.day}`);
    } else {
      onChange?.("");
    }
  };

  return (
    <div className="grid w-full min-w-0 grid-cols-[minmax(0,0.85fr)_minmax(0,1.45fr)_minmax(0,1.05fr)] gap-2">
      <Select value={day || undefined} onValueChange={(v) => update({ day: v })} disabled={disabled}>
        <SelectTrigger className="w-full min-w-0" aria-label="Día"><SelectValue placeholder="Día" /></SelectTrigger>
        <SelectContent className="max-h-52">
          {days.map((d) => <SelectItem key={d} value={d}>{Number(d)}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={month || undefined} onValueChange={(v) => update({ month: v })} disabled={disabled}>
        <SelectTrigger className="w-full min-w-0" aria-label="Mes"><SelectValue placeholder="Mes" /></SelectTrigger>
        <SelectContent className="max-h-52">
          {MONTHS.map((m, i) => <SelectItem key={m} value={pad(i + 1)}>{m}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={year || undefined} onValueChange={(v) => update({ year: v })} disabled={disabled}>
        <SelectTrigger className="w-full min-w-0" aria-label="Año"><SelectValue placeholder="Año" /></SelectTrigger>
        <SelectContent className="max-h-52">
          {years.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
