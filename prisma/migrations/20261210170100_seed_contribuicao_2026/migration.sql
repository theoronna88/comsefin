-- Carga inicial do exercício 2026 a partir da planilha
-- "Contribuição de Representatividade 2026" (total pago: 6975000).
-- Idempotente: não faz nada se o exercício 2026 já existir.
DO $$
DECLARE ex_id TEXT := 'contrib-2026';
BEGIN
  IF EXISTS (SELECT 1 FROM "exercicios_contribuicao" WHERE "ano" = 2026) THEN
    RETURN;
  END IF;

  INSERT INTO "exercicios_contribuicao" ("id","ano","prazoIntegral","prazoParcelado","prazoFinal","acrescimoPercentual","updatedAt")
  VALUES (ex_id, 2026, '2026-04-30', '2026-10-31', '2026-12-31', 10, CURRENT_TIMESTAMP);

  INSERT INTO "cotas_contribuicao" ("id","uf","valor","exercicioId") VALUES
    ('contrib-2026-AC', 'AC', 168750, ex_id),
    ('contrib-2026-AM', 'AM', 225000, ex_id),
    ('contrib-2026-PA', 'PA', 281250, ex_id),
    ('contrib-2026-RR', 'RR', 168750, ex_id),
    ('contrib-2026-RO', 'RO', 168750, ex_id),
    ('contrib-2026-AP', 'AP', 168750, ex_id),
    ('contrib-2026-TO', 'TO', 168750, ex_id),
    ('contrib-2026-BA', 'BA', 393750, ex_id),
    ('contrib-2026-MA', 'MA', 225000, ex_id),
    ('contrib-2026-PI', 'PI', 168750, ex_id),
    ('contrib-2026-CE', 'CE', 281250, ex_id),
    ('contrib-2026-RN', 'RN', 225000, ex_id),
    ('contrib-2026-PB', 'PB', 225000, ex_id),
    ('contrib-2026-PE', 'PE', 337500, ex_id),
    ('contrib-2026-AL', 'AL', 168750, ex_id),
    ('contrib-2026-SE', 'SE', 168750, ex_id),
    ('contrib-2026-MT', 'MT', 225000, ex_id),
    ('contrib-2026-MS', 'MS', 225000, ex_id),
    ('contrib-2026-DF', 'DF', 225000, ex_id),
    ('contrib-2026-GO', 'GO', 337500, ex_id),
    ('contrib-2026-MG', 'MG', 562500, ex_id),
    ('contrib-2026-SP', 'SP', 675000, ex_id),
    ('contrib-2026-ES', 'ES', 281250, ex_id),
    ('contrib-2026-RJ', 'RJ', 450000, ex_id),
    ('contrib-2026-PR', 'PR', 450000, ex_id),
    ('contrib-2026-SC', 'SC', 393750, ex_id),
    ('contrib-2026-RS', 'RS', 450000, ex_id);

  INSERT INTO "pagamentos_contribuicao" ("id","valor","dataPagamento","observacao","cotaId") VALUES
    ('contrib-2026-AC-1', 168750, '2026-02-11', 'Importado da planilha', 'contrib-2026-AC'),
    ('contrib-2026-AM-1', 225000, '2026-03-03', 'Importado da planilha', 'contrib-2026-AM'),
    ('contrib-2026-RR-1', 168750, '2026-05-04', 'Importado da planilha', 'contrib-2026-RR'),
    ('contrib-2026-RO-1', 168750, '2026-05-04', 'Importado da planilha', 'contrib-2026-RO'),
    ('contrib-2026-AP-1', 168750, '2026-04-29', 'Importado da planilha', 'contrib-2026-AP'),
    ('contrib-2026-TO-1', 168750, '2026-03-03', 'Importado da planilha', 'contrib-2026-TO'),
    ('contrib-2026-BA-1', 393750, '2026-05-05', 'Importado da planilha', 'contrib-2026-BA'),
    ('contrib-2026-MA-1', 225000, '2026-03-11', 'Importado da planilha', 'contrib-2026-MA'),
    ('contrib-2026-PI-1', 168750, '2026-04-28', 'Importado da planilha', 'contrib-2026-PI'),
    ('contrib-2026-CE-1', 281250, '2026-04-30', 'Importado da planilha', 'contrib-2026-CE'),
    ('contrib-2026-PB-1', 225000, '2026-04-20', 'Importado da planilha', 'contrib-2026-PB'),
    ('contrib-2026-PE-1', 337500, '2026-04-09', 'Importado da planilha', 'contrib-2026-PE'),
    ('contrib-2026-AL-1', 168750, '2026-02-13', 'Importado da planilha', 'contrib-2026-AL'),
    ('contrib-2026-SE-1', 168750, '2026-02-23', 'Importado da planilha', 'contrib-2026-SE'),
    ('contrib-2026-MT-1', 225000, '2026-02-06', 'Importado da planilha', 'contrib-2026-MT'),
    ('contrib-2026-MS-1', 225000, '2026-02-02', 'Importado da planilha', 'contrib-2026-MS'),
    ('contrib-2026-DF-1', 225000, '2026-05-18', 'Importado da planilha', 'contrib-2026-DF'),
    ('contrib-2026-MG-1', 562500, '2026-04-29', 'Importado da planilha', 'contrib-2026-MG'),
    ('contrib-2026-SP-1', 675000, '2026-05-04', 'Importado da planilha', 'contrib-2026-SP'),
    ('contrib-2026-ES-1', 281250, '2026-04-30', 'Importado da planilha', 'contrib-2026-ES'),
    ('contrib-2026-RJ-1', 450000, '2026-04-30', 'Importado da planilha', 'contrib-2026-RJ'),
    ('contrib-2026-PR-1', 450000, '2026-04-07', 'Importado da planilha', 'contrib-2026-PR'),
    ('contrib-2026-SC-1', 393750, '2026-03-20', 'Importado da planilha', 'contrib-2026-SC'),
    ('contrib-2026-RS-1', 450000, '2026-04-30', 'Importado da planilha', 'contrib-2026-RS');
END $$;
