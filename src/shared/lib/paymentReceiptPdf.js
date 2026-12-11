/**
 * Genera un recibo formal de pago con branding de ArteTours Medellín listo para imprimir o guardar como PDF.
 */

function escapeHtml(val) {
    return String(val ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

export function openPrintablePaymentReceipt({
    receiptNumber = "",
    bookingCode = "",
    clientName = "",
    tourName = "",
    paymentDate = "",
    methodName = "",
    reference = "",
    statusLabel = "APROBADO",
    amount = 0,
    saleTotal = null,
    paidTotal = null,
    pendingBalance = null,
    notes = "",
}) {
    const win = window.open("", "_blank", "width=840,height=920");
    if (!win) return false;

    const nowFormatted = new Date().toLocaleString("es-CO", {
        dateStyle: "medium",
        timeStyle: "short",
    });

    const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<title>Recibo de Pago ${escapeHtml(receiptNumber || bookingCode)} - ArteTours Medellín</title>
<style>
  * { box-sizing: border-box; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 32px; background: #f8fafc; color: #1e293b; }
  .sheet { max-width: 740px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #fed7aa; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08); }
  .header { background: linear-gradient(135deg, #2e7d32 0%, #1b5e20 60%, #ff7a00 100%); color: #ffffff; padding: 28px 32px; display: flex; justify-content: space-between; align-items: center; }
  .brand h1 { margin: 0; font-size: 24px; letter-spacing: -0.3px; }
  .brand p { margin: 4px 0 0; font-size: 12px; opacity: 0.9; }
  .doc-badge { text-align: right; }
  .doc-badge .title { font-size: 12px; text-transform: uppercase; letter-spacing: 1px; opacity: 0.85; }
  .doc-badge .num { font-size: 20px; font-weight: 700; font-family: Consolas, monospace; margin-top: 2px; }
  .status-pill { display: inline-block; margin-top: 6px; padding: 4px 12px; border-radius: 999px; background: #ffffff; color: #15803d; font-weight: 700; font-size: 11px; }
  .content { padding: 28px 32px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 22px; }
  .field { background: #fffaf5; border: 1px solid #ffedd5; border-radius: 10px; padding: 12px 14px; }
  .field .label { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.5px; }
  .field .value { font-size: 14px; font-weight: 600; color: #0f172a; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th { text-align: left; font-size: 11px; text-transform: uppercase; color: #64748b; border-bottom: 2px solid #e2e8f0; padding: 10px 8px; }
  td { padding: 12px 8px; border-bottom: 1px solid #f1f5f9; font-size: 14px; }
  .right { text-align: right; }
  .totals { margin-top: 20px; margin-left: auto; max-width: 320px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 14px 18px; }
  .totals .row { display: flex; justify-content: space-between; font-size: 13px; margin: 5px 0; }
  .totals .row.main { font-size: 17px; font-weight: 800; color: #15803d; border-top: 1px solid #bbf7d0; padding-top: 8px; margin-top: 8px; }
  .notes { margin-top: 18px; padding: 12px 14px; background: #f8fafc; border-radius: 10px; font-size: 12px; color: #475569; }
  .footer { padding: 18px 32px; background: #fff7ed; border-top: 1px solid #fed7aa; display: flex; justify-content: space-between; font-size: 11px; color: #64748b; }
  .actions { text-align: center; margin-top: 20px; }
  .btn { background: #ff7a00; color: #ffffff; border: 0; border-radius: 8px; padding: 10px 22px; font-size: 14px; font-weight: 600; cursor: pointer; }
  @media print {
    body { padding: 0; background: #ffffff; }
    .sheet { box-shadow: none; border: 0; }
    .actions { display: none; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="brand">
        <h1>ArteTours Medellín</h1>
        <p>Experiencias Culturales y Turísticas · Medellín, Colombia</p>
        <p>hola@artetoursmed.co</p>
      </div>
      <div class="doc-badge">
        <div class="title">Recibo de Pago</div>
        <div class="num">${escapeHtml(receiptNumber || bookingCode || "RECIBO")}</div>
        <span class="status-pill">${escapeHtml(statusLabel)}</span>
      </div>
    </div>

    <div class="content">
      <div class="grid">
        <div class="field">
          <div class="label">Cliente / Turista</div>
          <div class="value">${escapeHtml(clientName || "Cliente ArteTours")}</div>
        </div>
        <div class="field">
          <div class="label">Fecha del pago</div>
          <div class="value">${escapeHtml(paymentDate || new Date().toISOString().slice(0, 10))}</div>
        </div>
        <div class="field">
          <div class="label">Código de reserva</div>
          <div class="value">${escapeHtml(bookingCode || "—")}</div>
        </div>
        <div class="field">
          <div class="label">Método y referencia</div>
          <div class="value">${escapeHtml([methodName, reference].filter(Boolean).join(" · ") || "Pago registrado")}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Concepto / Experiencia</th>
            <th class="right">Valor (COP)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>${escapeHtml(tourName || "Servicio turístico ArteTours")}</strong></td>
            <td class="right"><strong>$${Number(amount || 0).toLocaleString("es-CO")} COP</strong></td>
          </tr>
        </tbody>
      </table>

      <div class="totals">
        ${saleTotal != null ? `<div class="row"><span>Total reserva:</span><span>$${Number(saleTotal).toLocaleString("es-CO")} COP</span></div>` : ""}
        ${paidTotal != null ? `<div class="row"><span>Total abonado:</span><span>$${Number(paidTotal).toLocaleString("es-CO")} COP</span></div>` : ""}
        ${pendingBalance != null ? `<div class="row"><span>Saldo pendiente:</span><span>$${Number(pendingBalance).toLocaleString("es-CO")} COP</span></div>` : ""}
        <div class="row main"><span>Monto recibido:</span><span>$${Number(amount || 0).toLocaleString("es-CO")} COP</span></div>
      </div>

      ${notes ? `<div class="notes"><strong>Observaciones:</strong> ${escapeHtml(notes)}</div>` : ""}
    </div>

    <div class="footer">
      <span>Generado el ${escapeHtml(nowFormatted)}</span>
      <span>¡Gracias por viajar con ArteTours Medellín!</span>
    </div>
  </div>
  <div class="actions">
    <button class="btn" onclick="window.print()">Imprimir / Guardar como PDF</button>
  </div>
  <script>setTimeout(function(){ window.print(); }, 350);</script>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
    return true;
}
