-- Corrige o cancelamento para usar a coluna atual saldo_bags.
CREATE OR REPLACE FUNCTION public.cancelar_carregamento(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  i record;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Somente administrador';
  END IF;

  PERFORM 1
  FROM public.carregamentos
  WHERE id = p_id AND status = 'ativo'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registro não encontrado ou já cancelado';
  END IF;

  FOR i IN
    SELECT lote_id, quantidade
    FROM public.itens_carregamento
    WHERE carregamento_id = p_id
  LOOP
    UPDATE public.lotes
    SET saldo_bags = saldo_bags + i.quantidade
    WHERE id = i.lote_id;
  END LOOP;

  UPDATE public.carregamentos
  SET status = 'cancelado', updated_at = now()
  WHERE id = p_id;

  INSERT INTO public.auditoria(usuario_id, carregamento_id, acao)
  VALUES (auth.uid(), p_id, 'cancelamento');
END;
$$;

REVOKE ALL ON FUNCTION public.cancelar_carregamento(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.cancelar_carregamento(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
