export function PageHeader({ title, subtitle, action }) {
    return (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4">
            <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-bold leading-tight truncate">{title}</h1>
                {subtitle && <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">{subtitle}</p>}
            </div>
            {action && <div className="flex gap-2 flex-wrap shrink-0">{action}</div>}
        </div>
    );
}
