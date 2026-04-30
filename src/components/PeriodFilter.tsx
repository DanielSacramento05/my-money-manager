import { Button } from "@/components/ui/button";
import { PERIOD_OPTIONS, usePeriodFilter } from "@/contexts/PeriodFilterContext";

export default function PeriodFilter() {
  const { period, setPeriod } = usePeriodFilter();
  return (
    <div className="flex flex-wrap gap-2">
      {PERIOD_OPTIONS.map((p) => (
        <Button
          key={p.key}
          size="sm"
          variant={period === p.key ? "default" : "outline"}
          onClick={() => setPeriod(p.key)}
        >
          {p.label}
        </Button>
      ))}
    </div>
  );
}
