-- 006: trilha imutável de estoque e operações atômicas para carregamentos.
-- Aplicar no SQL Editor do Supabase depois de revisar este arquivo.

CREATE TABLE IF NOT EXISTS public.movimentacoes_estoque (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lote_id uuid NOT NULL REFERENCES public.lotes(id) ON DELETE RESTRICT,
  carregamento_id uuid,
  item_id uuid NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('saida_carregamento','devolucao_cancelamento','ajuste')),
  quantidade integer NOT NULL CHECK (quantidade > 0),
  chave_evento text NOT NULL UNIQUE,
  usuario_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  observacao text,
  dados jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS movimentacoes_estoque_lote_data_idx
  ON public.movimentacoes_estoque(lote_id, created_at);

ALTER TABLE public.movimentacoes_estoque ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS movimentacoes_estoque_admin_read ON public.movimentacoes_estoque;
CREATE POLICY movimentacoes_estoque_admin_read
  ON public.movimentacoes_estoque FOR SELECT TO authenticated
  USING (public.is_admin());

-- Não conceder INSERT/UPDATE/DELETE direto a usuários autenticados.
REVOKE ALL ON public.movimentacoes_estoque FROM anon, authenticated;
GRANT SELECT ON public.movimentacoes_estoque TO authenticated;

