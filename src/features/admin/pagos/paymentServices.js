import { METODO_PAGO_OPTIONS, ESTADO_VENTA_OPTIONS } from "@/shared/constants/dbEnums.js";
import { mockReservas, mockClientes, mockTours } from "@/features/admin/reservas/bookingServices";
import { api, isApiConfigured } from "@/shared/lib/api";
import { exportStyledExcel } from "@/shared/lib/exportExcel";

function withMockDelay(data, _delayMs = 0) {
  return Promise.resolve(data);
}

export const metodosPagoCatalogo = METODO_PAGO_OPTIONS.map((o) => ({
  id_metodo_pago: o.value,
  codigo: o.code,
  nombre: o.label,
}));

export const SALE_STATUS_OPTIONS = [
  { value: "all", label: "Todos" },
  ...ESTADO_VENTA_OPTIONS,
];

export const PAYMENT_METHOD_OPTIONS = [
  { value: "all", label: "Todos" },
  ...metodosPagoCatalogo.map((m) => ({ value: m.codigo, label: m.nombre })),
];

export const mockReservasParaVentas = mockReservas.map((b) => {
  const tour = mockTours.find((t) => t.name === (b.salida_tour_nombre ?? b.tour));
  const cliente = mockClientes.find((c) => (c.nombre_completo ?? c.name) === (b.turista_nombre ?? b.customer));
  const pax = b.people ?? (b.cantidad_adultos ?? 0) + (b.cantidad_ninos ?? 0);
  return {
    id_reserva: b.id_reserva ?? b.id,
    codigo_reserva: b.codigo_reserva ?? `RES-${String(b.id_reserva ?? b.id).padStart(5, "0")}`,
    id_turista: b.id_turista ?? cliente?.id_turista ?? cliente?.id ?? null,
    id_salida_tour: b.id_salida ?? tour?.id ?? null,
    cliente_nombre: b.turista_nombre ?? b.customer ?? "",
    tour_nombre: b.salida_tour_nombre ?? b.tour ?? "",
    fecha_salida: b.salida_fecha ?? b.date ?? "",
    hora_salida: b.salida_hora ?? b.time ?? "",
    cantidad_personas: pax,
    subtotal: b.subtotal ?? b.total ?? 0,
    descuento: b.descuento ?? 0,
    estado_reserva: b.estado ?? b.status ?? "PENDIENTE",
  };
});

let nextVentaId = 600;
let nextAbonoId = 100;

export let mockVentas = [
  {
    id_venta: 501,
    numero_venta: "FAC-2026-0501",
    id_reserva: 1001,
    fecha_venta: "2026-06-05",
    subtotal: 180000,
    impuestos: 0,
    descuento: 0,
    total: 180000,
    estado: "PAGADA",
    observaciones: "Pago completo en tarjeta.",
  },
  {
    id_venta: 502,
    numero_venta: "FAC-2026-0502",
    id_reserva: 1002,
    fecha_venta: "2026-06-05",
    subtotal: 120000,
    impuestos: 0,
    descuento: 12000,
    total: 108000,
    estado: "PENDIENTE",
    observaciones: "Pago pendiente en hotel.",
  },
  {
    id_venta: 503,
    numero_venta: "FAC-2026-0503",
    id_reserva: 1003,
    fecha_venta: "2026-06-04",
    subtotal: 330000,
    impuestos: 0,
    descuento: 0,
    total: 330000,
    estado: "PAGADA",
    observaciones: "",
  },
  {
    id_venta: 504,
    numero_venta: "FAC-2026-0504",
    id_reserva: 1006,
    fecha_venta: "2026-06-03",
    subtotal: 350000,
    impuestos: 0,
    descuento: 10000,
    total: 340000,
    estado: "PARCIAL",
    observaciones: "Abono inicial realizado.",
  },
];

export let mockAbonos = [
  {
    id_abono: 1,
    id_venta: 501,
    fecha_abono: "2026-06-05",
    id_metodo_pago: 2,
    monto: 180000,
    referencia: "TXN-0001",
    comprobante_url: "",
    observaciones: "",
  },
  {
    id_abono: 2,
    id_venta: 503,
    fecha_abono: "2026-06-03",
    id_metodo_pago: 2,
    monto: 165000,
    referencia: "TXN-0002",
    comprobante_url: "",
    observaciones: "Primer abono 50%",
  },
  {
    id_abono: 3,
    id_venta: 503,
    fecha_abono: "2026-06-04",
    id_metodo_pago: 2,
    monto: 165000,
    referencia: "TXN-0003",
    comprobante_url: "",
    observaciones: "Segundo abono",
  },
  {
    id_abono: 4,
    id_venta: 504,
    fecha_abono: "2026-06-01",
    id_metodo_pago: 4,
    monto: 100000,
    referencia: "NEQUI-001",
    comprobante_url: "",
    observaciones: "Abono inicial",
  },
];

