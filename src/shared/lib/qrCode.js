/**
 * Generador estándar ISO/IEC 18004 de códigos QR (Versiones 1–5, ECC Nivel L, modo Byte).
 * Sin dependencias externas: genera una matriz booleana real escaneable por cualquier cámara.
 */

const VERSION_SPECS = [
    { version: 1, size: 21, dataCodewords: 19, ecCodewords: 7, align: [] },
    { version: 2, size: 25, dataCodewords: 34, ecCodewords: 10, align: [6, 18] },
    { version: 3, size: 29, dataCodewords: 55, ecCodewords: 15, align: [6, 22] },
    { version: 4, size: 33, dataCodewords: 80, ecCodewords: 20, align: [6, 26] },
    { version: 5, size: 37, dataCodewords: 108, ecCodewords: 26, align: [6, 30] },
];

// Tablas GF(256) con polinomio primitivo x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
        GF_EXP[i] = x;
        GF_LOG[x] = i;
        x <<= 1;
        if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
        GF_EXP[i] = GF_EXP[i - 255];
    }
})();

function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
        const next = new Array(poly.length + 1).fill(0);
        const factor = GF_EXP[i];
        for (let j = 0; j < poly.length; j++) {
            next[j] ^= poly[j];
            next[j + 1] ^= gfMul(poly[j], factor);
        }
        poly = next;
    }
    return poly;
}

function rsComputeEcc(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const result = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i++) {
        const factor = data[i] ^ result[0];
        result.copyWithin(0, 1);
        result[ecCount - 1] = 0;
        for (let j = 0; j < ecCount; j++) {
            result[j] ^= gfMul(gen[j + 1], factor);
        }
    }
    return Array.from(result);
}

function computeFormatBits(maskPattern) {
    // ECC Nivel L = 0b01
    const data = (0b01 << 3) | (maskPattern & 0b111);
    let rem = data;
    for (let i = 0; i < 10; i++) {
        rem = (rem << 1) ^ (((rem >> 9) & 1) * 0x537);
    }
    return ((data << 10) | rem) ^ 0x5412;
}

function maskCondition(mask, r, c) {
    switch (mask) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
        case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
        default: return false;
    }
}

function computePenalty(matrix) {
    const size = matrix.length;
    let penalty = 0;
    // Regla 1: 5+ consecutivos en fila o columna
    for (let r = 0; r < size; r++) {
        let runColor = matrix[r][0];
        let runLen = 1;
        for (let c = 1; c < size; c++) {
            if (matrix[r][c] === runColor) {
                runLen++;
                if (runLen === 5) penalty += 3;
                else if (runLen > 5) penalty += 1;
            } else {
                runColor = matrix[r][c];
                runLen = 1;
            }
        }
    }
    for (let c = 0; c < size; c++) {
        let runColor = matrix[0][c];
        let runLen = 1;
        for (let r = 1; r < size; r++) {
            if (matrix[r][c] === runColor) {
                runLen++;
                if (runLen === 5) penalty += 3;
                else if (runLen > 5) penalty += 1;
            } else {
                runColor = matrix[r][c];
                runLen = 1;
            }
        }
    }
    // Regla 2: bloques 2x2
    for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
            const v = matrix[r][c];
            if (v === matrix[r][c + 1] && v === matrix[r + 1][c] && v === matrix[r + 1][c + 1]) {
                penalty += 3;
            }
        }
    }
    // Regla 4: balance de módulos oscuros
    let dark = 0;
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) if (matrix[r][c]) dark++;
    }
    const percent = (dark * 100) / (size * size);
    const k = Math.floor(Math.abs(percent - 50) / 5);
    penalty += k * 10;
    return penalty;
}