CREATE OR REPLACE FUNCTION public.registrar_carregamento(
  p_data date,
  p_caminhao_id uuid,
  p_motorista_id uuid,
  p_cliente_id uuid,
  p_itens jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid := gen_random_uuid();
  i jsonb;
  l public.lotes%rowtype;
  v_item_id uuid;
  q integer;
  v_sobra numeric;
  v_itens_auditoria jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND ativo
  ) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  IF jsonb_typeof(p_itens) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_itens) = 0 THEN
    RAISE EXCEPTION 'Adicione ao menos um lote';
  END IF;

  INSERT INTO public.carregamentos(
    id, data, caminhao_id, motorista_id, cliente_id, criado_por, status
  ) VALUES (
    v_id, p_data, p_caminhao_id, p_motorista_id, p_cliente_id, auth.uid(), 'ativo'
  );

  FOR i IN SELECT value FROM jsonb_array_elements(p_itens) LOOP
    IF COALESCE(i->>'lote_id','') = '' OR COALESCE(i->>'quantidade','') = '' THEN
      RAISE EXCEPTION 'Cada item precisa de lote_id e quantidade';
    END IF;

    q := (i->>'quantidade')::integer;
    v_sobra := COALESCE((i->>'sobra_kg')::numeric, 0);

    SELECT * INTO l
    FROM public.lotes
    WHERE id = (i->>'lote_id')::uuid AND ativo
    FOR UPDATE;

    IF NOT FOUND OR q < 1 OR q > l.saldo_bags THEN
      RAISE EXCEPTION 'Lote indisponível ou saldo insuficiente';
    END IF;

    UPDATE public.lotes SET saldo_bags = saldo_bags - q WHERE id = l.id;

    v_item_id := gen_random_uuid();
    INSERT INTO public.itens_carregamento(
      id, carregamento_id, lote_id, lote_codigo_snapshot, cultivar_snapshot,
      categoria_snapshot, quantidade, peso_por_bag_snapshot, sobra_kg, peso_total_kg
    ) VALUES (
      v_item_id, v_id, l.id, l.codigo, l.cultivar,
      l.categoria, q, l.peso_por_bag, v_sobra,
      (q * l.peso_por_bag) + v_sobra
    );

    INSERT INTO public.movimentacoes_estoque(
      lote_id, carregamento_id, item_id, tipo, quantidade, chave_evento,
      usuario_id, observacao, dados
    ) VALUES (
      l.id, v_id, v_item_id, 'saida_carregamento', q,
      'saida:' || v_item_id::text, auth.uid(), 'Saída por criação de carregamento',
      jsonb_build_object('lote_codigo', l.codigo, 'sobra_kg', v_sobra)
    );
  END LOOP;

  SELECT COALESCE(jsonb_agg(to_jsonb(ic) ORDER BY ic.id), '[]'::jsonb)
  INTO v_itens_auditoria
  FROM public.itens_carregamento ic
  WHERE ic.carregamento_id = v_id;

  INSERT INTO public.auditoria(
    usuario_id, carregamento_id, acao, dados_novos
  ) VALUES (
    auth.uid(), v_id, 'criação',
    jsonb_build_object('carregamento_id', v_id, 'itens', v_itens_auditoria)
  );

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancelar_carregamento(p_id uuid)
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
    RAISE EXCEPTION 'Somente administrador';
  END IF;

  SELECT * INTO v_carga
  FROM public.carregamentos
  WHERE id = p_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Carregamento não encontrado';
  END IF;
  IF v_carga.status <> 'ativo' THEN
    RAISE EXCEPTION 'Carregamento já cancelado; nenhuma devolução foi realizada';
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(ic) ORDER BY ic.id), '[]'::jsonb)
  INTO v_itens
  FROM public.itens_carregamento ic
  WHERE ic.carregamento_id = p_id;

  IF jsonb_array_length(v_itens) = 0 THEN
    RAISE EXCEPTION 'Carregamento sem itens; cancelamento bloqueado para proteger o estoque';
  END IF;

  -- A linha do carregamento está bloqueada. Qualquer falha reverte toda a transação.
  FOR i IN
    SELECT ic.id AS item_id, ic.lote_id, ic.quantidade, l.codigo
    FROM public.itens_carregamento ic
    JOIN public.lotes l ON l.id = ic.lote_id
    WHERE ic.carregamento_id = p_id
    ORDER BY ic.lote_id
  LOOP
    UPDATE public.lotes
    SET saldo_bags = saldo_bags + i.quantidade
    WHERE id = i.lote_id
      AND saldo_bags + i.quantidade <= quantidade_original;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Devolução excederia a quantidade original do lote %', i.codigo;
    END IF;

    INSERT INTO public.movimentacoes_estoque(
      lote_id, carregamento_id, item_id, tipo, quantidade, chave_evento,
      usuario_id, observacao, dados
    ) VALUES (
      i.lote_id, p_id, i.item_id, 'devolucao_cancelamento', i.quantidade,
      'devolucao:' || i.item_id::text, auth.uid(),
      'Devolução por cancelamento de carregamento',
      jsonb_build_object('lote_codigo', i.codigo)
    );
  END LOOP;

  UPDATE public.carregamentos
  SET status = 'cancelado', updated_at = now()
  WHERE id = p_id;

  INSERT INTO public.auditoria(
    usuario_id, carregamento_id, acao, dados_anteriores, dados_novos
  ) VALUES (
    auth.uid(), p_id, 'cancelamento',
    jsonb_build_object('carregamento', to_jsonb(v_carga), 'itens', v_itens),
    jsonb_build_object('status', 'cancelado', 'devolucao_registrada', true)
  );
END;
$$;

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

  SELECT COALESCE(jsonb_agg(to_jsonb(ic) ORDER BY ic.id), '[]'::jsonb)
  INTO v_itens
  FROM public.itens_carregamento ic
  WHERE ic.carregamento_id = p_id;

  IF jsonb_array_length(v_itens) = 0 THEN
    RAISE EXCEPTION 'Carregamento sem itens; exclusão bloqueada para preservar a auditoria';
  END IF;

  INSERT INTO public.auditoria(
    usuario_id, carregamento_id, acao, dados_anteriores, dados_novos
  ) VALUES (
    auth.uid(), NULL, 'exclusão',
    jsonb_build_object('carregamento', to_jsonb(v_carga), 'itens', v_itens),
    jsonb_build_object('carregamento_id', p_id, 'itens_preservados', true)
  );

  DELETE FROM public.carregamentos WHERE id = p_id;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_carregamento(date,uuid,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.registrar_carregamento(date,uuid,uuid,uuid,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.cancelar_carregamento(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancelar_carregamento(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.excluir_carregamento(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.excluir_carregamento(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
