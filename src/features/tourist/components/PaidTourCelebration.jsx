import { useEffect, useMemo } from "react";
import confetti from "canvas-confetti";
import {
    CheckCircle2,
    Calendar,
    Sparkles,
    Compass,
    ArrowRight,
    Clock,
    Download,
    MapPin,
    UserCheck,
    Users,
    QrCode,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/shared/components/ui/dialog";
import { generateQrMatrix, drawQrOnCanvas } from "@/shared/lib/qrCode";

export function buildBoardingPassQrPayload(data) {
    const code = String(data?.codigo_reserva || `RES-${data?.id_reserva ?? 0}`).trim().toUpperCase();
    const idPart = data?.id_reserva ? `|R:${data.id_reserva}` : "";
    return `ARTETOURS|${code}${idPart}`;
}

export function QrCodeSvg({ value, size = 148, className = "" }) {
    const matrix = useMemo(() => generateQrMatrix(value || "ARTETOURS"), [value]);
    const count = matrix.length;
    const quiet = 2;
    const viewSize = count + quiet * 2;

    return (
        <svg
            width={size}
            height={size}
            viewBox={`0 0 ${viewSize} ${viewSize}`}
            shapeRendering="crispEdges"
            className={className}
            role="img"
            aria-label={`Código QR de abordaje ${value}`}
        >
            <rect width={viewSize} height={viewSize} fill="#FFFFFF" rx="0.8" />
            {matrix.map((row, r) =>
                row.map((cell, c) =>
                    cell ? (
                        <rect
                            key={`${r}-${c}`}
                            x={c + quiet}
                            y={r + quiet}
                            width={1}
                            height={1}
                            fill="#111827"
                        />
                    ) : null
                )
            )}
        </svg>
    );
}

export function downloadBoardingPassPng(data) {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Fondo blanco limpio con bordes redondeados
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, 960, 540);

    // Encabezado degradado verde-naranja ArteTours
    const grad = ctx.createLinearGradient(0, 0, 960, 0);
    grad.addColorStop(0, "#2E7D32");
    grad.addColorStop(0.65, "#1B5E20");
    grad.addColorStop(1, "#FF7A00");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 960, 118);

    // Título marca y estado
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 30px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("ArteTours Medellín", 40, 54);
    ctx.font = "16px 'Segoe UI', Arial, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fillText("PASE DE ABORDAJE DIGITAL · ¡DISFRUTA TU AVENTURA!", 40, 86);

    // Pill PAGADO
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(745, 36, 175, 44, 22);
    ctx.fill();
    ctx.fillStyle = "#15803D";
    ctx.font = "bold 16px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✓ PAGADO 100%", 832, 64);
    ctx.textAlign = "left";

    // Línea divisoria punteada tipo boleto
    ctx.strokeStyle = "#E5E7EB";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(640, 140);
    ctx.lineTo(640, 498);
    ctx.stroke();
    ctx.setLineDash([]);

    // Información izquierda del boleto
    ctx.fillStyle = "#6B7280";
    ctx.font = "bold 12px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("EXPERIENCIA", 40, 162);
    ctx.fillStyle = "#111827";
    ctx.font = "bold 24px 'Segoe UI', Arial, sans-serif";
    const tourTitle = String(data.tour_nombre || "Tour ArteTours").slice(0, 40);
    ctx.fillText(tourTitle, 40, 194);

    const drawField = (label, value, x, y) => {
        ctx.fillStyle = "#6B7280";
        ctx.font = "bold 11px 'Segoe UI', Arial, sans-serif";
        ctx.fillText(label, x, y);
        ctx.fillStyle = "#111827";
        ctx.font = "600 16px 'Segoe UI', Arial, sans-serif";
        ctx.fillText(String(value || "Por confirmar").slice(0, 36), x, y + 22);
    };

    drawField("CÓDIGO DE RESERVA", data.codigo_reserva || "—", 40, 238);
    drawField(
        "FECHA Y HORA DE SALIDA",
        [data.fecha_salida, data.hora_salida].filter(Boolean).join(" · ") || "Por confirmar",
        330,
        238
    );
    drawField("PUNTO DE ENCUENTRO", data.punto_encuentro || data.destino || "Medellín", 40, 304);
    drawField("GUÍA ASIGNADO", data.guia_nombre || "Equipo ArteTours", 330, 304);

    const paxList = Array.isArray(data.participantes) ? data.participantes : [];
    const paxLabel =
        paxList.length > 0
            ? paxList
                  .map((p) => [p.nombres, p.apellidos].filter(Boolean).join(" "))
                  .slice(0, 3)
                  .join(", ") + (paxList.length > 3 ? ` (+${paxList.length - 3})` : "")
            : data.titular_nombre || "Titular confirmado";
    drawField("PASAJEROS", paxLabel, 40, 370);
    drawField(
        "TOTAL PAGADO",
        `$${Number(data.monto || 0).toLocaleString("es-CO")} COP`,
        40,
        436
    );

    ctx.fillStyle = "#6B7280";
    ctx.font = "13px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Presenta este código QR a tu guía 15 minutos antes del inicio del tour.", 40, 502);

    // Zona derecha: QR real + código
    const qrPayload = buildBoardingPassQrPayload(data);
    ctx.fillStyle = "#FFF7ED";
    ctx.beginPath();
    ctx.roundRect(674, 150, 248, 290, 18);
    ctx.fill();
    ctx.strokeStyle = "#FDBA74";
    ctx.lineWidth = 2;
    ctx.stroke();

    drawQrOnCanvas(ctx, qrPayload, 698, 174, 200);

    ctx.fillStyle = "#111827";
    ctx.font = "bold 18px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(String(data.codigo_reserva || "ARTETOURS"), 798, 408);
    ctx.fillStyle = "#2E7D32";
    ctx.font = "600 12px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("ESCANEA PARA CHECK-IN", 798, 430);
    ctx.fillStyle = "#FF7A00";
    ctx.font = "bold 14px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("¡Disfruta tu aventura!", 798, 488);
    ctx.textAlign = "left";

    const link = document.createElement("a");
    link.download = `pase-${String(data.codigo_reserva || "artetours").toLowerCase()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
}

export function ExplorerBearMascot({ className = "w-32 h-32" }) {
    return (
        <svg
            viewBox="0 0 180 180"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={className}
            role="img"
            aria-label="Osito aventurero de ArteTours"
        >
            <circle cx="90" cy="94" r="72" fill="#FFF7ED" />
            <circle cx="90" cy="94" r="60" fill="#ECFDF5" opacity="0.8" />
            <path d="M28 52L31 44L34 52L42 55L34 58L31 66L28 58L20 55L28 52Z" fill="#FF9500" />
            <path d="M148 44L150 38L152 44L158 46L152 48L150 54L148 48L142 46L148 44Z" fill="#2E7D32" />
            <circle cx="152" cy="118" r="4" fill="#FFB84D" />
            <circle cx="28" cy="116" r="3.5" fill="#16A34A" opacity="0.7" />
            <ellipse cx="90" cy="144" rx="38" ry="26" fill="#A96A38" />
            <ellipse cx="90" cy="148" rx="22" ry="18" fill="#F3D5B5" />
            <path d="M62 126C60 138 61 152 66 164" stroke="#2E7D32" strokeWidth="6" strokeLinecap="round" />
            <path d="M118 126C120 138 119 152 114 164" stroke="#2E7D32" strokeWidth="6" strokeLinecap="round" />
            <path
                d="M62 120C72 130 108 130 118 120C121 125 120 132 114 134C100 139 80 139 66 134C60 132 59 125 62 120Z"
                fill="#FF7A00"
            />
            <path d="M103 132L115 152L103 155L94 135Z" fill="#E66A00" />
            <g transform="rotate(-18 132 122)">
                <ellipse cx="136" cy="118" rx="13" ry="16" fill="#B8763E" />
                <ellipse cx="136" cy="119" rx="6.5" ry="7.5" fill="#F3D5B5" />
                <circle cx="130" cy="109" r="2.6" fill="#F3D5B5" />
                <circle cx="136" cy="107" r="2.6" fill="#F3D5B5" />
                <circle cx="142" cy="109" r="2.6" fill="#F3D5B5" />
            </g>
            <ellipse cx="52" cy="138" rx="12" ry="11" fill="#B8763E" />
            <ellipse cx="52" cy="139" rx="5.5" ry="5" fill="#F3D5B5" />
            <circle cx="54" cy="58" r="15" fill="#A96A38" />
            <circle cx="54" cy="58" r="8.5" fill="#F3D5B5" />
            <circle cx="126" cy="58" r="15" fill="#A96A38" />
            <circle cx="126" cy="58" r="8.5" fill="#F3D5B5" />
            <circle cx="90" cy="86" r="39" fill="#B8763E" />
            <ellipse cx="66" cy="96" rx="7" ry="4.5" fill="#FDBA74" opacity="0.55" />
            <ellipse cx="114" cy="96" rx="7" ry="4.5" fill="#FDBA74" opacity="0.55" />
            <ellipse cx="90" cy="99" rx="18" ry="14" fill="#FFF3E0" />
            <circle cx="74" cy="83" r="4.8" fill="#1F2937" />
            <circle cx="75.8" cy="81.2" r="1.6" fill="#FFFFFF" />
            <circle cx="106" cy="83" r="4.8" fill="#1F2937" />
            <circle cx="107.8" cy="81.2" r="1.6" fill="#FFFFFF" />
            <ellipse cx="90" cy="93" rx="6.5" ry="4.8" fill="#3B2314" />
            <ellipse cx="88.5" cy="91.8" rx="2" ry="1.1" fill="#FFFFFF" opacity="0.45" />
            <path d="M90 98V102" stroke="#3B2314" strokeWidth="2.2" strokeLinecap="round" />
            <path
                d="M82 102C84 106.5 96 106.5 98 102"
                stroke="#3B2314"
                strokeWidth="2.4"
                strokeLinecap="round"
                fill="none"
            />
            <path d="M57 57C61 36 119 36 123 57Z" fill="#2E7D32" />
            <rect x="59" y="51" width="62" height="7" rx="3.5" fill="#FF7A00" />
            <ellipse cx="90" cy="59" rx="44" ry="8.5" fill="#256628" />
            <ellipse cx="90" cy="57.5" rx="42" ry="6" fill="#2E7D32" />
            <circle cx="90" cy="46" r="5" fill="#FFF7ED" stroke="#FF7A00" strokeWidth="1.8" />
            <path d="M90 43L91.6 46L90 49L88.4 46Z" fill="#FF7A00" />
            <circle cx="136" cy="144" r="16" fill="#16A34A" stroke="#FFFFFF" strokeWidth="3.5" />
            <path
                d="M129.5 144.2L134 148.7L143 139.5"
                stroke="#FFFFFF"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

export function PaidTourBanner({ tourNombre, codigoReserva, fechaSalida, totalPagado, onOpenCelebration, onGoToBookings }) {
    return (
        <div
            className="rounded-xl border border-emerald-500/35 p-4 flex flex-col sm:flex-row items-center gap-4 shadow-xs"
            style={{
                background: "linear-gradient(135deg, #ecfdf5 0%, #fff7ed 100%)",
            }}
        >
            <div className="shrink-0">
                <ExplorerBearMascot className="w-24 h-24 drop-shadow-xs" />
            </div>
            <div className="flex-1 text-center sm:text-left space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white gap-1 text-[11px]">
                        <CheckCircle2 className="h-3 w-3" />
                        Pago completado al 100%
                    </Badge>
                    {codigoReserva && (
                        <span className="text-xs font-mono font-semibold text-emerald-800">
                            {codigoReserva}
                        </span>
                    )}
                </div>
                <h4 className="text-base font-bold text-gray-900">
                    ¡Tu tour ya está pagado! Disfruta tu aventura
                </h4>
                <p className="text-xs text-gray-600 leading-relaxed">
                    Tu cupo para <strong className="text-gray-900">{tourNombre || "tu experiencia"}</strong>
                    {fechaSalida ? ` el ${fechaSalida}` : ""} está confirmado por{" "}
                    <strong className="text-emerald-700">
                        ${Number(totalPagado || 0).toLocaleString("es-CO")} COP
                    </strong>
                    . Muestra tu código QR al guía 15 minutos antes.
                </p>
            </div>
            <div className="flex flex-row sm:flex-col gap-2 shrink-0">
                {typeof onOpenCelebration === "function" && (
                    <Button
                        type="button"
                        size="sm"
                        className="bg-[#FF7A00] hover:bg-[#e56e00] text-white gap-1.5"
                        onClick={onOpenCelebration}
                    >
                        <QrCode className="h-3.5 w-3.5" />
                        Ver pase QR
                    </Button>
                )}
                {typeof onGoToBookings === "function" && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="bg-white/80 gap-1"
                        onClick={onGoToBookings}
                    >
                        Mi reserva
                        <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                )}
            </div>
        </div>
    );
}

export function PaidTourCelebrationModal({ open, onOpenChange, data, onGoToBookings }) {
    const isPendingValidation = data?.mode === "pending_validation";

    useEffect(() => {
        if (open && data && !isPendingValidation) {
            try {
                confetti({
                    particleCount: 55,
                    spread: 65,
                    origin: { y: 0.6 },
                    colors: ["#FF7A00", "#2E7D32", "#FFB84D", "#16A34A"],
                });
            } catch {
                // ignore canvas errors
            }
        }
    }, [open, data, isPendingValidation]);

    if (!data) return null;
    const qrPayload = buildBoardingPassQrPayload(data);
    const paxList = Array.isArray(data.participantes) ? data.participantes : [];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[580px] max-h-[92vh] flex flex-col p-0 gap-0 overflow-hidden border-emerald-500/35">
                {/* Encabezado con osito explorador */}
                <div
                    className="px-6 pt-6 pb-4 shrink-0 border-b"
                    style={{
                        background: isPendingValidation
                            ? "linear-gradient(135deg, #fff7ed 0%, #ffffff 100%)"
                            : "linear-gradient(135deg, #ecfdf5 0%, #fff7ed 70%, #ffffff 100%)",
                    }}
                >
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                        <ExplorerBearMascot className="w-24 h-24 shrink-0 drop-shadow-xs" />
                        <div className="text-center sm:text-left space-y-1 flex-1 min-w-0">
                            <div className="flex justify-center sm:justify-start">
                                {isPendingValidation ? (
                                    <Badge variant="outline" className="border-amber-500/50 bg-amber-50 text-amber-800 gap-1.5">
                                        <Clock className="h-3 w-3" />
                                        Comprobante recibido · En verificación
                                    </Badge>
                                ) : (
                                    <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white gap-1.5">
                                        <Sparkles className="h-3 w-3" />
                                        Pase de Abordaje Digital · 100% Pagado
                                    </Badge>
                                )}
                            </div>
                            <DialogHeader className="text-center sm:text-left space-y-0.5">
                                <DialogTitle className="text-xl font-bold text-gray-900">
                                    {isPendingValidation
                                        ? "¡Pago registrado con éxito!"
                                        : "¡Tu tour ya está pagado!"}
                                </DialogTitle>
                                <DialogDescription className="text-sm font-semibold text-[#FF7A00]">
                                    {isPendingValidation
                                        ? "¡Prepárate para disfrutar tu aventura!"
                                        : "¡Disfruta tu aventura con ArteTours Medellín!"}
                                </DialogDescription>
                            </DialogHeader>
                        </div>
                    </div>
                </div>

                {/* Cuerpo del boleto con QR y detalles */}
                <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 text-sm">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center rounded-xl border bg-muted/20 p-4">
                        {/* Detalles del viaje */}
                        <div className="sm:col-span-7 space-y-2 text-xs min-w-0">
                            <div>
                                <span className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground block">
                                    Experiencia
                                </span>
                                <p className="font-bold text-sm text-foreground flex items-center gap-1.5">
                                    <Compass className="h-4 w-4 text-[#FF7A00] shrink-0" />
                                    <span className="truncate">{data.tour_nombre || "Tour ArteTours"}</span>
                                </p>
                            </div>

                            <div className="grid grid-cols-2 gap-2 pt-1">
                                <div>
                                    <span className="text-[10px] uppercase text-muted-foreground block">Fecha y hora</span>
                                    <p className="font-semibold text-foreground flex items-center gap-1">
                                        <Calendar className="h-3.5 w-3.5 text-[#2E7D32] shrink-0" />
                                        <span>{[data.fecha_salida, data.hora_salida].filter(Boolean).join(" · ") || "Por confirmar"}</span>
                                    </p>
                                </div>
                                <div>
                                    <span className="text-[10px] uppercase text-muted-foreground block">
                                        {isPendingValidation ? "Monto enviado" : "Total pagado"}
                                    </span>
                                    <p className="font-bold text-emerald-700">
                                        ${Number(data.monto || 0).toLocaleString("es-CO")} COP
                                    </p>
                                </div>
                            </div>

                            {(data.punto_encuentro || data.destino) && (
                                <div>
                                    <span className="text-[10px] uppercase text-muted-foreground block">Punto de encuentro</span>
                                    <p className="font-medium text-foreground flex items-center gap-1">
                                        <MapPin className="h-3.5 w-3.5 text-[#FF7A00] shrink-0" />
                                        <span>{data.punto_encuentro || data.destino}</span>
                                    </p>
                                </div>
                            )}

                            {data.guia_nombre && (
                                <div>
                                    <span className="text-[10px] uppercase text-muted-foreground block">Guía asignado</span>
                                    <p className="font-medium text-foreground flex items-center gap-1">
                                        <UserCheck className="h-3.5 w-3.5 text-[#2E7D32] shrink-0" />
                                        <span>{data.guia_nombre}</span>
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Código QR */}
                        <div className="sm:col-span-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-amber-400/70 bg-white p-3 text-center">
                            <QrCodeSvg value={qrPayload} size={136} className="rounded" />
                            <p className="mt-2 font-mono text-xs font-bold text-gray-900 tracking-wide">
                                {data.codigo_reserva || "ARTETOURS"}
                            </p>
                            <p className="text-[10px] text-emerald-700 font-medium">
                                {isPendingValidation ? "Código preliminar de reserva" : "Muestra este QR a tu guía"}
                            </p>
                        </div>
                    </div>

                    {/* Lista de pasajeros */}
                    {paxList.length > 0 && (
                        <div className="rounded-xl border p-3 space-y-2 text-xs">
                            <p className="font-semibold text-foreground flex items-center gap-1.5">
                                <Users className="h-3.5 w-3.5 text-[#FF7A00]" />
                                Participantes registrados ({paxList.length})
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {paxList.map((p, idx) => (
                                    <Badge
                                        key={p.id_participante ?? idx}
                                        variant="secondary"
                                        className="font-normal text-xs gap-1"
                                    >
                                        <span>{[p.nombres, p.apellidos].filter(Boolean).join(" ")}</span>
                                        {p.es_titular && <span className="text-[10px] text-[#FF7A00] font-semibold">· Titular</span>}
                                        {p.asistio && <CheckCircle2 className="h-3 w-3 text-emerald-600" />}
                                    </Badge>
                                ))}
                            </div>
                        </div>
                    )}

                    <p className="text-xs text-muted-foreground text-center leading-relaxed">
                        {isPendingValidation
                            ? "Nuestro equipo administrativo revisará tu comprobante muy pronto. Una vez aprobado, tu pase quedará 100% confirmado."
                            : "Preséntate en el punto de encuentro 15 minutos antes. Tu guía escaneará o validará tu código QR para confirmar tu asistencia."}
                    </p>
                </div>

                {/* Botones de acción */}
                <DialogFooter className="px-6 py-4 border-t bg-muted/15 flex-row flex-wrap justify-between gap-2 shrink-0">
                    {!isPendingValidation ? (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="gap-1.5 border-emerald-600/40 text-emerald-700 hover:bg-emerald-50"
                            onClick={() => downloadBoardingPassPng(data)}
                        >
                            <Download className="h-4 w-4" />
                            Descargar pase (PNG)
                        </Button>
                    ) : (
                        <span />
                    )}
                    <div className="flex items-center gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                            Cerrar
                        </Button>
                        {typeof onGoToBookings === "function" && (
                            <Button
                                type="button"
                                size="sm"
                                className="bg-[#FF7A00] hover:bg-[#e56e00] text-white gap-1.5"
                                onClick={() => {
                                    onOpenChange(false);
                                    onGoToBookings();
                                }}
                            >
                                Ver mi reserva
                                <ArrowRight className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
