-- Background voices and filler words, specs/010-readable-stories.md, third version.
-- Run once on the live database, AFTER the new code is live: the old code would write these stories the old way again.
-- Only stories with a stray voice or a filler are written again. It changes no recording, transcript or translation.
begin;

create temporary table again on commit drop as
  select c.story_id from chapters c where exists (
      select 1 from segments g where g.story_id = c.story_id and g.person_id is null
      group by g.voice having sum(cardinality(regexp_split_to_array(trim(g.text_en), '\s+'))) < 10)
    or exists (
      select 1 from segments g where g.story_id = c.story_id
      and g.text_en ~* '(^|[,.!?;…]\s+)(what (do|did) (you|they|we) (call|say) (it|that|this|them)|what([''’]s| is| was) (it|that|this) called|how (do|should|can) (i|we|you) (say|put) (it|this|that)|how to say( it| this)?|you know|i mean|u[mh]+|h+m+)\s*([,.!?;…]|$)');

delete from chapter_lines where story_id in (select story_id from again);
update chapters set done = false, counted = false, tries = 0, claimed_at = null, waits_on = null where story_id in (select story_id from again);

select count(*) as stories_to_write_again from again;

commit;