export const emptyVentaForm = {
  id_reserva: null,
  fecha_venta: new Date().toISOString().split("T")[0],
  subtotal: 0,
  impuestos: 0,
  descuento: 0,
  total: 0,
  estado: "PENDIENTE",
  observaciones: "",
};

export const emptyAbonoForm = {
  id_venta: null,
  fecha_abono: new Date().toISOString().split("T")[0],
  id_metodo_pago: null,
  monto: 0,
  referencia: "",
  comprobante_url: "",
  observaciones: "",
};

function enriquecerVenta(v) {
  const relation = v.reservas ?? v.reserva;
  const nestedClient = relation?.turistas?.usuarios;
  const nestedDeparture = relation?.salidas_tour;
  const reserva = relation ? {
    ...relation,
    id_reserva: v.id_reserva,
    codigo_reserva: relation.codigo_reserva ?? "",
    cliente_nombre: [nestedClient?.nombre, nestedClient?.apellido].filter(Boolean).join(" "),
    tour_nombre: nestedDeparture?.tours?.nombre ?? "",
    fecha_salida: nestedDeparture?.fecha_salida ?? "",
  } : mockReservasParaVentas.find((r) => r.id_reserva === v.id_reserva) ?? null;
  return {
    ...v,
    reserva,
    cliente_nombre: reserva?.cliente_nombre ?? "",
    tour_nombre: reserva?.tour_nombre ?? "",
    fecha_salida: reserva?.fecha_salida ?? "",
    codigo_reserva: reserva?.codigo_reserva ?? "",
  };
}

function calcularSumaAbonos(idVenta) {
  return mockAbonos
    .filter((a) => Number(a.id_venta) === Number(idVenta))
    .reduce((s, a) => s + Number(a.monto ?? 0), 0);
}

function recalcularEstadoVenta(idVenta) {
  const idx = mockVentas.findIndex((v) => v.id_venta === idVenta);
  if (idx === -1) return null;
  const venta = mockVentas[idx];
  if (venta.estado === "CANCELADA") return venta;
  const sumaAbonos = calcularSumaAbonos(idVenta);
  const total = Number(venta.total ?? 0);
  let nuevoEstado = "PENDIENTE";
  if (sumaAbonos >= total && total > 0) {
    nuevoEstado = "PAGADA";
  } else if (sumaAbonos > 0) {
    nuevoEstado = "PARCIAL";
  }
  mockVentas[idx] = { ...venta, estado: nuevoEstado };
  return mockVentas[idx];
}

