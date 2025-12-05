-- Create storage bucket for study materials
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'study-materials',
  'study-materials',
  true,
  52428800, -- 50MB limit
  ARRAY['application/pdf', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png', 'video/mp4']
);

-- RLS policies for study materials bucket
CREATE POLICY "Anyone can view study materials files"
ON storage.objects FOR SELECT
USING (bucket_id = 'study-materials');

CREATE POLICY "Admins can upload study materials"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'study-materials' 
  AND public.has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Admins can update study materials"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'study-materials' 
  AND public.has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Admins can delete study materials"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'study-materials' 
  AND public.has_role(auth.uid(), 'admin'::app_role)
);