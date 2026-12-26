-- Removing the leader's assignment must clear the team's leader, not be refused. Only leader_id is
-- set to null (the other column is the team's own id), which drizzle cannot express.
ALTER TABLE "serving"."team" DROP CONSTRAINT "team_leader_fk";--> statement-breakpoint
ALTER TABLE "serving"."team" ADD CONSTRAINT "team_leader_fk" FOREIGN KEY ("leader_id","id") REFERENCES "serving"."team_person"("id","team_id") ON DELETE SET NULL ("leader_id");--> statement-breakpoint
ALTER TABLE "serving"."service_team" DROP CONSTRAINT "service_team_leader_fk";--> statement-breakpoint
ALTER TABLE "serving"."service_team" ADD CONSTRAINT "service_team_leader_fk" FOREIGN KEY ("leader_id","id") REFERENCES "serving"."service_team_person"("id","team_id") ON DELETE SET NULL ("leader_id");
