/** Operações do Guia da obra: marcar itens, anotar e escolher a fase atual. */
import type { DataISO } from './datas';
import { ErroOperacao } from './operacoes';
import type { EstadoGuia, Projeto, RegistroItemGuia } from './tipos';

const LIMITE_NOTA = 500;

function comItem(p: Projeto, id: string, mudar: (r: RegistroItemGuia) => RegistroItemGuia): Projeto {
  const guia: EstadoGuia = p.guia ?? {};
  const itens = { ...(guia.itens ?? {}) };
  const novo = mudar({ ...(itens[id] ?? {}) });
  if (!novo.feito && !novo.nota) delete itens[id];
  else itens[id] = novo;
  return { ...p, guia: { ...guia, itens } };
}

export function marcarItemGuia(p: Projeto, id: string, feito: boolean, hoje: DataISO): Projeto {
  return comItem(p, id, (r) => {
    if (feito) return { ...r, feito: r.feito ?? hoje };
    const { feito: _f, ...resto } = r;
    return resto;
  });
}

export function anotarItemGuia(p: Projeto, id: string, texto: string, hoje: DataISO): Projeto {
  const nota = texto.trim();
  if (nota.length > LIMITE_NOTA) throw new ErroOperacao(`A nota pode ter até ${LIMITE_NOTA} letras.`);
  return comItem(p, id, (r) => {
    if (!nota) {
      const { nota: _n, notaEm: _e, ...resto } = r;
      return resto;
    }
    return { ...r, nota, notaEm: hoje };
  });
}

export function definirFaseAtual(p: Projeto, faseId: string): Projeto {
  return { ...p, guia: { ...(p.guia ?? {}), faseAtual: faseId } };
}