export const ventaServices = {
  async getVentas() {
    if (isApiConfigured) return (await api.get("/sales")).map(ventaASalesAntiguo);
    const ventas = mockVentas.map((v) => enriquecerVenta(v));
    return withMockDelay([...ventas]);
  },

  async getVentaById(id_venta) {
    if (isApiConfigured) return ventaASalesAntiguo(await api.get(`/sales/${id_venta}`));
    const venta = mockVentas.find((v) => v.id_venta === id_venta);
    if (!venta) return withMockDelay(null);
    return withMockDelay(enriquecerVenta(venta));
  },

  async createVenta(payload) {
    if (isApiConfigured) {
      const created = await api.post("/sales", payload);
      return ventaASalesAntiguo(await api.get(`/sales/${created.id_venta}`));
    }
    const existe = mockVentas.some((v) => v.id_reserva === payload.id_reserva);
    if (existe) {
      return withMockDelay(Promise.reject(new Error("Ya existe una venta para esta reserva (1:1 UNIQUE).")));
    }
    const nueva = {
      id_venta: nextVentaId++,
      numero_venta: `FAC-2026-${String(nextVentaId - 1).padStart(4, "0")}`,
      id_reserva: Number(payload.id_reserva),
      fecha_venta: payload.fecha_venta,
      subtotal: Number(payload.subtotal ?? 0),
      impuestos: Number(payload.impuestos ?? 0),
      descuento: Number(payload.descuento ?? 0),
      total: Number(payload.total ?? 0),
      estado: payload.estado ?? "PENDIENTE",
      observaciones: payload.observaciones ?? "",
    };
    mockVentas.push(nueva);
    return withMockDelay(enriquecerVenta(nueva));
  },

  async updateVenta(id_venta, payload) {
    if (isApiConfigured) {
      await api.put(`/sales/${id_venta}`, payload);
      return ventaASalesAntiguo(await api.get(`/sales/${id_venta}`));
    }
    const idx = mockVentas.findIndex((v) => v.id_venta === id_venta);
    if (idx === -1) return withMockDelay(null);
    mockVentas[idx] = {
      ...mockVentas[idx],
      id_reserva: payload.id_reserva != null ? Number(payload.id_reserva) : mockVentas[idx].id_reserva,
      fecha_venta: payload.fecha_venta ?? mockVentas[idx].fecha_venta,
      subtotal: payload.subtotal != null ? Number(payload.subtotal) : mockVentas[idx].subtotal,
      impuestos: payload.impuestos != null ? Number(payload.impuestos) : mockVentas[idx].impuestos,
      descuento: payload.descuento != null ? Number(payload.descuento) : mockVentas[idx].descuento,
      total: payload.total != null ? Number(payload.total) : mockVentas[idx].total,
      estado: payload.estado ?? mockVentas[idx].estado,
      observaciones: payload.observaciones ?? mockVentas[idx].observaciones,
    };
    return withMockDelay(enriquecerVenta(mockVentas[idx]));
  },

  async deleteVenta(id_venta) {
    if (isApiConfigured) {
      return api.delete(`/sales/${id_venta}`);
    }
    const tieneAbonos = mockAbonos.some((a) => a.id_venta === id_venta);
    if (tieneAbonos) {
      return withMockDelay(Promise.reject(new Error("No se puede eliminar la venta: tiene abonos asociados (ON DELETE RESTRICT).")));
    }
    const idx = mockVentas.findIndex((v) => v.id_venta === id_venta);
    if (idx === -1) return withMockDelay(false);
    mockVentas.splice(idx, 1);
    return withMockDelay(true);
  },

  computeDescuento(subtotal, porcentaje) {
    return Math.round(Number(subtotal ?? 0) * Number(porcentaje ?? 0)) / 100;
  },

  computeTotalFromDiscountPercent({ subtotal, impuestos, descuentoPorcentaje }) {
    return this.computeTotal({
      subtotal,
      impuestos,
      descuento: this.computeDescuento(subtotal, descuentoPorcentaje),
    });
  },

  computeTotal({ subtotal, impuestos, descuento }) {
    return Math.max(
      0,
      Number(subtotal ?? 0) + Number(impuestos ?? 0) - Number(descuento ?? 0)
    );
  },

  computeSalesStats(ventas, filteredCount) {
    const revenue = ventas.reduce((s, v) => s + Number(v.total ?? 0), 0);
    return {
      total: ventas.length,
      pagada: ventas.filter((v) => v.estado === "PAGADA").length,
      pendiente: ventas.filter((v) => v.estado === "PENDIENTE").length,
      parcial: ventas.filter((v) => v.estado === "PARCIAL").length,
      cancelada: ventas.filter((v) => v.estado === "CANCELADA").length,
      revenue: `$${revenue.toLocaleString()}`,
      filtered: filteredCount ?? 0,
    };
  },

  exportVentasCSV(ventas) {
    const headers = [
      "N° Venta", "Código Reserva", "Cliente", "Tour", "Fecha Venta",
      "Subtotal", "Impuestos", "Descuento", "Total", "Estado", "Observaciones",
    ];
    const rows = ventas.map((v) => [
      v.numero_venta ?? "",
      v.codigo_reserva ?? "",
      v.cliente_nombre ?? "",
      v.tour_nombre ?? "",
      v.fecha_venta ?? "",
      Number(v.subtotal ?? 0),
      Number(v.impuestos ?? 0),
      Number(v.descuento ?? 0),
      Number(v.total ?? 0),
      v.estado ?? "",
      v.observaciones ?? "",
    ]);
    exportStyledExcel({
      filename: "ventas",
      sheetName: "Ventas",
      title: "Registro de Ventas",
      headers,
      rows,
    });
  },
};

