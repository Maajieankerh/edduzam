-- Add INSERT policy to user_roles table to prevent direct role insertion
-- Roles should only be created through the handle_new_user() trigger
CREATE POLICY "No direct role insertion" 
ON public.user_roles
FOR INSERT 
WITH CHECK (false);