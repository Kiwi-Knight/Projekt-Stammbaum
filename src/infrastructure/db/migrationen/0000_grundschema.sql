CREATE TABLE "eltern_kind" (
	"id" uuid PRIMARY KEY NOT NULL,
	"elternteil_id" uuid NOT NULL,
	"kind_id" uuid NOT NULL,
	"typ" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ereignis" (
	"id" uuid PRIMARY KEY NOT NULL,
	"typ" text NOT NULL,
	"partnerschaft_id" uuid NOT NULL,
	"datum" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "partnerschaft" (
	"id" uuid PRIMARY KEY NOT NULL,
	"person_1_id" uuid NOT NULL,
	"person_2_id" uuid NOT NULL,
	"art" text NOT NULL,
	"status" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "person" (
	"id" uuid PRIMARY KEY NOT NULL,
	"vorname" text,
	"nachname" text,
	"geburtsname" text,
	"geschlecht" text,
	"geburtsdatum" jsonb NOT NULL,
	"geburtsort" text,
	"sterbedatum" jsonb NOT NULL,
	"sterbeort" text,
	"begraebnisort" text,
	"beruf" text,
	"notizen" text,
	"lebend" text NOT NULL,
	"archiviert" boolean NOT NULL
);
--> statement-breakpoint
ALTER TABLE "eltern_kind" ADD CONSTRAINT "eltern_kind_elternteil_id_person_id_fk" FOREIGN KEY ("elternteil_id") REFERENCES "public"."person"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eltern_kind" ADD CONSTRAINT "eltern_kind_kind_id_person_id_fk" FOREIGN KEY ("kind_id") REFERENCES "public"."person"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ereignis" ADD CONSTRAINT "ereignis_partnerschaft_id_partnerschaft_id_fk" FOREIGN KEY ("partnerschaft_id") REFERENCES "public"."partnerschaft"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partnerschaft" ADD CONSTRAINT "partnerschaft_person_1_id_person_id_fk" FOREIGN KEY ("person_1_id") REFERENCES "public"."person"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partnerschaft" ADD CONSTRAINT "partnerschaft_person_2_id_person_id_fk" FOREIGN KEY ("person_2_id") REFERENCES "public"."person"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "eltern_kind_elternteil_id_idx" ON "eltern_kind" USING btree ("elternteil_id");--> statement-breakpoint
CREATE INDEX "eltern_kind_kind_id_idx" ON "eltern_kind" USING btree ("kind_id");--> statement-breakpoint
CREATE INDEX "ereignis_partnerschaft_id_idx" ON "ereignis" USING btree ("partnerschaft_id");--> statement-breakpoint
CREATE INDEX "partnerschaft_person_1_id_idx" ON "partnerschaft" USING btree ("person_1_id");--> statement-breakpoint
CREATE INDEX "partnerschaft_person_2_id_idx" ON "partnerschaft" USING btree ("person_2_id");