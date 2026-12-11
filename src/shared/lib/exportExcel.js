function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function sanitizeSheetName(name) {
  const cleaned = String(name || "Reporte")
    .replace(/[\\/*?:\[\]]/g, " ")
    .trim();
  return (cleaned || "Reporte").slice(0, 31);
}

const CURRENCY_HEADER_REGEX = /(precio|subtotal|total|descuento|impuesto|comisi[oó]n|monto|gasto|ingreso|venta)/i;
const INTEGER_HEADER_REGEX = /^(id|id\b|permisos|usuarios|cupo|disponibles|adultos|ni[ñn]os|reservas|tours|capacidad|clientes)/i;

function isCurrencyHeader(header) {
  const h = String(header || "").trim();
  if (/^(nro|n[uú]mero|c[oó]digo|fecha|estado|m[eé]todo|total\s+de)/i.test(h)) return false;
  if (/formateado/i.test(h)) return false;
  return CURRENCY_HEADER_REGEX.test(h);
}

function formatDateStamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatDateTimeStamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${formatDateStamp(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function normalizeCellValue(raw) {
  if (raw === null || raw === undefined) return "";
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : "";
  if (typeof raw === "boolean") return raw ? "Sí" : "No";
  return String(raw).trim();
}

/**
 * Exporta datos tabulares en formato Excel (SpreadsheetML .xls) totalmente
 * estilizado y compatible con Microsoft Excel, WPS Office y LibreOffice Calc,
 * con columnas separadas reales, anchos automáticos, tildes UTF-8, encabezado
 * corporativo, franjas alternas y formatos de moneda/número.
 */
export function exportStyledExcel({
  filename = "reporte",
  sheetName = "Datos",
  title = "Reporte ArteTours",
  headers = [],
  rows = [],
}) {
  const safeHeaders = Array.isArray(headers) && headers.length > 0 ? headers : ["Dato"];
  const safeRows = Array.isArray(rows) ? rows : [];
  const colCount = safeHeaders.length;
  const mergeAcrossAttr = colCount > 1 ? ` ss:MergeAcross="${colCount - 1}"` : "";

  // Calcular ancho óptimo por columna según el texto más largo
  const colWidths = safeHeaders.map((header, colIdx) => {
    let maxLen = String(header ?? "").length;
    for (const row of safeRows) {
      const val = normalizeCellValue(Array.isArray(row) ? row[colIdx] : "");
      const displayLen =
        typeof val === "number"
          ? (isCurrencyHeader(header) ? `$ ${val.toLocaleString("es-CO")}` : String(val)).length
          : String(val || "—").length;
      if (displayLen > maxLen) maxLen = displayLen;
    }
    const widthPx = Math.min(280, Math.max(78, Math.round(maxLen * 7.2 + 24)));
    return widthPx;
  });

  const columnsXml = colWidths
    .map((w) => `      <Column ss:AutoFitWidth="0" ss:Width="${w}"/>`)
    .join("\n");

  const headerCellsXml = safeHeaders
    .map(
      (h) =>
        `        <Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`
    )
    .join("\n");

  const dataRowsXml =
    safeRows.length === 0
      ? `      <Row ss:Height="22">
        <Cell${mergeAcrossAttr} ss:StyleID="EmptyRow"><Data ss:Type="String">No hay registros para exportar con los filtros actuales.</Data></Cell>
      </Row>`
      : safeRows
          .map((row, rowIdx) => {
            const isAlt = rowIdx % 2 === 1;
            const cells = safeHeaders
              .map((header, colIdx) => {
                const val = normalizeCellValue(Array.isArray(row) ? row[colIdx] : "");
                if (typeof val === "number" && Number.isFinite(val)) {
                  const currency = isCurrencyHeader(header);
                  const styleId = currency
                    ? isAlt
                      ? "CurrencyAlt"
                      : "Currency"
                    : INTEGER_HEADER_REGEX.test(String(header))
                      ? isAlt
                        ? "NumberCenterAlt"
                        : "NumberCenter"
                      : isAlt
                        ? "NumberAlt"
                        : "Number";
                  return `        <Cell ss:StyleID="${styleId}"><Data ss:Type="Number">${val}</Data></Cell>`;
                }
                const text = val === "" ? "—" : String(val);
                const styleId = isAlt ? "TextAlt" : "Text";
                return `        <Cell ss:StyleID="${styleId}"><Data ss:Type="String">${escapeXml(text)}</Data></Cell>`;
              })
              .join("\n");
            return `      <Row ss:AutoFitHeight="1" ss:Height="21">\n${cells}\n      </Row>`;
          })
          .join("\n");

  const generatedAt = formatDateTimeStamp();
  const safeSheet = escapeXml(sanitizeSheetName(sheetName));
  const safeTitle = escapeXml(`ArteTours Medellín — ${title}`);
  const safeSubtitle = escapeXml(
    `Generado el ${generatedAt}   |   Total de registros: ${safeRows.length}`
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:html="http://www.w3.org/TR/REC-html40">
  <DocumentProperties xmlns="urn:schemas-microsoft-com:office:office">
    <Author>ArteTours Medellín</Author>
    <Created>${new Date().toISOString()}</Created>
  </DocumentProperties>
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Alignment ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#1E293B"/>
    </Style>
    <Style ss:ID="TitleBanner">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:Indent="1"/>
      <Font ss:FontName="Calibri" ss:Size="13" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#1E293B" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="SubtitleBanner">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:Indent="1"/>
      <Font ss:FontName="Calibri" ss:Size="9.5" ss:Italic="1" ss:Color="#9A3412"/>
      <Interior ss:Color="#FFF7ED" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#FDBA74"/>
      </Borders>
    </Style>
    <Style ss:ID="Header">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="Calibri" ss:Size="10.5" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#EA580C" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#C2410C"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#9A3412"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#FB923C"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#FB923C"/>
      </Borders>
    </Style>
    <Style ss:ID="Text">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#1E293B"/>
      <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="TextAlt">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#1E293B"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="Number">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#0F172A"/>
      <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="#,##0.##"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="NumberAlt">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#0F172A"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="#,##0.##"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="NumberCenter">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#0F172A"/>
      <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="#,##0"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="NumberCenterAlt">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#0F172A"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="#,##0"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="Currency">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#0F172A"/>
      <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="&quot;$&quot;#,##0"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="CurrencyAlt">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#0F172A"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="&quot;$&quot;#,##0"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="EmptyRow">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Italic="1" ss:Color="#64748B"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="Footer">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:Indent="1"/>
      <Font ss:FontName="Calibri" ss:Size="9.5" ss:Bold="1" ss:Color="#334155"/>
      <Interior ss:Color="#F1F5F9" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1.5" ss:Color="#94A3B8"/>
      </Borders>
    </Style>
  </Styles>
  <Worksheet ss:Name="${safeSheet}">
    <Table ss:ExpandedColumnCount="${colCount}" ss:ExpandedRowCount="${Math.max(1, safeRows.length) + 5}" x:FullColumns="1" x:FullRows="1">
${columnsXml}
      <Row ss:Height="30">
        <Cell${mergeAcrossAttr} ss:StyleID="TitleBanner"><Data ss:Type="String">${safeTitle}</Data></Cell>
      </Row>
      <Row ss:Height="20">
        <Cell${mergeAcrossAttr} ss:StyleID="SubtitleBanner"><Data ss:Type="String">${safeSubtitle}</Data></Cell>
      </Row>
      <Row ss:Height="8"/>
      <Row ss:Height="25">
${headerCellsXml}
      </Row>
${dataRowsXml}
      <Row ss:Height="22">
        <Cell${mergeAcrossAttr} ss:StyleID="Footer"><Data ss:Type="String">Total de registros exportados: ${safeRows.length}</Data></Cell>
      </Row>
    </Table>
    <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
      <FreezePanes/>
      <FrozenNoSplit/>
      <SplitHorizontal>4</SplitHorizontal>
      <TopRowBottomPane>4</TopRowBottomPane>
      <ActivePane>2</ActivePane>
      <ProtectObjects>False</ProtectObjects>
      <ProtectScenarios>False</ProtectScenarios>
    </WorksheetOptions>
  </Worksheet>
</Workbook>`;

  const blob = new Blob(["\uFEFF", xml], {
    type: "application/vnd.ms-excel;charset=utf-8;",
  });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}-${formatDateStamp()}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}
