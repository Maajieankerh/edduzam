-- Create subjects table for WAEC, NECO, and JAMB
CREATE TABLE public.subjects (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  exam_type exam_type NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE(name, exam_type)
);

-- Create diploma programs table
CREATE TABLE public.diploma_programs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL UNIQUE,
  description text,
  created_at timestamp with time zone DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diploma_programs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for subjects
CREATE POLICY "Anyone can view subjects"
ON public.subjects
FOR SELECT
USING (true);

CREATE POLICY "Admins can insert subjects"
ON public.subjects
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update subjects"
ON public.subjects
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete subjects"
ON public.subjects
FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS Policies for diploma_programs
CREATE POLICY "Anyone can view diploma programs"
ON public.diploma_programs
FOR SELECT
USING (true);

CREATE POLICY "Admins can insert diploma programs"
ON public.diploma_programs
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update diploma programs"
ON public.diploma_programs
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete diploma programs"
ON public.diploma_programs
FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Insert predefined subjects for WAEC and NECO (common subjects)
INSERT INTO public.subjects (name, exam_type) VALUES
  ('Mathematics', 'WAEC'),
  ('English Language', 'WAEC'),
  ('Physics', 'WAEC'),
  ('Chemistry', 'WAEC'),
  ('Biology', 'WAEC'),
  ('Agricultural Science', 'WAEC'),
  ('Economics', 'WAEC'),
  ('Geography', 'WAEC'),
  ('Government', 'WAEC'),
  ('Literature in English', 'WAEC'),
  ('Commerce', 'WAEC'),
  ('Accounting', 'WAEC'),
  ('Computer Studies', 'WAEC'),
  ('Civic Education', 'WAEC'),
  ('History', 'WAEC'),
  
  ('Mathematics', 'NECO'),
  ('English Language', 'NECO'),
  ('Physics', 'NECO'),
  ('Chemistry', 'NECO'),
  ('Biology', 'NECO'),
  ('Agricultural Science', 'NECO'),
  ('Economics', 'NECO'),
  ('Geography', 'NECO'),
  ('Government', 'NECO'),
  ('Literature in English', 'NECO'),
  ('Commerce', 'NECO'),
  ('Accounting', 'NECO'),
  ('Computer Studies', 'NECO'),
  ('Civic Education', 'NECO'),
  ('History', 'NECO');

-- Insert JAMB subjects (only 4 core subjects as requested)
INSERT INTO public.subjects (name, exam_type) VALUES
  ('Use of English', 'JAMB'),
  ('Mathematics', 'JAMB'),
  ('Physics', 'JAMB'),
  ('Chemistry', 'JAMB');

-- Insert sample diploma programs
INSERT INTO public.diploma_programs (name, description) VALUES
  ('Computer Science', 'Diploma in Computer Science'),
  ('Business Administration', 'Diploma in Business Administration'),
  ('Accounting', 'Diploma in Accounting'),
  ('Mass Communication', 'Diploma in Mass Communication'),
  ('Public Administration', 'Diploma in Public Administration'),
  ('Marketing', 'Diploma in Marketing'),
  ('Banking and Finance', 'Diploma in Banking and Finance'),
  ('Office Technology and Management', 'Diploma in Office Technology and Management'),
  ('Science Laboratory Technology', 'Diploma in Science Laboratory Technology'),
  ('Electrical Engineering', 'Diploma in Electrical Engineering'),
  ('Mechanical Engineering', 'Diploma in Mechanical Engineering'),
  ('Civil Engineering', 'Diploma in Civil Engineering');