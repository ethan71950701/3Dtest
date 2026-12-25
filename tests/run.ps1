$py = "$env:TEMP\nh-test\v13\Scripts\python.exe"; $d = (& $py -c "import playwright,os;print(os.path.join(os.path.dirname(playwright.__file__),'driver'))").Trim()
$env:PW_DRIVER = "$d\package"; $env:ROOT = (Resolve-Path "$PSScriptRoot\..").Path; Set-Location $PSScriptRoot; $s = $args[0]; $r = @($args | Select-Object -Skip 1)
& "$d\node.exe" "$PSScriptRoot\$s" @r
