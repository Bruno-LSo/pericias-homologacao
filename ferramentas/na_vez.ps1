# ferramentas/na_vez.ps1
# Roda um comando só quando não há outro navegador de teste aberto e há 3 GB livres (1 coisa pesada por vez).
# Uso: powershell -File ferramentas/na_vez.ps1 py -3.12 ferramentas/conferir.py navegacao
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Comando)

$limite = (Get-Date).AddMinutes(30)
while ($true) {
    $navegadores = @(Get-CimInstance Win32_Process -Filter "Name='chrome.exe' or Name='chrome-headless-shell.exe'" |
        Where-Object { $_.CommandLine -match 'playwright' }).Count
    $livre = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory / 1MB
    if ($navegadores -eq 0 -and $livre -ge 3) { break }
    if ((Get-Date) -gt $limite) { Write-Output "Desisti depois de 30 minutos: $navegadores navegadores abertos, $([math]::Round($livre, 1)) GB livres."; exit 2 }
    Write-Output ("{0:HH:mm:ss} esperando: {1} navegadores abertos, {2:N1} GB livres" -f (Get-Date), $navegadores, $livre)
    $espera = if ($livre -lt 3) { 300 } else { 20 }
    Start-Sleep -Seconds $espera
}
Write-Output ("{0:HH:mm:ss} na vez: 0 navegadores, {1:N1} GB livres" -f (Get-Date), $livre)
& $Comando[0] $Comando[1..($Comando.Length - 1)]
exit $LASTEXITCODE
