$ErrorActionPreference = 'Stop'
$goc = Split-Path -Parent $PSScriptRoot
$dongGoi = $PSScriptRoot
$build = Join-Path $dongGoi 'build'
$app = Join-Path $build 'app'
$iscc = 'C:\Program Files (x86)\Inno Setup 6\ISCC.exe'

function Chay($moTa, [scriptblock]$lenh) {
    Write-Host "== $moTa"
    & $lenh
    if ($LASTEXITCODE -ne 0) { throw "Lỗi ở bước: $moTa (mã $LASTEXITCODE)" }
}

if (Test-Path $build) { Remove-Item $build -Recurse -Force }
New-Item -ItemType Directory -Force $app, (Join-Path $app 'node'), (Join-Path $app 'mau'), (Join-Path $dongGoi 'out') | Out-Null

Push-Location (Join-Path $goc 'frontend')
$env:VITE_API_BASE = '/api'
Chay 'Build giao diện' { npm run build }
Remove-Item Env:VITE_API_BASE
Pop-Location
Copy-Item (Join-Path $goc 'frontend\dist') (Join-Path $app 'frontend') -Recurse

$backend = Join-Path $app 'backend'
New-Item -ItemType Directory -Force (Join-Path $backend 'prisma') | Out-Null
Copy-Item (Join-Path $goc 'backend\package.json'), (Join-Path $goc 'backend\package-lock.json') $backend
Copy-Item (Join-Path $goc 'backend\src') (Join-Path $backend 'src') -Recurse
Remove-Item (Join-Path $backend 'src\tests') -Recurse -Force

$schema = [IO.File]::ReadAllText((Join-Path $goc 'backend\prisma\schema.prisma'))
$schema = $schema.Replace('provider = "mysql"', 'provider = "sqlite"') -replace '\s*@db\.Text', ''
[IO.File]::WriteAllText((Join-Path $backend 'prisma\schema.prisma'), $schema, (New-Object Text.UTF8Encoding($false)))

$dbMau = Join-Path $app 'mau\phongvan.db'
Push-Location $backend
$env:DATABASE_URL = 'file:' + $dbMau.Replace('\', '/')
$env:AI_PROVIDER = 'mock'
Chay 'Cài thư viện backend' { npm ci --no-audit --no-fund }
Chay 'Sinh Prisma Client cho SQLite' { npx prisma generate }
Chay 'Tạo cơ sở dữ liệu mẫu' { npx prisma db push --skip-generate }
Chay 'Nạp dữ liệu mẫu' { node src/seed.js }
Chay 'Bỏ thư viện chỉ dùng khi phát triển' { npm prune --omit=dev --no-audit --no-fund }
Remove-Item Env:DATABASE_URL, Env:AI_PROVIDER
Pop-Location

Copy-Item (Get-Command node).Source (Join-Path $app 'node\node.exe')
Copy-Item (Join-Path $dongGoi 'khoi-dong.mjs'), (Join-Path $dongGoi 'dung.mjs'), (Join-Path $dongGoi 'HUONG-DAN.txt') $app
Copy-Item (Join-Path $goc 'frontend\public\favicon.ico') (Join-Path $app 'logo.ico')
foreach ($vbs in 'KhoiDong.vbs', 'Dung.vbs') {
    $noiDung = [IO.File]::ReadAllText((Join-Path $dongGoi $vbs), [Text.Encoding]::UTF8)
    [IO.File]::WriteAllText((Join-Path $app $vbs), $noiDung, [Text.Encoding]::Unicode)
}

if (Get-ChildItem $app -Recurse -Force -Filter '.env*') { throw 'Phát hiện tệp .env trong gói, dừng để tránh lộ khóa API.' }

$ngonNgu = 'C:\Program Files (x86)\Inno Setup 6\Languages\Vietnamese.isl'
if (-not (Test-Path $ngonNgu)) { $ngonNgu = 'C:\Program Files (x86)\Inno Setup 6\Default.isl' }
Push-Location $dongGoi
Chay 'Tạo bộ cài bằng Inno Setup' { & $iscc "/DTepNgonNgu=$ngonNgu" 'PhongVanAI.iss' }
Pop-Location

Get-ChildItem (Join-Path $dongGoi 'out') | ForEach-Object { '{0}  {1:N1} MB' -f $_.FullName, ($_.Length / 1MB) }
