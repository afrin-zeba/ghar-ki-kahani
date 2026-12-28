-- Told as a story, second version: every recording is written again. See specs/010-readable-stories.md.
-- Run once on the live database, after written.sql. It changes no recording, transcript or translation.
begin;

delete from chapter_lines;
update chapters set done = false, counted = false, tries = 0, claimed_at = null, waits_on = null;

commit;
