# OLD LAB · Preview para aprovação

Ambiente público de revisão do cliente, publicado via GitHub Pages.

- URL: https://designconverte.github.io/oldlab-preview/
- Páginas publicadas: `/home/`, `/lp/`, `/lp-oferta/`, `/formulario/`
- Fonte da verdade: repositório privado `oldlab-site` (as páginas são copiadas de lá)

## Atualizar o preview

```powershell
.\sync.ps1
git add -A
git commit -m "chore: sync paginas"
git push
```

O GitHub Pages republica sozinho em 1 a 2 minutos após o push.

## Regras

- Este repo é PÚBLICO: nunca commitar documentos internos (copy strategy, briefings, dados).
- Páginas em teste (metodo, lp1 e variações) ficam fora daqui até serem aprovadas.
