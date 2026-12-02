$ErrorActionPreference = 'Stop'
$raiz = Resolve-Path (Join-Path $PSScriptRoot '..')
Set-Location $raiz

python -m pip install -r agente/requirements.txt
python -m pip install pyinstaller
python -m PyInstaller --clean --noconfirm agente/ITSM-Agent.spec

Write-Host 'Executavel criado em: dist/ITSM-Agent.exe'

$iscc = Get-Command ISCC.exe -ErrorAction SilentlyContinue
if ($iscc) {
    & $iscc.Source "instalador\ITSM-Agent.iss"
    if ($LASTEXITCODE -ne 0) {
        throw "Falha ao compilar o instalador Inno Setup."
    }
    Write-Host 'Instalador criado em: frontend/downloads/ITSM-Agent-Setup.exe'
} else {
    Write-Host 'ISCC.exe nao encontrado. Compile instalador/ITSM-Agent.iss manualmente no Inno Setup.'
}
