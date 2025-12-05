-- Add exam_year column to quiz_questions table
ALTER TABLE public.quiz_questions
ADD COLUMN exam_year integer;

-- Add a check constraint to ensure valid years
ALTER TABLE public.quiz_questions
ADD CONSTRAINT valid_exam_year CHECK (exam_year IS NULL OR (exam_year >= 2020 AND exam_year <= 2030));

-- Add index for better query performance
CREATE INDEX idx_quiz_questions_exam_year ON public.quiz_questions(exam_year);

-- Add exam_year to quiz_attempts table as well to track which year was attempted
ALTER TABLE public.quiz_attempts
ADD COLUMN exam_year integer;