// Exportação de gráficos do dashboard para PDF, seguindo a identidade visual
// do app (navy #0d2077). Roda 100% no cliente: captura o DOM do gráfico com
// html-to-image, gera um PDF com jspdf e, abaixo de cada gráfico, uma tabela
// de valores com jspdf-autotable. Imagens altas são paginadas (fatiadas) para
// não estourar a página.
// jspdf, jspdf-autotable e html-to-image são carregados sob demanda (dynamic
// import dentro de generateChartsPdf) para não pesar o bundle inicial do
// dashboard — só baixam no primeiro clique de "Exportar PDF".

// Cor primária do tema (--primary: 229 80% 26% ≈ #0d2077).
const NAVY: [number, number, number] = [13, 32, 119];
const MUTED: [number, number, number] = [100, 116, 139];

export interface PdfTable {
  head: string[];
  rows: Array<Array<string | number>>;
  foot?: Array<string | number>;
  /** Alinhamento por coluna; a 1ª coluna costuma ser "left", as demais "right". */
  align?: Array<"left" | "right" | "center">;
}

export interface PdfChartSection {
  /** Nó do DOM a capturar (o card do gráfico, com rótulos e legendas). */
  node: HTMLElement | null;
  /** Título opcional acima do gráfico (cards com header próprio dispensam). */
  title?: string;
  table?: PdfTable;
}

export interface GenerateChartsPdfOptions {
  fileName: string;
  reportTitle: string;
  subtitle?: string;
  /** Logo da marca em PNG/SVG (URL pública ou data URI). */
  logoSrc?: string;
  sections: PdfChartSection[];
}

const PAGE = { w: 210, h: 297 }; // A4 retrato, mm
// Margens próximas do mínimo imprimível para aproveitar a página.
const MARGIN = { x: 8, top: 8, bottom: 11 };
const CONTENT_W = PAGE.w - MARGIN.x * 2;

export function formatBRL(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Carrega uma imagem (inclusive SVG) e devolve { dataUrl PNG, larguraPx, alturaPx }.
async function loadAsPng(
  src: string,
  targetW = 512,
): Promise<{ dataUrl: string; w: number; h: number }> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error(`Falha ao carregar imagem: ${src}`));
    img.src = src;
  });
  const ratio = img.naturalHeight / img.naturalWidth || 1;
  const w = targetW;
  const h = Math.round(targetW * ratio);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D indisponível");
  ctx.drawImage(img, 0, 0, w, h);
  return { dataUrl: canvas.toDataURL("image/png"), w, h };
}

// Dimensões em pixels de um data URL de imagem.
function imageSize(dataUrl: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => reject(new Error("Falha ao medir imagem capturada"));
    img.src = dataUrl;
  });
}

