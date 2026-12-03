# Testes de permissão (RLS)

Rodam num Postgres local, não no Supabase. Cada teste cria usuários falsos, entra como cada um e confere o que pode ver e fazer. As linhas `ERROR` esperadas estão marcadas com "(erro esperado)".

```bash
# Postgres 16 local (ou: docker run -d -p 5433:5432 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16)
P="psql -h localhost -p 5433 -U postgres -q"
$P -c "drop database if exists teste" -c "create database teste"
$P -d teste -f supabase/tests/00_stub.sql          # imita auth.users, auth.uid() e os papéis do Supabase
for f in supabase/migrations/*.sql; do $P -v ON_ERROR_STOP=1 -d teste -f "$f" || break; done
$P -d teste -f supabase/tests/modelos_de_treino.sql
```

Usuários dos testes: P = personal da Assessoria P, N = nutri de P, A1 e A2 = alunos de P, Q = personal da Assessoria Q, B1 = aluna de Q.
