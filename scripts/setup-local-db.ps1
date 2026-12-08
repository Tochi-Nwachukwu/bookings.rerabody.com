#Requires -RunAsAdministrator
<#
  One-time local database setup for Rera Bookings (Windows, PostgreSQL 17).

  - Sets a DEMO password on the "postgres" admin account (you forgot / don't have it).
  - Creates the app login and the rera_bookings database.
  - Temporarily allows a password-free login for "postgres" from this PC only,
    and ALWAYS puts pg_hba.conf back afterwards (even if something fails).

  Run from an Administrator PowerShell:
    powershell -ExecutionPolicy Bypass -File scripts\setup-local-db.ps1

  Change the demo passwords later with:
    psql -U postgres -h localhost -c "ALTER USER postgres PASSWORD 'new-one';"
    psql -U postgres -h localhost -c "ALTER USER rera PASSWORD 'new-one';"
  (then update DATABASE_URL in apps/api/.env)
#>
param(
  [string]$PostgresPassword = 'ReraPgDemo2026',
  [string]$AppUser = 'rera',
  [string]$AppPassword = 'ReraAppDemo2026',
  [string]$Database = 'rera_bookings',
  [string]$PgHome = 'C:\Program Files\PostgreSQL\17',
  [string]$ServiceName = 'postgresql-x64-17'
)

$ErrorActionPreference = 'Stop'
$hba = Join-Path $PgHome 'data\pg_hba.conf'
$backup = "$hba.rera-backup"
$psql = Join-Path $PgHome 'bin\psql.exe'

function Invoke-Sql([string]$Sql, [string]$Db = 'postgres') {
  $out = & $psql -U postgres -h 127.0.0.1 -d $Db -v ON_ERROR_STOP=1 -tAc $Sql
  if ($LASTEXITCODE -ne 0) { throw "psql failed: $Sql" }
  return $out
}

Write-Host "Backing up $hba"
Copy-Item $hba $backup -Force
$original = [IO.File]::ReadAllText($hba)

try {
  # Rules are read top-down; these two lines win for postgres from this PC only.
  $temporary = "host all postgres 127.0.0.1/32 trust`r`nhost all postgres ::1/128 trust`r`n"
  [IO.File]::WriteAllText($hba, $temporary + $original)
  Write-Host 'Restarting PostgreSQL with a temporary local rule...'
  Restart-Service $ServiceName
  Start-Sleep -Seconds 3

  Write-Host 'Setting the demo password for postgres'
  Invoke-Sql "ALTER USER postgres PASSWORD '$PostgresPassword';" | Out-Null

  Write-Host "Creating login '$AppUser'"
  $exists = Invoke-Sql "SELECT 1 FROM pg_roles WHERE rolname = '$AppUser';"
  if ($exists -eq '1') {
    Invoke-Sql "ALTER ROLE $AppUser WITH LOGIN CREATEDB PASSWORD '$AppPassword';" | Out-Null
  } else {
    # CREATEDB lets Prisma make its temporary "shadow" database during migrations.
    Invoke-Sql "CREATE ROLE $AppUser WITH LOGIN CREATEDB PASSWORD '$AppPassword';" | Out-Null
  }

  Write-Host "Creating database '$Database'"
  $dbExists = Invoke-Sql "SELECT 1 FROM pg_database WHERE datname = '$Database';"
  if ($dbExists -ne '1') {
    Invoke-Sql "CREATE DATABASE $Database OWNER $AppUser;" | Out-Null
  }
}
finally {
  Write-Host 'Restoring the original pg_hba.conf'
  [IO.File]::WriteAllText($hba, $original)
  Restart-Service $ServiceName
}

Write-Host ''
Write-Host 'Done. Demo credentials (change them later):' -ForegroundColor Green
Write-Host "  postgres admin : postgres / $PostgresPassword"
Write-Host "  app login      : $AppUser / $AppPassword"
Write-Host "  DATABASE_URL   : postgresql://${AppUser}:${AppPassword}@localhost:5432/${Database}"