export function generateQrMatrix(text) {
    const encoder = new TextEncoder();
    const rawBytes = Array.from(encoder.encode(String(text ?? "")));
    const spec =
        VERSION_SPECS.find((s) => rawBytes.length + 2 <= s.dataCodewords) ??
        VERSION_SPECS[VERSION_SPECS.length - 1];
    const bytes = rawBytes.slice(0, spec.dataCodewords - 2);

    // 1. Construir flujo de bits: Modo Byte (0100) + longitud (8 bits) + datos + terminador + padding
    const bits = [];
    const pushBits = (val, len) => {
        for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);

    const maxDataBits = spec.dataCodewords * 8;
    const terminatorLen = Math.min(4, maxDataBits - bits.length);
    for (let i = 0; i < terminatorLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCodewords = [];
    for (let i = 0; i < bits.length; i += 8) {
        let byte = 0;
        for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
        dataCodewords.push(byte);
    }
    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (dataCodewords.length < spec.dataCodewords) {
        dataCodewords.push(padBytes[padIdx % 2]);
        padIdx++;
    }

    const ecc = rsComputeEcc(dataCodewords, spec.ecCodewords);
    const allCodewords = [...dataCodewords, ...ecc];
    const allBits = [];
    for (const cw of allCodewords) {
        for (let i = 7; i >= 0; i--) allBits.push((cw >> i) & 1);
    }

    // 2. Preparar matriz base y mapa de funciones
    const size = spec.size;
    const base = Array.from({ length: size }, () => new Array(size).fill(false));
    const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));

    const setFunc = (r, c, dark) => {
        if (r < 0 || c < 0 || r >= size || c >= size) return;
        base[r][c] = dark;
        isFunc[r][c] = true;
    };

    // Patrones de búsqueda (finders) + separadores
    const drawFinder = (row, col) => {
        for (let dr = -1; dr <= 7; dr++) {
            for (let dc = -1; dc <= 7; dc++) {
                const r = row + dr;
                const c = col + dc;
                if (r < 0 || c < 0 || r >= size || c >= size) continue;
                const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
                setFunc(r, c, dist !== 2 && dist !== 4);
            }
        }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Patrones de alineación
    if (spec.align.length >= 2) {
        const positions = spec.align;
        for (const r of positions) {
            for (const c of positions) {
                if (isFunc[r][c]) continue;
                for (let dr = -2; dr <= 2; dr++) {
                    for (let dc = -2; dc <= 2; dc++) {
                        setFunc(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
                    }
                }
            }
        }
    }

    // Patrones de sincronización (timing)
    for (let i = 8; i < size - 8; i++) {
        if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0);
        if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0);
    }

    // Módulo oscuro fijo + reservar área de formato
    setFunc(size - 8, 8, true);
    for (let i = 0; i <= 8; i++) {
        if (!isFunc[8][i]) setFunc(8, i, false);
        if (!isFunc[i][8]) setFunc(i, 8, false);
    }
    for (let i = size - 8; i < size; i++) {
        if (!isFunc[8][i]) setFunc(8, i, false);
        if (!isFunc[i][8]) setFunc(i, 8, false);
    }

    // 3. Colocar bits en zigzag
    let bitIdx = 0;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let step = 0; step < size; step++) {
            const r = upward ? size - 1 - step : step;
            for (let dx = 0; dx < 2; dx++) {
                const c = right - dx;
                if (!isFunc[r][c]) {
                    base[r][c] = bitIdx < allBits.length ? Boolean(allBits[bitIdx]) : false;
                    bitIdx++;
                }
            }
        }
        upward = !upward;
    }

    // 4. Elegir mejor máscara (0–7) y escribir bits de formato
    let bestMatrix = null;
    let bestPenalty = Infinity;
    for (let mask = 0; mask < 8; mask++) {
        const candidate = base.map((row, r) =>
            row.map((val, c) => (!isFunc[r][c] && maskCondition(mask, r, c) ? !val : val))
        );
        const fmt = computeFormatBits(mask);
        // Alrededor del finder superior izquierdo
        for (let i = 0; i <= 5; i++) candidate[8][i] = Boolean((fmt >> (14 - i)) & 1);
        candidate[8][7] = Boolean((fmt >> 8) & 1);
        candidate[8][8] = Boolean((fmt >> 7) & 1);
        candidate[7][8] = Boolean((fmt >> 6) & 1);
        for (let i = 0; i <= 5; i++) candidate[5 - i][8] = Boolean((fmt >> (5 - i)) & 1);
        // Esquina inferior izquierda y superior derecha
        for (let i = 0; i <= 7; i++) candidate[8][size - 1 - i] = Boolean((fmt >> i) & 1);
        for (let i = 0; i <= 6; i++) candidate[size - 1 - i][8] = Boolean((fmt >> (14 - i)) & 1);

        const penalty = computePenalty(candidate);
        if (penalty < bestPenalty) {
            bestPenalty = penalty;
            bestMatrix = candidate;
        }
    }

    return bestMatrix;
}

export function drawQrOnCanvas(ctx, text, x, y, drawSize, { fg = "#111827", bg = "#FFFFFF", quietZone = 2 } = {}) {
    const matrix = generateQrMatrix(text);
    const count = matrix.length;
    const totalModules = count + quietZone * 2;
    const moduleSize = drawSize / totalModules;

    ctx.fillStyle = bg;
    ctx.fillRect(x, y, drawSize, drawSize);
    ctx.fillStyle = fg;
    for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
            if (matrix[r][c]) {
                ctx.fillRect(
                    x + (c + quietZone) * moduleSize,
                    y + (r + quietZone) * moduleSize,
                    Math.ceil(moduleSize),
                    Math.ceil(moduleSize)
                );
            }
        }
    }
}
