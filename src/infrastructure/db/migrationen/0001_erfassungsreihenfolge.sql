CREATE SEQUENCE "public"."laufnummer_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
ALTER TABLE "eltern_kind" ADD COLUMN "laufnummer" bigint NOT NULL;--> statement-breakpoint
ALTER TABLE "ereignis" ADD COLUMN "laufnummer" bigint NOT NULL;--> statement-breakpoint
ALTER TABLE "partnerschaft" ADD COLUMN "laufnummer" bigint NOT NULL;--> statement-breakpoint
ALTER TABLE "person" ADD COLUMN "laufnummer" bigint NOT NULL;