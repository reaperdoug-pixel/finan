ALTER TABLE "convite" ADD COLUMN "aberto_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "convite" ADD COLUMN "ultima_abertura_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "convite" ADD COLUMN "aberturas" integer DEFAULT 0 NOT NULL;