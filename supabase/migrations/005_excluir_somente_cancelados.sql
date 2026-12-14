-- Exclusão somente após cancelamento explícito.
CREATE OR REPLACE FUNCTION public.excluir_carregamento(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_carga public.carregamentos%rowtype;
  v_itens jsonb;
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

  IF v_carga.status <> 'cancelado' THEN
    RAISE EXCEPTION 'Só é permitido excluir carregamentos previamente cancelados';
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(ic)), '[]'::jsonb)
  INTO v_itens
  FROM public.itens_carregamento ic
  WHERE ic.carregamento_id = p_id;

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
