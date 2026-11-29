ALTER POLICY "Creators can read their own education media"
  ON storage.objects
  TO authenticated
  USING (
    bucket_id IN ('education-project-files', 'education-project-video')
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

ALTER POLICY "Creators can upload their own education media"
  ON storage.objects
  TO authenticated
  WITH CHECK (
    bucket_id IN ('education-project-files', 'education-project-video')
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

ALTER POLICY "Creators can update their own education media"
  ON storage.objects
  TO authenticated
  USING (
    bucket_id IN ('education-project-files', 'education-project-video')
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  )
  WITH CHECK (
    bucket_id IN ('education-project-files', 'education-project-video')
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

ALTER POLICY "Creators can delete their own education media"
  ON storage.objects
  TO authenticated
  USING (
    bucket_id IN ('education-project-files', 'education-project-video')
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );