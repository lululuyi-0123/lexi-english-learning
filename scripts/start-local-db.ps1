$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'LEXI'
$bin = Join-Path $root 'postgres\pgsql\bin'
$data = Join-Path $root 'data'
if (-not (Test-Path -LiteralPath (Join-Path $bin 'pg_ctl.exe'))) { throw '本地 PostgreSQL 二进制文件不存在。' }
if (-not (Test-Path -LiteralPath (Join-Path $data 'PG_VERSION'))) { throw '数据库尚未初始化。' }
& (Join-Path $bin 'pg_ctl.exe') -D $data status *> $null
if ($LASTEXITCODE -eq 0) { Write-Host 'LEXI PostgreSQL 已运行。'; exit 0 }
& (Join-Path $bin 'pg_ctl.exe') -D $data -l (Join-Path $root 'postgres.log') -o '-h 127.0.0.1 -p 5432' start
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL 启动失败。' }
