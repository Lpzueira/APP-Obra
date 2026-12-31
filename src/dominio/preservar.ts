/**
 * Ao importar uma planilha de novo, guarda o que só existe no app e não vai para o Excel:
 * marcações do Guia da obra, desenho da casa, andamento estimado e checklists da vistoria.
 * O que vem do Excel (gastos, entradas, CAIXA, orçamento) é substituído normalmente.
 */
import type { Projeto } from './tipos';

export function preservarDadosDoApp(novo: Projeto, antigo: Projeto | undefined): Projeto {
  if (!antigo) return novo;
  return {
    ...novo,
    ...(antigo.guia ? { guia: antigo.guia } : {}),
    ...(antigo.desenhoCasa ? { desenhoCasa: antigo.desenhoCasa } : {}),
    ...(antigo.andamentoEstimado?.length ? { andamentoEstimado: antigo.andamentoEstimado } : {}),
    ...(antigo.caixa.checklists && Object.keys(antigo.caixa.checklists).length
      ? { caixa: { ...novo.caixa, checklists: { ...antigo.caixa.checklists, ...(novo.caixa.checklists ?? {}) } } }
      : {}),
  };
}
