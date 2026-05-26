// src/supabaseHelpers.js
import { supabase } from './supabase';

export async function fetchTodos(tabela, colunas = '*') {
  const TAMANHO_LOTE = 1000;
  let todos = [];
  let pagina = 0;

  while (true) {
    const inicio = pagina * TAMANHO_LOTE;
    const fim = inicio + TAMANHO_LOTE - 1;
    const { data, error } = await supabase
      .from(tabela)
      .select(colunas)
      .range(inicio, fim);
    if (error) {
      console.error(`Erro ao buscar ${tabela}:`, error);
      break;
    }
    if (!data?.length) break;
    todos = [...todos, ...data];
    if (data.length < TAMANHO_LOTE) break;
    pagina++;
  }
  return todos;
}