export async function generateChartsPdf(
  opts: GenerateChartsPdfOptions,
): Promise<void> {
  const [{ toJpeg }, { jsPDF }, { default: autoTable }] = await Promise.all([
    import("html-to-image"),
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });

  // ---- Cabeçalho da marca (página 1) ----
  let y = MARGIN.top;
  // A logo da marca já traz o wordmark "COMSEFAZ" — usamos ela sozinha.
  let logoDrawn = false;
  if (opts.logoSrc) {
    try {
      const logo = await loadAsPng(opts.logoSrc, 700);
      const logoH = 13; // mm
      const logoW = (logo.w / logo.h) * logoH;
      doc.addImage(logo.dataUrl, "PNG", MARGIN.x, y, logoW, logoH);
      logoDrawn = true;
    } catch {
      // cai no fallback textual abaixo
    }
  }
  if (!logoDrawn) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.setTextColor(...NAVY);
    doc.text("COMSEFAZ", MARGIN.x, y + 8.5);
  }

  // Título do relatório + data (à direita).
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...NAVY);
  doc.text(opts.reportTitle, PAGE.w - MARGIN.x, y + 5, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  const emitido = `Emitido em ${new Date().toLocaleString("pt-BR")}`;
  doc.text(
    opts.subtitle ? `${opts.subtitle}  ·  ${emitido}` : emitido,
    PAGE.w - MARGIN.x,
    y + 10,
    { align: "right" },
  );

  y += 16;
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.6);
  doc.line(MARGIN.x, y, PAGE.w - MARGIN.x, y);
  y += 8;

  // ---- Seções em FLUXO. Conteúdo pequeno preenche a página; gráfico grande
  // encolhe para caber (nunca é fatiado) e "desce" só quando sobra pouco. ----
  const fullContentH = PAGE.h - MARGIN.top - MARGIN.bottom;

  for (let i = 0; i < opts.sections.length; i++) {
    const section = opts.sections[i];
    if (!section.node) continue;

    // Captura do gráfico. JPEG @1.5x mantém boa nitidez e gera arquivos muito
    // menores que PNG @2x (gráficos têm áreas de cor chapada).
    let dataUrl: string;
    try {
      dataUrl = await toJpeg(section.node, {
        quality: 0.9,
        pixelRatio: 1.5,
        backgroundColor: "#ffffff",
        cacheBust: true,
        // Elementos marcados com data-pdf-hide não entram na captura
        // (ex.: a barra de abas Pizza/Barras/Resumo dos grupos de despesa).
        filter: (node) =>
          !(node instanceof HTMLElement && node.hasAttribute("data-pdf-hide")),
      });
    } catch {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(10);
      doc.setTextColor(...MUTED);
      doc.text("(não foi possível capturar este gráfico)", MARGIN.x, y + 4);
      continue;
    }

    const { w: pxW, h: pxH } = await imageSize(dataUrl);
    const ratio = pxH / pxW;
    const titleH = section.title ? 8 : 0;

    // Altura natural (largura cheia), limitada a UMA página.
    let imgH = Math.min(CONTENT_W * ratio, fullContentH - titleH);

    // Cabe no restante da página atual?
    const availNow = PAGE.h - MARGIN.bottom - y;
    if (titleH + imgH > availNow) {
      const usable = availNow - titleH;
      if (usable >= fullContentH * 0.5) {
        // Ainda há bastante espaço: encolhe o gráfico p/ preencher o restante.
        imgH = usable;
      } else {
        // Sobra pouco: abre nova página (mantém o tamanho de 1 página).
        doc.addPage();
        y = MARGIN.top;
        imgH = Math.min(CONTENT_W * ratio, fullContentH - titleH);
      }
    }
    const imgW = imgH / ratio;

    // Título (opcional).
    if (section.title) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(...NAVY);
      doc.text(section.title, MARGIN.x, y + 5);
      y += titleH;
    }

    const imgX = MARGIN.x + (CONTENT_W - imgW) / 2; // centraliza
    doc.addImage(dataUrl, "JPEG", imgX, y, imgW, imgH);
    y += imgH + 4;

    // Tabela abaixo do gráfico. Se não couber o começo dela, joga inteira p/ baixo.
    if (section.table) {
      const t = section.table;
      const MIN_TABELA = 18; // mm mínimos p/ cabeçalho + primeiras linhas
      if (PAGE.h - MARGIN.bottom - y < MIN_TABELA) {
        doc.addPage();
        y = MARGIN.top;
      }
      autoTable(doc, {
        startY: y,
        head: [t.head],
        body: t.rows.map((r) => r.map((c) => String(c))),
        foot: t.foot ? [t.foot.map((c) => String(c))] : undefined,
        margin: { left: MARGIN.x, right: MARGIN.x, bottom: MARGIN.bottom },
        theme: "grid",
        styles: { fontSize: 7, cellPadding: 1.4, overflow: "linebreak" },
        headStyles: {
          fillColor: NAVY,
          textColor: 255,
          fontStyle: "bold",
          fontSize: 7,
        },
        footStyles: {
          fillColor: [226, 232, 240],
          textColor: NAVY,
          fontStyle: "bold",
        },
        alternateRowStyles: { fillColor: [246, 248, 252] },
        columnStyles: (t.align || []).reduce(
          (acc, halign, idx) => {
            acc[idx] = { halign };
            return acc;
          },
          {} as Record<number, { halign: "left" | "right" | "center" }>,
        ),
      });
      // @ts-expect-error lastAutoTable é injetado pelo plugin
      y = (doc.lastAutoTable?.finalY ?? y) + 6;
    }
  }

  // ---- Rodapé com paginação em todas as páginas ----
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(
      `Página ${p} de ${total}`,
      PAGE.w - MARGIN.x,
      PAGE.h - 8,
      { align: "right" },
    );
    doc.text("Comsefaz · Dashboard Financeiro", MARGIN.x, PAGE.h - 8);
  }

  doc.save(opts.fileName);
}
