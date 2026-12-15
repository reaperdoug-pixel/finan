CREATE TYPE "public"."frequencia_recorrencia" AS ENUM('mensal', 'anual');--> statement-breakpoint
ALTER TYPE "public"."origem_lancamento" ADD VALUE 'recorrencia';--> statement-breakpoint
ALTER TYPE "public"."origem_lancamento" ADD VALUE 'media';--> statement-breakpoint
ALTER TYPE "public"."origem_lancamento" ADD VALUE 'parcela';--> statement-breakpoint
CREATE TABLE "recorrencia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"inativado_em" timestamp with time zone,
	"inativado_por" uuid,
	"criado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"titular_id" uuid NOT NULL,
	"categoria_id" uuid NOT NULL,
	"conta_id" uuid NOT NULL,
	"contato_id" uuid,
	"valor" integer NOT NULL,
	"descricao" text NOT NULL,
	"observacao" text,
	"natureza" "natureza" NOT NULL,
	"frequencia" "frequencia_recorrencia" NOT NULL,
	"inicio" date NOT NULL,
	"fim" date,
	CONSTRAINT "recorrencia_ativo_coerente" CHECK ((ativo AND inativado_em IS NULL) OR (NOT ativo AND inativado_em IS NOT NULL)),
	CONSTRAINT "recorrencia_valor_positivo" CHECK (valor > 0),
	CONSTRAINT "recorrencia_periodo_valido" CHECK (fim IS NULL OR fim >= inicio)
);
--> statement-breakpoint
CREATE TABLE "transferencia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"inativado_em" timestamp with time zone,
	"inativado_por" uuid,
	"criado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"titular_id" uuid NOT NULL,
	"conta_origem_id" uuid NOT NULL,
	"conta_destino_id" uuid NOT NULL,
	"valor" integer NOT NULL,
	"data" date NOT NULL,
	"descricao" text NOT NULL,
	"observacao" text,
	CONSTRAINT "transferencia_ativo_coerente" CHECK ((ativo AND inativado_em IS NULL) OR (NOT ativo AND inativado_em IS NOT NULL)),
	CONSTRAINT "transferencia_valor_positivo" CHECK (valor > 0),
	CONSTRAINT "transferencia_contas_diferentes" CHECK (conta_origem_id <> conta_destino_id)
);
--> statement-breakpoint
ALTER TABLE "lancamento" ADD COLUMN "recorrencia_id" uuid;--> statement-breakpoint
ALTER TABLE "lancamento" ADD COLUMN "grupo_parcela_id" uuid;--> statement-breakpoint
ALTER TABLE "lancamento" ADD COLUMN "numero_parcela" integer;--> statement-breakpoint
ALTER TABLE "lancamento" ADD COLUMN "total_parcelas" integer;--> statement-breakpoint
ALTER TABLE "recorrencia" ADD CONSTRAINT "recorrencia_titular_id_titular_id_fk" FOREIGN KEY ("titular_id") REFERENCES "public"."titular"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recorrencia" ADD CONSTRAINT "recorrencia_categoria_mesmo_titular_fk" FOREIGN KEY ("titular_id","categoria_id") REFERENCES "public"."categoria"("titular_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recorrencia" ADD CONSTRAINT "recorrencia_conta_mesmo_titular_fk" FOREIGN KEY ("titular_id","conta_id") REFERENCES "public"."conta"("titular_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recorrencia" ADD CONSTRAINT "recorrencia_contato_mesmo_titular_fk" FOREIGN KEY ("titular_id","contato_id") REFERENCES "public"."contato"("titular_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transferencia" ADD CONSTRAINT "transferencia_titular_id_titular_id_fk" FOREIGN KEY ("titular_id") REFERENCES "public"."titular"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transferencia" ADD CONSTRAINT "transferencia_origem_mesmo_titular_fk" FOREIGN KEY ("titular_id","conta_origem_id") REFERENCES "public"."conta"("titular_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transferencia" ADD CONSTRAINT "transferencia_destino_mesmo_titular_fk" FOREIGN KEY ("titular_id","conta_destino_id") REFERENCES "public"."conta"("titular_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "recorrencia_titular_id_unico" ON "recorrencia" USING btree ("titular_id","id");--> statement-breakpoint
CREATE INDEX "recorrencia_titular_idx" ON "recorrencia" USING btree ("titular_id");--> statement-breakpoint
CREATE UNIQUE INDEX "transferencia_titular_id_unico" ON "transferencia" USING btree ("titular_id","id");--> statement-breakpoint
CREATE INDEX "transferencia_titular_data_idx" ON "transferencia" USING btree ("titular_id","data");--> statement-breakpoint
CREATE INDEX "transferencia_origem_idx" ON "transferencia" USING btree ("conta_origem_id","ativo");--> statement-breakpoint
CREATE INDEX "transferencia_destino_idx" ON "transferencia" USING btree ("conta_destino_id","ativo");--> statement-breakpoint
ALTER TABLE "lancamento" ADD CONSTRAINT "lancamento_recorrencia_mesmo_titular_fk" FOREIGN KEY ("titular_id","recorrencia_id") REFERENCES "public"."recorrencia"("titular_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "lancamento_grupo_parcela_numero_unico" ON "lancamento" USING btree ("grupo_parcela_id","numero_parcela") WHERE "lancamento"."grupo_parcela_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "lancamento_recorrencia_idx" ON "lancamento" USING btree ("recorrencia_id","ativo");--> statement-breakpoint
CREATE INDEX "lancamento_grupo_parcela_idx" ON "lancamento" USING btree ("grupo_parcela_id");--> statement-breakpoint
ALTER TABLE "lancamento" ADD CONSTRAINT "lancamento_parcela_coerente" CHECK ((grupo_parcela_id IS NULL AND numero_parcela IS NULL AND total_parcelas IS NULL) OR (grupo_parcela_id IS NOT NULL AND numero_parcela IS NOT NULL AND total_parcelas IS NOT NULL AND total_parcelas >= 2 AND numero_parcela BETWEEN 1 AND total_parcelas));