# Deploys Parivault to BNB testnet and points the web app at it.
# First run:  cast wallet import breakwater --interactive   (use a new wallet that holds only test BNB)
# The password is asked once to read the address, and again to sign a real deploy.
# Rehearse:   .\deploy.ps1          Deploy for real:  .\deploy.ps1 -Broadcast
# The council is this wallet and two more that the keeper works out from it, so that one person can test with it.
# For a council of three people, give their addresses:  -Members 0x...,0x...,0x...
param([switch]$Broadcast, [string]$Account = 'breakwater', [string[]]$Members)

$ErrorActionPreference = 'Stop'
# Records go to a short, permanent folder: this project's own path can exceed the Windows length limit.
$records = Join-Path $env:USERPROFILE 'breakwater-deploy'
$env:FOUNDRY_BROADCAST = Join-Path $records 'broadcast'
$env:FOUNDRY_CACHE_PATH = Join-Path $records 'cache'

Push-Location $PSScriptRoot
try {
    # Forge does not know a password-protected wallet's address until it signs, so it has to be told.
    Write-Host 'Enter the wallet password to read its public address.'
    $three = @(& node ../keeper/src/members.ts $Account | Where-Object { $_ -match '^0x[0-9a-fA-F]{40}$' })
    if ($LASTEXITCODE -ne 0 -or $three.Count -ne 3) { throw 'The wallet could not be opened. Check the password.' }
    $sender = $three[0]
    if (-not $Members) { $Members = $three }
    $env:COUNCIL = $Members -join ','
    Write-Host "Council: $env:COUNCIL"
    $balance = & cast balance $sender --ether --rpc-url 'https://bsc-testnet-rpc.publicnode.com'
    Write-Host "Wallet: $sender   Test BNB: $balance"

    $forgeArgs = @('script', 'script/Deploy.s.sol', '--rpc-url', 'bnb_smart_chain_testnet', '--account', $Account, '--sender', $sender,
        # Forge sometimes estimates almost zero here, and the network ignores such transactions.
        '--with-gas-price', '0.1gwei', '--priority-gas-price', '0.1gwei')
    if ($Broadcast) { $forgeArgs += '--broadcast' }
    & forge @forgeArgs
    if ($LASTEXITCODE -ne 0) { throw 'Deployment did not finish. Nothing was written to the web app.' }
    if (-not $Broadcast) { Write-Host 'Rehearsal only. Run again with -Broadcast to deploy.'; return }

    $run = Get-Content (Join-Path $env:FOUNDRY_BROADCAST 'Deploy.s.sol\97\run-latest.json') -Raw | ConvertFrom-Json
    $fund = ($run.transactions | Where-Object { $_.contractName -eq 'Parivault' -and $_.transactionType -eq 'CREATE' }).contractAddress
    if (-not $fund) { throw 'The records name no fund. Nothing was written to the web app.' }
    $block = [Convert]::ToInt64($run.receipts[0].blockNumber, 16)
    $lines = "VITE_FUND_ADDRESS=$fund", "VITE_FUND_BLOCK=$block"
    [IO.File]::WriteAllLines((Join-Path $PSScriptRoot '..\web\.env.local'), $lines)
    Write-Host "Deployed: https://testnet.bscscan.com/address/$fund"
}
finally { Pop-Location }
