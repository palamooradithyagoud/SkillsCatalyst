-- P3-01: Drop unconditionally redundant non-unique leftmost-prefix indexes
-- Every index below is strictly covered by an existing non-partial composite index
-- with identical leading columns, reducing write IOPS without hurting read plans.

DROP INDEX IF EXISTS public.idx_certificates_user_id;
DROP INDEX IF EXISTS public.idx_course_lessons_module_id;
DROP INDEX IF EXISTS public.idx_course_modules_course_id;
DROP INDEX IF EXISTS public.idx_job_opt_sessions_user;
DROP INDEX IF EXISTS public.idx_mentor_task_actions_user_id;
DROP INDEX IF EXISTS public.idx_quiz_options_question_id;
DROP INDEX IF EXISTS public.idx_quiz_questions_quiz_id;
DROP INDEX IF EXISTS public.idx_resume_analyses_user;
DROP INDEX IF EXISTS public.idx_resume_analyses_series_id;
DROP INDEX IF EXISTS public.idx_resume_builder_docs_user;
DROP INDEX IF EXISTS public.idx_resume_series_user;
DROP INDEX IF EXISTS public.idx_skillbits_status;
DROP INDEX IF EXISTS public.idx_student_course_progress_user;
DROP INDEX IF EXISTS public.idx_student_lesson_progress_user_course;
DROP INDEX IF EXISTS public.idx_smp_user_id;
DROP INDEX IF EXISTS public.idx_sqa_user_id;
DROP INDEX IF EXISTS public.idx_sqa_user_quiz;
DROP INDEX IF EXISTS public.idx_subtasks_task_id;
DROP INDEX IF EXISTS public.idx_tasks_user_id;
DROP INDEX IF EXISTS public.idx_tasks_user_status;
DROP INDEX IF EXISTS public.idx_tech_news_status;
DROP INDEX IF EXISTS public.idx_user_mood_logs_user_date;
DROP INDEX IF EXISTS public.idx_user_notes_user_id;
DROP INDEX IF EXISTS public.idx_user_skillbit_progress_user_id;
DROP INDEX IF EXISTS public.idx_user_skills_user_id;
DROP INDEX IF EXISTS public.idx_user_todos_user_id;
