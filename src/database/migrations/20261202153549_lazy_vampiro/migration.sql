CREATE TYPE "appointment_status" AS ENUM('CONFIRMED', 'COMPLETED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "user_role" AS ENUM('PATIENT', 'DOCTOR', 'ADMIN');--> statement-breakpoint
CREATE TABLE "appointments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"patient_id" uuid NOT NULL,
	"doctor_profile_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"status" "appointment_status" DEFAULT 'CONFIRMED'::"appointment_status" NOT NULL,
	"patient_note" varchar(500),
	"cancelled_at" timestamp with time zone,
	"confirmation_email_sent_at" timestamp with time zone,
	"reminder_sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appointments_slot_grid_ck" CHECK ("starts_at" = date_bin('30 minutes', "starts_at", timestamptz '2000-01-01 00:00:00+00')),
	CONSTRAINT "appointments_duration_ck" CHECK ("ends_at" = "starts_at" + interval '30 minutes')
);
--> statement-breakpoint
CREATE TABLE "availability_exceptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"doctor_profile_id" uuid NOT NULL,
	"date" date NOT NULL,
	"start_time" time,
	"end_time" time,
	"reason" text NOT NULL,
	CONSTRAINT "availability_exceptions_window_ck" CHECK (("start_time" is null and "end_time" is null) or ("start_time" is not null and "end_time" is not null and "start_time" < "end_time"))
);
--> statement-breakpoint
CREATE TABLE "availability_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"doctor_profile_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	CONSTRAINT "availability_rules_weekday_ck" CHECK ("weekday" between 1 and 7),
	CONSTRAINT "availability_rules_window_ck" CHECK ("start_time" < "end_time" and "start_time" >= '06:00' and "end_time" <= '22:00'),
	CONSTRAINT "availability_rules_grid_ck" CHECK (extract(minute from "start_time") in (0, 30) and extract(second from "start_time") = 0 and extract(minute from "end_time") in (0, 30) and extract(second from "end_time") = 0)
);
--> statement-breakpoint
CREATE TABLE "clinics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"address" text NOT NULL,
	"postal_code" text NOT NULL,
	"city" text NOT NULL,
	"phone" text NOT NULL,
	"image_url" text,
	"image_public_id" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "doctor_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL UNIQUE,
	"specialty_id" uuid NOT NULL,
	"clinic_id" uuid NOT NULL,
	"bio" text,
	"years_of_experience" integer DEFAULT 0 NOT NULL,
	"languages" text[] DEFAULT '{}'::text[] NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "doctor_profiles_experience_ck" CHECK ("years_of_experience" >= 0)
);
--> statement-breakpoint
CREATE TABLE "refresh_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"family_id" uuid NOT NULL,
	"token_hash" text NOT NULL UNIQUE,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "specialties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"slug" text NOT NULL UNIQUE,
	"description" text NOT NULL,
	"synonyms" text[] DEFAULT '{}'::text[] NOT NULL,
	"image_url" text,
	"image_public_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"email" text NOT NULL UNIQUE,
	"password_hash" text,
	"role" "user_role" NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"phone" text,
	"city" text,
	"image_url" text,
	"image_public_id" text,
	"email_verified_at" timestamp with time zone,
	"google_id" text UNIQUE,
	"banned_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_lowercase_ck" CHECK ("email" = lower("email"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "appointments_doctor_slot_active_uq" ON "appointments" ("doctor_profile_id","starts_at") WHERE "status" <> 'CANCELLED';--> statement-breakpoint
CREATE UNIQUE INDEX "appointments_patient_slot_active_uq" ON "appointments" ("patient_id","starts_at") WHERE "status" <> 'CANCELLED';--> statement-breakpoint
CREATE INDEX "appointments_patient_starts_idx" ON "appointments" ("patient_id","starts_at");--> statement-breakpoint
CREATE INDEX "appointments_doctor_starts_idx" ON "appointments" ("doctor_profile_id","starts_at");--> statement-breakpoint
CREATE INDEX "appointments_starts_idx" ON "appointments" ("starts_at");--> statement-breakpoint
CREATE INDEX "appointments_completion_sweep_idx" ON "appointments" ("ends_at") WHERE "status" = 'CONFIRMED';--> statement-breakpoint
CREATE INDEX "appointments_reminder_sweep_idx" ON "appointments" ("starts_at") WHERE "status" = 'CONFIRMED' and "reminder_sent_at" is null;--> statement-breakpoint
CREATE INDEX "appointments_confirmation_sweep_idx" ON "appointments" ("created_at") WHERE "status" = 'CONFIRMED' and "confirmation_email_sent_at" is null;--> statement-breakpoint
CREATE INDEX "availability_exceptions_doctor_date_idx" ON "availability_exceptions" ("doctor_profile_id","date");--> statement-breakpoint
CREATE INDEX "availability_rules_doctor_weekday_idx" ON "availability_rules" ("doctor_profile_id","weekday");--> statement-breakpoint
CREATE INDEX "doctor_profiles_specialty_id_idx" ON "doctor_profiles" ("specialty_id");--> statement-breakpoint
CREATE INDEX "doctor_profiles_clinic_id_idx" ON "doctor_profiles" ("clinic_id");--> statement-breakpoint
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens" ("user_id");--> statement-breakpoint
CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens" ("family_id");--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_patient_id_users_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "users"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_doctor_profile_id_doctor_profiles_id_fkey" FOREIGN KEY ("doctor_profile_id") REFERENCES "doctor_profiles"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "availability_exceptions" ADD CONSTRAINT "availability_exceptions_94tFNwxwl5Ih_fkey" FOREIGN KEY ("doctor_profile_id") REFERENCES "doctor_profiles"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "availability_rules" ADD CONSTRAINT "availability_rules_doctor_profile_id_doctor_profiles_id_fkey" FOREIGN KEY ("doctor_profile_id") REFERENCES "doctor_profiles"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "doctor_profiles" ADD CONSTRAINT "doctor_profiles_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "doctor_profiles" ADD CONSTRAINT "doctor_profiles_specialty_id_specialties_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "doctor_profiles" ADD CONSTRAINT "doctor_profiles_clinic_id_clinics_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;