$root = Join-Path $env:LOCALAPPDATA 'LEXI'
$bin = Join-Path $root 'postgres\pgsql\bin'
$data = Join-Path $root 'data'
& (Join-Path $bin 'pg_ctl.exe') -D $data stop -m fast
