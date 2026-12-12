@echo off
chcp 65001 >nul
echo [INICIAR-AUDITOR] Verificando ambiente Node.js...

node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERRO] Node.js nao encontrado ou nao instalado no PATH.
    echo Por favor, instale o Node.js v18+ antes de continuar.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [INICIAR-AUDITOR] Instalando dependencias do projeto (npm install)...
    call npm install
    if %errorlevel% neq 0 (
        echo [ERRO] Falha ao executar npm install.
        pause
        exit /b 1
    )
)

if not exist "data\receita\calculadora-pro.db" (
    echo [INICIAR-AUDITOR] Banco de dados SQLite da Receita nao encontrado. Compilando base...
    node scripts\build-receita-db.mjs
    if %errorlevel% neq 0 (
        echo [ERRO] Falha ao compilar base de dados da Receita.
        pause
        exit /b 1
    )
)

echo [INICIAR-AUDITOR] Abrindo navegador em http://localhost:3000...
start "" "http://localhost:3000"
timeout /t 2 >nul

if exist ".next\BUILD_ID" (
    echo [INICIAR-AUDITOR] Iniciando servidor em modo de producao (npm run start)...
    call npm run start
) else (
    echo [INICIAR-AUDITOR] Iniciando servidor em modo de desenvolvimento (npm run dev)...
    call npm run dev
)
