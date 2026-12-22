/** Criptografia e backup (dados inventados). */
import {
  ErroCofre, abrirBackup, chaveDoFaceId, cifrarProjeto, criarBackup, decifrarProjeto, deBase64, destrancarChave,
  destrancarPelaSenha, ITERACOES_PBKDF2, lerArquivoBackup, novaChaveDosDados, paraBase64, trancarChave, trancarPelaSenha,
  validarProjeto, validarSenha,
} from '../src/app/cofre';
import { diasDesde, lembreteBackup } from '../src/app/telas-seguranca';
import { projetoExemplo } from './exemplo';

const RAPIDO = 1_000; // rodadas reduzidas só para o teste ficar rápido

describe('cofre: criptografia dos dados', () => {
  it('usa 600 mil rodadas de PBKDF2 por padrão', () => {
    expect(ITERACOES_PBKDF2).toBe(600_000);
  });

  it('base64 vai e volta, inclusive com arquivos grandes', () => {
    const b = new Uint8Array(100_000).map((_, i) => i % 256);
    expect(deBase64(paraBase64(b))).toEqual(b);
  });

  it('cifra e decifra o projeto; o conteúdo cifrado não mostra nenhum texto', async () => {
    const chave = await novaChaveDosDados();
    const p = projetoExemplo();
    const c = await cifrarProjeto(chave, p);
    expect(atob(c.ct)).not.toContain('Loja');
    expect(JSON.stringify(c)).not.toContain('Cimento');
    expect(await decifrarProjeto(chave, c)).toEqual(p);
  });

  it('cada gravação usa um vetor novo (o mesmo conteúdo não gera o mesmo cifrado)', async () => {
    const chave = await novaChaveDosDados();
    const a = await cifrarProjeto(chave, projetoExemplo());
    const b = await cifrarProjeto(chave, projetoExemplo());
    expect(a.iv).not.toBe(b.iv);
    expect(a.ct).not.toBe(b.ct);
  });

  it('chave errada ou conteúdo alterado: erro claro, nunca dados pela metade', async () => {
    const chave = await novaChaveDosDados();
    const c = await cifrarProjeto(chave, projetoExemplo());
    await expect(decifrarProjeto(await novaChaveDosDados(), c)).rejects.toBeInstanceOf(ErroCofre);
    const bytes = deBase64(c.ct);
    bytes[10] = bytes[10]! ^ 1;
    await expect(decifrarProjeto(chave, { ...c, ct: paraBase64(bytes) })).rejects.toBeInstanceOf(ErroCofre);
  });

  it('senha certa destranca a chave; senha errada não', async () => {
    const chave = await novaChaveDosDados();
    const t = await trancarPelaSenha(chave, 'senha-de-teste-1', RAPIDO);
    const volta = await destrancarPelaSenha(t, 'senha-de-teste-1');
    const c = await cifrarProjeto(chave, projetoExemplo());
    expect((await decifrarProjeto(volta, c)).lancamentos).toHaveLength(4);
    await expect(destrancarPelaSenha(t, 'senha-de-teste-2')).rejects.toThrow('Senha incorreta.');
  });

  it('acentos na senha funcionam do mesmo jeito em qualquer teclado', async () => {
    const chave = await novaChaveDosDados();
    const t = await trancarPelaSenha(chave, 'caf\u00e9 da obra', RAPIDO); // é pronto
    await expect(destrancarPelaSenha(t, 'cafe\u0301 da obra')).resolves.toBeDefined(); // e + acento
  });

  it('Face ID: o segredo do PRF tranca e destranca a chave dos dados', async () => {
    const chave = await novaChaveDosDados();
    const segredo = crypto.getRandomValues(new Uint8Array(32)).buffer;
    const t = await trancarChave(chave, await chaveDoFaceId(segredo));
    const volta = await destrancarChave(t, await chaveDoFaceId(segredo));
    const c = await cifrarProjeto(chave, projetoExemplo());
    expect(await decifrarProjeto(volta, c)).toEqual(projetoExemplo());
    const outro = crypto.getRandomValues(new Uint8Array(32)).buffer;
    await expect(destrancarChave(t, await chaveDoFaceId(outro))).rejects.toBeInstanceOf(ErroCofre);
  });

  it('regras da senha', () => {
    expect(validarSenha('curta', 'curta')).toMatch(/8 caracteres/);
    expect(validarSenha('sem-maiuscula-1', 'sem-maiuscula-1')).toMatch(/maiúscula/);
    expect(validarSenha('Senha-boa-1', 'Senha-boa-2')).toMatch(/não são iguais/);
    expect(validarSenha('Senhaboa', 'Senhaboa')).toBeUndefined(); // 8 caracteres + 1 maiúscula; especial é opcional
    expect(validarSenha('Éobra123', 'Éobra123')).toBeUndefined(); // maiúscula acentuada vale
  });
});

describe('backup', () => {
  it('abre só com a senha, em outro aparelho (sem o Face ID)', async () => {
    const chave = await novaChaveDosDados();
    const t = await trancarPelaSenha(chave, 'senha-do-backup', RAPIDO);
    const texto = await criarBackup(chave, t, projetoExemplo(), new Date('2030-02-05T12:00:00Z'));
    expect(texto).not.toContain('Loja');
    const b = lerArquivoBackup(texto);
    expect(b.criadoEm).toBe('2030-02-05T12:00:00.000Z');
    const { projeto } = await abrirBackup(b, 'senha-do-backup');
    expect(projeto).toEqual(projetoExemplo());
    await expect(abrirBackup(b, 'outra-senha-qualquer')).rejects.toThrow('Senha incorreta.');
  });

  it('recusa arquivo que não é backup e backup de versão mais nova', () => {
    expect(() => lerArquivoBackup('não é json')).toThrow(/não é um backup/);
    expect(() => lerArquivoBackup('{"a":1}')).toThrow(/não é um backup/);
    expect(() => lerArquivoBackup(JSON.stringify({ app: 'APP OBRA', tipo: 'backup', versao: 2, chave: {}, dados: {} }))).toThrow(/versão mais nova/);
  });

  it('recusa conteúdo que não é um projeto', () => {
    expect(() => validarProjeto({ lancamentos: [] })).toThrow(ErroCofre);
    expect(validarProjeto(projetoExemplo())).toBeTruthy();
  });

  it('lembrete de backup na tela inicial', () => {
    const agora = new Date('2030-02-10T12:00:00Z');
    expect(lembreteBackup(false, undefined, agora)).toMatch(/ainda não têm senha/);
    expect(lembreteBackup(true, undefined, agora)).toMatch(/nenhum backup/);
    expect(lembreteBackup(true, '2030-02-05T12:00:00Z', agora)).toBeUndefined();
    expect(lembreteBackup(true, '2030-02-01T12:00:00Z', agora)).toMatch(/há 9 dias/);
    expect(diasDesde('2030-02-10T08:00:00Z', agora)).toBe(0);
  });
});
