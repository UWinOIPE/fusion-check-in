-- Fusion Check-In — separates "institution" from "faculty" for an outside student.
-- Review this, then run it in the Supabase SQL Editor.
--
-- The Add Student form's "Outside student" mode originally had one combined "Faculty or
-- institution" field, saved into students.faculty. Those are genuinely two different things: which
-- school or company someone is from (their institution), and which specific department within it
-- (their faculty) — the second one many outside guests simply won't have. This column holds the
-- institution on its own, so students.faculty can go back to meaning just "faculty" and stay
-- optional for an outside student the same way it already is for a University of Windsor one.
--
-- Nullable, no default needed — only ever set for an outside student (is_uwindsor_student = false,
-- see schema-outside-students.sql); a University of Windsor student has no use for this column.

alter table public.students
  add column if not exists institution text;

-- Verify: should show 0 for every existing row (nobody's had a chance to set this yet).
select count(*) from public.students where institution is not null;
