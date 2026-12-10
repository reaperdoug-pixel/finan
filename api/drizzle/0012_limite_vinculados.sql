-- Decisão 40: limite de acessos (vinculados) que cada titular pode liberar. Só o admin define.
-- Nasce 0: o titular só convida depois que o admin liberar. Não vale para o titular do admin.
ALTER TABLE "titular" ADD COLUMN "limite_vinculados" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "titular" ADD CONSTRAINT "titular_limite_vinculados_faixa" CHECK (limite_vinculados BETWEEN 0 AND 1000);
