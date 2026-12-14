-- 008: endurece search_path das funções SECURITY DEFINER da migration 007
CREATE OR REPLACE FUNCTION public.tem_permissao(p_chave text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    WHERE p.id = auth.uid()
      AND p.ativo
      AND (
        p.role = 'admin'
        OR COALESCE((p.permissoes ->> p_chave)::boolean, false)
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.excluir_lote(p_lote_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_lote public.lotes%rowtype;
  v_tem_historico boolean;
BEGIN
  IF NOT public.tem_permissao('lotes') THEN
    RAISE EXCEPTION 'Você não tem autorização para excluir lotes';
  END IF;

  SELECT * INTO v_lote
  FROM public.lotes
  WHERE id = p_lote_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lote não encontrado';
  END IF;

  SELECT
    EXISTS (SELECT 1 FROM public.itens_carregamento WHERE lote_id = p_lote_id)
    OR EXISTS (SELECT 1 FROM public.movimentacoes_estoque WHERE lote_id = p_lote_id)
  INTO v_tem_historico;

  IF v_tem_historico THEN
    UPDATE public.lotes SET ativo = false WHERE id = p_lote_id;

    INSERT INTO public.auditoria(usuario_id, acao, dados_anteriores, dados_novos)
    VALUES (
      auth.uid(), 'desativação_lote', to_jsonb(v_lote),
      jsonb_build_object(
        'lote_id', p_lote_id,
        'ativo', false,
        'motivo', 'Lote possui histórico; preservado para auditoria'
      )
    );
    RETURN 'desativado';
  ELSE
    DELETE FROM public.lotes WHERE id = p_lote_id;

    INSERT INTO public.auditoria(usuario_id, acao, dados_anteriores, dados_novos)
    VALUES (
      auth.uid(), 'exclusão_lote', to_jsonb(v_lote),
      jsonb_build_object('lote_id', p_lote_id, 'excluido', true)
    );
    RETURN 'excluido';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.tem_permissao(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tem_permissao(text) TO authenticated;
REVOKE ALL ON FUNCTION public.excluir_lote(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.excluir_lote(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
