CREATE TABLE public.education_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  title TEXT NOT NULL DEFAULT 'Proyek baru',
  subject_key TEXT NOT NULL DEFAULT 'umum',
  project_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.education_projects TO authenticated;
GRANT ALL ON public.education_projects TO service_role;

ALTER TABLE public.education_projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Creators can read their own education projects"
  ON public.education_projects FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Creators can create their own education projects"
  ON public.education_projects FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Creators can update their own education projects"
  ON public.education_projects FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Creators can delete their own education projects"
  ON public.education_projects FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE INDEX education_projects_user_updated_idx
  ON public.education_projects (user_id, updated_at DESC);

CREATE POLICY "Creators can read their own education media"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'education-project-files' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE POLICY "Creators can upload their own education media"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'education-project-files' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE POLICY "Creators can update their own education media"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'education-project-files' AND (storage.foldername(name))[1] = (select auth.uid())::text)
  WITH CHECK (bucket_id = 'education-project-files' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE POLICY "Creators can delete their own education media"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'education-project-files' AND (storage.foldername(name))[1] = (select auth.uid())::text);