export const abonoServices = {
  async getAbonosByVenta(id_venta) {
    if (isApiConfigured) return (await api.get("/payments")).filter((item) => Number(item.id_venta) === Number(id_venta)).map(mapAbonoFromApi);
    const abonos = mockAbonos
      .filter((a) => a.id_venta === id_venta)
      .map((a) => ({
        ...a,
        metodo_pago: metodosPagoCatalogo.find((m) => m.id_metodo_pago === a.id_metodo_pago)?.nombre ?? "",
      }));
    return withMockDelay([...abonos]);
  },

  async getAllAbonosConVenta() {
    if (isApiConfigured) {
      const rows = await api.get("/payments");
      mockAbonos.splice(0, mockAbonos.length, ...rows);
      return rows.map(mapAbonoFromApi);
    }
    const result = [];
    mockAbonos.forEach((a) => {
      const venta = mockVentas.find((v) => v.id_venta === a.id_venta);
      const ventaR = venta ? enriquecerVenta(venta) : null;
      result.push({
        ...a,
        metodo_pago: metodosPagoCatalogo.find((m) => m.id_metodo_pago === a.id_metodo_pago)?.nombre ?? "",
        numero_venta: ventaR?.numero_venta ?? "",
        codigo_reserva: ventaR?.codigo_reserva ?? "",
        cliente_nombre: ventaR?.cliente_nombre ?? "",
        tour_nombre: ventaR?.tour_nombre ?? "",
        venta_total: ventaR?.total ?? 0,
        suma_abonos: calcularSumaAbonos(a.id_venta),
      });
    });
    return withMockDelay(result);
  },

  async createAbono(payload) {
    if (isApiConfigured) {
      const created = await api.post("/payments", payload);
      return mapAbonoFromApi(created);
    }
    const nuevo = {
      id_abono: nextAbonoId++,
      id_venta: Number(payload.id_venta),
      fecha_abono: payload.fecha_abono,
      id_metodo_pago: Number(payload.id_metodo_pago),
      monto: Number(payload.monto ?? 0),
      referencia: payload.referencia ?? "",
      comprobante_url: payload.comprobante_url ?? "",
      observaciones: payload.observaciones ?? "",
    };
    mockAbonos.push(nuevo);
    recalcularEstadoVenta(nuevo.id_venta);
    return withMockDelay({
      ...nuevo,
      metodo_pago: metodosPagoCatalogo.find((m) => m.id_metodo_pago === nuevo.id_metodo_pago)?.nombre ?? "",
    });
  },

  async updateAbono(id_abono, payload) {
    if (isApiConfigured) {
      const { id_abono: _idAbono, ...values } = payload;
      const updated = await api.put(`/payments/${id_abono}`, values);
      return mapAbonoFromApi(updated);
    }
    const idx = mockAbonos.findIndex((a) => a.id_abono === id_abono);
    if (idx === -1) return withMockDelay(null);
    const idVenta = payload.id_venta != null ? Number(payload.id_venta) : mockAbonos[idx].id_venta;
    const idVentaAnterior = mockAbonos[idx].id_venta;
    mockAbonos[idx] = {
      ...mockAbonos[idx],
      id_venta: idVenta,
      fecha_abono: payload.fecha_abono ?? mockAbonos[idx].fecha_abono,
      id_metodo_pago: payload.id_metodo_pago != null ? Number(payload.id_metodo_pago) : mockAbonos[idx].id_metodo_pago,
      monto: payload.monto != null ? Number(payload.monto) : mockAbonos[idx].monto,
      referencia: payload.referencia ?? mockAbonos[idx].referencia,
      comprobante_url: payload.comprobante_url ?? mockAbonos[idx].comprobante_url,
      observaciones: payload.observaciones ?? mockAbonos[idx].observaciones,
    };
    recalcularEstadoVenta(idVenta);
    if (idVentaAnterior !== idVenta) recalcularEstadoVenta(idVentaAnterior);
    return withMockDelay({
      ...mockAbonos[idx],
      metodo_pago: metodosPagoCatalogo.find((m) => m.id_metodo_pago === mockAbonos[idx].id_metodo_pago)?.nombre ?? "",
    });
  },

  async uploadComprobante(id_abono, file) {
    if (!isApiConfigured) throw new Error("La carga de comprobantes requiere la conexión con la API.");
    return api.postFile(`/payments/${id_abono}/comprobante`, file);
  },

  async getComprobanteBlob(id_abono) {
    if (!isApiConfigured) throw new Error("La consulta de comprobantes requiere la conexión con la API.");
    return api.getBlob(`/payments/${id_abono}/comprobante`);
  },

  async reviewAbono(id_abono, decision, motivo_rechazo = "") {
    if (isApiConfigured) {
      const updated = await api.patch(`/payments/${id_abono}/revision`, {
        decision,
        motivo_rechazo: decision === "RECHAZADO" ? motivo_rechazo : null,
      });
      return mapAbonoFromApi(updated);
    }
    const idx = mockAbonos.findIndex((a) => Number(a.id_abono) === Number(id_abono));
    if (idx === -1) return null;
    mockAbonos[idx] = {
      ...mockAbonos[idx],
      estado_aprobacion: decision,
      motivo_rechazo: decision === "RECHAZADO" ? motivo_rechazo : null,
    };
    return mapAbonoFromApi(mockAbonos[idx]);
  },

  async deleteAbono(id_abono) {
    if (isApiConfigured) {
      return api.delete(`/payments/${id_abono}`);
    }
    const idx = mockAbonos.findIndex((a) => a.id_abono === id_abono);
    if (idx === -1) return withMockDelay(false);
    const idVenta = mockAbonos[idx].id_venta;
    mockAbonos.splice(idx, 1);
    recalcularEstadoVenta(idVenta);
    return withMockDelay(true);
  },

  getSumaAbonos(id_venta) {
    return calcularSumaAbonos(id_venta);
  },

  getSaldoPendiente(venta) {
    if (!venta) return 0;
    const suma = calcularSumaAbonos(venta.id_venta ?? venta.id);
    return Math.max(0, Number(venta.total ?? 0) - suma);
  },

  computeAbonosStats(abonos, filteredCount) {
    const collected = abonos.reduce((s, a) => s + Number(a.monto ?? 0), 0);
    return {
      total: abonos.length,
      collected: `$${collected.toLocaleString()}`,
      filtered: filteredCount ?? 0,
    };
  },

  exportAbonosCSV(abonos) {
    const headers = [
      "N° Venta", "Cliente", "Tour", "Fecha Abono",
      "Método de Pago", "Monto", "Estado", "Referencia", "Observaciones",
    ];
    const rows = abonos.map((a) => [
      a.numero_venta ?? "",
      a.cliente_nombre ?? "",
      a.tour_nombre ?? "",
      a.fecha_abono ?? "",
      a.metodo_pago ?? "",
      Number(a.monto ?? 0),
      a.estado_aprobacion ?? "APROBADO",
      a.referencia ?? "",
      a.observaciones ?? "",
    ]);
    exportStyledExcel({
      filename: "abonos",
      sheetName: "Abonos",
      title: "Registro de Abonos y Pagos",
      headers,
      rows,
    });
  },
};

