-- Add UPDATE policy for admins on study_materials
CREATE POLICY "Admins can update study materials" 
ON public.study_materials 
FOR UPDATE 
USING (has_role(auth.uid(), 'admin'::app_role));

-- Add DELETE policy for admins on study_materials
CREATE POLICY "Admins can delete study materials" 
ON public.study_materials 
FOR DELETE 
USING (has_role(auth.uid(), 'admin'::app_role));