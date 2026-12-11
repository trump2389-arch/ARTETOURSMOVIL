import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { ArrowDown, ArrowUp } from "lucide-react";

export function StatCard({ stat }) {
    const Icon = stat.icon;
    return (
        <Card className="gap-2 sm:gap-4">
            <CardHeader className="p-3 sm:px-5 sm:pt-5 sm:pb-3 space-y-1">
                <div className="flex flex-row items-center justify-between gap-1.5">
                    <CardDescription className="text-[11px] sm:text-sm leading-tight truncate">
                        {stat.title}
                    </CardDescription>
                    {Icon && <Icon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 ${stat.color ?? ""}`} />}
                </div>
                <CardTitle className={`text-xl sm:text-2xl md:text-3xl font-bold leading-tight truncate ${stat.color ?? ""}`}>
                    {stat.value}
                </CardTitle>
            </CardHeader>
            {stat.trend && stat.change && (
                <CardContent className="px-3 pb-3 pt-0 sm:px-5 sm:pb-4">
                    <div className="flex items-center gap-1 flex-wrap">
                        {stat.trend === "up" ? (
                            <ArrowUp className="h-3.5 w-3.5 text-success shrink-0" />
                        ) : (
                            <ArrowDown className="h-3.5 w-3.5 text-destructive shrink-0" />
                        )}
                        <span className={`text-xs sm:text-sm font-medium ${stat.trend === "up" ? "text-success" : "text-destructive"}`}>
                            {stat.change}
                        </span>
                        <span className="text-[11px] sm:text-xs text-muted-foreground hidden sm:inline">
                            vs periodo anterior
                        </span>
                    </div>
                </CardContent>
            )}
        </Card>
    );
}

export function StatsGrid({ stats, columns = 4 }) {
    const colsClass =
        columns === 5
            ? "grid-cols-2 md:grid-cols-3 lg:grid-cols-5"
            : columns === 3
              ? "grid-cols-2 md:grid-cols-3"
              : columns === 2
                ? "grid-cols-2"
                : "grid-cols-2 lg:grid-cols-4";
    return (
        <div className={`grid ${colsClass} gap-2.5 sm:gap-4`}>
            {stats.map((stat, index) => (
                <StatCard key={`${stat.title}-${index}`} stat={stat} />
            ))}
        </div>
    );
}
