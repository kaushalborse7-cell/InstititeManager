param(
    [switch]$Remote,
    [switch]$SeedDemo
)
$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
Push-Location $project
$temp = $null
try {
    $scope = if ($Remote) { '--remote' } else { '--local' }
    $database = 'education-erp-dev'
    if ($Remote) {
        Write-Host "REMOTE TARGET: $database. Migrations change the shared development database." -ForegroundColor Yellow
        if ((Read-Host 'Type education-erp-dev to continue') -ne $database) {
            throw 'Remote action cancelled.'
        }
    }
    & npx.cmd wrangler d1 migrations apply $database $scope
    if ($LASTEXITCODE -ne 0) { throw 'Migration failed. Stop and inspect the output.' }

    if ($SeedDemo) {
        # Combine the guard and sorted module seed files. One remote import is atomic.
        $seedRoot = Join-Path $project 'database/d1/seeds'
        $parts = @((Get-Content -Raw (Join-Path $project 'database/d1/seed-guard.sql')))
        foreach ($file in (Get-ChildItem $seedRoot -Filter '*.sql' | Sort-Object Name)) {
            $parts += (Get-Content -Raw $file.FullName)
        }
        $temp = Join-Path ([System.IO.Path]::GetTempPath()) ("education-erp-demo-" + [Guid]::NewGuid().ToString() + ".sql")
        [IO.File]::WriteAllText($temp, ($parts -join ([Environment]::NewLine + [Environment]::NewLine)), [System.Text.UTF8Encoding]::new($false))
        & npx.cmd wrangler d1 execute $database $scope "--file=$temp"
        if ($LASTEXITCODE -ne 0) { throw 'Demo seed failed or is already applied. Inspect demo_seed_history; do not delete live tables.' }
    }
    & npx.cmd wrangler d1 execute $database $scope --command="SELECT COUNT(*) AS students FROM students;"
    if ($LASTEXITCODE -ne 0) { throw 'Verification query failed.' }
}
finally {
    if ($temp -and (Test-Path $temp)) { Remove-Item -LiteralPath $temp }
    Pop-Location
}