export const paymentServices = {
  ...ventaServices,
  ...abonoServices,
};

export const emptySaleForm = {
  invoice: "FAC-2026-XXXX",
  client: "",
  tour: "",
  date: new Date().toISOString().split("T")[0],
  subtotal: 0,
  discount: 0,
  commission: 0,
  total: 0,
  status: "pending",
  paymentMethod: "Tarjeta",
  payments: [
    {
      id: 1,
      date: new Date().toISOString().split("T")[0],
      amount: 0,
      method: "Tarjeta",
      status: "pending",
      reference: "",
    },
  ],
};

export const emptyPaymentForm = {
  saleId: null,
  date: "",
  amount: 0,
  method: "Tarjeta",
  status: "pending",
  reference: "",
};

function ventaASalesAntiguo(v) {
  const relation = v.reservas ?? v.reserva;
  const nestedClient = relation?.turistas?.usuarios;
  const nestedDeparture = relation?.salidas_tour;
  const reserva = relation ? {
    ...relation,
    cliente_nombre: [nestedClient?.nombre, nestedClient?.apellido].filter(Boolean).join(" "),
    tour_nombre: nestedDeparture?.tours?.nombre ?? "",
    fecha_salida: nestedDeparture?.fecha_salida ?? "",
  } : mockReservasParaVentas.find((r) => Number(r.id_reserva) === Number(v.id_reserva)) ?? null;
  const statusMap = { PENDIENTE: "pending", PARCIAL: "partial", PAGADA: "paid", CANCELADA: "cancelled" };
  const abonosV = Array.isArray(v.abonos) ? v.abonos : mockAbonos.filter((a) => Number(a.id_venta) === Number(v.id_venta));
  const primerMetodo = abonosV[0]?.metodo_pago || metodosPagoCatalogo.find((m) => Number(m.id_metodo_pago) === Number(abonosV[0]?.id_metodo_pago))?.nombre;
  const clienteNombre = v.cliente_nombre || reserva?.cliente_nombre || "";
  const tourNombre = v.tour_nombre || reserva?.tour_nombre || "";
  const codigoReserva = v.codigo_reserva || reserva?.codigo_reserva || "";
  const subtotalNum = Number(v.subtotal ?? v.reserva_subtotal ?? v.reserva_total ?? 0);
  const discountNum = Number(v.descuento ?? v.reserva_descuento ?? 0);
  const totalNum = Number(v.total ?? v.reserva_total ?? 0);
  const abonadoAcumulado = abonosV.reduce((s, a) => s + Number(a.monto ?? 0), 0);
  return {
    id: v.id_venta,
    invoice: v.numero_venta ?? "",
    client: clienteNombre,
    tour: tourNombre,
    date: String(v.fecha_venta ?? "").slice(0, 10),
    subtotal: subtotalNum,
    impuestos: Number(v.impuestos ?? 0),
    discount: discountNum,
    commission: Math.round(subtotalNum * 0.06),
    total: totalNum,
    paidAmount: abonadoAcumulado,
    pendingAmount: Math.max(0, totalNum - abonadoAcumulado),
    tour_precio_base: Number(v.tour_precio_base ?? v.reserva_precio_unitario ?? 0),
    reserva_subtotal: Number(v.reserva_subtotal ?? subtotalNum),
    reserva_total: Number(v.reserva_total ?? totalNum),
    status: statusMap[v.estado] ?? "pending",
    paymentMethod: primerMetodo || "Efectivo",
    payments: abonosV.map((a) => ({
      id: a.id_abono,
      date: String(a.fecha_abono ?? "").slice(0, 10),
      amount: Number(a.monto ?? 0),
      method: a.metodo_pago || a.metodos_pago?.nombre || metodosPagoCatalogo.find((m) => Number(m.id_metodo_pago) === Number(a.id_metodo_pago))?.nombre || "",
      status: "completed",
      reference: a.referencia ?? "",
    })),
    abonos: abonosV,
    id_venta: v.id_venta,
    numero_venta: v.numero_venta ?? "",
    estado: v.estado ?? "PENDIENTE",
    codigo_reserva: codigoReserva,
    cliente_nombre: clienteNombre,
    tour_nombre: tourNombre,
    id_reserva: v.id_reserva,
    observaciones: v.observaciones ?? "",
    puede_eliminar: v.puede_eliminar !== undefined
      ? Boolean(v.puede_eliminar)
      : abonosV.length === 0,
  };
}

