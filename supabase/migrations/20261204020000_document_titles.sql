-- Expand document names to fit subject + topic and copied-document suffixes.
-- No document content, permissions or policies are changed.
BEGIN;
DO $$
DECLARE definition text;
BEGIN
  IF pg_catalog.to_regclass('public.user_documents') IS NULL THEN
    RAISE EXCEPTION 'Install the workspace schema before document title repair.';
  END IF;
  SELECT lower(regexp_replace(pg_catalog.pg_get_expr(c.conbin,c.conrelid),'[[:space:]()]','','g'))
    INTO definition FROM pg_catalog.pg_constraint c
    WHERE c.conrelid='public.user_documents'::regclass AND c.conname='user_documents_title_check' AND c.contype='c';
  IF definition IS NULL OR definition NOT IN (
    'char_lengthtitle>=1andchar_lengthtitle<=200',
    'char_lengthtitle>=1andchar_lengthtitle<=500'
  ) THEN
    RAISE EXCEPTION 'Unexpected document title constraint. Review manually.';
  END IF;
END $$;
ALTER TABLE public.user_documents DROP CONSTRAINT user_documents_title_check;
ALTER TABLE public.user_documents ADD CONSTRAINT user_documents_title_check CHECK(char_length(title) BETWEEN 1 AND 500) NOT VALID;
ALTER TABLE public.user_documents VALIDATE CONSTRAINT user_documents_title_check;
NOTIFY pgrst, 'reload schema';
COMMIT;
