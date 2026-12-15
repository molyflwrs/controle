'use client';
import {useEffect,useMemo,useState} from 'react';
import {createClient} from '@/lib/supabase/client';

type O={id:string;nome?:string;placa?:string};
type L={id:string;codigo:string;saldo_bags:number;peso_por_bag:number};
type I={lote_id:string;lote_codigo:string;quantidade:string;sobra_kg:string};

export default function Novo(){
 const s=createClient();
 const [clientes,C]=useState<O[]>([]),[caminhoes,T]=useState<O[]>([]),[motoristas,M]=useState<O[]>([]),[lotes,Ls]=useState<L[]>([]);
 const [cliente,setCliente]=useState(''),[cam,setCam]=useState(''),[mot,setMot]=useState('');
 const [data,setData]=useState(new Date().toISOString().slice(0,10));
 const [itens,setItens]=useState<I[]>([{lote_id:'',lote_codigo:'',quantidade:'',sobra_kg:''}]);
 const [msg,setMsg]=useState(''),[salvando,setSalvando]=useState(false);

 useEffect(()=>{(async()=>{
  const [a,b,c,d]=await Promise.all([
   s.from('clientes').select('id,nome').eq('ativo',true).order('nome'),
   s.from('caminhoes').select('id,placa').eq('ativo',true).order('placa'),
   s.from('motoristas').select('id,nome').eq('ativo',true).order('nome'),
   s.from('lotes').select('id,codigo,saldo_bags,peso_por_bag').eq('ativo',true).gt('saldo_bags',0).order('codigo')
  ]);
  C(a.data??[]);T(b.data??[]);M(c.data??[]);Ls(d.data??[]);
  if(a.error||b.error||c.error||d.error)setMsg('Não foi possível carregar todas as opções. Verifique suas permissões.');
 })()},[]);

 const total=useMemo(()=>itens.reduce((v,i)=>{const l=lotes.find(x=>x.id===i.lote_id);return v+(l?l.peso_por_bag*Number(i.quantidade||0)+Number(i.sobra_kg||0):0)},0),[itens,lotes]);
 const patch=(n:number,p:Partial<I>)=>setItens(old=>old.map((x,i)=>i===n?{...x,...p}:x));

 async function resolverCliente(nome:string,criados:string[]){
  const valor=nome.trim();const existente=clientes.find(x=>x.nome?.trim().toLocaleLowerCase('pt-BR')===valor.toLocaleLowerCase('pt-BR'));
  if(existente)return existente.id;
  const {data,error}=await s.from('clientes').insert({nome:valor,tipo:'empresa'}).select('id').single();
  if(!error&&data){criados.push(data.id);return data.id;}
  const {data:repetido}=await s.from('clientes').select('id,nome').ilike('nome',valor).limit(1).maybeSingle();
  if(repetido)return repetido.id;
  throw new Error(error?.message||'Não foi possível cadastrar o cliente.');
 }
 async function resolverMotorista(nome:string,criados:string[]){
  const valor=nome.trim();const existente=motoristas.find(x=>x.nome?.trim().toLocaleLowerCase('pt-BR')===valor.toLocaleLowerCase('pt-BR'));
  if(existente)return existente.id;
  const {data,error}=await s.from('motoristas').insert({nome:valor}).select('id').single();
  if(!error&&data){criados.push(data.id);return data.id;}
  const {data:repetido}=await s.from('motoristas').select('id,nome').ilike('nome',valor).limit(1).maybeSingle();
  if(repetido)return repetido.id;
  throw new Error(error?.message||'Não foi possível cadastrar o motorista.');
 }
 async function resolverCaminhao(placa:string,criados:string[]){
  const valor=placa.trim().toUpperCase();const existente=caminhoes.find(x=>x.placa?.trim().toUpperCase()===valor);
  if(existente)return existente.id;
  const {data,error}=await s.from('caminhoes').insert({placa:valor}).select('id').single();
  if(!error&&data){criados.push(data.id);return data.id;}
  const {data:repetido}=await s.from('caminhoes').select('id,placa').ilike('placa',valor).limit(1).maybeSingle();
  if(repetido)return repetido.id;
  throw new Error(error?.message||'Não foi possível cadastrar o carreta.');
 }

 async function save(){
  if(salvando)return;
  setMsg('');
  const nomeCliente=cliente.trim(),nomeMotorista=mot.trim(),placa=cam.trim().toUpperCase();
  if(!nomeCliente||!nomeMotorista||!placa){setMsg('Informe cliente, motorista e placa do carreta.');return;}
  const itensResolvidos=itens.map(i=>({...i,lote:lotes.find(l=>l.id===i.lote_id)||lotes.find(l=>l.codigo.trim().toLocaleLowerCase('pt-BR')===i.lote_codigo.trim().toLocaleLowerCase('pt-BR'))}));\n  if(itensResolvidos.some(i=>!i.lote||!i.quantidade||Number(i.quantidade)<1)){setMsg('Informe um código de lote válido e confira as quantidades.');return;}\n  if(itensResolvidos.some(i=>i.lote&&Number(i.quantidade)>i.lote.saldo_bags)){setMsg('A quantidade informada ultrapassa o saldo disponível de um dos lotes.');return;}
  const {data:{user}}=await s.auth.getUser();if(!user){setMsg('Faça login.');return;}
  setSalvando(true);const criados:{clientes:string[];motoristas:string[];caminhoes:string[]}={clientes:[],motoristas:[],caminhoes:[]};
  try{
   const [clienteId,motoristaId,caminhaoId]=await Promise.all([
    resolverCliente(nomeCliente,criados.clientes),resolverMotorista(nomeMotorista,criados.motoristas),resolverCaminhao(placa,criados.caminhoes)
   ]);
   const {data:id,error}=await s.rpc('registrar_carregamento',{
    p_data:data,p_caminhao_id:caminhaoId,p_motorista_id:motoristaId,p_cliente_id:clienteId,
    p_itens:itensResolvidos.map(i=>({lote_id:i.lote!.id,quantidade:Number(i.quantidade),sobra_kg:Number(i.sobra_kg||0)}))
   });
   if(error)throw new Error(error.message);
   location.href='/carregamentos/'+id;
  }catch(e){
   await Promise.all([
    ...criados.clientes.map(id=>s.from('clientes').delete().eq('id',id)),
    ...criados.motoristas.map(id=>s.from('motoristas').delete().eq('id',id)),
    ...criados.caminhoes.map(id=>s.from('caminhoes').delete().eq('id',id))
   ]);
   setMsg(e instanceof Error?e.message:'Não foi possível salvar o carregamento.');
   setSalvando(false);
  }
 }

 return <>
  <div className="page-heading"><div><span className="eyebrow">Operação / Expedição</span><h1>Novo carregamento</h1><p>Preencha os dados da saída e selecione os lotes utilizados.</p></div><span className="count-pill">Nova operação</span></div>
  <section className="panel"><div className="panel-heading"><div><h2>Dados do carregamento</h2><p>Digite para localizar um cadastro ou informe um novo dado.</p></div><span className="panel-icon">01</span></div>
   <div className="form-grid">
    <label>Data<input type="date" value={data} onChange={e=>setData(e.target.value)}/></label>
    <label>Carreta (placa)<input list="op-caminhoes" value={cam} onChange={e=>setCam(e.target.value.toUpperCase())} placeholder="Selecione ou digite a placa"/><datalist id="op-caminhoes">{caminhoes.map(x=><option key={x.id} value={x.placa}/>)}</datalist></label>
    <label>Motorista<input list="op-motoristas" value={mot} onChange={e=>setMot(e.target.value)} placeholder="Selecione ou digite o nome"/><datalist id="op-motoristas">{motoristas.map(x=><option key={x.id} value={x.nome}/>)}</datalist></label>
    <label>Cliente<input list="op-clientes" value={cliente} onChange={e=>setCliente(e.target.value)} placeholder="Selecione ou digite o nome"/><datalist id="op-clientes">{clientes.map(x=><option key={x.id} value={x.nome}/>)}</datalist></label>
   </div>
   <p className="success-message">Se informar um nome ou placa ainda não cadastrado, ele será adicionado automaticamente ao salvar o carregamento.</p>
  </section>
  <div className="page-heading" style={{marginTop:26}}><div><span className="eyebrow">Composição da carga</span><h2 style={{fontSize:22}}>Lotes selecionados</h2><p>Digite o código do lote para localizar automaticamente e informe a quantidade de bags.</p></div></div>
  {itens.map((i,n)=>{const l=lotes.find(x=>x.id===i.lote_id);return <section className="panel" key={n}><div className="panel-heading"><div><h2>Lote {String(n+1).padStart(2,'0')}</h2><p>Digite o código ou escolha uma sugestão; depois informe quantidade e sobra.</p></div><span className="panel-icon">{String(n+1).padStart(2,'0')}</span></div><div className="form-grid"><label>Código do lote<input list={'op-lotes-'+n} value={i.lote_codigo} onChange={e=>{const codigo=e.target.value;const encontrado=lotes.find(x=>x.codigo.trim().toLocaleLowerCase('pt-BR')===codigo.trim().toLocaleLowerCase('pt-BR'));patch(n,{lote_codigo:codigo,lote_id:encontrado?.id||'',quantidade:encontrado?.id===i.lote_id?i.quantidade:''})}} placeholder="Digite ou selecione o código do lote"/><datalist id={'op-lotes-'+n}>{lotes.map(x=><option key={x.id} value={x.codigo}>{'Saldo: '+x.saldo_bags+' bags'}</option>)}</datalist></label>{l&&<><label>Quantidade de bags<input type="number" min="1" max={l.saldo_bags} value={i.quantidade} placeholder="Quantidade de bags" onChange={e=>patch(n,{quantidade:e.target.value})}/></label><label>Peso por bag<input value={l.peso_por_bag+' kg'} readOnly/></label><label>Sobra adicional (kg)<input type="number" min="0" step="0.001" value={i.sobra_kg} placeholder="0, se não houver sobra" onChange={e=>patch(n,{sobra_kg:e.target.value})}/></label></>}</div>{l&&<p className="success-message">Peso deste item: <strong>{(Number(i.quantidade||0)*l.peso_por_bag+Number(i.sobra_kg||0)).toLocaleString('pt-BR')} kg</strong></p>}<button type="button" className="danger" onClick={()=>setItens(old=>old.filter((_,k)=>k!==n))} disabled={itens.length===1}>Remover lote</button></section>})}
  <div className="row"><button type="button" className="secondary" onClick={()=>setItens(old=>[...old,{lote_id:'',lote_codigo:'',quantidade:'',sobra_kg:''}])}>＋ Adicionar outro lote</button></div>
  <section className="panel"><div className="panel-heading"><div><h2>Resumo da operação</h2><p>Confira o peso total antes de salvar.</p></div><span className="panel-icon">✓</span></div><div className="total">{total.toLocaleString('pt-BR',{minimumFractionDigits:3,maximumFractionDigits:3})} kg</div><button disabled={salvando||!cliente.trim()||!cam.trim()||!mot.trim()||itens.some(i=>(!i.lote_id&&!lotes.some(l=>l.codigo.trim().toLocaleLowerCase('pt-BR')===i.lote_codigo.trim().toLocaleLowerCase('pt-BR')))||!i.quantidade||Number(i.quantidade)<1)||itens.length===0||itens.some(i=>{const l=lotes.find(x=>x.id===i.lote_id)||lotes.find(x=>x.codigo.trim().toLocaleLowerCase('pt-BR')===i.lote_codigo.trim().toLocaleLowerCase('pt-BR'));return !l||Number(i.quantidade)>l.saldo_bags})} onClick={save}>{salvando?'Salvando...':'Salvar carregamento'}</button>{msg&&<p className="error-message">{msg}</p>}</section>
 </>
}
