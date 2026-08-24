# Sincroniza o preview a partir de ../landing_pages (repo oldlab-site).
# O preview espelha EXATAMENTE o que vai ao ar em oldlab.com.br:
# home na raiz + /lp, /lp-oferta e /formulario. Paginas dormentes ficam de fora.
# Uso:  .\sync.ps1        (depois: git add -A; git commit; git push)
$src = Join-Path $PSScriptRoot '..\landing_pages'

# 1) paginas em pasta + assets
foreach ($p in @('lp', 'lp-oferta', 'formulario', 'assets')) {
  $from = Join-Path $src $p
  $to = Join-Path $PSScriptRoot $p
  robocopy $from $to /MIR /NFL /NDL /NJH /NJS | Out-Null
  if ($LASTEXITCODE -ge 8) { Write-Error "robocopy falhou em $p (codigo $LASTEXITCODE)"; exit 1 }
  Write-Host "sync: $p ok"
}

# 2) home (raiz do site)
Copy-Item (Join-Path $src 'index.html') (Join-Path $PSScriptRoot 'index.html') -Force
Write-Host 'sync: index.html (home) ok'

# 3) limpeza de estrutura antiga (home/ virou a raiz)
$antiga = Join-Path $PSScriptRoot 'home'
if (Test-Path $antiga) { Remove-Item $antiga -Recurse -Force; Write-Host 'removido: home/ (estrutura antiga)' }

Write-Host 'Pronto. Agora: git add -A; git commit -m "chore: sync paginas"; git push'
