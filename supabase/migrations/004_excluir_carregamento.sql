-- Permite excluir carregamentos sem perder o registro de auditoria.
-- A referência do evento de auditoria fica nula, mas os dados anteriores são preservados.
DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class src ON src.oid = con.conrelid
    JOIN pg_class dst ON dst.oid = con.confrelid
    JOIN pg_namespace nsrc ON nsrc.oid = src.relnamespace
    JOIN pg_namespace ndst ON ndst.oid = dst.relnamespace
    WHERE con.contype = 'f'
      AND nsrc.nspname = 'public'
      AND src.relname = 'auditoria'
      AND ndst.nspname = 'public'
      AND dst.relname = 'carregamentos'
  LOOP
    EXECUTE format('ALTER TABLE public.auditoria DROP CONSTRAINT %I', c.conname);
  END LOOP;
END;
$$;

ALTER TABLE public.auditoria
  ADD CONSTRAINT auditoria_carregamento_id_fkey
  FOREIGN KEY (carregamento_id)
  REFERENCES public.carregamentos(id)
  ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.excluir_carregamento(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_carga public.carregamentos%rowtype;
  v_itens jsonb;
  i record;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Somente administrador pode excluir carregamentos';
  END IF;

  SELECT * INTO v_carga
  FROM public.carregamentos
  WHERE id = p_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Carregamento não encontrado';
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(ic)), '[]'::jsonb)
  INTO v_itens
  FROM public.itens_carregamento ic
  WHERE ic.carregamento_id = p_id;

  -- Só devolve o estoque se o carregamento ainda estiver ativo.
  IF v_carga.status = 'ativo' THEN
    FOR i IN
      SELECT lote_id, quantidade
      FROM public.itens_carregamento
      WHERE carregamento_id = p_id
    LOOP
      UPDATE public.lotes
      SET saldo_bags = saldo_bags + i.quantidade
      WHERE id = i.lote_id;
    END LOOP;
  END IF;

  -- Mantém evidência da exclusão e os dados do registro removido.
  INSERT INTO public.auditoria(
    usuario_id, carregamento_id, acao, dados_anteriores, dados_novos
  )
  VALUES (
    auth.uid(), NULL, 'exclusão',
    jsonb_build_object('carregamento', to_jsonb(v_carga), 'itens', v_itens),
    jsonb_build_object('carregamento_id', p_id)
  );

  DELETE FROM public.carregamentos WHERE id = p_id;
END;
$$;

REVOKE ALL ON FUNCTION public.excluir_carregamento(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.excluir_carregamento(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
