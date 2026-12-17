CREATE TABLE "google_accounts" (
	"subject" text PRIMARY KEY NOT NULL,
	"email" text,
	"refresh" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "google_events" (
	"subject" text NOT NULL,
	"calendar" text NOT NULL,
	"id" text NOT NULL,
	"event" jsonb NOT NULL,
	CONSTRAINT "google_events_subject_calendar_id_pk" PRIMARY KEY("subject","calendar","id")
);
--> statement-breakpoint
CREATE TABLE "google_sessions" (
	"digest" text PRIMARY KEY NOT NULL,
	"subject" text NOT NULL,
	"expires" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "google_watches" (
	"id" text PRIMARY KEY NOT NULL,
	"subject" text NOT NULL,
	"calendar" text NOT NULL,
	"name" text NOT NULL,
	"resource" text NOT NULL,
	"expires" timestamp with time zone NOT NULL,
	"cursor" text,
	"windowStart" text NOT NULL,
	"windowEnd" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "google_events" ADD CONSTRAINT "google_events_subject_google_accounts_subject_fk" FOREIGN KEY ("subject") REFERENCES "public"."google_accounts"("subject") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "google_sessions" ADD CONSTRAINT "google_sessions_subject_google_accounts_subject_fk" FOREIGN KEY ("subject") REFERENCES "public"."google_accounts"("subject") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "google_watches" ADD CONSTRAINT "google_watches_subject_google_accounts_subject_fk" FOREIGN KEY ("subject") REFERENCES "public"."google_accounts"("subject") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "watch_owner" ON "google_watches" USING btree ("subject","calendar");