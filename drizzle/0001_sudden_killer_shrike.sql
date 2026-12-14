CREATE TABLE `saved_logins` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text,
	`title` text NOT NULL,
	`url` text NOT NULL,
	`origin` text NOT NULL,
	`username` text NOT NULL,
	`encrypted_password` text NOT NULL,
	`source_browser` text DEFAULT 'manual' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `workspaces` ADD `session_mode` text DEFAULT 'shared' NOT NULL;