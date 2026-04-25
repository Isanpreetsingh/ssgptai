CREATE TABLE public.vault_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('memory','snippet','saved_message','pinned_file')),
  title text,
  content text NOT NULL DEFAULT '',
  tags text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  file_url text,
  file_name text,
  file_mime text,
  file_size integer,
  source_conversation_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_vault_entries_user_kind ON public.vault_entries(user_id, kind);
CREATE INDEX idx_vault_entries_active ON public.vault_entries(user_id, kind, is_active);

ALTER TABLE public.vault_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own vault" ON public.vault_entries FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own vault" ON public.vault_entries FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own vault" ON public.vault_entries FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own vault" ON public.vault_entries FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER vault_entries_updated_at
  BEFORE UPDATE ON public.vault_entries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO storage.buckets (id, name, public) VALUES ('vault-files', 'vault-files', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users read own vault files"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'vault-files' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users upload own vault files"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'vault-files' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users update own vault files"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'vault-files' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users delete own vault files"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'vault-files' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE OR REPLACE FUNCTION public.get_active_vault_context(p_user_id uuid)
RETURNS json
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_memories json; v_files json;
BEGIN
  SELECT COALESCE(json_agg(row_to_json(m)), '[]'::json) INTO v_memories
  FROM (
    SELECT title, content
    FROM public.vault_entries
    WHERE user_id = p_user_id AND kind = 'memory' AND is_active = true
    ORDER BY created_at DESC LIMIT 50
  ) m;

  SELECT COALESCE(json_agg(row_to_json(f)), '[]'::json) INTO v_files
  FROM (
    SELECT file_name AS name, content
    FROM public.vault_entries
    WHERE user_id = p_user_id AND kind = 'pinned_file' AND is_active = true
    ORDER BY created_at DESC LIMIT 5
  ) f;

  RETURN json_build_object('memories', v_memories, 'pinned_files', v_files);
END;
$$;