function mapApprovalToUiStatus(estadoAprobacion) {
  const normalized = String(estadoAprobacion ?? "APROBADO").trim().toUpperCase();
  if (normalized === "PENDIENTE") return "pending";
  if (normalized === "RECHAZADO") return "rejected";
  return "completed";
}

function mapAbonoFromApi(abono) {
  const sale = abono.ventas ?? {};
  const reservation = sale.reservas ?? {};
  const user = reservation.turistas?.usuarios ?? {};
  const tour = reservation.salidas_tour?.tours ?? {};
  const nestedClient = [user.nombre, user.apellido].filter(Boolean).join(" ");
  const metodoPago = abono.metodo_pago || abono.metodos_pago?.nombre || metodosPagoCatalogo.find((m) => Number(m.id_metodo_pago) === Number(abono.id_metodo_pago))?.nombre || "";
  const numeroVenta = abono.numero_venta || sale.numero_venta || "";
  const clienteNombre = abono.cliente_nombre || nestedClient || "";
  const tourNombre = abono.tour_nombre || tour.nombre || "";
  const codigoReserva = abono.codigo_reserva || reservation.codigo_reserva || "";
  const ventaTotal = Number(abono.venta_total ?? sale.total ?? 0);
  const fechaAbono = String(abono.fecha_abono ?? "").slice(0, 10);
  const estadoAprobacion = String(abono.estado_aprobacion ?? "APROBADO").trim().toUpperCase();
  const uiStatus = mapApprovalToUiStatus(estadoAprobacion);
  const siblings = mockAbonos
    .filter((a) => Number(a.id_venta) === Number(abono.id_venta))
    .map((a) => ({
      id: a.id_abono ?? a.id,
      date: String(a.fecha_abono ?? a.date ?? "").slice(0, 10),
      amount: Number(a.monto ?? a.amount ?? 0),
      method: a.metodo_pago || metodosPagoCatalogo.find((m) => Number(m.id_metodo_pago) === Number(a.id_metodo_pago))?.nombre || "",
      status: mapApprovalToUiStatus(a.estado_aprobacion),
      estado_aprobacion: String(a.estado_aprobacion ?? "APROBADO").trim().toUpperCase(),
      reference: a.referencia ?? a.reference ?? "",
    }));
  return {
    ...abono,
    id: abono.id_abono,
    saleId: abono.id_venta,
    date: fechaAbono,
    fecha_abono: fechaAbono,
    amount: Number(abono.monto ?? 0),
    monto: Number(abono.monto ?? 0),
    method: metodoPago,
    status: uiStatus,
    estado_aprobacion: estadoAprobacion,
    motivo_rechazo: abono.motivo_rechazo ?? null,
    revisado_por_nombre: abono.revisado_por_nombre ?? null,
    fecha_revision: abono.fecha_revision ?? null,
    tiene_comprobante: Boolean(abono.tiene_comprobante || abono.comprobante_url),
    comprobante_mime: abono.comprobante_mime ?? null,
    reserva_estado: abono.reserva_estado ?? null,
    reference: abono.referencia ?? "",
    invoice: numeroVenta,
    client: clienteNombre,
    tour: tourNombre,
    saleTotal: ventaTotal,
    venta_total: ventaTotal,
    numero_venta: numeroVenta,
    codigo_reserva: codigoReserva,
    cliente_nombre: clienteNombre,
    tour_nombre: tourNombre,
    metodo_pago: metodoPago,
    payments: siblings.length > 0 ? siblings : [{
      id: abono.id_abono,
      date: fechaAbono,
      amount: Number(abono.monto ?? 0),
      method: metodoPago,
      status: uiStatus,
      estado_aprobacion: estadoAprobacion,
      reference: abono.referencia ?? "",
    }],
  };
}

