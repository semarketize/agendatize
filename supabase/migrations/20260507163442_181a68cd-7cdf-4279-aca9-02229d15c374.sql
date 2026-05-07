
CREATE POLICY "Users can update own zapi templates"
  ON public.zapi_instances FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
