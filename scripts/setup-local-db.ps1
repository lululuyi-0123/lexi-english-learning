$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$root = Join-Path $env:LOCALAPPDATA 'LEXI'
$bin = Join-Path $root 'postgres\pgsql\bin'
$data = Join-Path $root 'data'
$adminFile = Join-Path $root 'postgres-admin.txt'
$envFile = Join-Path $project '.env'
if (Test-Path -LiteralPath $envFile) { throw '.env 已存在。为保护现有配置，初始化脚本不会覆盖它。' }
if (Test-Path -LiteralPath $data) { throw 'PostgreSQL 数据目录已存在。请先检查现有实例，避免覆盖数据。' }
if (-not (Test-Path -LiteralPath (Join-Path $bin 'initdb.exe'))) { throw 'PostgreSQL 二进制文件不存在。' }
New-Item -ItemType Directory -Force -Path $root | Out-Null
$adminPassword = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24))
$appPassword = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24))
$sessionSecret = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
[IO.File]::WriteAllText($adminFile, $adminPassword + "`n")
& (Join-Path $bin 'initdb.exe') -D $data -U postgres --encoding=UTF8 --locale=C --auth=scram-sha-256 --pwfile=$adminFile
if ($LASTEXITCODE -ne 0) { throw 'initdb 初始化失败。' }
& (Join-Path $bin 'pg_ctl.exe') -D $data -l (Join-Path $root 'postgres.log') -o '-h 127.0.0.1 -p 5432' start
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL 启动失败。' }
$env:PGPASSWORD = $adminPassword
$psql = Join-Path $bin 'psql.exe'
"CREATE ROLE lexi LOGIN PASSWORD '$appPassword';" | & $psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 5432 -U postgres -d postgres -q
if ($LASTEXITCODE -ne 0) { throw '创建 LEXI 用户失败。' }
'CREATE DATABASE lexi OWNER lexi;' | & $psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 5432 -U postgres -d postgres -q
if ($LASTEXITCODE -ne 0) { throw '创建 LEXI 数据库失败。' }
Remove-Item Env:PGPASSWORD
$template = [IO.File]::ReadAllText((Join-Path $project '.env.example'))
$template = $template.Replace('postgresql://lexi:CHANGE_ME@localhost:5432/lexi?schema=public', "postgresql://lexi:$appPassword@127.0.0.1:5432/lexi?schema=public")
$template = $template.Replace('replace-with-a-long-random-secret', $sessionSecret)
[IO.File]::WriteAllText($envFile, $template)
Write-Host 'LEXI 专用数据库和用户已创建；本地 .env 已配置。密码未输出。'
