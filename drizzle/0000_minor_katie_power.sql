CREATE TABLE "user_state" (
	"subject" text NOT NULL,
	"key" text NOT NULL,
	"value" text NOT NULL,
	"version" text NOT NULL,
	"revision" serial NOT NULL,
	CONSTRAINT "user_state_subject_key_pk" PRIMARY KEY("subject","key")
);
--> statement-breakpoint
CREATE INDEX "user_changes" ON "user_state" USING btree ("subject","revision");