export const mockSales = mockVentas.map((v) =>
  ventaASalesAntiguo(enriquecerVenta(v))
);

export function buildPaymentsView(ventasONombresAntiguos) {
  const result = [];
  const lista = Array.isArray(ventasONombresAntiguos) ? ventasONombresAntiguos : mockSales;
  lista.forEach((s) => {
    const pagos = Array.isArray(s.payments) ? s.payments : [];
    pagos.forEach((p) => {
      result.push({
        id: p.id,
        invoice: s.invoice ?? s.numero_venta ?? "",
        client: s.client ?? s.cliente_nombre ?? "",
        tour: s.tour ?? s.tour_nombre ?? "",
        saleId: s.id ?? s.id_venta,
        date: p.date,
        amount: p.amount,
        method: p.method,
        status: p.status ?? "completed",
        reference: p.reference,
        saleTotal: s.total,
        payments: s.payments,
      });
    });
  });
  return result;
}

export const reservaVentaOptions = mockReservasParaVentas.map((reservation) => ({
  value: String(reservation.id_reserva),
  label: `#${reservation.codigo_reserva} · ${reservation.cliente_nombre} · ${reservation.tour_nombre} · ${reservation.fecha_salida || "Sin fecha"}`,
}));
export const ventaAbonoOptions = mockVentas.map((sale) => ({
  value: String(sale.id_venta),
  label: `${sale.numero_venta} · ${mockReservasParaVentas.find((item) => item.id_reserva === sale.id_reserva)?.cliente_nombre ?? "S/N"} · $${Number(sale.total ?? 0).toLocaleString()}`,
  total: Number(sale.total ?? 0),
}));

export async function refreshPaymentCatalogs() {
  if (!isApiConfigured) return;
  const [bookings, sales, payments, methods] = await Promise.all([
    api.get("/bookings"), api.get("/sales"), api.get("/payments"), api.get("/payment-methods"),
  ]);
  const reservations = bookings.map((booking) => {
    const user = booking.turistas?.usuarios ?? {};
    const departure = booking.salidas_tour ?? {};
    const pax = Number(booking.cantidad_adultos ?? 0) + Number(booking.cantidad_ninos ?? 0);
    return {
      ...booking,
      cliente_nombre: booking.turista_nombre || [user.nombre, user.apellido].filter(Boolean).join(" ") || "Cliente",
      tour_nombre: booking.salida_tour_nombre || departure.tours?.nombre || "",
      fecha_salida: String(booking.salida_fecha || departure.fecha_salida || "").slice(0, 10),
      cantidad_personas: pax,
      precio_unitario: Number(booking.precio_unitario ?? 0),
      subtotal: Number(booking.subtotal ?? booking.total ?? 0),
      descuento: Number(booking.descuento ?? 0),
      total: Number(booking.total ?? booking.subtotal ?? 0),
    };
  });
  mockReservasParaVentas.splice(0, mockReservasParaVentas.length, ...reservations);
  mockVentas.splice(0, mockVentas.length, ...sales);
  mockAbonos.splice(0, mockAbonos.length, ...payments);
  metodosPagoCatalogo.splice(0, metodosPagoCatalogo.length, ...methods.map((method) => ({
    id_metodo_pago: method.id_metodo_pago,
    codigo: String(method.nombre).toUpperCase().replaceAll(" ", "_"),
    nombre: method.nombre,
  })));
  reservaVentaOptions.splice(0, reservaVentaOptions.length, ...reservations.map((reservation) => ({
    value: String(reservation.id_reserva),
    label: `#${reservation.codigo_reserva} · ${reservation.cliente_nombre} · ${reservation.tour_nombre} · $${Number(reservation.total ?? reservation.subtotal ?? 0).toLocaleString("es-CO")}`,
  })));
  ventaAbonoOptions.splice(0, ventaAbonoOptions.length, ...sales.map((sale) => {
    const reservation = reservations.find((item) => Number(item.id_reserva) === Number(sale.id_reserva));
    const cliente = sale.cliente_nombre || reservation?.cliente_nombre || "S/N";
    return {
      value: String(sale.id_venta),
      label: `${sale.numero_venta} · ${cliente} · $${Number(sale.total ?? 0).toLocaleString()}`,
      total: Number(sale.total ?? 0),
    };
  }));
}

const originalComputeSalesStats = ventaServices.computeSalesStats;
const originalComputePaymentsStats = abonoServices.computeAbonosStats;
const originalExportSalesCSV = ventaServices.exportVentasCSV;
const originalExportPaymentsCSV = abonoServices.exportAbonosCSV;

