'use client';
import {useState} from 'react';
export default function AuditoriaActions(){
 const [loading,setLoading]=useState(false),[msg,setMsg]=useState('');
 async function executar(){
  setLoading(true);setMsg('');
  try{const r=await fetch('/api/auditoria',{method:'POST'});const j=await r.json();if(!r.ok)throw new Error(j.error||'Não foi possível executar a auditoria.');setMsg('Auditoria concluída. Atualizando resultados...');window.location.reload();}
  catch(e){setMsg(e instanceof Error?e.message:'Falha ao executar auditoria.');}
  finally{setLoading(false);}
 }
 return <div style={{display:'grid',gap:8,justifyItems:'end'}}><button className="button" type="button" onClick={executar} disabled={loading}>{loading?'Executando...':'Executar agora'}</button>{msg&&<small role="status">{msg}</small>}</div>;
}
