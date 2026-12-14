'use client';
import {useEffect,useState} from 'react';
import {createClient} from '@/lib/supabase/client';

type Lote={id:string;codigo:string;cultivar:string|null;categoria:string|null;quantidade_original:number;saldo_bags:number;peso_por_bag:number;ativo:boolean};
export default function Lotes(){
 const s=createClient();
 const [rows,setRows]=useState<Lote[]>([]);
 const [codigo,setCodigo]=useState(''),[cultivar,setCultivar]=useState(''),[categoria,setCategoria]=useState('');
 const [qtd,setQtd]=useState(1),[peso,setPeso]=useState(0),[msg,setMsg]=useState('');
 const [podeGerenciar,setPodeGerenciar]=useState(false),[editando,setEditando]=useState<string|null>(null);
 async function load(){
  const [{data,error},{data:{user}}]=await Promise.all([s.from('lotes').select('*').order('codigo'),s.auth.getUser()]);
  if(error){setMsg(error.message);return}
  setRows((data??[]) as Lote[]);
  if(user){
   const {data:profile}=await s.from('profiles').select('role,permissoes,ativo').eq('id',user.id).single();
   setPodeGerenciar(!!profile?.ativo&&(profile.role==='admin'||profile.permissoes?.lotes===true));
  }
 }
 useEffect(()=>{load()},[]);
 function limpar(){setCodigo('');setCultivar('');setCategoria('');setQtd(1);setPeso(0);setEditando(null)}
 async function salvar(e:React.FormEvent){
  e.preventDefault();setMsg('');
  if(editando){
   const atual=rows.find(x=>x.id===editando);
   if(!atual)return;
   if(qtd<atual.quantidade_original-atual.saldo_bags){setMsg('A quantidade original não pode ficar abaixo das bags já utilizadas.');return}
   const {error}=await s.from('lotes').update({codigo,cultivar,categoria,quantidade_original:qtd,saldo_bags:atual.saldo_bags+(qtd-atual.quantidade_original),peso_por_bag:peso}).eq('id',editando);
   if(error){setMsg(error.message);return}
   setMsg('Lote atualizado no banco de dados.');
  }else{
   const {error}=await s.from('lotes').insert({codigo,cultivar,categoria,quantidade_original:qtd,saldo_bags:qtd,peso_por_bag:peso});
   if(error){setMsg(error.message);return}
   setMsg('Lote cadastrado no banco de dados.');
  }
  limpar();await load();
 }
 function editar(x:Lote){setEditando(x.id);setCodigo(x.codigo);setCultivar(x.cultivar??'');setCategoria(x.categoria??'');setQtd(x.quantidade_original);setPeso(Number(x.peso_por_bag));setMsg('')}
 async function excluir(x:Lote){
  if(!confirm('Excluir o lote '+x.codigo+'? Se houver histórico, ele será desativado para preservar os registros.'))return;
  const {data,error}=await s.rpc('excluir_lote',{p_lote_id:x.id});
  if(error){setMsg(error.message);return}
  setMsg(data==='desativado'?'O lote possui histórico e foi desativado, sem apagar registros.':'Lote excluído.');
  await load();
 }
 return <><div className="row" style={{justifyContent:'space-between'}}><h1>Cadastro de lotes</h1><span className="status">{podeGerenciar?'Gestão autorizada':'Somente consulta'}</span></div>
 {podeGerenciar&&<section className="card"><h2>{editando?'Editar lote':'Cadastrar lote'}</h2><form onSubmit={salvar}><div className="grid">
 <label>Código<input value={codigo} onChange={e=>setCodigo(e.target.value)} required/></label>
 <label>Cultivar<input value={cultivar} onChange={e=>setCultivar(e.target.value)} required/></label>
 <label>Categoria<input value={categoria} onChange={e=>setCategoria(e.target.value)} required/></label>
 <label>Quantidade original de bags<input type="number" min="1" value={qtd} onChange={e=>setQtd(Number(e.target.value))} required/></label>
 <label>Peso por bag (kg)<input type="number" step="0.001" min="0.001" value={peso} onChange={e=>setPeso(Number(e.target.value))} required/></label>
 </div><div className="row"><button type="submit">{editando?'Salvar alterações':'Cadastrar lote'}</button>{editando&&<button type="button" className="secondary" onClick={limpar}>Cancelar edição</button>}</div></form></section>}
 {msg&&<p className="status">{msg}</p>}
 <section className="card"><h2>Lotes cadastrados</h2><div className="table-wrap"><table><thead><tr><th>Lote</th><th>Cultivar</th><th>Categoria</th><th>Qtd. original</th><th>Saldo</th><th>Kg/bag</th><th>Situação</th>{podeGerenciar&&<th>Ações</th>}</tr></thead><tbody>{rows.map(x=><tr key={x.id}><td>{x.codigo}</td><td>{x.cultivar??'—'}</td><td>{x.categoria??'—'}</td><td>{x.quantidade_original}</td><td>{x.saldo_bags}</td><td>{x.peso_por_bag}</td><td>{x.ativo?'Ativo':'Inativo'}</td>{podeGerenciar&&<td><div className="row"><button type="button" className="secondary" onClick={()=>editar(x)}>Editar</button><button type="button" className="danger" onClick={()=>excluir(x)}>Excluir</button></div></td>}</tr>)}</tbody></table></div></section></>
}