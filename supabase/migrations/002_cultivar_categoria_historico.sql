-- Campos de cultivar e categoria no cadastro do lote e cópia histórica em cada saída.
ALTER TABLE public.lotes
  ADD COLUMN IF NOT EXISTS cultivar text,
  ADD COLUMN IF NOT EXISTS categoria text;

ALTER TABLE public.itens_carregamento
  ADD COLUMN IF NOT EXISTS cultivar_snapshot text,
  ADD COLUMN IF NOT EXISTS categoria_snapshot text;

-- Atualiza a rotina para gravar os dados do lote no momento da saída.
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
  q integer;
  v_sobra numeric;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND ativo
  ) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  IF jsonb_typeof(p_itens) <> 'array' OR jsonb_array_length(p_itens) = 0 THEN
    RAISE EXCEPTION 'Adicione lotes';
  END IF;

  INSERT INTO carregamentos(id,data,caminhao_id,motorista_id,cliente_id,criado_por)
  VALUES(v_id,p_data,p_caminhao_id,p_motorista_id,p_cliente_id,auth.uid());

  FOR i IN SELECT * FROM jsonb_array_elements(p_itens) LOOP
    q := (i->>'quantidade')::integer;
    v_sobra := COALESCE((i->>'sobra_kg')::numeric,0);
    SELECT * INTO l FROM lotes
      WHERE id = (i->>'lote_id')::uuid AND ativo
      FOR UPDATE;
    IF NOT FOUND OR q < 1 OR q > l.saldo_bags THEN
      RAISE EXCEPTION 'Lote indisponível ou saldo insuficiente';
    END IF;

    UPDATE lotes SET saldo_bags = saldo_bags - q WHERE id = l.id;

    INSERT INTO itens_carregamento(
      carregamento_id,lote_id,lote_codigo_snapshot,cultivar_snapshot,
      categoria_snapshot,quantidade,peso_por_bag_snapshot,sobra_kg,peso_total_kg
    )
    VALUES(
      v_id,l.id,l.codigo,l.cultivar,l.categoria,q,l.peso_por_bag,
      v_sobra,(q*l.peso_por_bag)+v_sobra
    );
  END LOOP;

  INSERT INTO auditoria(usuario_id,carregamento_id,acao,dados_novos)
  VALUES(auth.uid(),v_id,'criação',p_itens);
  RETURN v_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.registrar_carregamento(date,uuid,uuid,uuid,jsonb)
TO authenticated;
NOTIFY pgrst, 'reload schema';
