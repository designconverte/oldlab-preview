# Sincroniza as paginas aprovadas a partir de ../landing_pages (repo oldlab-site)
# Uso:  .\sync.ps1        (depois: git add -A; git commit; git push)
$src = Join-Path $PSScriptRoot '..\landing_pages'
$pages = @('home', 'lp', 'lp-oferta', 'formulario', 'assets')

foreach ($p in $pages) {
  $from = Join-Path $src $p
  $to = Join-Path $PSScriptRoot $p
  robocopy $from $to /MIR /NFL /NDL /NJH /NJS | Out-Null
  if ($LASTEXITCODE -ge 8) { Write-Error "robocopy falhou em $p (codigo $LASTEXITCODE)"; exit 1 }
  Write-Host "sync: $p ok"
}
Write-Host 'Pronto. Agora: git add -A; git commit -m "chore: sync paginas"; git push'
