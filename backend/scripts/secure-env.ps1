param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('Protect', 'Unlock')]
  [string]$Action
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security

$envDir = Join-Path (Split-Path -Parent $PSScriptRoot) 'env'
$plainPath = Join-Path $envDir '.env'
$encryptedPath = Join-Path $envDir '.env.dpapi'
$editPath = Join-Path $envDir '.env.edit'
New-Item -ItemType Directory -Path $envDir -Force | Out-Null

if ($Action -eq 'Protect') {
  if (-not (Test-Path -LiteralPath $plainPath -PathType Leaf)) {
    throw 'No se encontró backend/env/.env. No se modificó ningún archivo.'
  }

  $plain = [IO.File]::ReadAllBytes($plainPath)
  $cipher = [Security.Cryptography.ProtectedData]::Protect(
    $plain,
    $null,
    [Security.Cryptography.DataProtectionScope]::CurrentUser
  )
  $temporaryPath = "$encryptedPath.tmp"
  [IO.File]::WriteAllText($temporaryPath, [Convert]::ToBase64String($cipher), [Text.Encoding]::ASCII)
  $checkCipher = [Convert]::FromBase64String([IO.File]::ReadAllText($temporaryPath))
  $checkPlain = [Security.Cryptography.ProtectedData]::Unprotect(
    $checkCipher,
    $null,
    [Security.Cryptography.DataProtectionScope]::CurrentUser
  )
  if ([Convert]::ToBase64String($plain) -cne [Convert]::ToBase64String($checkPlain)) {
    Remove-Item -LiteralPath $temporaryPath -Force
    throw 'La verificación criptográfica falló; el archivo original se conservó.'
  }

  Move-Item -LiteralPath $temporaryPath -Destination $encryptedPath -Force
  Remove-Item -LiteralPath $plainPath -Force
  Write-Output 'Archivo local protegido con DPAPI para el usuario actual de Windows.'
  Write-Output 'El contenido no se mostró ni se escribió en la salida.'
}
elseif ($Action -eq 'Unlock') {
  if (-not (Test-Path -LiteralPath $encryptedPath -PathType Leaf)) {
    throw 'No se encontró backend/env/.env.dpapi.'
  }
  $cipher = [Convert]::FromBase64String([IO.File]::ReadAllText($encryptedPath))
  $plain = [Security.Cryptography.ProtectedData]::Unprotect(
    $cipher,
    $null,
    [Security.Cryptography.DataProtectionScope]::CurrentUser
  )
  [IO.File]::WriteAllBytes($editPath, $plain)
  Write-Output 'Se creó backend/env/.env.edit para editar localmente. Su contenido no se mostró.'
  Write-Output 'Después de editar, reemplaza backend/env/.env y ejecuta Protect para volver a cifrar.'
}
