-- Add program column to quiz_questions for diploma questions
ALTER TABLE public.quiz_questions 
ADD COLUMN program TEXT;

-- Add comment to clarify usage
COMMENT ON COLUMN public.quiz_questions.program IS 'Used for diploma exam type questions to reference diploma programs';

-- For diploma questions, program should be set instead of subject
-- For other exam types (WAEC, NECO, JAMB), subject should be used