-- P1 invariant checks for the local SQLite foundation.
CREATE TRIGGER user_role_insert BEFORE INSERT ON User WHEN NEW.role NOT IN ('STUDENT','TEACHER','ADMIN') BEGIN SELECT RAISE(ABORT, 'invalid role'); END;
CREATE TRIGGER user_role_update BEFORE UPDATE OF role ON User WHEN NEW.role NOT IN ('STUDENT','TEACHER','ADMIN') BEGIN SELECT RAISE(ABORT, 'invalid role'); END;
CREATE TRIGGER meeting_range_insert BEFORE INSERT ON CourseMeeting WHEN NEW.weekday < 1 OR NEW.weekday > 7 OR NEW.startMinute < 0 OR NEW.endMinute > 1440 OR NEW.startMinute >= NEW.endMinute BEGIN SELECT RAISE(ABORT, 'invalid meeting range'); END;
CREATE TRIGGER meeting_range_update BEFORE UPDATE ON CourseMeeting WHEN NEW.weekday < 1 OR NEW.weekday > 7 OR NEW.startMinute < 0 OR NEW.endMinute > 1440 OR NEW.startMinute >= NEW.endMinute BEGIN SELECT RAISE(ABORT, 'invalid meeting range'); END;
CREATE TRIGGER term_range_insert BEFORE INSERT ON Term WHEN NEW.startAt >= NEW.endAt BEGIN SELECT RAISE(ABORT, 'invalid term range'); END;
CREATE TRIGGER term_range_update BEFORE UPDATE ON Term WHEN NEW.startAt >= NEW.endAt BEGIN SELECT RAISE(ABORT, 'invalid term range'); END;
CREATE TRIGGER course_credits_insert BEFORE INSERT ON Course WHEN NEW.credits < 0 OR NEW.credits > 30 BEGIN SELECT RAISE(ABORT, 'invalid credits'); END;
CREATE TRIGGER course_credits_update BEFORE UPDATE ON Course WHEN NEW.credits < 0 OR NEW.credits > 30 BEGIN SELECT RAISE(ABORT, 'invalid credits'); END;
