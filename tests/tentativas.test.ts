/** Freio de tentativas de senha e recuperação (sem dados reais). */
import { describe, expect, it } from 'vitest';
import {
  ESTADO_INICIAL, alertaDeTentativas, esperaDepoisDoErro, mensagemDeErro, registrarErro, segundosParaEsperar, sugerirRecuperacao,
} from '../src/app/tentativas';
import { telaBloqueio } from '../src/app/telas-seguranca';

const T0 = Date.UTC(2026, 11, 22, 15, 0, 0);

describe('freio de tentativas de senha', () => {
  it('1º erro só avisa; 2º espera 30 s; 3º em diante 1 min', () => {
    expect([1, 2, 3, 4, 9].map(esperaDepoisDoErro)).toEqual([0, 30, 60, 60, 60]);
    const e1 = registrarErro(ESTADO_INICIAL, T0);
    expect(segundosParaEsperar(e1, T0)).toBe(0);
    expect(sugerirRecuperacao(e1)).toBe(false);
    const e2 = registrarErro(e1, T0);
    expect(segundosParaEsperar(e2, T0)).toBe(30);
    expect(segundosParaEsperar(e2, T0 + 29_500)).toBe(1);
    expect(segundosParaEsperar(e2, T0 + 30_000)).toBe(0);
    const e3 = registrarErro(e2, T0 + 30_000);
    expect(segundosParaEsperar(e3, T0 + 30_000)).toBe(60);
    expect(sugerirRecuperacao(e3)).toBe(true);
    expect(mensagemDeErro(e3, T0 + 30_000)).toBe('Senha incorreta (3ª tentativa). Aguarde 60 segundos para tentar de novo.');
    expect(mensagemDeErro(e1, T0)).toBe('Senha incorreta (1ª tentativa).');
  });

  it('depois de entrar, avisa quantas senhas erradas houve (sem e-mail: o app não tem servidor)', () => {
    expect(alertaDeTentativas(ESTADO_INICIAL)).toBeUndefined();
    const e = registrarErro(registrarErro(ESTADO_INICIAL, T0), T0);
    const a = alertaDeTentativas(e)!;
    expect(a).toMatch(/^Antes desta entrada, houve 2 tentativas de senha errada \(a última em 22\/12 às \d\d:00\)/);
    expect(a).toContain('troque a senha');
  });

  it('tela de bloqueio: a partir do 3º erro abre "Esqueci a senha" com recuperação pelo Face ID', () => {
    const fechada = telaBloqueio(true, 'x', true, false).html;
    expect(fechada).not.toMatch(/<details[^>]*open/);
    const aberta = telaBloqueio(true, 'x', true, true).html;
    expect(aberta).toMatch(/<details class="ajuda" open>/);
    expect(aberta).toContain('data-acao="recuperar-senha"');
    // sem Face ID não há como recuperar: só a explicação
    expect(telaBloqueio(false, 'x', true, true).html).not.toContain('recuperar-senha');
  });
});

describe('tela de entrada (textos e desenho)', () => {
  it('mostra "Obra", a frase e o aviso de proteção depois de "Esqueci a senha"', () => {
    const html = telaBloqueio(true).html;
    expect(html).toContain('<h1>Obra</h1>');
    expect(html).not.toContain('APP OBRA');
    const iFrase = html.indexOf('Sua construção na palma da mão.');
    const iEsqueci = html.indexOf('Esqueci a senha');
    const iProtegido = html.indexOf('Os dados estão protegidos.');
    expect(iFrase).toBeGreaterThan(html.indexOf('<h1>Obra</h1>'));
    expect(iEsqueci).toBeGreaterThan(iFrase);
    expect(iProtegido).toBeGreaterThan(iEsqueci);
  });
  it('o desenho da casa não usa estilo embutido (bloqueado pela segurança do app)', () => {
    const html = telaBloqueio(true).html;
    expect(html).toContain('class="casa-svg"');
    expect(html).not.toMatch(/style=/);
    expect(html).not.toMatch(/https?:\/\//);
  });
});
