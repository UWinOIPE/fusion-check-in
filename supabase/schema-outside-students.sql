-- Fusion Check-In — lets a student from outside the University of Windsor be added.
-- Review this, then run it in the Supabase SQL Editor.
--
-- Until now, students.email had no column-level restriction itself, but the "Add a student" form
-- (AddStudentForm.tsx) refused to submit unless the email ended in @uwindsor.ca — meaning there was
-- genuinely no way to add someone from a different school, or a non-student guest, one at a time.
-- The form is being changed to offer a "University of Windsor" / "Outside student" choice instead,
-- relaxing that email check only for the latter. This column records which one was picked, so that
-- choice survives on the student's own row (for filtering/reporting later) rather than only living
-- in the form for a moment and then being lost.
--
-- Defaults to true (University of Windsor) — every student already in the table today got there
-- through the old @uwindsor.ca-only path, so this default describes 100% of existing rows
-- correctly without needing a backfill.

alter table public.students
  add column if not exists is_uwindsor_student boolean not null default true;

-- Verify: every existing row should read true.
select is_uwindsor_student, count(*) from public.students group by is_uwindsor_student;
