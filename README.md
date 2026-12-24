# App da Vida
Aplicativo pessoal (React + TypeScript + Supabase), instalável no celular.
- Aba nova: `src/abas.tsx` + a tela em `src/telas/`.
- Banco: `supabase/migrations/`. Toda tabela tem RLS só do dono.
- Nenhum dado pessoal, senha ou chave no código: os dados entram direto no banco.
- Site: `npm run build` grava em `docs/`; o GitHub Pages publica a `main`, pasta `/docs`.
- `.env.production` tem só o endereço e a chave PÚBLICA do banco (quem protege os dados é a RLS).
- Rodar: copiar `.env.exemplo` para `.env.local`, `npm install`, `npm run dev`.
