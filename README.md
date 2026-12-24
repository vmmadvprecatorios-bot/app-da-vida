# App da Vida
Aplicativo pessoal (React + TypeScript + Supabase), instalável no celular.
- Aba nova: `src/abas.tsx` + a tela em `src/telas/`.
- Banco: `supabase/migrations/`. Toda tabela tem RLS só do dono.
- Nenhum dado pessoal, senha ou chave no código: os dados entram direto no banco.
- Rodar: copiar `.env.exemplo` para `.env.local`, `npm install`, `npm run dev`.