ventaServices.computeSalesStats = function (sales, filteredCount) {
  if (Array.isArray(sales) && sales.length > 0 && typeof sales[0].status === "string" && sales[0].status === sales[0].status?.toLowerCase()) {
    const revenue = sales.reduce((s, v) => s + Number(v.total ?? 0), 0);
    return {
      total: sales.length,
      paid: sales.filter((s) => s.status === "paid").length,
      pending: sales.filter((s) => s.status === "pending").length,
      partial: sales.filter((s) => s.status === "partial").length,
      revenue: `$${revenue.toLocaleString()}`,
      filtered: filteredCount ?? 0,
    };
  }
  return originalComputeSalesStats(sales, filteredCount);
};

abonoServices.computeAbonosStats = function (payments, filteredCount) {
  if (Array.isArray(payments) && payments.length > 0 && "status" in payments[0]) {
    const collected = payments
      .filter((p) => p.status === "completed")
      .reduce((s, p) => s + Number(p.amount ?? 0), 0);
    // Calcular el saldo pendiente real sumando los saldos de las ventas asociadas
    const saleTotalsById = new Map();
    const salePaidById = new Map();
    payments.forEach((p) => {
      const sid = Number(p.saleId ?? p.id_venta ?? 0);
      if (!sid) return;
      saleTotalsById.set(sid, Math.max(saleTotalsById.get(sid) ?? 0, Number(p.saleTotal ?? p.venta_total ?? 0)));
      if (p.status === "completed") {
        salePaidById.set(sid, (salePaidById.get(sid) ?? 0) + Number(p.amount ?? p.monto ?? 0));
      }
    });
    let pending = 0;
    saleTotalsById.forEach((total, sid) => {
      const paid = salePaidById.get(sid) ?? 0;
      pending += Math.max(0, total - paid);
    });
    return {
      total: payments.length,
      completed: payments.filter((p) => p.status === "completed").length,
      collected: `$${collected.toLocaleString("es-CO")}`,
      pending: `$${pending.toLocaleString("es-CO")}`,
      filtered: filteredCount ?? 0,
    };
  }
  return originalComputePaymentsStats(payments, filteredCount);
};

ventaServices.exportVentasCSV = function (ventasOCsv) {
  if (Array.isArray(ventasOCsv) && ventasOCsv.length > 0 && "invoice" in ventasOCsv[0]) {
    const headers = ["Factura", "Cliente", "Tour", "Fecha", "Subtotal", "Descuento", "Comisión", "Total", "Estado", "Método de Pago"];
    const rows = ventasOCsv.map((s) => [
      s.invoice ?? "",
      s.client ?? "",
      s.tour ?? "",
      s.date ?? "",
      Number(s.subtotal ?? 0),
      Number(s.discount ?? 0),
      Number(s.commission ?? 0),
      Number(s.total ?? 0),
      s.estado ?? s.status ?? "",
      s.paymentMethod ?? "",
    ]);
    exportStyledExcel({
      filename: "ventas",
      sheetName: "Ventas",
      title: "Registro de Ventas",
      headers,
      rows,
    });
    return;
  }
  return originalExportSalesCSV(ventasOCsv);
};

abonoServices.exportAbonosCSV = function (paymentsOCsv) {
  if (Array.isArray(paymentsOCsv) && paymentsOCsv.length > 0 && "invoice" in paymentsOCsv[0]) {
    const headers = ["Factura", "Cliente", "Tour", "Fecha Pago", "Método", "Monto", "Estado", "Referencia"];
    const rows = paymentsOCsv.map((p) => [
      p.invoice ?? "",
      p.client ?? "",
      p.tour ?? "",
      p.date ?? "",
      p.method ?? "",
      Number(p.amount ?? 0),
      p.estado_aprobacion ?? p.status ?? "",
      p.reference ?? "",
    ]);
    exportStyledExcel({
      filename: "abonos",
      sheetName: "Abonos",
      title: "Registro de Abonos y Pagos",
      headers,
      rows,
    });
    return;
  }
  return originalExportPaymentsCSV(paymentsOCsv);
};

ventaServices.exportSalesCSV = ventaServices.exportVentasCSV;
abonoServices.exportPaymentsCSV = abonoServices.exportAbonosCSV;
ventaServices.buildPaymentsView = buildPaymentsView;
paymentServices.exportSalesCSV = ventaServices.exportVentasCSV;
paymentServices.exportPaymentsCSV = abonoServices.exportAbonosCSV;
paymentServices.computeSalesStats = ventaServices.computeSalesStats;
paymentServices.computePaymentsStats = abonoServices.computeAbonosStats;
paymentServices.buildPaymentsView = buildPaymentsView;
