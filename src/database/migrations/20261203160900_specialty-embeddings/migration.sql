CREATE TABLE "specialty_embeddings" (
	"specialty_id" uuid PRIMARY KEY,
	"model" text NOT NULL,
	"dimensions" integer NOT NULL,
	"content_hash" text NOT NULL,
	"embedding" vector(768) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "specialty_embeddings" ADD CONSTRAINT "specialty_embeddings_specialty_id_specialties_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE CASCADE;