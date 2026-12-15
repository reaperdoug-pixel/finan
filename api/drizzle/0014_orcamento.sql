CREATE TABLE "orcamento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"inativado_em" timestamp with time zone,
	"inativado_por" uuid,
	"criado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"titular_id" uuid NOT NULL,
	"categoria_id" uuid NOT NULL,
	"valor_padrao" integer NOT NULL,
	"ajustes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "orcamento_ativo_coerente" CHECK ((ativo AND inativado_em IS NULL) OR (NOT ativo AND inativado_em IS NOT NULL)),
	CONSTRAINT "orcamento_valor_padrao_positivo" CHECK (valor_padrao > 0),
	CONSTRAINT "orcamento_ajustes_objeto" CHECK (jsonb_typeof(ajustes) = 'object')
);
--> statement-breakpoint
ALTER TABLE "orcamento" ADD CONSTRAINT "orcamento_titular_id_titular_id_fk" FOREIGN KEY ("titular_id") REFERENCES "public"."titular"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orcamento" ADD CONSTRAINT "orcamento_categoria_mesmo_titular_fk" FOREIGN KEY ("titular_id","categoria_id") REFERENCES "public"."categoria"("titular_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "orcamento_categoria_ativo_unico" ON "orcamento" USING btree ("titular_id","categoria_id") WHERE "orcamento"."ativo";--> statement-breakpoint
CREATE INDEX "orcamento_titular_idx" ON "orcamento" USING btree ("titular_id");