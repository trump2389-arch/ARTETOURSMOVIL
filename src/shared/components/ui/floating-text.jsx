import {
    HoverCard,
    HoverCardContent,
    HoverCardTrigger,
} from "@/shared/components/ui/hover-card";
import { cn } from "./utils";

export function FloatingTruncatedText({
    text,
    title = "Detalle completo",
    maxChars = 42,
    className = "",
    emptyText = "",
}) {
    const clean = String(text ?? "").trim();
    if (!clean) {
        return emptyText ? (
            <span className={cn("text-xs text-muted-foreground", className)}>
                {emptyText}
            </span>
        ) : null;
    }

    if (clean.length <= maxChars) {
        return (
            <div className={cn("text-xs text-muted-foreground truncate", className)}>
                {clean}
            </div>
        );
    }

    return (
        <HoverCard openDelay={120} closeDelay={100}>
            <HoverCardTrigger asChild>
                <button
                    type="button"
                    className={cn(
                        "block text-left text-xs text-muted-foreground truncate cursor-help underline decoration-dotted decoration-muted-foreground/50 underline-offset-2 hover:text-foreground transition-colors focus:outline-none",
                        className
                    )}
                >
                    {clean}
                </button>
            </HoverCardTrigger>
            <HoverCardContent
                align="start"
                side="bottom"
                className="w-80 max-w-[90vw] p-3.5 shadow-xl border-primary/20"
            >
                <div className="space-y-1 text-xs leading-relaxed">
                    {title && (
                        <p className="font-semibold text-foreground border-b pb-1">
                            {title}
                        </p>
                    )}
                    <p className="text-muted-foreground whitespace-normal break-words">
                        {clean}
                    </p>
                </div>
            </HoverCardContent>
        </HoverCard>
    );
}
