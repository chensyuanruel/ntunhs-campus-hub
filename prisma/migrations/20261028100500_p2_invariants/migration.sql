-- Enforce local simulation invariants in SQLite as well as the server.
DROP TRIGGER IF EXISTS course_credits_insert;
DROP TRIGGER IF EXISTS course_credits_update;
CREATE TRIGGER course_credits_insert BEFORE INSERT ON Course WHEN NEW.credits < 0 OR NEW.credits > 30 OR NEW.grade < 1 OR NEW.grade > 4 OR NEW.capacity < 0 OR NEW.selectedCount < 0 BEGIN SELECT RAISE(ABORT, 'invalid course values'); END;
CREATE TRIGGER course_credits_update BEFORE UPDATE ON Course WHEN NEW.credits < 0 OR NEW.credits > 30 OR NEW.grade < 1 OR NEW.grade > 4 OR NEW.capacity < 0 OR NEW.selectedCount < 0 BEGIN SELECT RAISE(ABORT, 'invalid course values'); END;
CREATE TRIGGER plan_term_insert BEFORE INSERT ON PlanItem WHEN (SELECT termId FROM Course WHERE id=NEW.courseId) <> (SELECT termId FROM Plan WHERE id=NEW.planId) BEGIN SELECT RAISE(ABORT, 'plan term mismatch'); END;
CREATE TRIGGER plan_state_insert BEFORE INSERT ON Plan WHEN NEW.status NOT IN ('draft','confirmed') BEGIN SELECT RAISE(ABORT, 'invalid plan status'); END;
CREATE TRIGGER plan_state_update BEFORE UPDATE OF status ON Plan WHEN NEW.status NOT IN ('draft','confirmed') BEGIN SELECT RAISE(ABORT, 'invalid plan status'); END;
CREATE TRIGGER demo_setting_insert BEFORE INSERT ON DemoSetting WHEN NEW.maxCredits < 1 OR NEW.maxCredits > 40 OR NEW.conflictMode NOT IN ('block','warn') OR NEW.capacityMode NOT IN ('block','warn') OR NEW.prerequisiteMode NOT IN ('block','warn') BEGIN SELECT RAISE(ABORT, 'invalid planner rules'); END;
CREATE TRIGGER demo_setting_update BEFORE UPDATE ON DemoSetting WHEN NEW.maxCredits < 1 OR NEW.maxCredits > 40 OR NEW.conflictMode NOT IN ('block','warn') OR NEW.capacityMode NOT IN ('block','warn') OR NEW.prerequisiteMode NOT IN ('block','warn') BEGIN SELECT RAISE(ABORT, 'invalid planner rules'); END;
CREATE TRIGGER completed_score_insert BEFORE INSERT ON CompletedCourse WHEN NEW.score < 0 OR NEW.score > 100 BEGIN SELECT RAISE(ABORT, 'invalid completed score'); END;
CREATE TRIGGER completed_score_update BEFORE UPDATE ON CompletedCourse WHEN NEW.score < 0 OR NEW.score > 100 BEGIN SELECT RAISE(ABORT, 'invalid completed score'); END;
