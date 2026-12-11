CREATE TABLE `connection` (
	`id` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`digest` text NOT NULL,
	`revoked` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `connection_digest_unique` ON `connection` (`digest`);--> statement-breakpoint
CREATE TABLE `request` (
	`reference` text PRIMARY KEY NOT NULL,
	`connectionId` text NOT NULL,
	`retryReference` text NOT NULL,
	`title` text NOT NULL,
	`question` text NOT NULL,
	`createdAt` integer NOT NULL,
	`answer` text,
	`firstRetrievedAt` integer,
	FOREIGN KEY (`connectionId`) REFERENCES `connection`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `request_connectionId_retryReference_unique` ON `request` (`connectionId`,`retryReference`);--> statement-breakpoint
CREATE UNIQUE INDEX `single_owner` ON `user` ((1));