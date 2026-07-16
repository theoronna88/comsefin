"use client";

import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/app/_components/ui/button";
import {
  generateChartsPdf,
  type PdfChartSection,
} from "@/app/_lib/pdf-export";

interface ExportPdfButtonProps {
  /** Habilita só quando houver dados carregados. */
  disabled?: boolean;
  /** Construído no clique (lê os refs atuais dos gráficos). */
  buildSections: () => PdfChartSection[];
  fileName: string;
  reportTitle: string;
  subtitle?: string;
  logoSrc?: string;
  label?: string;
}

export function ExportPdfButton({
  disabled,
  buildSections,
  fileName,
  reportTitle,
  subtitle,
  logoSrc = "/comsefaz-logo.svg",
  label = "Exportar PDF",
}: ExportPdfButtonProps) {
  const [generating, setGenerating] = useState(false);

  const handleClick = async () => {
    const sections = buildSections().filter((s) => s.node);
    if (sections.length === 0) {
      toast.error("Nenhum gráfico disponível para exportar.");
      return;
    }
    setGenerating(true);
    try {
      await generateChartsPdf({
        fileName,
        reportTitle,
        subtitle,
        logoSrc,
        sections,
      });
      toast.success("PDF gerado com sucesso.");
    } catch (err) {
      console.error("Erro ao gerar PDF:", err);
      toast.error("Não foi possível gerar o PDF.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleClick}
      disabled={disabled || generating}
      className="border-primary/40 text-primary hover:bg-primary/5"
    >
      {generating ? (
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      ) : (
        <FileDown className="mr-2 h-4 w-4" />
      )}
      {generating ? "Gerando..." : label}
    </Button>
  );
}
