# OLD LAB · Preview (espelho de oldlab.com.br)

Ambiente publico de revisao, publicado via GitHub Pages. Espelha exatamente o que esta
no ar em oldlab.com.br, para testar antes de publicar em producao.

- URL: https://designconverte.github.io/oldlab-preview/
- Estrutura: home na raiz + `/lp/`, `/lp-oferta/`, `/formulario/`
- Fonte da verdade: repositorio privado `oldlab-site` (as paginas sao copiadas de la)

As paginas carregam a tag canonical apontando para oldlab.com.br, entao o preview nao
compete com o site oficial na busca.

## Atualizar o preview

```powershell
.\sync.ps1
git add -A
git commit -m "chore: sync paginas"
git push
```

O GitHub Pages republica sozinho em 1 a 2 minutos apos o push.

## Regras

- Este repo e PUBLICO: nunca commitar documentos internos (copy strategy, briefings, dados).
- Paginas dormentes (metodo, lp1 e variacoes) ficam fora daqui.
- Os formularios apontam para o webhook de producao, entao envios de teste chegam no CRM real.
