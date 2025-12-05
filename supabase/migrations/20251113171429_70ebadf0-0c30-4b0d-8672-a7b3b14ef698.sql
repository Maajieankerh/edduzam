-- Add RLS policies for admins to update and delete quiz questions
CREATE POLICY "Admins can update quiz questions"
ON public.quiz_questions
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete quiz questions"
ON public.quiz_questions
FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));